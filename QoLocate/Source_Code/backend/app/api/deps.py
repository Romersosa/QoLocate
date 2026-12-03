from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.services.auth_service import AuthService
from app.core.supabase import get_supabase_admin

security = HTTPBearer()
optional_security = HTTPBearer(auto_error=False)


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials = Security(optional_security),
) -> str | None:
    """user_id when a valid token is present, else None.

    Used to attribute AI usage per account on endpoints that are otherwise
    public — a missing or bad token must not turn an insight request into a
    401, it just falls back to the shared 'anonymous' budget.
    """
    if credentials is None:
        return None
    try:
        return await AuthService().get_current_user(credentials)
    except Exception:
        return None


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> str:
    """Extract user_id from JWT token."""
    auth = AuthService()
    return await auth.get_current_user(credentials)


async def get_current_admin(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> str:
    """Extract user_id from JWT and verify admin role."""
    auth = AuthService()
    user_id = await auth.get_current_user(credentials)

    supabase = get_supabase_admin()
    result = supabase.table("users").select("role, is_active").eq("id", user_id).execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")

    user = result.data[0]
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")

    return user_id


PREMIUM_REQUIRED = "premium_required"


async def get_premium_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> str:
    """user_id of a signed-in Premium subscriber, else 402.

    402 Payment Required with detail "premium_required" lets the app tell a
    paywall apart from a real error and show the upgrade screen.
    """
    from app.services.subscription_service import SubscriptionService

    user_id = await AuthService().get_current_user(credentials)
    if not SubscriptionService().is_premium(user_id):
        raise HTTPException(status_code=402, detail=PREMIUM_REQUIRED)
    return user_id
