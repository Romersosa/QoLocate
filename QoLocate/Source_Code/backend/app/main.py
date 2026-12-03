import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

from app.api.v1.router import api_router
from app.core.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("Starting up QoLocate API...")
    yield
    # Shutdown
    print("Shutting down QoLocate API...")


app = FastAPI(
    title="QoLocate API",
    description="Quality of Life Prediction API for Metro Manila",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware — allow all origins for mobile app compatibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API router
app.include_router(api_router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "name": "QoLocate API",
        "version": "1.0.0",
        "status": "healthy",
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


# Serve admin panel static files (built from admin/ Vite project)
admin_dist = os.path.join(os.path.dirname(os.path.dirname(__file__)), "admin_dist")
if os.path.isdir(admin_dist):
    app.mount("/admin", StaticFiles(directory=admin_dist, html=True), name="admin")
