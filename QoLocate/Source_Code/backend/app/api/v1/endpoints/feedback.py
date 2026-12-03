from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from app.services.feedback_service import FeedbackService, MIN_LEN, MAX_LEN
from app.services.auth_service import AuthService, _is_missing_column_error
from app.core.supabase import get_supabase_admin


router = APIRouter()
service = FeedbackService()
auth_service = AuthService()


class SubmitCommentRequest(BaseModel):
    city_id: str
    comment: str = Field(min_length=MIN_LEN, max_length=MAX_LEN)


class ApiResponse(BaseModel):
    data: dict | list
    success: bool = True
    message: Optional[str] = None


def _is_restricted(user_id: str) -> bool:
    """Admin-set restriction: the account may use the app but not post."""
    try:
        rows = get_supabase_admin().table("users").select("is_restricted").eq("id", user_id).execute().data
    except Exception as e:
        if _is_missing_column_error(e):
            return False  # migration 007 not applied yet
        raise
    return bool(rows and rows[0].get("is_restricted"))


@router.post("/comments", response_model=ApiResponse)
async def submit_comment(
    request: SubmitCommentRequest,
    user_id: str = Depends(auth_service.get_current_user),
):
    if _is_restricted(user_id):
        raise HTTPException(
            status_code=403,
            detail="Your account has been restricted from posting comments. Please contact the QoLocate team.",
        )
    try:
        row = await service.submit_comment(
            user_id=user_id,
            city_id=request.city_id,
            comment=request.comment,
        )
        return ApiResponse(data=row, message="Comment submitted — awaiting review")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/comments/mine/{city_id}", response_model=ApiResponse)
async def list_my_comments(
    city_id: str,
    user_id: str = Depends(auth_service.get_current_user),
):
    rows = await service.list_user_comments(user_id, city_id)
    return ApiResponse(data=rows)
