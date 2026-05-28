from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime
import uuid

from app.database import get_db
from app.models.user import User
from app.models.feed import SupplierFeed, OutputFeed, CategoryMapping, JobRun
from app.schemas.feed import (
    FeedCreate, FeedUpdate, FeedResponse, OutputFeedResponse,
    CategoryMappingBulk, JobRunResponse
)
from app.core.deps import get_current_user
from app.services.feed_runner import run_feed_update

router = APIRouter(prefix="/feeds", tags=["Feeds"])


@router.get("", response_model=list[FeedResponse])
async def list_feeds(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SupplierFeed).where(SupplierFeed.user_id == user.id))
    return result.scalars().all()


@router.post("", response_model=FeedResponse, status_code=201)
async def create_feed(
    data: FeedCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check plan limits
    result = await db.execute(select(SupplierFeed).where(SupplierFeed.user_id == user.id))
    existing = result.scalars().all()
    max_feeds = user.plan.max_feeds if user.plan else 1
    if len(existing) >= max_feeds:
        raise HTTPException(status_code=403, detail=f"Ліміт фідів для вашого плану: {max_feeds}. Оновіть план.")

    feed = SupplierFeed(user_id=user.id, **data.model_dump())
    db.add(feed)

    # Create default output feed record
    output = OutputFeed(supplier_feed_id=feed.id, marketplace="kasta")
    db.add(output)

    await db.commit()
    await db.refresh(feed)
    return feed


@router.get("/{feed_id}", response_model=FeedResponse)
async def get_feed(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await _get_feed_or_404(feed_id, user.id, db)
    return feed


@router.put("/{feed_id}", response_model=FeedResponse)
async def update_feed(
    feed_id: str,
    data: FeedUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    feed = await _get_feed_or_404(feed_id, user.id, db)
    for field, val in data.model_dump(exclude_none=True).items():
        setattr(feed, field, val)
    await db.commit()
    await db.refresh(feed)
    return feed


@router.delete("/{feed_id}", status_code=204)
async def delete_feed(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await _get_feed_or_404(feed_id, user.id, db)
    await db.delete(feed)
    await db.commit()


@router.post("/{feed_id}/run")
async def run_feed(
    feed_id: str,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    feed = await _get_feed_or_404(feed_id, user.id, db)

    # Create job record
    job = JobRun(supplier_feed_id=feed.id, status="pending")
    db.add(job)
    await db.commit()
    await db.refresh(job)

    # Launch background task
    background_tasks.add_task(run_feed_update, str(feed.id), str(job.id))

    return {"job_id": str(job.id), "message": "Генерацію запущено"}


@router.post("/{feed_id}/test")
async def test_feed_connection(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    import requests as req
    feed = await _get_feed_or_404(feed_id, user.id, db)
    try:
        resp = req.head(feed.url, timeout=10, allow_redirects=True)
        size_mb = int(resp.headers.get("content-length", 0)) / 1024 / 1024
        return {"ok": True, "status_code": resp.status_code, "size_mb": round(size_mb, 1)}
    except Exception as e:
        return {"ok": False, "error": str(e)}


@router.get("/{feed_id}/outputs", response_model=list[OutputFeedResponse])
async def get_outputs(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await _get_feed_or_404(feed_id, user.id, db)
    result = await db.execute(select(OutputFeed).where(OutputFeed.supplier_feed_id == feed.id))
    return result.scalars().all()


@router.get("/{feed_id}/jobs", response_model=list[JobRunResponse])
async def get_jobs(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await _get_feed_or_404(feed_id, user.id, db)
    result = await db.execute(
        select(JobRun)
        .where(JobRun.supplier_feed_id == feed.id)
        .order_by(JobRun.started_at.desc())
        .limit(20)
    )
    return result.scalars().all()


@router.get("/{feed_id}/mappings")
async def get_mappings(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await _get_feed_or_404(feed_id, user.id, db)
    result = await db.execute(select(CategoryMapping).where(CategoryMapping.supplier_feed_id == feed.id))
    return result.scalars().all()


@router.put("/{feed_id}/mappings")
async def save_mappings(
    feed_id: str,
    data: CategoryMappingBulk,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    feed = await _get_feed_or_404(feed_id, user.id, db)

    # Delete old mappings
    existing = await db.execute(select(CategoryMapping).where(CategoryMapping.supplier_feed_id == feed.id))
    for m in existing.scalars().all():
        await db.delete(m)

    # Insert new
    for item in data.mappings:
        m = CategoryMapping(
            supplier_feed_id=feed.id,
            target_marketplace=data.marketplace,
            **item.model_dump(),
        )
        db.add(m)

    await db.commit()
    return {"saved": len(data.mappings)}


# ── helper ──────────────────────────────────────────────────────

async def _get_feed_or_404(feed_id: str, user_id, db: AsyncSession) -> SupplierFeed:
    result = await db.execute(
        select(SupplierFeed).where(
            SupplierFeed.id == feed_id,
            SupplierFeed.user_id == user_id,
        )
    )
    feed = result.scalar_one_or_none()
    if not feed:
        raise HTTPException(status_code=404, detail="Фід не знайдено")
    return feed
