import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import httpx

from app.core.config import settings
from app.core.supabase import get_supabase, get_supabase_admin

logger = logging.getLogger(__name__)


def _is_missing_column_error(exc: Exception) -> bool:
    """True when PostgREST rejected a write because a column is not there yet.

    PostgREST reports this as PGRST204 with the column name in the message;
    Postgres itself uses 42703. Matching on the text as well keeps this working
    if the client library reshapes the error.
    """
    text = str(exc).lower()
    return (
        "pgrst204" in text
        or "42703" in text
        or ("column" in text and "does not exist" in text)
        or ("could not find" in text and "column" in text)
    )


# The detail of the 403 for a deactivated account: the app matches on it to
# sign the user out, so keep the two in sync (mobile/src/services/api.ts).
ACCOUNT_DEACTIVATED = "account_deactivated"
ACCOUNT_DEACTIVATED_MESSAGE = (
    "This account has been deactivated. Please contact the QoLocate team if you think this is a mistake."
)


def delete_auth_identity(email: str) -> None:
    """Remove the Supabase `auth.users` row that shares this email.

    There is no `auth_id` column — the app's `users` table and Supabase Auth
    are linked only by email, because `_send_otp` calls `sign_in_with_otp`,
    which creates or reuses an identity keyed on the address. So the id has
    to be found by scanning.

    Best-effort on purpose: the application row is already gone by this
    point, and a leftover auth identity is harmless for re-registration
    (`register` only checks the app table). Failing the whole request here
    would report a delete that actually succeeded as an error.
    """
    if not email:
        return
    try:
        db = get_supabase_admin()
        for identity in db.auth.admin.list_users():
            if (getattr(identity, "email", "") or "").lower() == email.lower():
                db.auth.admin.delete_user(identity.id)
                return
    except Exception:
        logger.exception(
            "Deleted the application user but could not remove the Supabase "
            "auth identity for %s; it is now orphaned.",
            email,
        )


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()


