"""
Premium subscriptions (System Sustainability Plan).

Premium is a prepaid pass (PREMIUM_PRICE_PHP for PREMIUM_DAYS) bought through
PayMongo's hosted checkout, or granted by an admin. A user is Premium while
any 'paid' subscription row has expires_at in the future.

A payment is activated from two directions, whichever arrives first:
  * verify-on-return — the app calls verify_checkout() when the user comes
    back from the checkout page, and
  * the PayMongo webhook — checkout_session.payment.paid.
Both end in _activate_if_paid(), which re-reads the checkout session from
PayMongo's API (the single source of truth: a webhook body is never trusted
on its own) and calls the activate_subscription() SQL function, which is
idempotent, so the two paths can race safely.

Sandbox during the study: with an sk_test_ key no real money moves.
"""
import base64
import hashlib
import hmac
import logging
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.core.supabase import get_supabase_admin

logger = logging.getLogger(__name__)

PAYMONGO_API = "https://api.paymongo.com/v1"
PAYMENT_METHODS = ["gcash", "paymaya", "card"]
# Reject webhook deliveries whose signed timestamp is older than this.
WEBHOOK_TOLERANCE_SECONDS = 5 * 60


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_ts(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _auth_header() -> Dict[str, str]:
    if not settings.PAYMONGO_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Payments are not configured")
    token = base64.b64encode(f"{settings.PAYMONGO_SECRET_KEY}:".encode()).decode()
    return {"Authorization": f"Basic {token}", "Content-Type": "application/json"}


def verify_webhook_signature(raw_body: bytes, header: Optional[str]) -> bool:
    """Check a Paymongo-Signature header (t=...,te=...,li=...).

    The signed string is "<t>.<raw body>", HMAC-SHA256 with the webhook's
    secret; `te` carries the test-mode signature and `li` the live one.
    """
    secret = settings.PAYMONGO_WEBHOOK_SECRET
    if not secret or not header:
        return False
    parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
    timestamp = parts.get("t", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > WEBHOOK_TOLERANCE_SECONDS:
        return False
    expected = hmac.new(
        secret.encode(), f"{timestamp}.".encode() + raw_body, hashlib.sha256
    ).hexdigest()
    candidates = [parts.get("te", ""), parts.get("li", "")]
    return any(c and hmac.compare_digest(expected, c) for c in candidates)


class SubscriptionService:
    def _db(self):
        return get_supabase_admin()

    # ── status ────────────────────────────────────────────────────────

    def active_expiry(self, user_id: Optional[str]) -> Optional[datetime]:
        """Latest expiry among this user's paid passes, if still in the future."""
        if not user_id:
            return None
        rows = (
            self._db()
            .table("subscriptions")
            .select("expires_at")
            .eq("user_id", user_id)
            .eq("status", "paid")
            .order("expires_at", desc=True)
            .limit(1)
            .execute()
            .data
        )
        expiry = _parse_ts(rows[0]["expires_at"]) if rows else None
        return expiry if expiry and expiry > _now() else None

    def is_premium(self, user_id: Optional[str]) -> bool:
        return self.active_expiry(user_id) is not None

    def limits_for(self, premium: bool) -> Dict[str, int]:
        return {
            "compareCities": settings.COMPARE_LIMIT_PREMIUM if premium else settings.COMPARE_LIMIT_FREE,
            "aiGenerationsPerDay": (
                settings.AI_DAILY_GENERATION_LIMIT_PREMIUM if premium else settings.AI_DAILY_GENERATION_LIMIT
            ),
        }

    def enforce_compare_limit(self, user_id: Optional[str], count: int) -> None:
        """402 when a free account compares more cities than Free allows but
        Premium would; 400 past the Premium limit too."""
        if count <= settings.COMPARE_LIMIT_FREE:
            return
        if count > settings.COMPARE_LIMIT_PREMIUM:
            raise HTTPException(
                status_code=400,
                detail=f"At most {settings.COMPARE_LIMIT_PREMIUM} cities can be compared",
            )
        if not self.is_premium(user_id):
            raise HTTPException(status_code=402, detail="premium_required")

    def get_status(self, user_id: str) -> Dict[str, Any]:
        expiry = self.active_expiry(user_id)
        premium = expiry is not None
        return {
            "isPremium": premium,
            "expiresAt": expiry.isoformat() if expiry else None,
            "pricePhp": settings.PREMIUM_PRICE_PHP,
            "days": settings.PREMIUM_DAYS,
            "limits": self.limits_for(premium),
            "freeLimits": self.limits_for(False),
            "premiumLimits": self.limits_for(True),
        }

    # ── checkout ──────────────────────────────────────────────────────

    async def create_checkout(self, user_id: str) -> Dict[str, Any]:
        """Create a pending subscription and a PayMongo checkout session for it."""
        sub = (
            self._db()
            .table("subscriptions")
            .insert({
                "user_id": user_id,
                "status": "pending",
                "source": "paymongo",
                "amount_php": settings.PREMIUM_PRICE_PHP,
            })
            .execute()
            .data[0]
        )
        body = {
            "data": {
                "attributes": {
                    "line_items": [{
                        "currency": "PHP",
                        "amount": settings.PREMIUM_PRICE_PHP * 100,  # centavos
                        "name": f"QoLocate Premium ({settings.PREMIUM_DAYS} days)",
                        "quantity": 1,
                    }],
                    "payment_method_types": PAYMENT_METHODS,
                    "description": f"QoLocate Premium pass, {settings.PREMIUM_DAYS} days",
                    "reference_number": sub["id"],
                    "success_url": settings.PAYMONGO_SUCCESS_URL,
                    "cancel_url": settings.PAYMONGO_CANCEL_URL,
                    "send_email_receipt": False,
                    "show_description": True,
                    "show_line_items": True,
                    "metadata": {"subscription_id": sub["id"], "user_id": user_id},
                }
            }
        }
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(f"{PAYMONGO_API}/checkout_sessions", headers=_auth_header(), json=body)
        if resp.status_code >= 400:
            self._db().table("subscriptions").update({"status": "failed", "updated_at": _now().isoformat()}).eq("id", sub["id"]).execute()
            logger.error("PayMongo checkout failed: %s %s", resp.status_code, resp.text)
            raise HTTPException(status_code=502, detail="Could not start the payment. Please try again.")

        session = resp.json()["data"]
        self._db().table("subscriptions").update({
            "paymongo_checkout_id": session["id"],
            "updated_at": _now().isoformat(),
        }).eq("id", sub["id"]).execute()
        return {
            "subscriptionId": sub["id"],
            "checkoutId": session["id"],
            "checkoutUrl": session["attributes"]["checkout_url"],
        }

    async def _fetch_session(self, checkout_id: str) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(f"{PAYMONGO_API}/checkout_sessions/{checkout_id}", headers=_auth_header())
        if resp.status_code >= 400:
            logger.error("PayMongo retrieve failed: %s %s", resp.status_code, resp.text)
            raise HTTPException(status_code=502, detail="Could not check the payment with PayMongo")
        return resp.json()["data"]

    @staticmethod
    def _paid_payment(session: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """The session's successful payment, if any."""
        attrs = session.get("attributes", {})
        for payment in attrs.get("payments") or []:
            if payment.get("attributes", {}).get("status") == "paid":
                return payment
        intent = attrs.get("payment_intent") or {}
        if intent.get("attributes", {}).get("status") == "succeeded":
            return {"id": None, "attributes": {}}
        return None

    async def _activate_if_paid(self, sub: Dict[str, Any]) -> Dict[str, Any]:
        if sub["status"] == "paid":
            return {"status": "paid", "expiresAt": sub["expires_at"]}
        if not sub.get("paymongo_checkout_id"):
            return {"status": sub["status"], "expiresAt": None}

        session = await self._fetch_session(sub["paymongo_checkout_id"])
        payment = self._paid_payment(session)
        if not payment:
            return {"status": "pending", "expiresAt": None}

        source = payment.get("attributes", {}).get("source") or {}
        expires_at = self._db().rpc("activate_subscription", {
            "p_subscription_id": sub["id"],
            "p_payment_id": payment.get("id"),
            "p_payment_method": source.get("type"),
            "p_days": settings.PREMIUM_DAYS,
        }).execute().data
        return {"status": "paid", "expiresAt": expires_at}

    async def verify_checkout(self, user_id: str, subscription_id: Optional[str] = None) -> Dict[str, Any]:
        """Verify-on-return: check the user's pending checkout(s) with PayMongo."""
        query = self._db().table("subscriptions").select("*").eq("user_id", user_id)
        if subscription_id:
            query = query.eq("id", subscription_id)
        else:
            query = query.eq("status", "pending").order("created_at", desc=True).limit(3)
        subs = query.execute().data
        if subscription_id and not subs:
            raise HTTPException(status_code=404, detail="Subscription not found")

        result = {"status": "pending", "expiresAt": None}
        for sub in subs:
            outcome = await self._activate_if_paid(sub)
            if outcome["status"] == "paid":
                result = outcome
                break
        return {**result, **self.get_status(user_id)}

    async def handle_webhook(self, event: Dict[str, Any]) -> None:
        """Signature-verified webhook body. Only payment events matter."""
        attrs = event.get("data", {}).get("attributes", {})
        if attrs.get("type") != "checkout_session.payment.paid":
            return
        checkout_id = (attrs.get("data") or {}).get("id")
        if not checkout_id:
            return
        rows = self._db().table("subscriptions").select("*").eq("paymongo_checkout_id", checkout_id).execute().data
        if not rows:
            logger.warning("Webhook for unknown checkout %s", checkout_id)
            return
        await self._activate_if_paid(rows[0])

    # ── admin ─────────────────────────────────────────────────────────

    def grant(self, user_id: str, days: int, admin_id: str) -> Dict[str, Any]:
        """Admin grant (demos, support): a paid row with no payment behind it."""
        sub = self._db().table("subscriptions").insert({
            "user_id": user_id,
            "status": "pending",
            "source": "admin",
            "amount_php": 0,
            "granted_by": admin_id,
        }).execute().data[0]
        expires_at = self._db().rpc("activate_subscription", {
            "p_subscription_id": sub["id"],
            "p_payment_id": None,
            "p_payment_method": "admin_grant",
            "p_days": days,
        }).execute().data
        return {"subscriptionId": sub["id"], "expiresAt": expires_at}

    def revoke(self, user_id: str) -> int:
        """End every active pass now. Returns how many were cut short."""
        now = _now().isoformat()
        rows = (
            self._db().table("subscriptions").select("id")
            .eq("user_id", user_id).eq("status", "paid").gt("expires_at", now)
            .execute().data
        )
        for row in rows:
            self._db().table("subscriptions").update({"expires_at": now, "updated_at": now}).eq("id", row["id"]).execute()
        return len(rows)

    def list_subscriptions(self, page: int = 1, per_page: int = 20) -> Dict[str, Any]:
        start = (page - 1) * per_page
        result = (
            self._db().table("subscriptions")
            .select("*, users!subscriptions_user_id_fkey(email)", count="exact")
            .order("created_at", desc=True)
            .range(start, start + per_page - 1)
            .execute()
        )
        now = _now()
        items: List[Dict[str, Any]] = []
        for row in result.data:
            expiry = _parse_ts(row.get("expires_at"))
            items.append({
                **{k: v for k, v in row.items() if k != "users"},
                "email": (row.get("users") or {}).get("email"),
                "is_active": row["status"] == "paid" and expiry is not None and expiry > now,
            })
        return {"subscriptions": items, "total": result.count or 0, "page": page, "per_page": per_page}

    def summary(self) -> Dict[str, Any]:
        """Counts for the admin page header."""
        now = _now().isoformat()
        paid = self._db().table("subscriptions").select("user_id, amount_php, source, expires_at").eq("status", "paid").execute().data
        active_users = {r["user_id"] for r in paid if r["expires_at"] and r["expires_at"] > now}
        return {
            "activePremiumUsers": len(active_users),
            "paidPasses": sum(1 for r in paid if r["source"] == "paymongo"),
            "adminGrants": sum(1 for r in paid if r["source"] == "admin"),
            "revenuePhp": sum(r["amount_php"] or 0 for r in paid if r["source"] == "paymongo"),
        }


class ShortlistService:
    """Saved cities and barangays (Premium)."""

    def _db(self):
        return get_supabase_admin()

    def list(self, user_id: str) -> Dict[str, Any]:
        rows = (
            self._db().table("saved_shortlists").select("item_type, item_id, created_at")
            .eq("user_id", user_id).order("created_at", desc=True).execute().data
        )
        city_ids = [r["item_id"] for r in rows if r["item_type"] == "city"]
        barangay_ids = [r["item_id"] for r in rows if r["item_type"] == "barangay"]
        cities = {
            c["id"]: c for c in (
                self._db().table("cities").select("id, name").in_("id", city_ids).execute().data if city_ids else []
            )
        }
        barangays = {
            b["id"]: b for b in (
                self._db().table("barangays").select("id, name, city_id, cities(name)").in_("id", barangay_ids).execute().data
                if barangay_ids else []
            )
        }
        items = []
        for r in rows:
            if r["item_type"] == "city" and r["item_id"] in cities:
                items.append({"type": "city", "id": r["item_id"], "name": cities[r["item_id"]]["name"],
                              "cityId": r["item_id"], "savedAt": r["created_at"]})
            elif r["item_type"] == "barangay" and r["item_id"] in barangays:
                b = barangays[r["item_id"]]
                items.append({"type": "barangay", "id": r["item_id"], "name": b["name"], "cityId": b["city_id"],
                              "cityName": (b.get("cities") or {}).get("name"), "savedAt": r["created_at"]})
        return {"items": items}

    def add(self, user_id: str, item_type: str, item_id: str) -> None:
        table = "cities" if item_type == "city" else "barangays"
        if not self._db().table(table).select("id").eq("id", item_id).execute().data:
            raise HTTPException(status_code=404, detail=f"{item_type.capitalize()} not found")
        self._db().table("saved_shortlists").upsert(
            {"user_id": user_id, "item_type": item_type, "item_id": item_id},
            on_conflict="user_id,item_type,item_id",
        ).execute()

    def remove(self, user_id: str, item_type: str, item_id: str) -> None:
        (
            self._db().table("saved_shortlists").delete()
            .eq("user_id", user_id).eq("item_type", item_type).eq("item_id", item_id).execute()
        )
