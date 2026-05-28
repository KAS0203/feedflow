import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, ForeignKey, Integer, Float, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from app.database import Base


class SupplierFeed(Base):
    __tablename__ = "supplier_feeds"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(150))
    url: Mapped[str] = mapped_column(Text)

    # Pricing
    price_multiplier: Mapped[float] = mapped_column(Float, default=1.0)
    old_price_ratio: Mapped[float] = mapped_column(Float, default=1.15)
    min_price: Mapped[int] = mapped_column(Integer, default=100)
    max_price: Mapped[int] = mapped_column(Integer, default=0)
    available_only: Mapped[bool] = mapped_column(Boolean, default=True)

    # Enrichment
    enrichment_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    enrichment_sources: Mapped[list] = mapped_column(JSON, default=["rozetka", "comfy", "brain"])

    # Schedule
    update_interval_h: Mapped[int] = mapped_column(Integer, default=3)

    # Status
    status: Mapped[str] = mapped_column(String(20), default="active")  # active|paused|error
    last_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="feeds")
    output_feeds: Mapped[list["OutputFeed"]] = relationship(back_populates="supplier_feed", cascade="all, delete-orphan")
    jobs: Mapped[list["JobRun"]] = relationship(back_populates="supplier_feed", cascade="all, delete-orphan")
    mappings: Mapped[list["CategoryMapping"]] = relationship(back_populates="supplier_feed", cascade="all, delete-orphan")


class OutputFeed(Base):
    __tablename__ = "output_feeds"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    supplier_feed_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("supplier_feeds.id"))
    marketplace: Mapped[str] = mapped_column(String(30), default="kasta")
    public_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    file_size_mb: Mapped[float] = mapped_column(Float, default=0)
    products_count: Mapped[int] = mapped_column(Integer, default=0)
    enriched_count: Mapped[int] = mapped_column(Integer, default=0)
    stats_json: Mapped[dict] = mapped_column(JSON, default={})
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending|ready|generating|error
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    supplier_feed: Mapped["SupplierFeed"] = relationship(back_populates="output_feeds")


class CategoryMapping(Base):
    __tablename__ = "category_mappings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    supplier_feed_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("supplier_feeds.id"))
    source_category: Mapped[str] = mapped_column(String(300))
    target_marketplace: Mapped[str] = mapped_column(String(30), default="kasta")
    target_category_id: Mapped[int] = mapped_column(Integer)
    target_category_name: Mapped[str] = mapped_column(String(200))

    supplier_feed: Mapped["SupplierFeed"] = relationship(back_populates="mappings")


class EnrichmentCache(Base):
    __tablename__ = "enrichment_cache"

    key: Mapped[str] = mapped_column(String(300), primary_key=True)
    vendor: Mapped[str] = mapped_column(String(150))
    article: Mapped[str] = mapped_column(String(150))
    data_json: Mapped[dict] = mapped_column(JSON, default={})
    params_count: Mapped[int] = mapped_column(Integer, default=0)
    cached_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class JobRun(Base):
    __tablename__ = "job_runs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    supplier_feed_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("supplier_feeds.id"))
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending|running|done|error
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    products_processed: Mapped[int] = mapped_column(Integer, default=0)
    enriched_count: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    stats_json: Mapped[dict] = mapped_column(JSON, default={})

    supplier_feed: Mapped["SupplierFeed"] = relationship(back_populates="jobs")
