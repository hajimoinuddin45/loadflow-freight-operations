# LoadFlow — Freight Brokerage Operations Suite

LoadFlow is a full-stack freight brokerage operations MVP built for secure, role-scoped shipment management across Brokers, Carriers, and Shippers.

The application uses **FastAPI** for a typed, security-focused REST API, **React + Vite** for a responsive role-aware frontend, and **SQLite** for simple local evaluation.

---

## Core Features

### Authentication & Authorization

- JWT-based authentication.
- Three account types:
  - Broker
  - Carrier
  - Shipper
- Broker and Carrier organizations support:
  - Organization administrators
  - Staff accounts
  - Custom roles
  - Permission-based RBAC
- Permissions are checked server-side rather than relying only on hidden UI elements.
- Organization-level and object-level data scoping.
- Permission-denied attempts are logged by the backend.

### Permission Catalog

The application uses the fixed permission catalog:

- `load.create`
- `load.assign_carrier`
- `load.override_compliance_flag`
- `rate.confirm`
- `load.update_status`
- `staff.manage`
- `pod.upload`

Roles are dynamically created as bundles of permissions. Application authorization checks permissions rather than hardcoded role names.

---

## Load Management

Broker users with appropriate permissions can:

- Create loads
- View loads
- Search loads by reference, origin, or destination
- Update Posted loads
- Delete Posted loads
- Assign carriers
- Confirm rates
- Override compliance blocks when authorized
- Track shipment progression

Loads are linked to:

- Broker organization
- Assigned carrier organization
- Shipper

---

## Carrier Assignment Workflow

After a Broker assigns a load to a Carrier:

1. The Carrier sees the load in its scoped dashboard.
2. The Carrier can accept or decline the assignment.
3. Acceptance is persisted.
4. Declining returns the load to `Posted`.
5. The Broker can confirm the rate after Carrier acceptance and successful compliance validation or an authorized override.

---

## Shipment State Machine

LoadFlow implements the following controlled lifecycle:

`Posted`
→ `Carrier Assigned`
→ `Rate Confirmed`
→ `Dispatched`
→ `In Transit`
→ `Delivered`
→ `POD Verified`
→ `Invoiced/Closed`

Invalid state transitions are rejected by the backend.

Each important lifecycle action is timestamped and attributed through the audit trail.

---

## Rate Confirmation & Versioning

Rate agreements are versioned per load.

Each rate confirmation stores:

- Load
- Version number
- Base rate
- Accessorials
- Creator
- Creation timestamp
- Confirmation timestamp

A load retains the exact confirmed rate version through `confirmed_rate_id`.

---

## Carrier Compliance

Carrier compliance records contain:

- Insurance expiry date
- MC/DOT authority status
- Approved equipment types
- Approved commodity types

When a carrier is assigned, LoadFlow automatically checks compliance.

A load is flagged when:

- Insurance is expired
- Authority is inactive
- Equipment type is unauthorized
- Commodity type is unauthorized
- A compliance record is missing

Non-compliant loads are blocked from progressing beyond `Carrier Assigned` unless a user with `load.override_compliance_flag` explicitly approves an override.

The original compliance warning remains visible after an override, preserving operational visibility.

Carrier administrators can manage their compliance record through the Compliance Management UI.

The dashboard also calculates insurance status and days until expiry for renewal awareness.

---

## Proof of Delivery (POD)

LoadFlow includes a POD workflow.

Authorized Carrier users can:

- Upload POD after delivery
- Replace an existing POD
- View uploaded POD documents

Authorized Broker users can verify POD completion.

Shippers can view the POD associated with their own shipment.

POD metadata includes:

- Stored filename
- Original filename
- Content type
- Upload timestamp
- Uploading user
- Verification timestamp
- Verifying user

---

## Audit Trail Viewer

Each load includes an Audit Log Viewer showing operational history such as:

- Load creation
- Carrier assignment
- Carrier acceptance or decline
- Rate confirmation
- Shipment state transitions
- Compliance override
- POD upload
- POD verification

Audit entries include timestamps and actor attribution.

---

## Dashboard Scoping

### Broker

Broker users see loads belonging to their Broker organization.

Depending on permissions, they can:

