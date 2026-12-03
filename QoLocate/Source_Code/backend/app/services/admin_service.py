import csv
import io
import logging
import sys
from pathlib import Path
from datetime import datetime, timedelta
from typing import Dict, List, Optional
from fastapi import HTTPException
from postgrest.exceptions import APIError

from app.core.config import settings
from app.core.supabase import get_supabase_admin, contains_pattern
from app.core.scoring import compute_overall
from app.services.barangay_service import invalidate_curation_cache

# Ensure backend/ (parent of app/) is importable so `scripts.*` resolves
# regardless of the working directory the process was started from.
_BACKEND_ROOT = str(Path(__file__).resolve().parents[2])
if _BACKEND_ROOT not in sys.path:
    sys.path.insert(0, _BACKEND_ROOT)

logger = logging.getLogger(__name__)


class AdminService:
    def __init__(self):
        self.db = get_supabase_admin()

    # ── Activity Logging ─────────────────────────────────────────────

    def log_activity(self, admin_id: str, action: str, target_type: str, target_id: str = None, details: dict = None):
        self.db.table("activity_logs").insert({
            "admin_id": admin_id,
            "action": action,
            "target_type": target_type,
            "target_id": target_id,
            "details": details,
        }).execute()

    async def get_activity_logs(self, page: int = 1, per_page: int = 30) -> dict:
        start = (page - 1) * per_page
        result = self.db.table("activity_logs").select(
            "id, admin_id, action, target_type, target_id, details, created_at",
            count="exact"
        ).order("created_at", desc=True).range(start, start + per_page - 1).execute()

        # Get admin emails
        admin_ids = list({r["admin_id"] for r in result.data})
        admins = {}
        if admin_ids:
            admin_result = self.db.table("users").select("id, email").in_("id", admin_ids).execute()
            admins = {a["id"]: a["email"] for a in admin_result.data}

        logs = []
        for r in result.data:
            logs.append({
                **r,
                "admin_email": admins.get(r["admin_id"], "Unknown"),
            })

        return {
            "logs": logs,
            "total": result.count,
            "page": page,
            "per_page": per_page,
        }

    # ── User Management ──────────────────────────────────────────────

    async def list_users(self, page: int = 1, per_page: int = 20, search: str = "") -> dict:
        query = self.db.table("users").select(
            "id, email, role, is_verified, is_active, is_restricted, created_at", count="exact"
        )
        if search:
            query = query.ilike("email", contains_pattern(search))

        query = query.order("created_at", desc=True)
        start = (page - 1) * per_page
        query = query.range(start, start + per_page - 1)

        try:
            result = query.execute()
        except APIError as e:
            # PostgREST answers a range that starts past the last row with
            # PGRST103 ("Requested range not satisfiable") rather than an empty
            # list, which surfaced as a 500 in the admin panel. An empty page is
            # the honest answer; the caller still needs `total` to re-paginate,
            # so count separately instead of echoing a bogus 0.
            if getattr(e, "code", None) != "PGRST103":
                raise
            count_query = self.db.table("users").select("id", count="exact")
            if search:
                count_query = count_query.ilike("email", contains_pattern(search))
            total = count_query.limit(1).execute().count
            return {
                "users": [],
                "total": total,
                "page": page,
                "per_page": per_page,
            }

        return {
            "users": result.data,
            "total": result.count,
            "page": page,
            "per_page": per_page,
        }

    async def get_user_detail(self, user_id: str) -> dict:
        user = self.db.table("users").select(
            "id, email, role, is_verified, is_active, is_restricted, created_at"
        ).eq("id", user_id).execute()

        if not user.data:
            raise HTTPException(status_code=404, detail="User not found")

        prefs = self.db.table("user_preferences").select("*").eq("user_id", user_id).execute()

        return {
            "user": user.data[0],
            "preferences": prefs.data[0] if prefs.data else None,
        }

    async def update_user(self, user_id: str, updates: dict, admin_id: str = None) -> dict:
        # No delete: admins deactivate (no access) or restrict (no comments).
        # Users delete their own accounts from the app.
        allowed = {"is_active", "is_restricted", "role"}
        filtered = {k: v for k, v in updates.items() if k in allowed}
        if not filtered:
            raise HTTPException(status_code=400, detail="No valid fields to update")

        # Get old values for change tracking
        old = self.db.table("users").select("email, role, is_active, is_restricted").eq("id", user_id).execute()
        if not old.data:
            raise HTTPException(status_code=404, detail="User not found")
        old_data = old.data[0]

        result = self.db.table("users").update(filtered).eq("id", user_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="User not found")

        if admin_id:
            changes = {}
            for k, v in filtered.items():
                old_val = old_data.get(k)
                if str(old_val) != str(v):
                    changes[k] = {"from": old_val, "to": v}
            self.log_activity(admin_id, "update_user", "user", user_id, {"email": old_data["email"], "changes": changes})

        return result.data[0]

    async def get_user_stats(self) -> dict:
        all_users = self.db.table("users").select("id, is_verified, created_at", count="exact").execute()
        total = all_users.count or 0
        verified = sum(1 for u in all_users.data if u.get("is_verified"))

        week_ago = (datetime.utcnow() - timedelta(days=7)).isoformat()
        new_this_week = sum(1 for u in all_users.data if u.get("created_at", "") >= week_ago)

        return {
            "total_users": total,
            "verified_users": verified,
            "new_this_week": new_this_week,
        }

    # ── City & Score Management ──────────────────────────────────────

    async def list_cities(self) -> list:
        cities = self.db.table("cities").select("*").order("name").execute()
        scores = self.db.table("qol_scores").select("*").execute()

        score_map = {s["city_id"]: s for s in scores.data}
        result = []
        for city in cities.data:
            city_data = {**city}
            city_data["qol"] = score_map.get(city["id"])
            result.append(city_data)

        return result

    async def update_city(self, city_id: str, data: dict, admin_id: str = None) -> dict:
        allowed = {"name", "region", "latitude", "longitude", "population", "area_sqkm"}
        filtered = {k: v for k, v in data.items() if k in allowed}
        if not filtered:
            raise HTTPException(status_code=400, detail="No valid fields to update")

        # Get old values for change tracking
        old = self.db.table("cities").select("*").eq("id", city_id).execute()
        if not old.data:
            raise HTTPException(status_code=404, detail="City not found")
        old_data = old.data[0]

        result = self.db.table("cities").update(filtered).eq("id", city_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="City not found")

        if admin_id:
            changes = {}
            for k, v in filtered.items():
                old_val = old_data.get(k)
                if str(old_val) != str(v):
                    changes[k] = {"from": old_val, "to": v}
            self.log_activity(admin_id, "update_city", "city", city_id, {"city": old_data.get("name", ""), "changes": changes})

        return result.data[0]

    async def update_scores(self, city_id: str, scores: dict, admin_id: str = None) -> dict:
        score_fields = {
            "housing_score", "income_score", "health_score",
            "urban_dev_score", "education_score", "environment_score",
            "cost_living_score",
        }
        filtered = {k: float(v) for k, v in scores.items() if k in score_fields}

        # Fetch existing scores to fill in any missing fields
        existing = self.db.table("qol_scores").select("*").eq("city_id", city_id).execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="QoL scores not found for this city")

        current = existing.data[0]
        for field in score_fields:
            if field not in filtered:
                filtered[field] = current[field]

        # Recalculate overall score with the canonical weights
        filtered["overall_score"] = compute_overall(filtered)

        result = self.db.table("qol_scores").update(filtered).eq("city_id", city_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Failed to update scores")

        if admin_id:
            # Get city name
            city_row = self.db.table("cities").select("name").eq("id", city_id).execute()
            city_name = city_row.data[0]["name"] if city_row.data else ""
            changes = {}
            for k in ["housing_score", "income_score", "health_score", "urban_dev_score", "education_score", "environment_score", "cost_living_score", "overall_score"]:
                old_val = current.get(k)
                new_val = filtered.get(k)
                if old_val is not None and new_val is not None and float(old_val) != float(new_val):
                    changes[k] = {"from": old_val, "to": new_val}
            self.log_activity(admin_id, "update_scores", "city", city_id, {"city": city_name, "changes": changes})

        return result.data[0]

    # ── Barangay Management ───────────────────────────────────────────

    async def list_barangays(self, city_id: str = None, page: int = 1, per_page: int = 20) -> dict:
        """One page of barangays.

        Paged in the database rather than the browser: NCR has 1,710 barangays,
        past PostgREST's default 1,000-row cap, so returning them all silently
        truncated the list.
        """
        query = self.db.table("barangays").select("*", count="exact").order("name")
        if city_id:
            query = query.eq("city_id", city_id)

        start = (page - 1) * per_page
        try:
            result = query.range(start, start + per_page - 1).execute()
        except APIError as exc:
            if exc.code != "PGRST103":
                raise
            # Offset past the last row — PostgREST calls that unsatisfiable and
            # raises. It happens normally: delete the only row on the final page
            # and the page number outlives the rows. Report an empty page.
            return {
                "barangays": [],
                "total": self._count_barangays(city_id),
                "page": page,
                "per_page": per_page,
            }

        return {
            "barangays": result.data,
            "total": result.count,
            "page": page,
            "per_page": per_page,
        }

    async def barangay_city_summary(self) -> list:
        """Barangay counts and how many have nearby places, per city, for the
        grouped admin view.

        Reads only the two id columns, paged past PostgREST's 1,000-row cap —
        NCR has 1,710 barangays, so one unpaged select would undercount.
        """
        barangay_city = {
            row["id"]: row["city_id"]
            for row in self._select_all("barangays", "id, city_id")
        }
        with_places = {row["barangay_id"] for row in self._select_all("barangay_poi_cache", "barangay_id")}

        counts: dict = {}
        for barangay_id, city_id in barangay_city.items():
            entry = counts.setdefault(city_id, {"city_id": city_id, "barangays": 0, "with_places": 0})
            entry["barangays"] += 1
            if barangay_id in with_places:
                entry["with_places"] += 1
        return list(counts.values())

    def _select_all(self, table: str, columns: str, page_size: int = 1000) -> list:
        rows: list = []
        start = 0
        while True:
            page = (
                self.db.table(table)
                .select(columns)
                .order(columns.split(",")[0].strip())
                .range(start, start + page_size - 1)
                .execute()
                .data
            )
            rows.extend(page)
            if len(page) < page_size:
                return rows
            start += page_size

    def _count_barangays(self, city_id: str = None) -> int:
        query = self.db.table("barangays").select("id", count="exact")
        if city_id:
            query = query.eq("city_id", city_id)
        return query.limit(1).execute().count or 0

    async def get_barangay_detail(self, barangay_id: str) -> dict:
        """One barangay — the edit page's loader.

        It used to fetch the entire unfiltered list and find the row in the
        browser, which pagination breaks.
        """
        result = self.db.table("barangays").select("*").eq("id", barangay_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Barangay not found")

        return result.data[0]

    async def create_barangay(self, data: dict, admin_id: str = None) -> dict:
        allowed = {"city_id", "name", "latitude", "longitude", "population"}
        filtered = {k: v for k, v in data.items() if k in allowed}
        if not filtered.get("city_id") or not filtered.get("name"):
            raise HTTPException(status_code=400, detail="city_id and name are required")

        result = self.db.table("barangays").insert(filtered).execute()
        if not result.data:
            raise HTTPException(status_code=500, detail="Failed to create barangay")

        if admin_id:
            self.log_activity(admin_id, "create_barangay", "barangay", result.data[0]["id"], {"name": filtered["name"]})

        return result.data[0]

    async def update_barangay(self, barangay_id: str, data: dict, admin_id: str = None) -> dict:
        allowed = {"name", "latitude", "longitude", "population"}
        filtered = {k: v for k, v in data.items() if k in allowed}
        if not filtered:
            raise HTTPException(status_code=400, detail="No valid fields to update")

        old = self.db.table("barangays").select("*").eq("id", barangay_id).execute()
        if not old.data:
            raise HTTPException(status_code=404, detail="Barangay not found")
        old_data = old.data[0]

        result = self.db.table("barangays").update(filtered).eq("id", barangay_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Barangay not found")

        if admin_id:
            changes = {}
            for k, v in filtered.items():
                old_val = old_data.get(k)
                if str(old_val) != str(v):
                    changes[k] = {"from": old_val, "to": v}
            self.log_activity(admin_id, "update_barangay", "barangay", barangay_id, {"name": old_data.get("name", ""), "changes": changes})

        return result.data[0]

    async def delete_barangay(self, barangay_id: str, admin_id: str = None) -> dict:
        barangay = self.db.table("barangays").select("name").eq("id", barangay_id).execute()
        name = barangay.data[0]["name"] if barangay.data else "unknown"

        result = self.db.table("barangays").delete().eq("id", barangay_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Barangay not found")

        if admin_id:
            self.log_activity(admin_id, "delete_barangay", "barangay", barangay_id, {"name": name})

        return {"message": "Barangay deleted successfully"}

    async def run_seed_barangays(self) -> dict:
        from scripts.seed_barangays import main as seed_main
        seed_main()
        return {"status": "completed", "message": "Barangays seeded successfully"}

    async def run_refresh_poi_cache(
        self,
        barangay_id: str = None,
        barangay_ids: Optional[List[str]] = None,
        max_requests: Optional[int] = None,
    ) -> dict:
        """Refresh the POI cache for one barangay, a list, or all of them.

        Every run stops itself before sending more than `max_requests`
        metered Places requests (default PLACES_MAX_REQUESTS_PER_RUN), so no
        button or script can run past the free tier by accident.
        """
        from app.services.places_service import PlacesService, REQUESTS_PER_BARANGAY

        places = PlacesService()
        cap = settings.PLACES_MAX_REQUESTS_PER_RUN if max_requests is None else max_requests

        if barangay_id:
            targets = self.db.table("barangays").select("*").eq("id", barangay_id).execute().data
        elif barangay_ids:
            targets = []
            for i in range(0, len(barangay_ids), 100):
                chunk = barangay_ids[i:i + 100]
                targets.extend(self.db.table("barangays").select("*").in_("id", chunk).execute().data)
        else:
            targets = self.db.table("barangays").select("*").execute().data

        if not targets:
            raise HTTPException(status_code=404, detail="No barangays found to refresh")

        refreshed = 0
        stopped_at_cap = False
        all_errors: Dict[str, str] = {}
        for barangay in targets:
            if places.request_count + REQUESTS_PER_BARANGAY > cap:
                stopped_at_cap = True
                break
            pois_by_type, type_errors = await places.refresh_barangay_pois(barangay["latitude"], barangay["longitude"])
            for key, msg in type_errors.items():
                all_errors[f"{barangay['name']}/{key}"] = msg

            for places_type, pois in pois_by_type.items():
                payload = {
                    "barangay_id": barangay["id"],
                    "places_type": places_type,
                    "poi_data": pois,
                }
                existing = (
                    self.db.table("barangay_poi_cache")
                    .select("id")
                    .eq("barangay_id", barangay["id"])
                    .eq("places_type", places_type)
                    .execute()
                )
                if existing.data:
                    self.db.table("barangay_poi_cache").update(payload).eq("id", existing.data[0]["id"]).execute()
                else:
                    self.db.table("barangay_poi_cache").insert(payload).execute()

            refreshed += 1

        # A city with cached places is "curated", which gates Explore Areas.
        invalidate_curation_cache()

        message = (
            f"Refreshed POI cache for {refreshed} barangay(s) "
            f"using {places.request_count} Places request(s)"
        )
        if stopped_at_cap:
            message += (
                f". Stopped at the safety limit of {cap} requests per run; "
                f"{len(targets) - refreshed} barangay(s) were not refreshed"
            )
        if all_errors:
            # Show a few concrete errors so the admin can act on them, rather
            # than a bare pass/fail — the run still completes (partial data
            # is better than nothing) since these are per-type failures, not
            # a broken API key or exhausted quota.
            sample = list(all_errors.items())[:3]
            message += f". {len(all_errors)} type(s) failed, e.g.: " + "; ".join(f"{k}: {v}" for k, v in sample)

        return {"status": "completed", "message": message}

    # ── Dashboard Analytics ──────────────────────────────────────────

    async def get_dashboard_stats(self) -> dict:
        user_stats = await self.get_user_stats()
        cities = self.db.table("cities").select("id", count="exact").execute()
        scores = self.db.table("qol_scores").select("overall_score").execute()

        avg_qol = 0
        if scores.data:
            avg_qol = round(sum(s["overall_score"] for s in scores.data) / len(scores.data), 1)

        return {
            **user_stats,
            "total_cities": cities.count or 0,
            "avg_qol_score": avg_qol,
        }

    async def get_score_distribution(self) -> list:
        result = self.db.table("qol_scores").select(
            "city_id, overall_score, housing_score, income_score, health_score, "
            "urban_dev_score, education_score, environment_score, cost_living_score"
        ).execute()

        cities = self.db.table("cities").select("id, name").execute()
        city_names = {c["id"]: c["name"] for c in cities.data}

        distribution = []
        for s in result.data:
            distribution.append({
                "city": city_names.get(s["city_id"], "Unknown"),
                "overall": s["overall_score"],
                "housing": s["housing_score"],
                "income": s["income_score"],
                "health": s["health_score"],
                "urban_dev": s["urban_dev_score"],
                "education": s["education_score"],
                "environment": s["environment_score"],
                "cost_living": s["cost_living_score"],
            })

        distribution.sort(key=lambda x: x["overall"], reverse=True)
        return distribution

    async def get_user_growth(self) -> list:
        """User signups aggregated by week for the last 3 months."""
        three_months_ago = (datetime.utcnow() - timedelta(days=90)).isoformat()
        result = self.db.table("users").select("created_at").gte("created_at", three_months_ago).execute()

        weekly = {}
        for user in result.data:
            created = user.get("created_at", "")[:10]
            if created:
                dt = datetime.fromisoformat(created)
                week_start = (dt - timedelta(days=dt.weekday())).strftime("%Y-%m-%d")
                weekly[week_start] = weekly.get(week_start, 0) + 1

        return [{"week": k, "count": v} for k, v in sorted(weekly.items())]

    async def get_domain_averages(self) -> list:
        """Average score per domain across all cities, plus which city leads
        each one — the unweighted per-domain score, same basis as the rest
        of this card, not the weighted contribution to overall_score."""
        scores = self.db.table("qol_scores").select(
            "city_id, housing_score, income_score, health_score, urban_dev_score, "
            "education_score, environment_score, cost_living_score"
        ).execute()

        if not scores.data:
            return []

        cities = self.db.table("cities").select("id, name").execute()
        city_names = {c["id"]: c["name"] for c in cities.data}

        n = len(scores.data)
        domains = [
            ("Housing", "housing_score"),
            ("Income", "income_score"),
            ("Health", "health_score"),
            ("Urban Dev", "urban_dev_score"),
            ("Education", "education_score"),
            ("Environment", "environment_score"),
            ("Cost of Living", "cost_living_score"),
        ]

        result = []
        for label, field in domains:
            leader = max(scores.data, key=lambda s: s[field])
            result.append({
                "domain": label,
                "average": round(sum(s[field] for s in scores.data) / n, 1),
                "leaderCity": city_names.get(leader["city_id"], "Unknown"),
                "leaderScore": round(leader[field], 1),
            })
        return result

    # ── Export ────────────────────────────────────────────────────────

    async def export_users_csv(self) -> str:
        result = self.db.table("users").select(
            "id, email, role, is_verified, is_active, created_at"
        ).order("created_at", desc=True).execute()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["ID", "Email", "Role", "Verified", "Active", "Created At"])
        for u in result.data:
            writer.writerow([u["id"], u["email"], u["role"], u["is_verified"], u["is_active"], u["created_at"]])

        return output.getvalue()

    async def export_cities_csv(self) -> str:
        cities = self.db.table("cities").select("*").order("name").execute()
        scores = self.db.table("qol_scores").select("*").execute()
        score_map = {s["city_id"]: s for s in scores.data}

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "City", "Region", "Population", "Area (sq km)",
            "Overall", "Housing", "Income", "Health",
            "Urban Dev", "Education", "Environment", "Cost of Living"
        ])
        for c in cities.data:
            s = score_map.get(c["id"], {})
            writer.writerow([
                c["name"], c["region"], c["population"], c["area_sqkm"],
                s.get("overall_score", ""), s.get("housing_score", ""),
                s.get("income_score", ""), s.get("health_score", ""),
                s.get("urban_dev_score", ""), s.get("education_score", ""),
                s.get("environment_score", ""), s.get("cost_living_score", ""),
            ])

        return output.getvalue()

    # ── Pipeline Operations ──────────────────────────────────────────

    async def run_seed_cities(self) -> dict:
        """The only pipeline permitted to write `qol_scores`.

        `process_indicators` and `fetch_real_data` used to be exposed here too.
        Both write scores under a different methodology, and one of them
        silently replaced every score in the table — so neither is reachable
        from the admin panel any more. See the banners in those two scripts.
        """
        from scripts.seed_cities import main as seed_main
        seed_main()
        return {"status": "completed", "message": "Cities and QoL scores seeded successfully"}

    async def run_generate_embeddings(self) -> dict:
        from app.services.ai_service import AIService
        service = AIService()
        count = await service.generate_city_embeddings()
        return {"status": "completed", "message": f"Generated embeddings for {count} cities"}

    async def run_prewarm_insights(self, force: bool = False) -> dict:
        """Fill the AI insight cache so the app serves insights instantly.
        Run this after any pipeline that changes scores."""
        from scripts.prewarm_insights import prewarm
        result = await prewarm(concurrency=4, force=force)
        return {
            "status": "completed",
            "message": (
                f"Cached {result['cached']}/{result['total']} insights for "
                f"{result['cities']} cities in {result['seconds']}s "
                f"({result['failed']} failed)"
            ),
            **result,
        }
