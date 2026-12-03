from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from typing import Optional
import io

from app.api.deps import get_current_admin
from app.services.admin_service import AdminService
from app.services.feedback_service import FeedbackService
from app.services.subscription_service import SubscriptionService

router = APIRouter()


def get_admin_service():
    return AdminService()


# ── Dashboard ────────────────────────────────────────────────────────

@router.get("/dashboard/stats")
async def dashboard_stats(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_dashboard_stats()


@router.get("/dashboard/score-distribution")
async def score_distribution(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_score_distribution()


@router.get("/dashboard/user-growth")
async def user_growth(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_user_growth()


@router.get("/dashboard/domain-averages")
async def domain_averages(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_domain_averages()


# ── User Management ─────────────────────────────────────────────────

@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None),
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.list_users(page, per_page, search or "")


@router.get("/users/{user_id}")
async def get_user(
    user_id: str,
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_user_detail(user_id)


@router.patch("/users/{user_id}")
async def update_user(
    user_id: str,
    updates: dict,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.update_user(user_id, updates, admin_id)


# ── City & Score Management ─────────────────────────────────────────

@router.get("/cities")
async def list_cities(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.list_cities()


@router.put("/cities/{city_id}")
async def update_city(
    city_id: str,
    data: dict,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.update_city(city_id, data, admin_id)


@router.put("/scores/{city_id}")
async def update_scores(
    city_id: str,
    scores: dict,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.update_scores(city_id, scores, admin_id)


# ── Barangay Management ─────────────────────────────────────────────

@router.get("/barangays")
async def list_barangays(
    city_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.list_barangays(city_id, page, per_page)


# Declared before /barangays/{barangay_id} so "summary" isn't read as an id.
@router.get("/barangays/summary")
async def barangay_city_summary(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.barangay_city_summary()


@router.get("/barangays/{barangay_id}")
async def get_barangay(
    barangay_id: str,
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_barangay_detail(barangay_id)


@router.post("/barangays")
async def create_barangay(
    data: dict,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.create_barangay(data, admin_id)


@router.put("/barangays/{barangay_id}")
async def update_barangay(
    barangay_id: str,
    data: dict,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.update_barangay(barangay_id, data, admin_id)


@router.delete("/barangays/{barangay_id}")
async def delete_barangay(
    barangay_id: str,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.delete_barangay(barangay_id, admin_id)


# ── Activity Logs ───────────────────────────────────────────────────

@router.get("/activity-logs")
async def activity_logs(
    page: int = Query(1, ge=1),
    per_page: int = Query(30, ge=1, le=100),
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    return await service.get_activity_logs(page, per_page)


# ── Export ───────────────────────────────────────────────────────────

@router.get("/export/users")
async def export_users(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    csv_content = await service.export_users_csv()
    return StreamingResponse(
        io.StringIO(csv_content),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=qolocate_users.csv"},
    )


@router.get("/export/cities")
async def export_cities(
    _: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    csv_content = await service.export_cities_csv()
    return StreamingResponse(
        io.StringIO(csv_content),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=qolocate_cities_scores.csv"},
    )


# ── Pipeline Controls ───────────────────────────────────────────────

pipeline_status = {}


@router.post("/pipeline/seed-cities")
async def seed_cities(
    background_tasks: BackgroundTasks,
    admin_id: str = Depends(get_current_admin),
):
    async def _run():
        try:
            pipeline_status["seed-cities"] = {"status": "running", "started_at": __import__("datetime").datetime.utcnow().isoformat()}
            service = AdminService()
            result = await service.run_seed_cities()
            pipeline_status["seed-cities"] = {**result, "completed_at": __import__("datetime").datetime.utcnow().isoformat()}
            service.log_activity(admin_id, "run_pipeline", "pipeline", "seed-cities")
        except Exception as e:
            pipeline_status["seed-cities"] = {"status": "failed", "error": str(e)}

    pipeline_status["seed-cities"] = {"status": "running"}
    background_tasks.add_task(_run)
    return {"message": "Seed cities started", "status": "running"}


@router.post("/pipeline/generate-embeddings")
async def generate_embeddings(
    background_tasks: BackgroundTasks,
    admin_id: str = Depends(get_current_admin),
):
    async def _run():
        try:
            pipeline_status["generate-embeddings"] = {"status": "running", "started_at": __import__("datetime").datetime.utcnow().isoformat()}
            service = AdminService()
            result = await service.run_generate_embeddings()
            pipeline_status["generate-embeddings"] = {**result, "completed_at": __import__("datetime").datetime.utcnow().isoformat()}
            service.log_activity(admin_id, "run_pipeline", "pipeline", "generate-embeddings")
        except Exception as e:
            pipeline_status["generate-embeddings"] = {"status": "failed", "error": str(e)}

    pipeline_status["generate-embeddings"] = {"status": "running"}
    background_tasks.add_task(_run)
    return {"message": "Generate embeddings started", "status": "running"}


@router.post("/pipeline/prewarm-insights")
async def prewarm_insights(
    background_tasks: BackgroundTasks,
    force: bool = Query(False, description="Clear the cache first, regenerating everything"),
    admin_id: str = Depends(get_current_admin),
):
    async def _run():
        try:
            pipeline_status["prewarm-insights"] = {"status": "running", "started_at": __import__("datetime").datetime.utcnow().isoformat()}
            service = AdminService()
            result = await service.run_prewarm_insights(force=force)
            pipeline_status["prewarm-insights"] = {**result, "completed_at": __import__("datetime").datetime.utcnow().isoformat()}
            service.log_activity(admin_id, "run_pipeline", "pipeline", "prewarm-insights")
        except Exception as e:
            pipeline_status["prewarm-insights"] = {"status": "failed", "error": str(e)}

    pipeline_status["prewarm-insights"] = {"status": "running"}
    background_tasks.add_task(_run)
    return {"message": "Pre-warm insights started", "status": "running"}


@router.post("/pipeline/seed-barangays")
async def seed_barangays(
    background_tasks: BackgroundTasks,
    admin_id: str = Depends(get_current_admin),
):
    async def _run():
        try:
            pipeline_status["seed-barangays"] = {"status": "running", "started_at": __import__("datetime").datetime.utcnow().isoformat()}
            service = AdminService()
            result = await service.run_seed_barangays()
            pipeline_status["seed-barangays"] = {**result, "completed_at": __import__("datetime").datetime.utcnow().isoformat()}
            service.log_activity(admin_id, "run_pipeline", "pipeline", "seed-barangays")
        except Exception as e:
            pipeline_status["seed-barangays"] = {"status": "failed", "error": str(e)}

    pipeline_status["seed-barangays"] = {"status": "running"}
    background_tasks.add_task(_run)
    return {"message": "Seed barangays started", "status": "running"}


@router.post("/pipeline/refresh-poi-cache")
async def refresh_poi_cache(
    background_tasks: BackgroundTasks,
    barangay_id: Optional[str] = Query(None),
    admin_id: str = Depends(get_current_admin),
):
    task_key = f"refresh-poi-cache:{barangay_id}" if barangay_id else "refresh-poi-cache"

    async def _run():
        try:
            pipeline_status[task_key] = {"status": "running", "started_at": __import__("datetime").datetime.utcnow().isoformat()}
            service = AdminService()
            result = await service.run_refresh_poi_cache(barangay_id)
            pipeline_status[task_key] = {**result, "completed_at": __import__("datetime").datetime.utcnow().isoformat()}
            service.log_activity(admin_id, "run_pipeline", "pipeline", task_key)
        except Exception as e:
            pipeline_status[task_key] = {"status": "failed", "error": str(e)}

    pipeline_status[task_key] = {"status": "running"}
    background_tasks.add_task(_run)
    return {"message": "Refresh POI cache started", "status": "running"}


@router.get("/pipeline/status")
async def get_pipeline_status(
    _: str = Depends(get_current_admin),
):
    return pipeline_status


# ── Resident Comments Moderation ─────────────────────────────────────

_feedback_service = FeedbackService()


@router.get("/comments/pending")
async def list_pending_comments(
    limit: int = 100,
    _: str = Depends(get_current_admin),
):
    rows = await _feedback_service.list_pending(limit=limit)
    return {"data": rows, "success": True}


@router.patch("/comments/{comment_id}/approve")
async def approve_comment(
    comment_id: str,
    admin_id: str = Depends(get_current_admin),
):
    row = await _feedback_service.review(comment_id, approve=True, admin_id=admin_id)
    AdminService().log_activity(admin_id, "approve_comment", "city_comments", comment_id)
    return {"data": row, "success": True}


@router.patch("/comments/{comment_id}/reject")
async def reject_comment(
    comment_id: str,
    admin_id: str = Depends(get_current_admin),
):
    row = await _feedback_service.review(comment_id, approve=False, admin_id=admin_id)
    AdminService().log_activity(admin_id, "reject_comment", "city_comments", comment_id)
    return {"data": row, "success": True}


# ── Subscriptions (System Sustainability Plan) ──────────────────────

class GrantPremiumRequest(BaseModel):
    days: int = Field(30, ge=1, le=365)


@router.get("/subscriptions")
async def list_subscriptions(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    _: str = Depends(get_current_admin),
):
    service = SubscriptionService()
    return {**service.list_subscriptions(page, per_page), "summary": service.summary()}


@router.get("/users/{user_id}/premium")
async def user_premium_status(user_id: str, _: str = Depends(get_current_admin)):
    return SubscriptionService().get_status(user_id)


@router.post("/users/{user_id}/premium")
async def grant_premium(
    user_id: str,
    body: GrantPremiumRequest,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    """Grant Premium without a payment (demos, support), logged as an admin action."""
    user = service.db.table("users").select("email").eq("id", user_id).execute().data
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    result = SubscriptionService().grant(user_id, body.days, admin_id)
    service.log_activity(admin_id, "grant_premium", "user", user_id, {"email": user[0]["email"], "days": body.days})
    return result


@router.delete("/users/{user_id}/premium")
async def revoke_premium(
    user_id: str,
    admin_id: str = Depends(get_current_admin),
    service: AdminService = Depends(get_admin_service),
):
    """End the user's active Premium pass(es) now."""
    user = service.db.table("users").select("email").eq("id", user_id).execute().data
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    ended = SubscriptionService().revoke(user_id)
    service.log_activity(admin_id, "revoke_premium", "user", user_id, {"email": user[0]["email"], "passes_ended": ended})
    return {"ended": ended}