class AuthService:
    def __init__(self):
        self.secret_key = settings.SECRET_KEY
        self.algorithm = settings.ALGORITHM
        self.access_token_expire_minutes = settings.ACCESS_TOKEN_EXPIRE_MINUTES

    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    def get_password_hash(self, password: str) -> str:
        return pwd_context.hash(password)

    def create_access_token(self, data: dict, expires_delta: Optional[timedelta] = None) -> str:
        to_encode = data.copy()
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(minutes=self.access_token_expire_minutes)
        to_encode.update({"exp": expire})
        encoded_jwt = jwt.encode(to_encode, self.secret_key, algorithm=self.algorithm)
        return encoded_jwt

    def decode_token(self, token: str) -> dict:
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            return payload
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid token")

    async def register(
        self,
        email: str,
        password: str,
        full_name: str | None = None,
        gender: str | None = None,
        policy_version: str | None = None,
        data_processing_consent: bool = False,
    ) -> dict:
        """Register a new user. Sends OTP email via Supabase Auth. Does NOT return a token yet.

        The consent arguments are recorded rather than enforced: the mobile app
        gates its own "Create Account" button, and rejecting here would break
        an older build that predates the checkboxes. What we must be able to
        show under RA 10173 is *when* consent was given and against *which*
        version of the documents, which is what gets stored.
        """
        supabase = get_supabase_admin()

        # Check if user already exists
        existing = supabase.table("users").select("id, is_verified").eq("email", email).execute()
        if existing.data:
            user = existing.data[0]
            if user.get("is_verified"):
                raise HTTPException(status_code=400, detail="Email already registered")
            # Unverified user exists — resend OTP
            await self._send_otp(email)
            return {"user_id": user["id"], "email": email}

        hashed_password = self.get_password_hash(password)

        row = {
            "email": email,
            "hashed_password": hashed_password,
            "is_verified": False,
            "full_name": full_name,
            "gender": gender,
        }
        consent = {
            # Server time, never the client's: a device with a wrong clock
            # must not be able to backdate its own consent record.
            "consent_accepted_at": datetime.now(timezone.utc).isoformat(),
            "consent_policy_version": policy_version,
            "data_processing_consent": data_processing_consent,
        }

        try:
            result = supabase.table("users").insert({**row, **consent}).execute()
        except Exception as exc:
            # 005_add_registration_consent.sql has not been run against this
            # database yet. Losing the consent record is bad; blocking every
            # signup until someone opens the SQL editor is worse, so fall back
            # to a registration without it and make the gap loud in the logs.
            if not _is_missing_column_error(exc):
                raise
            logger.error(
                "Consent columns missing — registering %s WITHOUT a consent "
                "record. Run scripts/sql/005_add_registration_consent.sql.",
                email,
            )
            result = supabase.table("users").insert(row).execute()

        if not result.data:
            raise HTTPException(status_code=500, detail="Failed to create user")

        user = result.data[0]

        # Send OTP via Supabase Auth
        await self._send_otp(email)

        return {"user_id": user["id"], "email": email}

    async def _send_otp(self, email: str) -> None:
        """Trigger Supabase Auth to send a 6-digit OTP in the background."""
        
        def send_email_task():
            try:
                # This runs in a separate thread, completely detached from the HTTP request
                get_supabase().auth.sign_in_with_otp({"email": email})
            except Exception as e:
                # Log the error so you can see it in your Render logs, 
                # but it won't crash the user's frontend experience.
                print(f"Background OTP Error for {email}: {e}")

        loop = asyncio.get_event_loop()
        
        loop.run_in_executor(None, send_email_task)

    async def verify_otp(self, email: str, code: str) -> dict:
        """Verify the 6-digit OTP. On success, marks user verified and returns JWT."""
        try:
            get_supabase().auth.verify_otp({
                "email": email,
                "token": code,
                "type": "email",
            })
        except Exception as e:
            raise HTTPException(status_code=400, detail="Invalid or expired OTP code")

        supabase = get_supabase_admin()

        # Mark user as verified
        result = (
            supabase.table("users")
            .update({"is_verified": True})
            .eq("email", email)
            .execute()
        )

        if not result.data:
            raise HTTPException(status_code=404, detail="User not found")

        user = result.data[0]
        token = self.create_access_token({"sub": user["id"]})

        return {
            "user": {
                "id": user["id"],
                "email": user["email"],
                "created_at": user["created_at"],
                "full_name": user.get("full_name"),
                "gender": user.get("gender"),
            },
            "token": token,
        }

    async def resend_otp(self, email: str) -> None:
        """Resend OTP to an unverified email."""
        supabase = get_supabase_admin()

        result = supabase.table("users").select("id, is_verified").eq("email", email).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="No account found with that email")

        user = result.data[0]
        if user.get("is_verified"):
            raise HTTPException(status_code=400, detail="Email is already verified")

        await self._send_otp(email)

    async def login(self, email: str, password: str) -> dict:
        """Login with email and password."""
        supabase = get_supabase_admin()

        result = supabase.table("users").select("*").eq("email", email).execute()
        if not result.data:
            raise HTTPException(status_code=401, detail="No account found with that email address")

        user = result.data[0]

        if not self.verify_password(password, user["hashed_password"]):
            raise HTTPException(status_code=401, detail="Incorrect password. Please try again")

        if not user.get("is_verified"):
            raise HTTPException(status_code=403, detail="Please verify your email before logging in")

        if user.get("is_active") is False:
            raise HTTPException(status_code=403, detail=ACCOUNT_DEACTIVATED_MESSAGE)

        token = self.create_access_token({"sub": user["id"]})
        return {
            "user": {
                "id": user["id"],
                "email": user["email"],
                "created_at": user["created_at"],
                "role": user.get("role", "user"),
                "full_name": user.get("full_name"),
                "gender": user.get("gender"),
            },
            "token": token,
        }

    async def forgot_password(self, email: str) -> None:
        """Check email exists, then send OTP for password reset."""
        supabase = get_supabase_admin()
        result = supabase.table("users").select("id").eq("email", email).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="No account found with that email")
        await self._send_otp(email)

    async def reset_password(self, email: str, code: str, new_password: str) -> None:
        """Verify OTP then update the user's password."""
        # Verify OTP via Supabase Auth
        try:
            get_supabase().auth.verify_otp({
                "email": email,
                "token": code,
                "type": "email",
            })
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid or expired OTP code")

        hashed = self.get_password_hash(new_password)
        supabase = get_supabase_admin()
        result = supabase.table("users").update({"hashed_password": hashed}).eq("email", email).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="User not found")

    async def change_password(
        self, user_id: str, current_password: str, new_password: str
    ) -> None:
        """Change the password of an already-signed-in user.

        Unlike reset_password this needs no OTP: possession of the current
        password is the proof. It is still required — a JWT alone must not be
        enough to lock the real owner out of their own account.
        """
        supabase = get_supabase_admin()

        result = (
            supabase.table("users")
            .select("id, hashed_password")
            .eq("id", user_id)
            .execute()
        )
        if not result.data:
            raise HTTPException(status_code=404, detail="User not found")

        user = result.data[0]
        if not self.verify_password(current_password, user["hashed_password"]):
            # 400, not 401: the session is fine, only the password is wrong.
            raise HTTPException(status_code=400, detail="Current password is incorrect")

        if self.verify_password(new_password, user["hashed_password"]):
            raise HTTPException(
                status_code=400,
                detail="New password must be different from your current one",
            )

        hashed = self.get_password_hash(new_password)
        supabase.table("users").update({"hashed_password": hashed}).eq(
            "id", user_id
        ).execute()

    async def get_user(self, user_id: str) -> dict:
        """Get user by ID from Supabase."""
        supabase = get_supabase_admin()

        result = supabase.table("users").select("id, email, created_at, role, is_active, full_name, gender").eq("id", user_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="User not found")

        return result.data[0]

    async def get_current_user(
        self, credentials: HTTPAuthorizationCredentials = Security(security)
    ) -> str:
        """Get the current user from JWT token."""
        token = credentials.credentials
        payload = self.decode_token(token)
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")

        # A token outlives an admin deactivation and an account deletion, so
        # the account is re-checked on every request: a deleted account gets
        # 401 (the app signs out), a deactivated one 403 with a fixed detail
        # the app recognises.
        rows = (
            get_supabase_admin().table("users").select("is_active")
            .eq("id", user_id).execute().data
        )
        if not rows:
            raise HTTPException(status_code=401, detail="Account no longer exists")
        if rows[0].get("is_active") is False:
            raise HTTPException(status_code=403, detail=ACCOUNT_DEACTIVATED)
        return user_id

    async def delete_account(self, user_id: str, password: str) -> None:
        """Self-service account deletion, confirmed with the current password.

        Runs in foreign-key order. `city_comments` holds two FKs to users —
        `user_id` (author) and `reviewed_by` (moderating admin). APPROVED
        comments stay as part of the city's public record, as the Privacy
        Policy states, but are anonymised; pending and rejected ones are
        deleted. `subscriptions` and `saved_shortlists` cascade with the user
        row. Admin accounts are not deletable from the app.
        """
        db = get_supabase_admin()
        rows = db.table("users").select("id, email, role, hashed_password").eq("id", user_id).execute().data
        if not rows:
            raise HTTPException(status_code=404, detail="User not found")
        user = rows[0]
        if not self.verify_password(password, user["hashed_password"]):
            # 400, not 401: the session is fine, only the password is wrong.
            raise HTTPException(status_code=400, detail="Incorrect password. Please try again")
        if user.get("role") == "admin":
            raise HTTPException(status_code=400, detail="Admin accounts can't be deleted from the app")

        db.table("city_comments").update({"reviewed_by": None}).eq("reviewed_by", user_id).execute()
        db.table("city_comments").update({"user_id": None}).eq("user_id", user_id).eq("status", "approved").execute()
        db.table("city_comments").delete().eq("user_id", user_id).execute()
        db.table("user_preferences").delete().eq("user_id", user_id).execute()
        # Keyed on users.id — see ai_service._claim_generation.
        db.table("ai_usage_daily").delete().eq("user_key", user_id).execute()
        db.table("users").delete().eq("id", user_id).execute()

        delete_auth_identity(user["email"])
