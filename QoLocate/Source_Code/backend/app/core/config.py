from pydantic_settings import BaseSettings
from typing import List
import os


class Settings(BaseSettings):
    # API
    API_V1_PREFIX: str = "/api/v1"
    PROJECT_NAME: str = "QoLocate"
    DEBUG: bool = True

    # Security
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    ALGORITHM: str = "HS256"

    # Supabase
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    SUPABASE_SERVICE_KEY: str = ""

    # Database
    DATABASE_URL: str = ""

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # AI Models
    # Hugging Face Inference Providers (OpenAI-compatible router) — serves the
    # original meta-llama/Llama-3.1-8B-Instruct model. Replaced Groq (Sep 2026)
    # after Groq deprecated all general-purpose Llama chat models on this account.
    HF_TOKEN: str = ""
    # The ":provider" suffix pins which backend serves the model. Left
    # unpinned, the router auto-selects, and it was picking deepinfra at
    # ~11 tok/s (≈20s per insight). Benchmarked Sep 2026, same model, 3 runs:
    #   nscale    ~120 tok/s   ~1.9s      deepinfra  ~11 tok/s  ~22.3s
    #   novita    ~103 tok/s   ~2.6s      auto       ~12 tok/s  ~19.5s
    # Still the original meta-llama/Llama-3.1-8B-Instruct — only the host
    # differs, so the manuscript's model citation is unaffected.
    HF_MODEL: str = "meta-llama/Llama-3.1-8B-Instruct:nscale"
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    # Per-account cap on real model calls per day (UTC), by subscription tier
    # (System Sustainability Plan: Free 10, Premium 25). Cache hits are free
    # and never counted, and the admin pre-warm is exempt — so a warmed app
    # serves insights all day without consuming any. 0 disables the limit.
    # The evaluated build (APK v15) ran with a single limit of 20.
    AI_DAILY_GENERATION_LIMIT: int = 10
    AI_DAILY_GENERATION_LIMIT_PREMIUM: int = 25

    # Google Places (Explore Areas: nearby POIs)
    GOOGLE_PLACES_API_KEY: str = ""
    # Hard ceiling on metered Places requests per POI refresh run (6 per
    # barangay). Nearby Search Pro is free for 5,000 calls/month, so one run
    # can never leave the free tier on its own.
    PLACES_MAX_REQUESTS_PER_RUN: int = 3000

    # PayMongo (Premium subscription checkout). Sandbox only: an sk_test_ key
    # moves no real money. Never commit a key; set it in .env / Render.
    PAYMONGO_SECRET_KEY: str = ""
    # whsk_ secret of the webhook registered in the PayMongo dashboard; used to
    # verify the Paymongo-Signature header. Empty = webhook rejects everything
    # (the app's verify-on-return still activates payments).
    PAYMONGO_WEBHOOK_SECRET: str = ""
    # Where PayMongo's hosted checkout sends the user afterwards. The app
    # verifies the payment itself when the user returns, so these pages only
    # need to say "go back to QoLocate".
    PAYMONGO_SUCCESS_URL: str = "https://qolocate.vercel.app/payment/success"
    PAYMONGO_CANCEL_URL: str = "https://qolocate.vercel.app/payment/cancelled"

    # Premium pass (System Sustainability Plan)
    PREMIUM_PRICE_PHP: int = 99
    PREMIUM_DAYS: int = 30
    # Cities per comparison, by tier. The evaluated build allowed 5 for everyone.
    COMPARE_LIMIT_FREE: int = 3
    COMPARE_LIMIT_PREMIUM: int = 6

    # CORS — allow all origins (mobile app has dynamic IP)
    CORS_ORIGINS: List[str] = ["*"]

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
