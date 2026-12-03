import shap
import numpy as np
from typing import Dict, Any

from app.core.supabase import get_supabase_admin
from app.core.scoring import DOMAIN_COLUMNS, DOMAIN_ORDER, DOMAIN_WEIGHTS as _WEIGHTS

# Order matters: the feature vector, the background matrix and the weight
# vector are all indexed positionally, so all three come from DOMAIN_ORDER.
DOMAIN_KEYS = list(DOMAIN_COLUMNS)

DOMAIN_WEIGHTS = np.array([_WEIGHTS[d] for d in DOMAIN_ORDER])

DOMAIN_LABELS = {
    "housing_score":     "Housing & Living",
    "income_score":      "Income & Employment",
    "health_score":      "Health & Healthcare",
    "urban_dev_score":   "Urban Development",
    "education_score":   "Education",
    "environment_score": "Environment",
    "cost_living_score": "Cost of Living",
}


class _LinearModel:
    """Minimal sklearn-compatible linear model wrapping our weighted-sum formula."""
    def __init__(self):
        self.coef_ = DOMAIN_WEIGHTS
        self.intercept_ = 0.0


class SHAPService:
    def _db(self):
        return get_supabase_admin()

    async def get_city_shap(self, city_id: str) -> Dict[str, Any]:
        """
        Compute SHAP values for a city's QoL score.

        The QoL model is a linear weighted sum of 7 domain scores.
        SHAP LinearExplainer gives the exact contribution of each domain
        relative to the Metro Manila average (the background distribution).
        """
        result = self._db().table("qol_scores").select(
            "city_id, housing_score, income_score, health_score, "
            "urban_dev_score, education_score, environment_score, cost_living_score"
        ).execute()

        if not result.data:
            raise ValueError("No QoL data available")

        rows = result.data

        # Background = all cities (Metro Manila distribution)
        background = np.array([[float(r[k]) for k in DOMAIN_KEYS] for r in rows])

        city_row = next((r for r in rows if r["city_id"] == city_id), None)
        if not city_row:
            raise ValueError(f"No QoL data for city {city_id}")

        city_data = np.array([[float(city_row[k]) for k in DOMAIN_KEYS]])

        model = _LinearModel()
        explainer = shap.LinearExplainer(model, background)
        shap_values = explainer.shap_values(city_data)[0]

        baseline = float(np.mean(background @ DOMAIN_WEIGHTS))
        overall = float(city_data[0] @ DOMAIN_WEIGHTS)

        contributions = [
            {
                "domain": key.replace("_score", ""),
                "label": DOMAIN_LABELS[key],
                "domain_score": round(float(city_data[0][i]), 1),
                "shap_value": round(float(shap_values[i]), 2),
                "direction": "positive" if shap_values[i] >= 0 else "negative",
            }
            for i, key in enumerate(DOMAIN_KEYS)
        ]

        # Sort by absolute contribution descending
        contributions.sort(key=lambda x: abs(x["shap_value"]), reverse=True)

        return {
            "city_id": city_id,
            "overall_score": round(overall, 1),
            "baseline_score": round(baseline, 1),
            "contributions": contributions,
        }
