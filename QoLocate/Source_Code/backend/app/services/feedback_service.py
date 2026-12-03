"""Crowdsourced resident comments.

Users submit free-form paragraphs about their lived experience in a city
(e.g. "Lived in QC 3 years — commute is brutal, but the neighborhood feels
safe"). After admin approval, the latest N approved comments are injected
into AI explanation prompts so the LLM can surface recurring themes — e.g.
"several residents mention the rush-hour commute".

No N≥5 threshold: every submission is reviewed individually.
"""
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone

from app.core.supabase import get_supabase_admin


MIN_LEN = 20
MAX_LEN = 2000
DEFAULT_AI_LIMIT = 20  # newest approved comments injected into AI prompts


class FeedbackService:
    def _db(self):
        return get_supabase_admin()

    # ── User actions ────────────────────────────────────────────────

    async def submit_comment(
        self,
        user_id: str,
        city_id: str,
        comment: str,
    ) -> Dict[str, Any]:
        """Insert a pending comment row. Each submission is its own row."""
        text = (comment or "").strip()
        if len(text) < MIN_LEN:
            raise ValueError(f"Comment must be at least {MIN_LEN} characters.")
        if len(text) > MAX_LEN:
            raise ValueError(f"Comment cannot exceed {MAX_LEN} characters.")

        payload = {
            "user_id": user_id,
            "city_id": city_id,
            "comment": text,
            "status": "pending",
        }
        result = self._db().table("city_comments").insert(payload).execute()
        if not result.data:
            raise RuntimeError("Failed to save comment")
        return result.data[0]

    async def list_user_comments(self, user_id: str, city_id: str) -> List[Dict[str, Any]]:
        """All comments this user has submitted for one city, newest first."""
        result = (
            self._db()
            .table("city_comments")
            .select("*")
            .eq("user_id", user_id)
            .eq("city_id", city_id)
            .order("created_at", desc=True)
            .execute()
        )
        return result.data or []

    # ── AI feed ─────────────────────────────────────────────────────

    async def list_approved_for_ai(
        self,
        city_id: str,
        limit: int = DEFAULT_AI_LIMIT,
    ) -> List[str]:
        """Return the newest N approved comment strings for a city.

        Returned shape is a plain list of comment text — what the AI prompt
        builder needs. The count is len(...) at the call site.
        """
        result = (
            self._db()
            .table("city_comments")
            .select("comment, created_at")
            .eq("city_id", city_id)
            .eq("status", "approved")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return [r["comment"] for r in (result.data or []) if r.get("comment")]

    # ── Admin actions ───────────────────────────────────────────────

    async def list_pending(self, limit: int = 100) -> List[Dict[str, Any]]:
        """All pending comments enriched with city name and submitter email."""
        # city_comments has two FKs to users (user_id and reviewed_by), so the
        # embed has to name the one it means or PostgREST refuses it (PGRST201).
        result = (
            self._db()
            .table("city_comments")
            .select(
                "*, cities(name), "
                "submitter:users!city_comments_user_id_fkey(email, full_name)"
            )
            .eq("status", "pending")
            .order("created_at", desc=False)
            .limit(limit)
            .execute()
        )
        rows = []
        for r in result.data or []:
            rows.append({
                **r,
                "city_name": (r.get("cities") or {}).get("name"),
                "user_email": (r.get("submitter") or {}).get("email"),
                "user_full_name": (r.get("submitter") or {}).get("full_name"),
            })
        return rows

    async def review(self, comment_id: str, approve: bool, admin_id: str) -> Dict[str, Any]:
        """Approve or reject a single comment submission."""
        new_status = "approved" if approve else "rejected"
        result = (
            self._db()
            .table("city_comments")
            .update({
                "status": new_status,
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
                "reviewed_by": admin_id,
            })
            .eq("id", comment_id)
            .execute()
        )
        if not result.data:
            raise ValueError(f"Comment {comment_id} not found")
        return result.data[0]
