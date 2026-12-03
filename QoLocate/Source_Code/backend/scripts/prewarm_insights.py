"""
Pre-warm the AI insight cache so the app never generates on a user's tap.

Walks every city and generates its overall insight plus one insight per QoL
domain, writing each into `ai_insight_cache` (see sql/002_create_ai_insight_cache.sql).
Already-cached prompts are served from the cache and cost nothing, so rerunning
this is cheap — only what actually changed is regenerated.

Run after any pipeline that moves scores (seed_cities, process_indicators,
fetch_real_data) or after approving resident comments.

Run from the backend directory with the venv active:
    python scripts/prewarm_insights.py
    python scripts/prewarm_insights.py --cities-only --concurrency 6
    python scripts/prewarm_insights.py --force        # discard cache first
"""
import sys
import os
import argparse
import asyncio
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.supabase import get_supabase_admin
from app.services.ai_service import (
    AIService,
    _CACHE_TABLE,
    _UNAVAILABLE_NOTICE,
    _bypass_daily_limit,
)
from app.services.domain_metadata import DOMAIN_METADATA


async def prewarm(cities_only: bool = False, concurrency: int = 4, force: bool = False) -> dict:
    """Generate and cache every city + domain insight. Returns a summary dict."""
    # Filling the cache is a deliberate admin action, not user traffic — it
    # must not be charged against anyone's daily allowance, or warming 136
    # insights would be impossible under a 10/day cap.
    _bypass_daily_limit.set(True)

    if force:
        # `neq` on the primary key matches every row; supabase-py refuses an
        # unfiltered delete.
        get_supabase_admin().table(_CACHE_TABLE).delete().neq("prompt_hash", "").execute()

    service = AIService()
    cities = await service.city_service.get_cities_with_qol()
    scored = [c for c in cities if c.get("qolIndex")]

    # (label, coroutine factory) — built lazily so the semaphore controls how
    # many LLM calls are in flight, not how many coroutines exist.
    jobs = []
    for city in scored:
        jobs.append((city["name"], lambda c=city: service.generate_city_insight(c["id"])))
        if not cities_only:
            for domain in DOMAIN_METADATA:
                jobs.append((
                    f"{city['name']} / {domain}",
                    lambda c=city, d=domain: service.generate_domain_insight(c["id"], d),
                ))

    semaphore = asyncio.Semaphore(concurrency)
    done = {"ok": 0, "failed": 0}
    total = len(jobs)

    async def run(index: int, label: str, factory):
        async with semaphore:
            try:
                result = await factory()
                # The service degrades a failed generation to a notice rather
                # than raising, and that notice is deliberately never cached —
                # so it is a miss, not a warmed entry. Counting it as success
                # would report a full cache that does not exist.
                if (result or {}).get("content") == _UNAVAILABLE_NOTICE:
                    done["failed"] += 1
                    status = "FAILED — model unavailable (not cached)"
                else:
                    done["ok"] += 1
                    status = "ok"
            except Exception as e:
                done["failed"] += 1
                status = f"FAILED — {e}"
            print(f"  [{index}/{total}] {label}: {status}", flush=True)

    started = time.monotonic()
    print(f"Pre-warming {total} insights across {len(scored)} cities "
          f"(concurrency {concurrency})...", flush=True)
    await asyncio.gather(*(
        run(i, label, factory) for i, (label, factory) in enumerate(jobs, start=1)
    ))
    elapsed = time.monotonic() - started

    return {
        "cities": len(scored),
        "total": total,
        "cached": done["ok"],
        "failed": done["failed"],
        "seconds": round(elapsed, 1),
    }


async def main():
    parser = argparse.ArgumentParser(description="Pre-warm the AI insight cache.")
    parser.add_argument("--cities-only", action="store_true",
                        help="Skip the 7 per-domain insights for each city.")
    parser.add_argument("--concurrency", type=int, default=4,
                        help="How many insights to generate at once (default 4).")
    parser.add_argument("--force", action="store_true",
                        help="Clear the cache first, regenerating everything.")
    args = parser.parse_args()

    result = await prewarm(
        cities_only=args.cities_only,
        concurrency=args.concurrency,
        force=args.force,
    )
    print(f"\nDone in {result['seconds']}s — cached {result['cached']}/{result['total']}, "
          f"{result['failed']} failed.")


if __name__ == "__main__":
    asyncio.run(main())
