from pydantic import BaseModel, HttpUrl
from typing import Optional
from datetime import datetime
import uuid


class FeedCreate(BaseModel):
    name: str
    url: str
    price_multiplier: float = 1.0
    old_price_ratio: float = 1.15
    min_price: int = 100
    max_price: int = 0
    available_only: bool = True
    enrichment_enabled: bool = True
    enrichment_sources: list[str] = ["rozetka", "comfy", "brain"]
    update_interval_h: int = 3


class FeedUpdate(BaseModel):
    name: Optional[str] = None
    price_multiplier: Optional[float] = None
    old_price_ratio: Optional[float] = None
    min_price: Optional[int] = None
    max_price: Optional[int] = None
    available_only: Optional[bool] = None
    enrichment_enabled: Optional[bool] = None
    enrichment_sources: Optional[list[str]] = None
    update_interval_h: Optional[int] = None
    status: Optional[str] = None


class FeedResponse(BaseModel):
    id: str
    name: str
    url: str
    price_multiplier: float
    old_price_ratio: float
    min_price: int
    max_price: int
    available_only: bool
    enrichment_enabled: bool
    enrichment_sources: list[str]
    update_interval_h: int
    status: str
    last_run_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class OutputFeedResponse(BaseModel):
    id: str
    marketplace: str
    public_url: Optional[str] = None
    file_size_mb: float
    products_count: int
    enriched_count: int
    status: str
    updated_at: datetime

    class Config:
        from_attributes = True


class CategoryMappingItem(BaseModel):
    source_category: str
    target_category_id: int
    target_category_name: str


class CategoryMappingBulk(BaseModel):
    marketplace: str = "kasta"
    mappings: list[CategoryMappingItem]


class JobRunResponse(BaseModel):
    id: str
    status: str
    started_at: datetime
    finished_at: Optional[datetime] = None
    products_processed: int
    enriched_count: int
    error_message: Optional[str] = None

    class Config:
        from_attributes = True
