"""App-wide methodology and data-source provenance.

The mobile app's Data Sources screen answers "where do these numbers come
from?" — the first question any evaluator asks. Everything here is derived
from the two modules that the canonical pipeline actually reads
(`domain_metadata.py` and `core/scoring.py`), never re-typed, so the screen
cannot drift away from the scores it describes.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

from app.core.scoring import DOMAIN_WEIGHTS
from app.services.domain_metadata import DOMAIN_METADATA

router = APIRouter()


class ApiResponse(BaseModel):
    data: dict | list
    success: bool = True
    message: Optional[str] = None


# `domain_metadata` spells two domains out in full; `core.scoring` uses the
# short column stem from `qol_scores`. Neither spelling is going to change
# without breaking something else, so bridge them here rather than renaming
# columns three days before a demo.
_METADATA_TO_WEIGHT_KEY = {
    "urban_development": "urban_dev",
    "cost_of_living": "cost_living",
}


def _weight_for(metadata_key: str) -> float:
    return DOMAIN_WEIGHTS[_METADATA_TO_WEIGHT_KEY.get(metadata_key, metadata_key)]


# Fail at import, not in front of an audience, if the two modules ever stop
# lining up.
assert all(
    _METADATA_TO_WEIGHT_KEY.get(k, k) in DOMAIN_WEIGHTS for k in DOMAIN_METADATA
), "every DOMAIN_METADATA key must map onto a DOMAIN_WEIGHTS key"


@router.get("", response_model=ApiResponse)
async def get_methodology():
    """Every domain's data source, formula, weight and academic reference."""
    try:
        domains = [
            {
                "domain": key,
                "label": meta["label"],
                "description": meta["description"],
                "weight": _weight_for(key),
                "primary_indicator": meta["primary_indicator"],
                "formula_plain": meta["formula_plain"],
                "normalization_method": meta["normalization_method"],
                "data_source": meta["data_source"],
                "international_reference": meta["international_reference"],
            }
            # Ordered heaviest-weighted first: the domains that move the index
            # most are the ones a reader should scrutinise first.
            for key, meta in sorted(
                DOMAIN_METADATA.items(), key=lambda kv: -_weight_for(kv[0])
            )
        ]
        return ApiResponse(data={"domains": domains})
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
