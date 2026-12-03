from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Optional

from app.api.deps import get_optional_user
from app.services.ai_service import AIService, AIQuotaExceeded, _current_user_key
from app.services.subscription_service import SubscriptionService


router = APIRouter()
ai_service = AIService()


class ExplainRequest(BaseModel):
    city_id: str


class DomainExplainRequest(BaseModel):
    city_id: str
    domain: str


class CompareRequest(BaseModel):
    city_ids: List[str]


class DomainCompareRequest(BaseModel):
    city_ids: List[str]
    domain: str


class RecommendRequest(BaseModel):
    selected_domains: List[str]
    household_size: Optional[int] = None
    monthly_income: Optional[float] = None
    workplace_city: Optional[str] = None
    commute_tolerance: Optional[str] = None
    school_age_children: Optional[int] = None
    relationship_status: Optional[str] = None
    housing_status: Optional[str] = None
    home_city: Optional[str] = None
    monthly_amortization: Optional[float] = None


class ProfileCompareRequest(BaseModel):
    city_ids: List[str]
    selected_domains: List[str]
    household_size: Optional[int] = None
    monthly_income: Optional[float] = None
    workplace_city: Optional[str] = None
    commute_tolerance: Optional[str] = None
    school_age_children: Optional[int] = None
    relationship_status: Optional[str] = None


class ApiResponse(BaseModel):
    data: dict | list
    success: bool = True
    message: Optional[str] = None


@router.post("/explain", response_model=ApiResponse)
async def explain_city(request: ExplainRequest, user_id: str | None = Depends(get_optional_user)):
    """Generate AI explanation for a city's QoL scores."""
    _current_user_key.set(user_id)
    try:
        insight = await ai_service.generate_city_insight(request.city_id)
        return ApiResponse(data=insight)
    except AIQuotaExceeded as e:
        raise HTTPException(status_code=429, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/domain-explain", response_model=ApiResponse)
async def explain_domain(request: DomainExplainRequest, user_id: str | None = Depends(get_optional_user)):
    """Generate AI explanation for a specific domain of a city's QoL score."""
    _current_user_key.set(user_id)
    try:
        insight = await ai_service.generate_domain_insight(request.city_id, request.domain)
        return ApiResponse(data=insight)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except AIQuotaExceeded as e:
        raise HTTPException(status_code=429, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/domain-compare", response_model=ApiResponse)
async def domain_compare_insights(request: DomainCompareRequest, user_id: str | None = Depends(get_optional_user)):
    """Generate AI comparison insight for a specific domain across multiple cities."""
    SubscriptionService().enforce_compare_limit(user_id, len(request.city_ids))
    _current_user_key.set(user_id)
    try:
        insight = await ai_service.generate_domain_comparison_insight(
            request.city_ids, request.domain
        )
        return ApiResponse(data=insight)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except AIQuotaExceeded as e:
        raise HTTPException(status_code=429, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/compare", response_model=ApiResponse)
async def compare_insights(request: CompareRequest, user_id: str | None = Depends(get_optional_user)):
    """Generate AI comparison insight for multiple cities."""
    SubscriptionService().enforce_compare_limit(user_id, len(request.city_ids))
    _current_user_key.set(user_id)
    try:
        insight = await ai_service.generate_comparison_insight(request.city_ids)
        return ApiResponse(data=insight)
    except AIQuotaExceeded as e:
        raise HTTPException(status_code=429, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/profile-compare", response_model=ApiResponse)
async def profile_compare_insights(request: ProfileCompareRequest, user_id: str | None = Depends(get_optional_user)):
    """Generate profile-aware AI comparison for recommended cities."""
    _current_user_key.set(user_id)
    try:
        insight = await ai_service.generate_profile_comparison_insight(
            city_ids=request.city_ids,
            selected_domains=request.selected_domains,
            household_size=request.household_size,
            monthly_income=request.monthly_income,
            workplace_city=request.workplace_city,
            commute_tolerance=request.commute_tolerance,
            school_age_children=request.school_age_children,
            relationship_status=request.relationship_status,
        )
        return ApiResponse(data=insight)
    except AIQuotaExceeded as e:
        raise HTTPException(status_code=429, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/recommend", response_model=ApiResponse)
async def get_recommendations(request: RecommendRequest, user_id: str | None = Depends(get_optional_user)):
    """Get AI-powered city recommendations based on preferences."""
    _current_user_key.set(user_id)
    try:
        recommendations = await ai_service.get_recommendations(
            selected_domains=request.selected_domains,
            household_size=request.household_size,
            monthly_income=request.monthly_income,
            workplace_city=request.workplace_city,
            commute_tolerance=request.commute_tolerance,
            school_age_children=request.school_age_children,
            relationship_status=request.relationship_status,
            housing_status=request.housing_status,
            home_city=request.home_city,
            monthly_amortization=request.monthly_amortization,
        )
        return ApiResponse(data=recommendations)
    except AIQuotaExceeded as e:
        raise HTTPException(status_code=429, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/similar/{city_id}", response_model=ApiResponse)
async def get_similar_cities(city_id: str, limit: int = 5):
    """Get cities similar to the specified city using embeddings (no LLM call)."""
    try:
        similar = await ai_service.get_similar_cities(city_id, limit)
        return ApiResponse(data=similar)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
