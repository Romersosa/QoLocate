from typing import Dict, Any

from app.core.supabase import get_supabase_admin


class UserService:
    def _db(self):
        return get_supabase_admin()

    async def get_preferences(self, user_id: str) -> Dict[str, Any]:
        """Get user preferences from Supabase."""
        result = self._db().table("user_preferences").select("*").eq("user_id", user_id).execute()
        if result.data:
            return result.data[0]
        # Return defaults if not yet set
        return {
            "user_id": user_id,
            "preferred_domains": [],
            "household_size": None,
            "monthly_income": None,
            "workplace_city": None,
            "commute_tolerance": None,
            "school_age_children": None,
            "relationship_status": None,
            "housing_status": None,
            "home_city": None,
            "monthly_amortization": None,
            "onboarding_completed": False,
            "updated_at": None,
        }

    async def update_preferences(self, user_id: str, preferences: Dict[str, Any]) -> Dict[str, Any]:
        """Insert or update user preferences in Supabase."""
        payload = {
            "preferred_domains": preferences.get("selected_domains"),
            "household_size": preferences.get("household_size"),
            "monthly_income": preferences.get("monthly_income"),
            "workplace_city": preferences.get("workplace_city"),
            "commute_tolerance": preferences.get("commute_tolerance"),
            "school_age_children": preferences.get("school_age_children"),
            "relationship_status": preferences.get("relationship_status"),
            "housing_status": preferences.get("housing_status"),
            "home_city": preferences.get("home_city"),
            "monthly_amortization": preferences.get("monthly_amortization"),
            "onboarding_completed": preferences.get("onboarding_completed"),
        }
        # Strip None values so partial updates don't wipe unrelated fields
        payload = {k: v for k, v in payload.items() if v is not None}
        existing = self._db().table("user_preferences").select("id").eq("user_id", user_id).execute()

        if existing.data:
            result = (
                self._db()
                .table("user_preferences")
                .update(payload)
                .eq("user_id", user_id)
                .execute()
            )
        else:
            result = (
                self._db()
                .table("user_preferences")
                .insert({**payload, "user_id": user_id})
                .execute()
            )

        if not result.data:
            raise ValueError("Failed to update preferences")
        return result.data[0]
