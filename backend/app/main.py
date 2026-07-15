from datetime import datetime
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func
from .database import Base, engine, get_db, SessionLocal
from .models import *
from .schemas import *
from .auth import *
from .rbac import require_permission

app = FastAPI(title="LoadFlow API")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
Base.metadata.create_all(engine)

STATES = ["Posted","Carrier Assigned","Rate Confirmed","Dispatched","In Transit",
          "Delivered","POD Verified","Invoiced/Closed"]
NEXT = dict(zip(STATES, STATES[1:]))
PERMISSIONS = ["load.create","load.assign_carrier","load.override_compliance_flag",
               "rate.confirm","load.update_status","staff.manage","pod.upload"]

def scoped_load(db, user, load_id):
    q = db.query(Load).filter(Load.id == load_id)
    if user.account_type == "BROKER": q = q.filter(Load.broker_org_id == user.organization_id)
    elif user.account_type == "CARRIER": q = q.filter(Load.carrier_org_id == user.organization_id)
    else: q = q.filter(Load.shipper_id == user.id)
    obj = q.first()
    if not obj: raise HTTPException(404, "Load not found")
    return obj

def compliance_check(db, load):
    c = db.query(CarrierCompliance).filter_by(carrier_org_id=load.carrier_org_id).first()
    reasons = []
    if not c: reasons.append("Missing compliance record")
    else:
        if c.insurance_expiry < datetime.utcnow(): reasons.append("Insurance expired")
        if not c.authority_active: reasons.append("Authority inactive")
        if load.equipment_type not in [x.strip() for x in c.approved_equipment_types.split(",")]:
            reasons.append("Unauthorized equipment")
        if load.commodity_type not in [x.strip() for x in c.approved_commodity_types.split(",")]:
            reasons.append("Unauthorized commodity")
    load.compliance_flag = bool(reasons)
    load.compliance_reasons = "; ".join(reasons)

@app.post("/auth/login")
def login(data: LoginRequest, db: Session=Depends(get_db)):
    u=db.query(User).filter_by(email=data.email).first()
    if not u or not verify_password(data.password,u.hashed_password): raise HTTPException(401,"Invalid credentials")
    return {"access_token":create_token(u),"token_type":"bearer","account_type":u.account_type}

@app.get("/me")
def me(user=Depends(get_current_user)):
    permissions = set()

    if user.is_org_admin:
        permissions.update(PERMISSIONS)

    for role in user.roles:
        for permission in role.permissions:
            permissions.add(permission.code)

    return {
        "id": user.id,
        "email": user.email,
        "account_type": user.account_type,
        "organization_id": user.organization_id,
        "is_org_admin": user.is_org_admin,
        "permissions": sorted(permissions)
    }

@app.get("/permissions")
def list_permissions(user=Depends(get_current_user), db:Session=Depends(get_db)):
    return [p.code for p in db.query(Permission).all()]

@app.post("/roles")
def create_role(data:RoleCreate,user=Depends(require_permission("staff.manage")),db:Session=Depends(get_db)):
    if not user.organization_id: raise HTTPException(403,"Shippers cannot create roles")
    role=Role(name=data.name,organization_id=user.organization_id)
    role.permissions=db.query(Permission).filter(Permission.code.in_(data.permissions)).all()
    db.add(role); db.commit(); db.refresh(role)
    return {"id":role.id,"name":role.name}

@app.get("/roles")
def roles(user=Depends(get_current_user),db:Session=Depends(get_db)):
    return [{"id":r.id,"name":r.name,"permissions":[p.code for p in r.permissions]}
            for r in db.query(Role).filter_by(organization_id=user.organization_id).all()]


@app.get("/staff")
def list_staff(user=Depends(require_permission("staff.manage")),db:Session=Depends(get_db)):
    if not user.organization_id: raise HTTPException(403,"Organization account required")
    users=db.query(User).filter(User.organization_id==user.organization_id).order_by(User.id).all()
    return [{"id":u.id,"email":u.email,"is_org_admin":u.is_org_admin,
             "roles":[{"id":r.id,"name":r.name} for r in u.roles]} for u in users]

@app.post("/staff")
def create_staff(data:StaffCreate,user=Depends(require_permission("staff.manage")),db:Session=Depends(get_db)):
    roles=db.query(Role).filter(Role.id.in_(data.role_ids),Role.organization_id==user.organization_id).all()
    u=User(email=data.email,hashed_password=hash_password(data.password),
           account_type=user.account_type,organization_id=user.organization_id,roles=roles)
    db.add(u); db.commit(); return {"id":u.id,"email":u.email}

