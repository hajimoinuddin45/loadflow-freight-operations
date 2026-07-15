import logging
from fastapi import Depends, HTTPException, Request
from .auth import get_current_user

logging.basicConfig(filename="permission_denied.log", level=logging.WARNING)

ACCOUNT_PERMISSIONS = {
    "BROKER": {"load.create","load.assign_carrier","load.override_compliance_flag",
               "rate.confirm","load.update_status","staff.manage"},
    "CARRIER": {"load.update_status","staff.manage","pod.upload"},
    "SHIPPER": set(),
}

def permissions_for(user):
    allowed = ACCOUNT_PERMISSIONS.get(user.account_type, set())
    if user.is_org_admin:
        return set(allowed)
    assigned = {p.code for role in user.roles for p in role.permissions}
    return assigned & allowed

def require_permission(code):
    def checker(request: Request, user=Depends(get_current_user)):
        if code not in permissions_for(user):
            logging.warning("permission_denied user=%s endpoint=%s required=%s",
                            user.id, request.url.path, code)
            raise HTTPException(403, f"Missing permission: {code}")
        return user
    return checker
