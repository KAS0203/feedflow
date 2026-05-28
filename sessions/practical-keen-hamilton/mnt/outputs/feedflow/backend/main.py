from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.config import settings
from app.database import engine, Base
from app.routers import auth, feeds, stats


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Insert default plans if not exist
    await _seed_plans()
    yield


async def _seed_plans():
    from app.database import AsyncSessionLocal
    from app.models.user import Plan
    from sqlalchemy import select

    plans_data = [
        {"id": 1, "name": "free",       "price_uah": 0,    "max_products": 500,    "max_feeds": 1,  "enrichment_enabled": False, "update_interval_h": 0},
        {"id": 2, "name": "basic",      "price_uah": 299,  "max_products": 5000,   "max_feeds": 3,  "enrichment_enabled": True,  "update_interval_h": 6},
        {"id": 3, "name": "pro",        "price_uah": 599,  "max_products": 50000,  "max_feeds": 10, "enrichment_enabled": True,  "update_interval_h": 3},
        {"id": 4, "name": "enterprise", "price_uah": 1499, "max_products": 999999, "max_feeds": 99, "enrichment_enabled": True,  "update_interval_h": 1},
    ]

    async with AsyncSessionLocal() as db:
        for pd in plans_data:
            exists = await db.execute(select(Plan).where(Plan.id == pd["id"]))
            if not exists.scalar_one_or_none():
                db.add(Plan(**pd))
        await db.commit()


app = FastAPI(
    title="FeedFlow API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "https://feedflow.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(feeds.router)
app.include_router(stats.router)


@app.get("/health")
async def health():
    return {"status": "ok", "version": "1.0.0"}
