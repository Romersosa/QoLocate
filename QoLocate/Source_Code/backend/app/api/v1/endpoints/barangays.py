from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import Optional

from app.api.deps import get_current_user
from app.services.barangay_service import BarangayService
from app.services.explore_access_service import ExploreAccessService

router = APIRouter()
barangay_service = BarangayService()
explore_access = ExploreAccessService()


class ApiResponse(BaseModel):
    data: dict | list
    success: bool = True
    message: Optional[str] = None


# Explore Areas is a Premium feature (System Sustainability Plan), free only
# for the user's matched city and the city their one-time unlock was spent on
# (see explore_access_service). Every barangay endpoint answers 402 otherwise.


@router.get("", response_model=ApiResponse)
async def get_barangays(city_id: str = Query(...), user_id: str = Depends(get_current_user)):
    """List barangays for a city."""
    await explore_access.require_access(user_id, city_id)
    try:
        barangays = await barangay_service.get_barangays_by_city(city_id)
        return ApiResponse(data=barangays)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{barangay_id}", response_model=ApiResponse)
async def get_barangay(barangay_id: str, user_id: str = Depends(get_current_user)):
    """Get a specific barangay: name, coordinates and population."""
    await explore_access.require_access(user_id, explore_access.city_of_barangay(barangay_id))
    try:
        barangay = await barangay_service.get_barangay(barangay_id)
        return ApiResponse(data=barangay)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Upstream error: {e}")


@router.get("/{barangay_id}/pois", response_model=ApiResponse)
async def get_barangay_pois(
    barangay_id: str, domains: Optional[str] = Query(None), user_id: str = Depends(get_current_user)
):
    """Nearby POIs grouped by QoL domain, filtered to the given comma-separated domain keys."""
    await explore_access.require_access(user_id, explore_access.city_of_barangay(barangay_id))
    try:
        domain_keys = domains.split(",") if domains else None
        pois = await barangay_service.get_pois_for_domains(barangay_id, domain_keys)
        return ApiResponse(data=pois)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
