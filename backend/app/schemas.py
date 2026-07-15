from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class LoginRequest(BaseModel):
    email: str
    password: str

class LoadCreate(BaseModel):
    reference_number: str
    origin: str
    destination: str
    equipment_type: str
    commodity_type: str
    shipper_id: int

class AssignCarrier(BaseModel):
    carrier_org_id: int

class TransitionRequest(BaseModel):
    new_state: str

class RateCreate(BaseModel):
    base_rate: float
    accessorials: str = "{}"

class ComplianceUpdate(BaseModel):
    insurance_expiry: datetime
    authority_active: bool
    approved_equipment_types: str
    approved_commodity_types: str

class RoleCreate(BaseModel):
    name: str
    permissions: List[str]

class StaffCreate(BaseModel):
    email: str
    password: str
    role_ids: List[int] = []
