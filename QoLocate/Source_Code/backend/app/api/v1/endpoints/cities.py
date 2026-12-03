from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import List, Optional

from app.api.deps import get_optional_user
from app.services.city_service import CityService
from app.services.subscription_service import SubscriptionService
from app.services.qol_service import QoLService
from app.services.shap_service import SHAPService


router = APIRouter()
city_service = CityService()
qol_service = QoLService()
shap_service = SHAPService()


class ApiResponse(BaseModel):
    data: dict | list
    success: bool = True
    message: Optional[str] = None


@router.get("", response_model=ApiResponse)
async def get_cities(include: Optional[str] = Query(None)):
    """Get all cities, optionally with QoL data."""
    try:
        if include == "qol":
            cities = await city_service.get_cities_with_qol()
        else:
            cities = await city_service.get_cities()
        return ApiResponse(data=cities)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/rankings", response_model=ApiResponse)
async def get_rankings(domain: str = Query("overall")):
    """Get city rankings by domain."""
    try:
        rankings = await qol_service.get_rankings(domain)
        return ApiResponse(data=rankings)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/score-ranges", response_model=ApiResponse)
async def get_score_ranges():
    """Get dynamic score classification ranges derived from city data percentiles."""
    try:
        ranges = await city_service.get_score_ranges()
        return ApiResponse(data=ranges)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/compare", response_model=ApiResponse)
async def compare_cities(ids: str = Query(...), user_id: str | None = Depends(get_optional_user)):
    """Compare multiple cities (3 on Free, 6 on Premium)."""
    city_ids = ids.split(",")
    SubscriptionService().enforce_compare_limit(user_id, len(city_ids))
    try:
        comparison = await city_service.compare_cities(city_ids)
        return ApiResponse(data=comparison)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/search", response_model=ApiResponse)
async def search_cities(q: str = Query(...)):
    """Search cities by name."""
    try:
        results = await city_service.search_cities(q)
        return ApiResponse(data=results)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{city_id}", response_model=ApiResponse)
async def get_city(city_id: str, include: Optional[str] = Query(None)):
    """Get a specific city by ID."""
    try:
        if include == "qol":
            city = await city_service.get_city_with_qol(city_id)
        else:
            city = await city_service.get_city(city_id)
        return ApiResponse(data=city)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Upstream error: {e}")


@router.get("/{city_id}/qol", response_model=ApiResponse)
async def get_city_qol(city_id: str):
    """Get QoL index for a specific city."""
    try:
        qol = await qol_service.get_city_qol(city_id)
        return ApiResponse(data=qol)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Upstream error: {e}")


@router.get("/{city_id}/indicators", response_model=ApiResponse)
async def get_city_indicators(city_id: str):
    """Get all indicators for a specific city."""
    try:
        indicators = await qol_service.get_city_indicators(city_id)
        return ApiResponse(data=indicators)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Upstream error: {e}")


@router.get("/{city_id}/domains/{domain_key}", response_model=ApiResponse)
async def get_domain_detail(city_id: str, domain_key: str):
    """Get full domain detail: score, formula, data sources, methodology, and indicators."""
    try:
        detail = await qol_service.get_domain_detail(city_id, domain_key)
        return ApiResponse(data=detail)
    except ValueError as e:
        msg = str(e)
        if msg.startswith("Invalid domain"):
            raise HTTPException(status_code=400, detail=msg)
        raise HTTPException(status_code=404, detail=msg)
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Upstream error: {e}")


@router.get("/{city_id}/shap", response_model=ApiResponse)
async def get_city_shap(city_id: str):
    """
    Get SHAP values explaining each domain's contribution to the city's overall QoL score.
    Returns contributions sorted by absolute impact, with positive/negative direction.
    """
    try:
        result = await shap_service.get_city_shap(city_id)
        return ApiResponse(data=result)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Upstream error: {e}")
