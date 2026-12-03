from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Optional

from app.services.user_service import UserService
from app.services.auth_service import AuthService


router = APIRouter()
user_service = UserService()
auth_service = AuthService()


class UserPreferences(BaseModel):
    # Must default to None, not []. The Profile screen sends only the field it
    # changed, and `update_preferences` strips None to protect the fields it
    # didn't send — an empty-list default is not None, so it would survive that
    # filter and wipe the user's starred domains every time they edited their
    # income. An explicitly-sent [] still writes through.
    selected_domains: Optional[List[str]] = None
    household_size: Optional[int] = None
    monthly_income: Optional[float] = None
    workplace_city: Optional[str] = None
    commute_tolerance: Optional[str] = None
    school_age_children: Optional[int] = None
    relationship_status: Optional[str] = None
    housing_status: Optional[str] = None
    home_city: Optional[str] = None
    monthly_amortization: Optional[float] = None
    onboarding_completed: Optional[bool] = None


class ApiResponse(BaseModel):
    data: dict
    success: bool = True
    message: Optional[str] = None


@router.get("/preferences", response_model=ApiResponse)
async def get_preferences(user_id: str = Depends(auth_service.get_current_user)):
    """Get user preferences."""
    try:
        preferences = await user_service.get_preferences(user_id)
        return ApiResponse(data=preferences)
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.put("/preferences", response_model=ApiResponse)
async def update_preferences(
    preferences: UserPreferences,
    user_id: str = Depends(auth_service.get_current_user),
):
    """Update user preferences."""
    try:
        updated = await user_service.update_preferences(user_id, preferences.dict())
        return ApiResponse(data=updated)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
