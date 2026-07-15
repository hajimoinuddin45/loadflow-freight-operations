# V4 RBAC Update

Copy `backend` and `frontend` into the existing LoadFlow project and replace matching files.

Adds:
- Organization staff listing API protected by `staff.manage`.
- Admin Roles & Staff Management UI.
- Custom role creation from the fixed permission catalog.
- Staff account creation and role assignment.
- Existing roles and staff display.

Suggested test:
1. Login as Broker Admin.
2. Create role `Dispatcher` with `load.assign_carrier` and `rate.confirm`.
3. Create `dispatcher@loadflow.demo` with that role.
4. Login as that staff user and verify scoped load visibility.
5. Use Swagger/API testing later to prove restricted endpoints return HTTP 403.
