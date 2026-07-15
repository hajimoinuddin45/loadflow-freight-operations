from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


# =========================================================
# AUTH
# =========================================================

class LoginRequest(BaseModel):
    email: str
    password: str


# =========================================================
# LOAD
# =========================================================

class LoadCreate(BaseModel):
    reference_number: str
    origin: str
    destination: str
    equipment_type: str
    commodity_type: str
    shipper_id: int


class LoadUpdate(BaseModel):
    origin: Optional[str] = None
    destination: Optional[str] = None
    equipment_type: Optional[str] = None
    commodity_type: Optional[str] = None
    shipper_id: Optional[int] = None


class AssignCarrier(BaseModel):
    carrier_org_id: int


class TransitionRequest(BaseModel):
    new_state: str


# =========================================================
# RATE
# =========================================================

class RateCreate(BaseModel):
    base_rate: float = Field(gt=0)
    accessorials: str = "{}"


# =========================================================
# COMPLIANCE
# =========================================================

class ComplianceUpdate(BaseModel):
    insurance_expiry: datetime
    authority_active: bool
    approved_equipment_types: str
    approved_commodity_types: str


# =========================================================
# RBAC
# =========================================================

class RoleCreate(BaseModel):
    name: str
    permissions: List[str]


class StaffCreate(BaseModel):
    email: str
    password: str
    role_ids: List[int] = Field(default_factory=list)