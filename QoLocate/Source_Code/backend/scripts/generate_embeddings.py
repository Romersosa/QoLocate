"""
Seed script: generates all-MiniLM-L6-v2 embeddings for all cities and stores them in Supabase.
Run from the backend directory with the venv active:
    python scripts/generate_embeddings.py
"""
import sys
import os
import asyncio

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.ai_service import AIService


async def main():
    print("Generating city embeddings using all-MiniLM-L6-v2...")
    print("(First run will download the model ~80MB — please wait)")
    service = AIService()
    count = await service.generate_city_embeddings()
    print(f"Done. Generated and stored embeddings for {count} cities.")


if __name__ == "__main__":
    asyncio.run(main())
