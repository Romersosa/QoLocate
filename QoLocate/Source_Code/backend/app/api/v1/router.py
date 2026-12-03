# Router registration for QoLocate API v1.
from fastapi import APIRouter

from app.api.v1.endpoints import auth, users, cities, barangays, insights, admin, feedback, methodology, subscriptions

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(cities.router, prefix="/cities", tags=["Cities"])
api_router.include_router(barangays.router, prefix="/barangays", tags=["Barangays"])
api_router.include_router(insights.router, prefix="/insights", tags=["AI Insights"])
api_router.include_router(feedback.router, prefix="/feedback", tags=["Feedback"])
api_router.include_router(methodology.router, prefix="/methodology", tags=["Methodology"])
api_router.include_router(subscriptions.router, prefix="/subscriptions", tags=["Subscriptions"])
api_router.include_router(admin.router, prefix="/admin", tags=["Admin"])