@app.post("/loads")
def create_load(data:LoadCreate,user=Depends(require_permission("load.create")),db:Session=Depends(get_db)):
    if user.account_type!="BROKER": raise HTTPException(403,"Broker only")
    l=Load(**data.model_dump(),broker_org_id=user.organization_id)
    db.add(l); db.commit(); db.refresh(l)
    db.add(LoadAudit(load_id=l.id,new_state="Posted",actor_user_id=user.id,action="CREATED")); db.commit()
    return load_dict(l)

@app.get("/loads")
def loads(search:str="",state:str="",user=Depends(get_current_user),db:Session=Depends(get_db)):
    q=db.query(Load)
    if user.account_type=="BROKER": q=q.filter_by(broker_org_id=user.organization_id)
    elif user.account_type=="CARRIER": q=q.filter_by(carrier_org_id=user.organization_id)
    else: q=q.filter_by(shipper_id=user.id)
    if search: q=q.filter((Load.reference_number.contains(search))|(Load.origin.contains(search))|(Load.destination.contains(search)))
    if state: q=q.filter_by(current_state=state)
    return [load_dict(x) for x in q.order_by(Load.id.desc()).all()]

@app.get("/loads/{load_id}")
def get_load(load_id:int,user=Depends(get_current_user),db:Session=Depends(get_db)):
    return load_dict(scoped_load(db,user,load_id))

@app.post("/loads/{load_id}/assign")
def assign(load_id:int,data:AssignCarrier,user=Depends(require_permission("load.assign_carrier")),db:Session=Depends(get_db)):
    l=scoped_load(db,user,load_id)
    if l.current_state!="Posted": raise HTTPException(400,"Only Posted loads can be assigned")
    l.carrier_org_id=data.carrier_org_id; l.current_state="Carrier Assigned"
    compliance_check(db,l)
    db.add(LoadAudit(load_id=l.id,previous_state="Posted",new_state=l.current_state,actor_user_id=user.id))
    db.commit(); return load_dict(l)

@app.post("/loads/{load_id}/override-compliance")
def override(load_id:int,user=Depends(require_permission("load.override_compliance_flag")),db:Session=Depends(get_db)):
    l=scoped_load(db,user,load_id); l.compliance_override=True
    db.add(LoadAudit(load_id=l.id,previous_state=l.current_state,new_state=l.current_state,
                     actor_user_id=user.id,action="COMPLIANCE_OVERRIDE"))
    db.commit(); return load_dict(l)

@app.post("/loads/{load_id}/rates")
def create_rate(load_id:int,data:RateCreate,user=Depends(require_permission("rate.confirm")),db:Session=Depends(get_db)):
    l=scoped_load(db,user,load_id)
    version=(db.query(func.max(RateConfirmation.version)).filter_by(load_id=l.id).scalar() or 0)+1
    r=RateConfirmation(load_id=l.id,version=version,base_rate=data.base_rate,
                       accessorials=data.accessorials,created_by=user.id)
    db.add(r); db.commit(); db.refresh(r)
    return {"id":r.id,"version":r.version}

@app.post("/loads/{load_id}/rates/{rate_id}/confirm")
def confirm_rate(load_id:int,rate_id:int,user=Depends(require_permission("rate.confirm")),db:Session=Depends(get_db)):
    l=scoped_load(db,user,load_id)
    if l.current_state!="Carrier Assigned": raise HTTPException(400,"Load must be Carrier Assigned")
    compliance_check(db,l)
    if l.compliance_flag and not l.compliance_override: db.commit(); raise HTTPException(409,l.compliance_reasons)
    r=db.query(RateConfirmation).filter_by(id=rate_id,load_id=l.id).first()
    if not r: raise HTTPException(404,"Rate not found")
    r.confirmed_at=datetime.utcnow(); l.confirmed_rate_id=r.id
    old=l.current_state; l.current_state="Rate Confirmed"
    db.add(LoadAudit(load_id=l.id,previous_state=old,new_state=l.current_state,actor_user_id=user.id))
    db.commit(); return load_dict(l)

@app.post("/loads/{load_id}/transition")
def transition(load_id:int,data:TransitionRequest,user=Depends(require_permission("load.update_status")),db:Session=Depends(get_db)):
    l=scoped_load(db,user,load_id)
    if NEXT.get(l.current_state)!=data.new_state: raise HTTPException(400,"Invalid state transition")
    if l.current_state=="Carrier Assigned": raise HTTPException(400,"Use rate confirmation endpoint")
    if STATES.index(data.new_state)>STATES.index("Carrier Assigned"):
        compliance_check(db,l)
        if l.compliance_flag and not l.compliance_override: db.commit(); raise HTTPException(409,l.compliance_reasons)
    old=l.current_state; l.current_state=data.new_state; l.updated_at=datetime.utcnow()
    db.add(LoadAudit(load_id=l.id,previous_state=old,new_state=l.current_state,actor_user_id=user.id))
    db.commit(); return load_dict(l)

