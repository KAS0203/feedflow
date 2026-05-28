import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Plan(Base):
    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    price_uah: Mapped[int] = mapped_column(Integer, default=0)
    max_products: Mapped[int] = mapped_column(Integer, default=500)
    max_feeds: Mapped[int] = mapped_column(Integer, default=1)
    enrichment_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    update_interval_h: Mapped[int] = mapped_column(Integer, default=0)  # 0 = manual

    users: Mapped[list["User"]] = relationship(back_populates="plan")


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    name: Mapped[str] = mapped_column(String(100), default="")
    plan_id: Mapped[int] = mapped_column(Integer, ForeignKey("plans.id"), default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    last_login: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    plan: Mapped["Plan"] = relationship(back_populates="users")
    feeds: Mapped[list["SupplierFeed"]] = relationship(back_populates="user", cascade="all, delete-orphan")
