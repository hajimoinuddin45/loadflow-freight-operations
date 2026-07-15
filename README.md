# LoadFlow — Freight Brokerage Operations Suite

Hackathon MVP implementing permission-based RBAC, organization/object scoping, freight load workflow, compliance gating, immutable state audit history, and versioned rate confirmations.

## Stack
- FastAPI: concise typed APIs and reusable authorization dependencies.
- SQLAlchemy + SQLite: fast hackathon persistence with explicit relational modeling.
- React + Vite: lightweight dashboard frontend.

## Run locally

### Backend
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API: `http://localhost:8000`  
Swagger: `http://localhost:8000/docs`

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo accounts
All passwords: `Demo123!`

- Broker Admin: `broker@loadflow.demo`
- Carrier Admin: `carrier@loadflow.demo`
- Shipper: `shipper@loadflow.demo`

The first Broker/Carrier admins are bootstrapped by deterministic demo seed data. In a production system, organization onboarding would securely create the initial admin after verification; subsequent staff creation requires `staff.manage`.

## Authorization
The fixed permission catalog is stored in the database. Custom roles bundle permissions. API authorization checks permission codes, not role names. Admins receive organization-management capability as bootstrap owners.

Load queries enforce object scope:
- Broker: own broker organization's loads.
- Carrier: only loads assigned to its organization.
- Shipper: only loads linked to that user.

Permission-denied requests are written to `permission_denied.log`.

## Workflow
`Posted → Carrier Assigned → Rate Confirmed → Dispatched → In Transit → Delivered → POD Verified → Invoiced/Closed`

Transitions are sequential. Every successful transition creates a `LoadAudit` record.

## Compliance
Assignment evaluates insurance expiry, authority, equipment and commodity approval. A flagged load cannot progress beyond Carrier Assigned unless a user with `load.override_compliance_flag` explicitly records an override.

## Rate versioning
Rate versions are inserted rather than overwritten. A load references the exact confirmed `RateConfirmation` row.

## Assumptions / known limitations
This is a hackathon MVP. The included UI focuses on authentication and scoped role-specific load visibility. Core operational endpoints are exposed through the FastAPI API/Swagger UI. Production improvements would include refresh tokens, environment-managed secrets, migrations, richer staff/role forms, POD object storage, email invitations, pagination and comprehensive automated tests.

## With more time
I would add a complete operational action UI, POD storage/viewer, proactive compliance renewal alerts, Alembic migrations, stronger test coverage, deployment hardening and an audit analytics interface.
