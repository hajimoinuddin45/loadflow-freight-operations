# Professional hardening update

This patch fixes the confirmed Carrier-admin privilege leak.

## Changes
- Organization admins now receive only permissions valid for their account type.
- Broker admins: broker operations and staff management.
- Carrier admins: shipment status, POD capability, and staff management.
- Shippers: read-only scoped shipment visibility.
- Non-admin role permissions are intersected with account-type capabilities.
- Frontend action visibility now uses `/me.permissions` instead of treating every admin as globally privileged.
- Carrier directory access now requires broker carrier-assignment permission.
- Added a clean `.gitignore`.

## Verification
After replacing the files, restart both servers. Carrier login must no longer display Create Load, Assign Carrier, Confirm Rate, or Compliance Override. Broker admin should retain broker controls. Dispatcher should retain only assigned broker permissions. Shipper should have no operational mutation controls.
