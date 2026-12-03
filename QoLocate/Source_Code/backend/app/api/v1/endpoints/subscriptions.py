import json
import logging
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.api.deps import get_current_user, get_premium_user
from app.services.explore_access_service import ExploreAccessService
from app.services.subscription_service import (
    ShortlistService,
    SubscriptionService,
    verify_webhook_signature,
)

logger = logging.getLogger(__name__)
router = APIRouter()
subscriptions = SubscriptionService()
shortlists = ShortlistService()
explore_access = ExploreAccessService()


class ApiResponse(BaseModel):
    data: dict | list
    success: bool = True
    message: Optional[str] = None


class VerifyRequest(BaseModel):
    subscription_id: Optional[str] = None


class RedeemRequest(BaseModel):
    city_id: str


class ShortlistItem(BaseModel):
    item_type: Literal["city", "barangay"]
    item_id: str


@router.get("/me", response_model=ApiResponse)
async def my_subscription(user_id: str = Depends(get_current_user)):
    """Premium status, expiry, the limits that apply to this account, and its
    free Explore Areas access (matched city and one-time unlock)."""
    return ApiResponse(data={
        **subscriptions.get_status(user_id),
        "exploreAccess": await explore_access.get_access(user_id),
    })


@router.post("/explore-unlock", response_model=ApiResponse)
async def redeem_explore_unlock(request: RedeemRequest, user_id: str = Depends(get_current_user)):
    """Spend the account's one-time free unlock on one city's Explore Areas."""
    return ApiResponse(data=await explore_access.redeem_token(user_id, request.city_id))


@router.post("/checkout", response_model=ApiResponse)
async def start_checkout(user_id: str = Depends(get_current_user)):
    """Create a PayMongo hosted checkout for one Premium pass."""
    return ApiResponse(data=await subscriptions.create_checkout(user_id))


@router.post("/verify", response_model=ApiResponse)
async def verify_checkout(request: VerifyRequest, user_id: str = Depends(get_current_user)):
    """Called when the user returns from checkout: asks PayMongo whether it was paid."""
    return ApiResponse(data=await subscriptions.verify_checkout(user_id, request.subscription_id))


@router.post("/webhook")
async def paymongo_webhook(request: Request):
    """PayMongo webhook. Verified by signature, then re-checked against the API."""
    raw = await request.body()
    if not verify_webhook_signature(raw, request.headers.get("Paymongo-Signature")):
        raise HTTPException(status_code=401, detail="Invalid signature")
    try:
        await subscriptions.handle_webhook(json.loads(raw))
    except Exception:
        # PayMongo retries on non-2xx; log and let verify-on-return catch up.
        logger.exception("PayMongo webhook handling failed")
        raise HTTPException(status_code=500, detail="Webhook handling failed")
    return {"received": True}


@router.get("/shortlists", response_model=ApiResponse)
async def list_shortlists(user_id: str = Depends(get_current_user)):
    """Saved cities and barangays. Readable after Premium lapses; adding needs Premium."""
    return ApiResponse(data=shortlists.list(user_id))


@router.post("/shortlists", response_model=ApiResponse)
async def add_shortlist(item: ShortlistItem, user_id: str = Depends(get_premium_user)):
    shortlists.add(user_id, item.item_type, item.item_id)
    return ApiResponse(data=shortlists.list(user_id))


@router.delete("/shortlists/{item_type}/{item_id}", response_model=ApiResponse)
async def remove_shortlist(item_type: Literal["city", "barangay"], item_id: str, user_id: str = Depends(get_current_user)):
    shortlists.remove(user_id, item_type, item_id)
    return ApiResponse(data=shortlists.list(user_id))
