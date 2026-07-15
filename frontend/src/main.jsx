import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const API = "http://localhost:8000";

const STATES = [
  "Posted",
  "Carrier Assigned",
  "Rate Confirmed",
  "Dispatched",
  "In Transit",
  "Delivered",
  "POD Verified",
  "Invoiced/Closed",
];

function App() {
  const [token, setToken] = useState(localStorage.token || "");
  const [me, setMe] = useState(null);
  const [loads, setLoads] = useState([]);

  const [email, setEmail] = useState("broker@loadflow.demo");
  const [password, setPassword] = useState("Demo123!");

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);

  const [carriers, setCarriers] = useState([]);
  const [shippers, setShippers] = useState([]);

  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    reference_number: "",
    origin: "",
    destination: "",
    equipment_type: "Dry Van",
    commodity_type: "General",
    shipper_id: 3,
  });

  const [assigning, setAssigning] = useState(null);
  const [carrierId, setCarrierId] = useState("");

  const [adminOpen, setAdminOpen] = useState(false);
  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [staff, setStaff] = useState([]);

  const [roleForm, setRoleForm] = useState({
    name: "",
    permissions: [],
  });

  const [staffForm, setStaffForm] = useState({
    email: "",
    password: "",
    role_ids: [],
  });

  const [rating, setRating] = useState(null);

  const [auditLoad, setAuditLoad] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [complianceOpen, setComplianceOpen] = useState(false);
  const [compliance, setCompliance] = useState(null);
  const [complianceLoading, setComplianceLoading] = useState(false);
  const [complianceForm, setComplianceForm] = useState({
    insurance_expiry: "",
    authority_active: true,
    approved_equipment_types: "",
    approved_commodity_types: "",
  });

  const [rateForm, setRateForm] = useState({
    base_rate: "",
    accessorials: "{}",
  });

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const can = (permission) =>
    Boolean(me?.permissions?.includes(permission));

  async function req(path, opt = {}) {
    const response = await fetch(API + path, {
      ...opt,
      headers: {
        ...headers,
        ...(opt.headers || {}),
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw Error(
        typeof data.detail === "string"
            ? data.detail
            : JSON.stringify(data.detail || data)
        );
    }

    return data;
  }

  async function uploadPod(load) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      const body = new FormData();
      body.append("file", file);

      try {
        const response = await fetch(`${API}/loads/${load.id}/pod`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || "POD upload failed");
        await refresh();
        alert("POD uploaded successfully.");
      } catch (error) {
        alert(error.message);
      }
    };
    input.click();
  }

  async function viewPod(load) {
    try {
      const response = await fetch(`${API}/loads/${load.id}/pod`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to open POD");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      alert(error.message);
    }
  }

  async function verifyPod(load) {
    if (!confirm("Verify this proof of delivery?")) return;

    try {
      await req(`/loads/${load.id}/pod/verify`, { method: "POST" });
      await refresh();
      alert("POD verified successfully.");
    } catch (error) {
      alert(error.message);
    }
  }

  async function viewAudit(load) {
    setAuditLoad(load);
    setAuditEntries([]);
    setAuditLoading(true);

    try {
      const entries = await req(`/loads/${load.id}/audit`);
      setAuditEntries(entries);
    } catch (error) {
      setAuditLoad(null);
      alert(error.message);
    } finally {
      setAuditLoading(false);
    }
  }

  function formatAuditAction(action) {
    const labels = {
      CREATED: "Load created",
      UPDATED: "Load updated",
      STATE_TRANSITION: "Status changed",
      CARRIER_ACCEPTED: "Carrier accepted load",
      CARRIER_DECLINED: "Carrier declined load",
      COMPLIANCE_OVERRIDE: "Compliance override approved",
      POD_UPLOADED: "Proof of delivery uploaded",
      POD_VERIFIED: "Proof of delivery verified",
    };

    return labels[action] || (action || "Activity").replaceAll("_", " ");
  }

  function toDateInput(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toISOString().slice(0, 10);
  }

  async function openCompliance() {
    setComplianceOpen(true);
    setComplianceLoading(true);

    try {
      const data = await req("/compliance/me");
      setCompliance(data);
      setComplianceForm({
        insurance_expiry: toDateInput(data.insurance_expiry),
        authority_active: Boolean(data.authority_active),
        approved_equipment_types: data.approved_equipment_types || "",
        approved_commodity_types: data.approved_commodity_types || "",
      });
    } catch (error) {
      setComplianceOpen(false);
      alert(error.message);
    } finally {
      setComplianceLoading(false);
    }
  }

  async function saveCompliance(e) {
    e.preventDefault();

    try {
      const data = await req(`/compliance/${me.organization_id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...complianceForm,
          insurance_expiry: new Date(
            `${complianceForm.insurance_expiry}T23:59:59`
          ).toISOString(),
        }),
      });

      const refreshed = await req("/compliance/me");
      setCompliance(refreshed);
      setComplianceForm({
        insurance_expiry: toDateInput(refreshed.insurance_expiry),
        authority_active: Boolean(refreshed.authority_active),
        approved_equipment_types: refreshed.approved_equipment_types || "",
        approved_commodity_types: refreshed.approved_commodity_types || "",
      });
      await refresh();
      alert("Compliance record updated successfully.");
      return data;
    } catch (error) {
      alert(error.message);
    }
  }

  async function login(e) {
    e.preventDefault();

    try {
      const data = await req("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
        }),
      });

      localStorage.token = data.access_token;
      setToken(data.access_token);
    } catch (e) {
      alert(e.message);
    }
  }

  async function refresh() {
    try {
      const user = await req("/me");
      setMe(user);

      const loadData = await req(
        "/loads?search=" + encodeURIComponent(search)
      );

      setLoads(loadData);

      if (user.account_type === "BROKER") {
        const carrierData = await req("/organizations/carriers");
        const shipperData = await req("/shippers");

        setCarriers(carrierData);
        setShippers(shipperData);
      }
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    if (token) {
      refresh();
    }
  }, [token]);

  async function loadAdmin() {
    try {
      setPermissions(await req("/permissions"));
      setRoles(await req("/roles"));
      setStaff(await req("/staff"));

      setAdminOpen(true);
    } catch (e) {
      alert(e.message);
    }
  }

  async function createRole(e) {
    e.preventDefault();

    try {
      await req("/roles", {
        method: "POST",
        body: JSON.stringify(roleForm),
      });

      setRoleForm({
        name: "",
        permissions: [],
      });

      await loadAdmin();
    } catch (e) {
      alert(e.message);
    }
  }

  async function createStaff(e) {
    e.preventDefault();

    try {
      await req("/staff", {
        method: "POST",
        body: JSON.stringify({
          ...staffForm,
          role_ids: staffForm.role_ids.map(Number),
        }),
      });

      setStaffForm({
        email: "",
        password: "",
        role_ids: [],
      });

      await loadAdmin();
    } catch (e) {
      alert(e.message);
    }
  }

  function togglePermission(code) {
    setRoleForm((current) => ({
      ...current,
      permissions: current.permissions.includes(code)
        ? current.permissions.filter((item) => item !== code)
        : [...current.permissions, code],
    }));
  }

  async function createLoad(e) {
    e.preventDefault();

    try {
      await req("/loads", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          shipper_id: Number(form.shipper_id),
        }),
      });

      setShowCreate(false);

      setForm({
        reference_number: "",
        origin: "",
        destination: "",
        equipment_type: "Dry Van",
        commodity_type: "General",
        shipper_id: shippers[0]?.id || 3,
      });

      await refresh();
    } catch (e) {
      alert(e.message);
    }
  }

  function assignCarrier(id) {
    setAssigning(id);
    setCarrierId(String(carriers[0]?.id || ""));
  }

  async function submitAssign(e) {
    e.preventDefault();

    try {
      await req(`/loads/${assigning}/assign`, {
        method: "POST",
        body: JSON.stringify({
          carrier_org_id: Number(carrierId),
        }),
      });

      setAssigning(null);
      await refresh();
    } catch (e) {
      alert(e.message);
      await refresh();
    }
  }

  function rate(id) {
    setRating(id);

    setRateForm({
      base_rate: "",
      accessorials: "{}",
    });
  }

  async function submitRate(e) {
    e.preventDefault();

    try {
      const result = await req(`/loads/${rating}/rates`, {
        method: "POST",
        body: JSON.stringify({
          base_rate: Number(rateForm.base_rate),
          accessorials: rateForm.accessorials || "{}",
        }),
      });

      await req(`/loads/${rating}/rates/${result.id}/confirm`, {
        method: "POST",
      });

      setRating(null);
      await refresh();
    } catch (e) {
      alert(e.message);
      await refresh();
    }
  }

  async function next(load) {
    const index = STATES.indexOf(load.current_state);

    if (index < 0 || index === STATES.length - 1) {
      return;
    }

    try {
      await req(`/loads/${load.id}/transition`, {
        method: "POST",
        body: JSON.stringify({
          new_state: STATES[index + 1],
        }),
      });

      await refresh();
    } catch (e) {
      alert(e.message);
    }
  }

  async function override(id) {
    try {
      await req(`/loads/${id}/override-compliance`, {
        method: "POST",
      });

      await refresh();
    } catch (e) {
      alert(e.message);
    }
  }

  async function acceptLoad(id) {
    try {
      await req(`/loads/${id}/accept`, {
        method: "POST",
      });

      await refresh();
    } catch (e) {
      alert(e.message);
    }
  }

  async function declineLoad(id) {
    const confirmed = window.confirm(
      "Decline this load and return it to Posted?"
    );

    if (!confirmed) {
      return;
    }

    try {
      await req(`/loads/${id}/decline`, {
        method: "POST",
      });

      await refresh();
    } catch (e) {
      alert(e.message);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setToken("");
    setMe(null);
    setLoads([]);
  }

  if (!token) {
    return (
      <div className="login">
        <div className="card">
          <h1>🚚 LoadFlow</h1>

          <p>Freight Brokerage Operations Suite</p>

          <form onSubmit={login}>
            <input
              type="email"
              value={email}
              placeholder="Email"
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              value={password}
              placeholder="Password"
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit">Sign in</button>
          </form>

          <div className="demo">
            <b>Demo accounts</b>

            {["broker", "carrier", "shipper"].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() =>
                  setEmail(`${type}@loadflow.demo`)
                }
              >
                {type}
              </button>
            ))}

            <small>Password: Demo123!</small>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <header>
        <h2>LoadFlow</h2>

        <span>
          {me?.account_type} · {me?.email}
        </span>

        <button onClick={logout}>
          Logout
        </button>
      </header>

      <main>
        <section className="hero">
          <div>
            <small>OPERATIONS CONTROL CENTER</small>

            <h1>{me?.account_type} Dashboard</h1>

            <p>
              {me?.account_type === "SHIPPER"
                ? "Track your shipments securely."
                : "Secure, scoped freight operations and shipment visibility."}
            </p>
          </div>

          <div className="stat">
            <b>{loads.length}</b>
            <span>Visible loads</span>
          </div>

          <div className="stat">
            <b>
              {
                loads.filter(
                  (load) => load.compliance_flag
                ).length
              }
            </b>

            <span>Compliance alerts</span>
          </div>
        </section>

        {me?.account_type === "CARRIER" &&
          compliance &&
          compliance.insurance_status !== "VALID" && (
            <div className="panel compliance-warning">
              <b>
                {compliance.insurance_status === "EXPIRED"
                  ? "⚠ Insurance expired"
                  : "⚠ Insurance expires soon"}
              </b>
              <p>
                {compliance.insurance_status === "EXPIRED"
                  ? `Expired ${Math.abs(compliance.days_until_expiry)} day(s) ago.`
                  : `${compliance.days_until_expiry} day(s) remaining.`}
                {" "}Update the carrier compliance record before dispatching affected loads.
              </p>
            </div>
          )}

        <section className="panel">
          <div className="toolbar">
            <h2>
              {me?.account_type === "SHIPPER"
                ? "My Shipments"
                : me?.account_type === "CARRIER"
                ? "Assigned Loads"
                : "Load Board"}
            </h2>

            <input
              placeholder="Search reference, origin, destination"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  refresh();
                }
              }}
            />

            <button onClick={refresh}>
              Search
            </button>

            {can("staff.manage") && (
              <button onClick={loadAdmin}>
                Manage Roles & Staff
              </button>
            )}

            {me?.account_type === "CARRIER" &&
              can("staff.manage") && (
                <button onClick={openCompliance}>
                  Manage Compliance
                </button>
              )}

            {me?.account_type === "BROKER" &&
              can("load.create") && (
                <button
                  onClick={() =>
                    setShowCreate(true)
                  }
                >
                  + Create Load
                </button>
              )}
          </div>

          <div className="grid">
            {loads.map((load) => (
              <article
                key={load.id}
                className="load"
                onClick={() => setSelected(load)}
              >
                <div>
                  <b>{load.reference_number}</b>

                  <span
                    className={
                      "badge " +
                      (load.compliance_flag
                        ? "danger"
                        : "")
                    }
                  >
                    {load.current_state}
                  </span>
                </div>

                <h3>
                  {load.origin} → {load.destination}
                </h3>

                <p>
                  {load.equipment_type} ·{" "}
                  {load.commodity_type}
                </p>

                {load.compliance_flag && (
                  <p className="alert">
                    ⚠ {load.compliance_reasons}
                  </p>
                )}

                <div
                  className="actions"
                  onClick={(e) =>
                    e.stopPropagation()
                  }
                >
                  {/* BROKER: ASSIGN CARRIER */}

                  {me?.account_type === "BROKER" &&
                    can("load.assign_carrier") &&
                    load.current_state === "Posted" && (
                      <button
                        onClick={() =>
                          assignCarrier(load.id)
                        }
                      >
                        Assign Carrier
                      </button>
                    )}

                  {/* CARRIER: ACCEPT / DECLINE */}

                  {me?.account_type === "CARRIER" &&
                    can("load.update_status") &&
                    load.current_state === "Carrier Assigned" &&
                    load.carrier_response !== "ACCEPTED" && (
                      <>
                        <button onClick={() => acceptLoad(load.id)}>
                          Accept Load
                        </button>
                        <button
                          className="secondary"
                          onClick={() => declineLoad(load.id)}
                        >
                          Decline Load
                        </button>
                      </>
                    )}

                  {me?.account_type === "CARRIER" &&
                    load.current_state === "Carrier Assigned" &&
                    load.carrier_response === "ACCEPTED" && (
                      <span className="badge">✓ Load Accepted</span>
                    )}

                  {/* BROKER: CONFIRM RATE */}

                  {me?.account_type === "BROKER" &&
                    can("rate.confirm") &&
                    load.current_state === "Carrier Assigned" &&
                    load.carrier_response === "ACCEPTED" &&
                    (!load.compliance_flag || load.compliance_override) && (
                      <button onClick={() => rate(load.id)}>
                        Confirm Rate
                      </button>
                  )}

                  {/* STATUS PROGRESSION */}

                  {can("load.update_status") &&
                    [
                      "Rate Confirmed",
                      "Dispatched",
                      "In Transit",
                      "POD Verified",
                    ].includes(
                      load.current_state
                    ) && (
                      <button
                        onClick={() =>
                          next(load)
                        }
                      >
                        Next Status
                      </button>
                    )}

                  {/* POD WORKFLOW */}

                  {me?.account_type === "CARRIER" &&
                    can("pod.upload") &&
                    load.current_state === "Delivered" && (
                      <button onClick={() => uploadPod(load)}>
                        {load.pod_uploaded ? "Replace POD" : "Upload POD"}
                      </button>
                    )}

                  {load.pod_uploaded && (
                    <button
                      className="secondary"
                      onClick={() => viewPod(load)}
                    >
                      View POD
                    </button>
                  )}

                  {me?.account_type === "BROKER" &&
                    can("load.update_status") &&
                    load.current_state === "Delivered" &&
                    load.pod_uploaded && (
                      <button onClick={() => verifyPod(load)}>
                        Verify POD
                      </button>
                    )}

                  {/* AUDIT TRAIL */}

                  <button
                    className="secondary"
                    onClick={() => viewAudit(load)}
                  >
                    Audit Log
                  </button>

                  {/* COMPLIANCE OVERRIDE */}

                  {me?.account_type === "BROKER" &&
                    can(
                      "load.override_compliance_flag"
                    ) &&
                    load.compliance_flag &&
                    !load.compliance_override && (
                      <button
                        onClick={() =>
                          override(load.id)
                        }
                      >
                        Override Compliance
                      </button>
                    )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* CREATE LOAD MODAL */}

        {showCreate && (
          <div className="modal">
            <form
              className="modalbox"
              onSubmit={createLoad}
            >
              <h2>Create Load</h2>

              {[
                "reference_number",
                "origin",
                "destination",
                "equipment_type",
                "commodity_type",
              ].map((key) => (
                <input
                  key={key}
                  placeholder={key.replaceAll(
                    "_",
                    " "
                  )}
                  value={form[key]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      [key]: e.target.value,
                    })
                  }
                  required
                />
              ))}

              <label>Shipper</label>

              <select
                value={form.shipper_id}
                onChange={(e) =>
                  setForm({
                    ...form,
                    shipper_id:
                      e.target.value,
                  })
                }
                required
              >
                {shippers.map((shipper) => (
                  <option
                    key={shipper.id}
                    value={shipper.id}
                  >
                    {shipper.email}
                  </option>
                ))}
              </select>

              <div className="actions">
                <button
                  type="button"
                  onClick={() =>
                    setShowCreate(false)
                  }
                >
                  Cancel
                </button>

                <button type="submit">
                  Create Load
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ADMIN MODAL */}

        {adminOpen && (
          <div className="modal adminmodal">
            <div className="modalbox wide">
              <div className="modalhead">
                <h2>
                  Roles & Staff Management
                </h2>

                <button
                  onClick={() =>
                    setAdminOpen(false)
                  }
                >
                  Close
                </button>
              </div>

              <div className="admincols">
                <form onSubmit={createRole}>
                  <h3>Create Custom Role</h3>

                  <input
                    placeholder="Role name, e.g. Dispatcher"
                    value={roleForm.name}
                    onChange={(e) =>
                      setRoleForm({
                        ...roleForm,
                        name: e.target.value,
                      })
                    }
                    required
                  />

                  <div className="checks">
                    {permissions.map(
                      (code) => (
                        <label key={code}>
                          <input
                            type="checkbox"
                            checked={roleForm.permissions.includes(
                              code
                            )}
                            onChange={() =>
                              togglePermission(
                                code
                              )
                            }
                          />

                          {code}
                        </label>
                      )
                    )}
                  </div>

                  <button type="submit">
                    Create Role
                  </button>

                  <h3>Existing Roles</h3>

                  {roles.map((role) => (
                    <div
                      className="rowcard"
                      key={role.id}
                    >
                      <b>{role.name}</b>

                      <small>
                        {role.permissions.join(
                          ", "
                        ) ||
                          "No permissions"}
                      </small>
                    </div>
                  ))}
                </form>

                <form onSubmit={createStaff}>
                  <h3>
                    Create Staff Account
                  </h3>

                  <input
                    type="email"
                    placeholder="staff@example.com"
                    value={staffForm.email}
                    onChange={(e) =>
                      setStaffForm({
                        ...staffForm,
                        email:
                          e.target.value,
                      })
                    }
                    required
                  />

                  <input
                    type="password"
                    placeholder="Temporary password"
                    value={
                      staffForm.password
                    }
                    onChange={(e) =>
                      setStaffForm({
                        ...staffForm,
                        password:
                          e.target.value,
                      })
                    }
                    required
                  />

                  <label>Assign role</label>

                  <select
                    value={
                      staffForm.role_ids[0] ||
                      ""
                    }
                    onChange={(e) =>
                      setStaffForm({
                        ...staffForm,
                        role_ids:
                          e.target.value
                            ? [
                                Number(
                                  e.target
                                    .value
                                ),
                              ]
                            : [],
                      })
                    }
                    required
                  >
                    <option value="">
                      Choose a role
                    </option>

                    {roles.map((role) => (
                      <option
                        key={role.id}
                        value={role.id}
                      >
                        {role.name}
                      </option>
                    ))}
                  </select>

                  <button type="submit">
                    Create Staff
                  </button>

                  <h3>
                    Organization Staff
                  </h3>

                  {staff.map((user) => (
                    <div
                      className="rowcard"
                      key={user.id}
                    >
                      <b>{user.email}</b>

                      <small>
                        {user.is_org_admin
                          ? "Organization Admin"
                          : user.roles
                              .map(
                                (role) =>
                                  role.name
                              )
                              .join(", ") ||
                            "No role"}
                      </small>
                    </div>
                  ))}
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ASSIGN CARRIER MODAL */}

        {assigning && (
          <div className="modal">
            <form
              className="modalbox"
              onSubmit={submitAssign}
            >
              <h2>Assign Carrier</h2>

              <label>Carrier</label>

              <select
                value={carrierId}
                onChange={(e) =>
                  setCarrierId(
                    e.target.value
                  )
                }
                required
              >
                {carriers.map(
                  (carrier) => (
                    <option
                      key={carrier.id}
                      value={carrier.id}
                    >
                      {carrier.name}
                    </option>
                  )
                )}
              </select>

              <div className="actions">
                <button
                  type="button"
                  onClick={() =>
                    setAssigning(null)
                  }
                >
                  Cancel
                </button>

                <button type="submit">
                  Assign Carrier
                </button>
              </div>
            </form>
          </div>
        )}

        {/* RATE CONFIRMATION MODAL */}

        {rating && (
          <div className="modal">
            <form
              className="modalbox"
              onSubmit={submitRate}
            >
              <h2>Rate Confirmation</h2>

              <label>Base rate</label>

              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="e.g. 2500"
                value={rateForm.base_rate}
                onChange={(e) =>
                  setRateForm({
                    ...rateForm,
                    base_rate:
                      e.target.value,
                  })
                }
                required
              />

              <label>
                Accessorials (JSON)
              </label>

              <input
                value={
                  rateForm.accessorials
                }
                onChange={(e) =>
                  setRateForm({
                    ...rateForm,
                    accessorials:
                      e.target.value,
                  })
                }
              />

              <div className="actions">
                <button
                  type="button"
                  onClick={() =>
                    setRating(null)
                  }
                >
                  Cancel
                </button>

                <button type="submit">
                  Confirm Rate
                </button>
              </div>
            </form>
          </div>
        )}

        {/* LOAD DETAILS MODAL */}

        {selected && (
          <div
            className="modal"
            onClick={() =>
              setSelected(null)
            }
          >
            <div
              className="modalbox"
              onClick={(e) =>
                e.stopPropagation()
              }
            >
              <h2>
                {selected.reference_number}
              </h2>

              <p>
                {selected.origin} →{" "}
                {selected.destination}
              </p>

              <p>
                Status:{" "}
                <b>
                  {selected.current_state}
                </b>
              </p>

              <p>
                Equipment:{" "}
                {selected.equipment_type}
              </p>

              <p>
                Commodity:{" "}
                {selected.commodity_type}
              </p>

              <p>
                Carrier org:{" "}
                {selected.carrier_org_id ||
                  "Not assigned"}
              </p>

              {selected.carrier_org_id && (
                <p>
                  Carrier response:{" "}
                  <b>{selected.carrier_response || "PENDING"}</b>
                </p>
              )}

              <p>
                POD:{" "}
                <b>
                  {selected.pod_uploaded
                    ? selected.pod_original_filename || "Uploaded"
                    : "Not uploaded"}
                </b>
              </p>

              {selected.pod_uploaded && (
                <button onClick={() => viewPod(selected)}>
                  View POD
                </button>
              )}

              {selected.pod_verified_at && (
                <p>
                  POD verified:{" "}
                  <b>{new Date(selected.pod_verified_at).toLocaleString()}</b>
                </p>
              )}

              {selected.compliance_reasons && (
                <p className="alert">
                  {
                    selected.compliance_reasons
                  }
                </p>
              )}

              <div className="actions">
                <button
                  className="secondary"
                  onClick={() => {
                    const load = selected;
                    setSelected(null);
                    viewAudit(load);
                  }}
                >
                  View Audit Log
                </button>

                <button
                  onClick={() =>
                    setSelected(null)
                  }
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CARRIER COMPLIANCE MODAL */}

        {complianceOpen && (
          <div
            className="modal adminmodal"
            onClick={() => setComplianceOpen(false)}
          >
            <div
              className="modalbox wide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modalhead">
                <div>
                  <small>CARRIER COMPLIANCE</small>
                  <h2>Compliance Management</h2>
                </div>
                <button onClick={() => setComplianceOpen(false)}>
                  Close
                </button>
              </div>

              {complianceLoading ? (
                <p>Loading compliance record...</p>
              ) : (
                <>
                  {compliance && (
                    <div className="admincols">
                      <div className="rowcard">
                        <b>Insurance status</b>
                        <span className={
                          "badge " +
                          (compliance.insurance_status === "VALID"
                            ? ""
                            : "danger")
                        }>
                          {compliance.insurance_status}
                        </span>
                        <small>
                          {compliance.days_until_expiry >= 0
                            ? `${compliance.days_until_expiry} day(s) until expiry`
                            : `${Math.abs(compliance.days_until_expiry)} day(s) past expiry`}
                        </small>
                      </div>

                      <div className="rowcard">
                        <b>Authority status</b>
                        <span className={
                          "badge " +
                          (compliance.authority_active ? "" : "danger")
                        }>
                          {compliance.authority_active ? "ACTIVE" : "INACTIVE"}
                        </span>
                        <small>
                          Last updated:{" "}
                          {compliance.updated_at
                            ? new Date(compliance.updated_at).toLocaleString()
                            : "Unavailable"}
                        </small>
                      </div>
                    </div>
                  )}

                  <form onSubmit={saveCompliance}>
                    <label>Insurance expiry</label>
                    <input
                      type="date"
                      value={complianceForm.insurance_expiry}
                      onChange={(e) =>
                        setComplianceForm({
                          ...complianceForm,
                          insurance_expiry: e.target.value,
                        })
                      }
                      required
                    />

                    <label className="rowcard">
                      <span>
                        <input
                          type="checkbox"
                          checked={complianceForm.authority_active}
                          onChange={(e) =>
                            setComplianceForm({
                              ...complianceForm,
                              authority_active: e.target.checked,
                            })
                          }
                        />
                        {" "}MC/DOT authority active
                      </span>
                    </label>

                    <label>Approved equipment types</label>
                    <input
                      value={complianceForm.approved_equipment_types}
                      onChange={(e) =>
                        setComplianceForm({
                          ...complianceForm,
                          approved_equipment_types: e.target.value,
                        })
                      }
                      placeholder="Dry Van, Reefer"
                      required
                    />

                    <label>Approved commodity types</label>
                    <input
                      value={complianceForm.approved_commodity_types}
                      onChange={(e) =>
                        setComplianceForm({
                          ...complianceForm,
                          approved_commodity_types: e.target.value,
                        })
                      }
                      placeholder="General, Food"
                      required
                    />

                    <div className="actions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setComplianceOpen(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit">
                        Save Compliance
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* AUDIT LOG MODAL */}

        {auditLoad && (
          <div
            className="modal adminmodal"
            onClick={() => setAuditLoad(null)}
          >
            <div
              className="modalbox wide audit-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modalhead">
                <div>
                  <small>AUDIT TRAIL</small>
                  <h2>{auditLoad.reference_number}</h2>
                  <p>
                    {auditLoad.origin} → {auditLoad.destination}
                  </p>
                </div>

                <button onClick={() => setAuditLoad(null)}>
                  Close
                </button>
              </div>

              {auditLoading ? (
                <div className="audit-empty">
                  Loading audit history...
                </div>
              ) : auditEntries.length === 0 ? (
                <div className="audit-empty">
                  No audit events have been recorded for this load.
                </div>
              ) : (
                <div className="audit-timeline">
                  {auditEntries.map((entry, index) => (
                    <div
                      className="audit-item"
                      key={`${entry.timestamp}-${index}`}
                    >
                      <div className="audit-dot" />

                      <div className="audit-content">
                        <div className="audit-title">
                          <b>{formatAuditAction(entry.action)}</b>
                          <span>
                            {entry.timestamp
                              ? new Date(entry.timestamp).toLocaleString()
                              : "Time unavailable"}
                          </span>
                        </div>

                        {entry.previous_state !== entry.new_state && (
                          <p>
                            <span className="audit-state">
                              {entry.previous_state || "Start"}
                            </span>
                            {" → "}
                            <span className="audit-state">
                              {entry.new_state}
                            </span>
                          </p>
                        )}

                        {entry.previous_state === entry.new_state &&
                          entry.new_state && (
                            <p>
                              Load status:{" "}
                              <span className="audit-state">
                                {entry.new_state}
                              </span>
                            </p>
                          )}

                        <small>
                          Actor user ID: {entry.actor_user_id ?? "System"}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}

createRoot(
  document.getElementById("root")
).render(<App />);