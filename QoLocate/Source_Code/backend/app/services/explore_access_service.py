"""
Who may open Explore Areas for a city.

Explore Areas is a Premium feature (System Sustainability Plan), with two
free exceptions for every signed-in account:

  * the matched city — the #1 city for the user's saved profile, ranked by
    the same rank_cities() that /insights/recommend uses, so it is always the
    city the app labels "Your Match". It is recomputed on every check rather
    than stored, so the free access moves when the profile changes, and the
    phone cannot claim a match the server did not compute;
  * one free unlock — the user picks one city and keeps access to it
    permanently. One per account, never refilled (explore_area_access table).

A city without curated barangay data cannot be unlocked: there is nothing
behind it yet, and spending the one-time unlock on it would waste it.
"""
from typing import Any, Dict, Optional

from fastapi import HTTPException
from postgrest.exceptions import APIError

from app.core.supabase import get_supabase_admin
from app.services.ai_service import rank_cities
from app.services.barangay_service import has_curated_barangay_data
from app.services.city_service import CityService
from app.services.subscription_service import SubscriptionService

PREMIUM_REQUIRED = "premium_required"


class ExploreAccessService:
    def __init__(self):
        self.subscriptions = SubscriptionService()
        self.city_service = CityService()

    def _db(self):
        return get_supabase_admin()

    async def matched_city(self, user_id: str) -> Optional[Dict[str, Any]]:
        """{id, name} of the user's current #1 city, or None before onboarding."""
        rows = self._db().table("user_preferences").select("*").eq("user_id", user_id).execute().data
        if not rows:
            return None
        prefs = rows[0]
        ranked = rank_cities(
            await self.city_service.get_cities_with_qol(),
            prefs.get("preferred_domains") or [],
            household_size=prefs.get("household_size"),
            monthly_income=prefs.get("monthly_income"),
            workplace_city=prefs.get("workplace_city"),
            commute_tolerance=prefs.get("commute_tolerance"),
            school_age_children=prefs.get("school_age_children"),
            relationship_status=prefs.get("relationship_status"),
            housing_status=prefs.get("housing_status"),
            home_city=prefs.get("home_city"),
            monthly_amortization=prefs.get("monthly_amortization"),
        )
        return {"id": ranked[0]["id"], "name": ranked[0]["name"]} if ranked else None

    def token_city(self, user_id: str) -> Optional[Dict[str, Any]]:
        """{id, name} of the city the one-time unlock was spent on, if any."""
        rows = (
            self._db()
            .table("explore_area_access")
            .select("token_city_id, cities(name)")
            .eq("user_id", user_id)
            .execute()
            .data
        )
        if not rows:
            return None
        return {"id": rows[0]["token_city_id"], "name": (rows[0].get("cities") or {}).get("name")}

    async def get_access(self, user_id: str) -> Dict[str, Any]:
        matched = await self.matched_city(user_id)
        token = self.token_city(user_id)
        return {
            "matchedCityId": matched["id"] if matched else None,
            "matchedCityName": matched["name"] if matched else None,
            "tokenCityId": token["id"] if token else None,
            "tokenCityName": token["name"] if token else None,
            "tokenAvailable": token is None,
        }

    async def can_explore(self, user_id: str, city_id: str) -> bool:
        if self.subscriptions.is_premium(user_id):
            return True
        token = self.token_city(user_id)
        if token and token["id"] == city_id:
            return True
        matched = await self.matched_city(user_id)
        return bool(matched and matched["id"] == city_id)

    async def require_access(self, user_id: str, city_id: str) -> None:
        """402 premium_required unless this user may explore this city."""
        if not await self.can_explore(user_id, city_id):
            raise HTTPException(status_code=402, detail=PREMIUM_REQUIRED)

    def city_of_barangay(self, barangay_id: str) -> str:
        rows = self._db().table("barangays").select("city_id").eq("id", barangay_id).execute().data
        if not rows:
            raise HTTPException(status_code=404, detail="Barangay not found")
        return rows[0]["city_id"]

    async def redeem_token(self, user_id: str, city_id: str) -> Dict[str, Any]:
        """Spend the one-time unlock on a city. 409 if it is already spent, if
        the city has no Explore Areas data yet, or if the city is already the
        user's free matched city."""
        if not self._db().table("cities").select("id").eq("id", city_id).execute().data:
            raise HTTPException(status_code=404, detail="City not found")
        if not has_curated_barangay_data(self._db(), city_id):
            raise HTTPException(status_code=409, detail="This city's areas are coming soon")
        if self.token_city(user_id):
            raise HTTPException(status_code=409, detail="Your free unlock has already been used")
        matched = await self.matched_city(user_id)
        if matched and matched["id"] == city_id:
            raise HTTPException(status_code=409, detail="This is your matched city, so it is already free")
        try:
            self._db().table("explore_area_access").insert(
                {"user_id": user_id, "token_city_id": city_id}
            ).execute()
        except APIError as e:
            # Primary key on user_id: a second redeem racing this one lost.
            if e.code == "23505":
                raise HTTPException(status_code=409, detail="Your free unlock has already been used")
            raise
        return await self.get_access(user_id)