- Create and manage loads
- Assign carriers
- Confirm rates
- Override compliance flags
- Manage roles and staff
- Track shipment progress
- View PODs and audit history

### Carrier

Carrier users see only loads assigned to their own Carrier organization.

Depending on permissions, they can:

- Accept or decline assigned loads
- Update shipment status
- Upload and replace PODs
- View PODs
- View audit history

Carrier administrators can also:

- Manage custom roles
- Create staff accounts
- Update carrier compliance information

### Shipper

Shippers have no sub-roles.

They are scoped to loads linked to their own user account and cannot perform operational load-management actions.

They can:

- Track shipment status
- Search their shipments
- View available POD documents

---

## Security Model

Security is enforced at the API layer.

The frontend hides unavailable actions for usability, but backend authorization remains authoritative.

The implementation includes:

- JWT authentication
- Permission-based endpoint enforcement
- Organization scoping
- Object-level load scoping
- Permission-denied logging

Direct unauthorized API requests are rejected.

For example, a Shipper attempting to directly call the load-creation API receives:

`Missing permission: load.create`

This demonstrates that authorization does not depend solely on frontend visibility.

---

## Bootstrap Strategy

When the application starts with an empty database, it seeds:

- First Broker Organization Admin
- First Carrier Organization Admin
- Demo Shipper
- Fixed permission catalog
- Demo organizations and sample data

After bootstrap, Organization Admins can create staff accounts and define custom roles through the application UI.

The seeded credentials exist only for local evaluation and demonstration.

### Demo Accounts

All demo accounts use:

`Demo123!`

Broker Admin:

`broker@loadflow.demo`

Carrier Admin:

`carrier@loadflow.demo`

Shipper:

`shipper@loadflow.demo`

---

## Technology Stack

### Backend

- Python
- FastAPI
- SQLAlchemy
- SQLite
- JWT authentication

### Frontend

- React
- Vite
- JavaScript
- CSS

### Why this stack?

FastAPI provides concise typed API development and dependency-based authorization, while React enables a responsive permission-aware operations interface. SQLite keeps local setup and hackathon evaluation lightweight.

---

## Running Locally

### Backend

From the project root:

```bash
cd backend
python -m venv venv
```

Activate the environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the API:

```bash
python -m uvicorn app.main:app --reload
```

The backend runs at:

`http://127.0.0.1:8000`

Interactive API documentation:

`http://127.0.0.1:8000/docs`

### Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the URL displayed by Vite, normally:

`http://localhost:5173`

---

## Key Assumptions

The provided permission catalog does not include a dedicated Carrier accept/decline permission. Therefore, Carrier assignment responses use `load.update_status`.

The permission catalog also does not provide separate load edit and delete permissions. These operations use `load.create` and are restricted to loads in the `Posted` state.

Carrier acceptance is required before Broker rate confirmation.

Compliance warnings remain visible after an authorized override so that an override does not hide the underlying compliance condition.

POD upload occurs after delivery, while POD verification is performed separately to preserve operational separation between document submission and verification.

---

## Current Limitations

This project is an MVP designed for hackathon evaluation.

Production improvements would include:

- Alembic database migrations
- Automated integration and end-to-end tests
- Cloud object storage for POD documents
- Environment-based production secrets
- Refresh-token/session management
- Pagination for large load boards
- More detailed user-friendly actor names in audit logs
- Email or notification-based compliance renewal alerts
- Stronger file scanning and upload validation
- Production deployment and observability

---

## AI-Assisted Development

AI coding tools were used during implementation for:

- Architecture review
- Feature implementation assistance
- RBAC and security reasoning
- Debugging
- Code review
- Edge-case identification
- End-to-end testing guidance

AI-generated suggestions were reviewed against the application's requirements and validated through manual application and API testing.

Detailed usage is documented in `AI_USAGE.md`.

---

## Project Status

The core hackathon requirements and selected stretch features are implemented:

- Authentication
- Dynamic RBAC
- Server-side authorization
- Organization and object-level scoping
- Load CRUD
- Carrier assignment and acceptance
- Versioned rate confirmation
- Compliance management and blocking
- Authorized compliance override
- Full shipment state machine
- Audit trail
- Role-specific dashboards
- Search
- POD workflow
- Compliance expiry visibility
- Audit Log Viewer

The application can be run locally using the instructions above.