@app.get("/loads/{load_id}/audit")
def audit(load_id:int,user=Depends(get_current_user),db:Session=Depends(get_db)):
    scoped_load(db,user,load_id)
    return [{"previous_state":a.previous_state,"new_state":a.new_state,"action":a.action,
             "actor_user_id":a.actor_user_id,"timestamp":a.timestamp}
            for a in db.query(LoadAudit).filter_by(load_id=load_id).order_by(LoadAudit.timestamp).all()]

@app.get("/compliance/{carrier_org_id}")
def get_compliance(carrier_org_id:int,user=Depends(get_current_user),db:Session=Depends(get_db)):
    if user.account_type=="CARRIER" and user.organization_id!=carrier_org_id: raise HTTPException(403,"Forbidden")
    return db.query(CarrierCompliance).filter_by(carrier_org_id=carrier_org_id).first()

@app.put("/compliance/{carrier_org_id}")
def update_compliance(carrier_org_id:int,data:ComplianceUpdate,user=Depends(require_permission("staff.manage")),db:Session=Depends(get_db)):
    if user.account_type=="CARRIER" and user.organization_id!=carrier_org_id: raise HTTPException(403,"Forbidden")
    c=db.query(CarrierCompliance).filter_by(carrier_org_id=carrier_org_id).first()
    if not c: c=CarrierCompliance(carrier_org_id=carrier_org_id); db.add(c)
    for k,v in data.model_dump().items(): setattr(c,k,v)
    c.updated_at=datetime.utcnow(); db.commit(); return {"status":"updated"}


@app.get("/organizations/carriers")
def list_carriers(user=Depends(get_current_user),db:Session=Depends(get_db)):
    return [{"id":o.id,"name":o.name} for o in db.query(Organization).filter_by(type="CARRIER").all()]

@app.get("/shippers")
def list_shippers(user=Depends(get_current_user),db:Session=Depends(get_db)):
    if user.account_type!="BROKER": raise HTTPException(403,"Broker only")
    return [{"id":u.id,"email":u.email} for u in db.query(User).filter_by(account_type="SHIPPER").all()]

@app.get("/loads/{load_id}/rates")
def list_rates(load_id:int,user=Depends(get_current_user),db:Session=Depends(get_db)):
    scoped_load(db,user,load_id)
    return [{"id":r.id,"version":r.version,"base_rate":r.base_rate,"accessorials":r.accessorials,
             "confirmed_at":r.confirmed_at} for r in db.query(RateConfirmation).filter_by(load_id=load_id).order_by(RateConfirmation.version.desc()).all()]

def load_dict(l):
    return {"id":l.id,"reference_number":l.reference_number,"origin":l.origin,
            "destination":l.destination,"equipment_type":l.equipment_type,
            "commodity_type":l.commodity_type,"broker_org_id":l.broker_org_id,
            "carrier_org_id":l.carrier_org_id,"shipper_id":l.shipper_id,
            "current_state":l.current_state,"compliance_flag":l.compliance_flag,
            "compliance_reasons":l.compliance_reasons,"compliance_override":l.compliance_override}

@app.on_event("startup")
def seed():
    db=SessionLocal()
    if db.query(User).count(): db.close(); return
    for code in PERMISSIONS: db.add(Permission(code=code))
    broker=Organization(name="LoadFlow Demo Brokerage",type="BROKER")
    carrier=Organization(name="SwiftHaul Logistics",type="CARRIER")
    db.add_all([broker,carrier]); db.commit()
    ba=User(email="broker@loadflow.demo",hashed_password=hash_password("Demo123!"),account_type="BROKER",organization_id=broker.id,is_org_admin=True)
    ca=User(email="carrier@loadflow.demo",hashed_password=hash_password("Demo123!"),account_type="CARRIER",organization_id=carrier.id,is_org_admin=True)
    ship=User(email="shipper@loadflow.demo",hashed_password=hash_password("Demo123!"),account_type="SHIPPER")
    db.add_all([ba,ca,ship]); db.commit()
    c=CarrierCompliance(carrier_org_id=carrier.id,insurance_expiry=datetime(2030,1,1),
        authority_active=True,approved_equipment_types="Dry Van,Reefer",approved_commodity_types="General,Food")
    db.add(c)
    db.add_all([
        Load(reference_number="LF-1001",origin="Bengaluru",destination="Hyderabad",equipment_type="Dry Van",commodity_type="General",broker_org_id=broker.id,shipper_id=ship.id),
        Load(reference_number="LF-1002",origin="Mumbai",destination="Delhi",equipment_type="Flatbed",commodity_type="Steel",broker_org_id=broker.id,shipper_id=ship.id),
    ])
    db.commit(); db.close()
