from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models.user import User
from app.models.feed import SupplierFeed, OutputFeed, JobRun
from app.core.deps import get_current_user

router = APIRouter(prefix="/stats", tags=["Stats"])


@router.get("/summary")
async def summary(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    # Feeds count
    feeds_result = await db.execute(select(func.count()).where(SupplierFeed.user_id == user.id))
    feeds_count = feeds_result.scalar() or 0

    # Total products & enriched
    outputs_result = await db.execute(
        select(func.sum(OutputFeed.products_count), func.sum(OutputFeed.enriched_count))
        .join(SupplierFeed)
        .where(SupplierFeed.user_id == user.id)
    )
    row = outputs_result.one()
    total_products = int(row[0] or 0)
    enriched = int(row[1] or 0)

    # Last job
    last_job_result = await db.execute(
        select(JobRun)
        .join(SupplierFeed)
        .where(SupplierFeed.user_id == user.id)
        .order_by(JobRun.started_at.desc())
        .limit(1)
    )
    last_job = last_job_result.scalar_one_or_none()

    return {
        "feeds_count": feeds_count,
        "total_products": total_products,
        "enriched_count": enriched,
        "enrichment_pct": round(enriched / total_products * 100) if total_products else 0,
        "last_run": last_job.started_at.isoformat() if last_job else None,
        "plan": user.plan.name if user.plan else "free",
        "plan_max_products": user.plan.max_products if user.plan else 500,
    }
