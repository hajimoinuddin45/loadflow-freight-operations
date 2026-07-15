from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Float,
    Text,
    Table,
)
from sqlalchemy.orm import relationship

from .database import Base


# =========================================================
# MANY-TO-MANY TABLES
# =========================================================

role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", ForeignKey("roles.id"), primary_key=True),
    Column("permission_id", ForeignKey("permissions.id"), primary_key=True),
)

user_roles = Table(
    "user_roles",
    Base.metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("role_id", ForeignKey("roles.id"), primary_key=True),
)


# =========================================================
# ORGANIZATION
# =========================================================

class Organization(Base):
    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True)
    name = Column(String, unique=True, nullable=False)
    type = Column(String, nullable=False)  # BROKER / CARRIER


# =========================================================
# PERMISSION
# =========================================================

class Permission(Base):
    __tablename__ = "permissions"

    id = Column(Integer, primary_key=True)
    code = Column(String, unique=True, nullable=False)


# =========================================================
# ROLE
# =========================================================

class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)

    organization_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=False,
    )

    permissions = relationship(
        "Permission",
        secondary=role_permissions,
    )


# =========================================================
# USER
# =========================================================

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True, nullable=False)
    hashed_password = Column(String, nullable=False)

    account_type = Column(
        String,
        nullable=False,
    )  # BROKER / CARRIER / SHIPPER

    organization_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=True,
    )

    is_org_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    roles = relationship(
        "Role",
        secondary=user_roles,
    )


# =========================================================
# CARRIER COMPLIANCE
# =========================================================

class CarrierCompliance(Base):
    __tablename__ = "carrier_compliance"

    id = Column(Integer, primary_key=True)

    carrier_org_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        unique=True,
        nullable=False,
    )

    insurance_expiry = Column(DateTime, nullable=False)
    authority_active = Column(Boolean, default=True)

    approved_equipment_types = Column(Text, default="")
    approved_commodity_types = Column(Text, default="")

    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )


# =========================================================
# LOAD
# =========================================================

class Load(Base):
    __tablename__ = "loads"

    id = Column(Integer, primary_key=True)

    reference_number = Column(
        String,
        unique=True,
        nullable=False,
    )

    origin = Column(String, nullable=False)
    destination = Column(String, nullable=False)

    equipment_type = Column(String, nullable=False)
    commodity_type = Column(String, nullable=False)

    broker_org_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=False,
    )

    carrier_org_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=True,
    )

    # Carrier response:
    # PENDING / ACCEPTED
    carrier_response = Column(
        String,
        default="PENDING",
        nullable=False,
    )

    shipper_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
    )

    current_state = Column(
        String,
        default="Posted",
        nullable=False,
    )

    # Compliance
    compliance_flag = Column(Boolean, default=False)
    compliance_reasons = Column(Text, default="")
    compliance_override = Column(Boolean, default=False)

    # Confirmed rate version
    confirmed_rate_id = Column(
        Integer,
        ForeignKey("rate_confirmations.id"),
        nullable=True,
    )

    # -----------------------------------------------------
    # PROOF OF DELIVERY
    # -----------------------------------------------------

    pod_filename = Column(
        String,
        nullable=True,
    )

    pod_original_filename = Column(
        String,
        nullable=True,
    )

    pod_content_type = Column(
        String,
        nullable=True,
    )

    pod_uploaded_at = Column(
        DateTime,
        nullable=True,
    )

    pod_uploaded_by = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True,
    )

    pod_verified_at = Column(
        DateTime,
        nullable=True,
    )

    pod_verified_by = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True,
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
    )

    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )


# =========================================================
# RATE CONFIRMATION
# =========================================================

class RateConfirmation(Base):
    __tablename__ = "rate_confirmations"

    id = Column(Integer, primary_key=True)

    load_id = Column(
        Integer,
        ForeignKey("loads.id"),
        nullable=False,
    )

    version = Column(
        Integer,
        nullable=False,
    )

    base_rate = Column(
        Float,
        nullable=False,
    )

    accessorials = Column(
        Text,
        default="{}",
    )

    created_by = Column(
        Integer,
        ForeignKey("users.id"),
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
    )

    confirmed_at = Column(
        DateTime,
        nullable=True,
    )


# =========================================================
# LOAD AUDIT
# =========================================================

class LoadAudit(Base):
    __tablename__ = "load_audits"

    id = Column(Integer, primary_key=True)

    load_id = Column(
        Integer,
        ForeignKey("loads.id"),
        nullable=False,
    )

    previous_state = Column(
        String,
        nullable=True,
    )

    new_state = Column(
        String,
        nullable=False,
    )

    actor_user_id = Column(
        Integer,
        ForeignKey("users.id"),
    )

    action = Column(
        String,
        default="STATE_TRANSITION",
    )

    timestamp = Column(
        DateTime,
        default=datetime.utcnow,
    )