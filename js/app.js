/* ==========================================================================
   LuminaGrid — Main Application Controller
   Handles Citizen Reporting, Live Tracking, Public Feed, Admin Command Center,
   Photo Compression, Work Orders, CSV Exports & Printable Receipts.
   ========================================================================== */

(function () {
  let currentView = "home";
  let isAdminLoggedIn = false;
  let selectedReportPin = null; // { x, y, poleId, lat, lng }
  let uploadedPhotoData = "";
  let activeTrackId = "SL-2026-1001";
  let activeAdminEditId = null;
  let adminRepairPhotoData = "";
  let selectedRating = 5;

  // ---------- Utility Helpers ----------
  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function statusBadge(status) {
    const map = {
      Pending: "badge-pending",
      Assigned: "badge-assigned",
      "In Progress": "badge-progress",
      Resolved: "badge-resolved"
    };
    return `<span class="badge ${map[status] || "badge-pending"}">${escapeHtml(status)}</span>`;
  }

  function priorityBadge(priority) {
    const map = {
      Critical: "priority-critical",
      High: "priority-high",
      Medium: "priority-medium",
      Low: "priority-low"
    };
    return `<span class="badge ${map[priority] || "priority-medium"}">${escapeHtml(priority)}</span>`;
  }

  function showToast(message, type = "info") {
    const box = $("toast-container");
    const div = document.createElement("div");
    div.className = `toast ${type}`;
    div.textContent = message;
    box.appendChild(div);
    setTimeout(() => {
      div.style.opacity = "0";
      setTimeout(() => div.remove(), 220);
    }, 3400);
  }

  // ---------- Navigation ----------
  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll(".view-section").forEach((s) => s.classList.remove("active"));
    const target = $(`view-${viewName}`);
    if (target) target.classList.add("active");

    document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === viewName);
    });

    $("nav-links").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (viewName === "home") renderHome();
    if (viewName === "report") renderReportView();
    if (viewName === "track") renderTrackView();
    if (viewName === "admin") renderAdminView();
  }

  // ---------- HOME VIEW ----------
  function renderHome() {
    const list = window.LuminaStore.getAll();
    const total = list.length;
    const active = list.filter((c) => c.status !== "Resolved").length;
    const resolved = list.filter((c) => c.status === "Resolved").length;
    const critical = list.filter((c) => c.status !== "Resolved" && c.priority === "Critical").length;

    $("hero-stat-total").textContent = total;
    $("hero-stat-active").textContent = active;
    $("hero-stat-resolved").textContent = resolved;
    $("hero-stat-critical").textContent = critical;

    // Render live preview map
    window.LuminaMap.render("home-map-canvas", {
      mode: "view",
      complaints: list,
      onClickComplaint: (compId) => {
        activeTrackId = compId;
        switchView("track");
      },
      onSelectPole: (pole) => {
        selectedReportPin = { x: pole.x, y: pole.y, poleId: pole.poleId, lat: pole.lat, lng: pole.lng };
        fillPoleForm(pole);
        switchView("report");
        showToast(`Pole ${pole.poleId} selected for reporting.`, "info");
      }
    });

    // Render recent 3 complaints
    const recentWrap = $("home-recent-list");
    recentWrap.innerHTML = list.slice(0, 3).map((c) => `
      <div class="complaint-card">
        <div class="complaint-card-img">
          <img src="${c.photo}" alt="${escapeHtml(c.faultType)}" />
          <div class="complaint-card-img-overlay">
            ${statusBadge(c.status)}
            ${priorityBadge(c.priority)}
          </div>
        </div>
        <div class="complaint-card-body">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span class="mono-tag">${escapeHtml(c.id)}</span>
            <span style="font-size:0.76rem;color:#64748b;">${escapeHtml(c.createdAt)}</span>
          </div>
          <h4 style="font-size:0.98rem;">${escapeHtml(c.faultType)}</h4>
          <p style="font-size:0.83rem;color:#475569;">📍 ${escapeHtml(c.road)} (${escapeHtml(c.poleId)})</p>
          <p style="font-size:0.82rem;color:#64748b;">${escapeHtml(c.description.slice(0, 95))}${c.description.length > 95 ? "…" : ""}</p>
        </div>
        <div class="complaint-card-footer">
          <button class="btn btn-outline btn-sm" onclick="window.AppActions.upvote('${c.id}')">👍 Confirm (${c.confirmations})</button>
          <button class="btn btn-dark btn-sm" onclick="window.AppActions.trackById('${c.id}')">Track Details →</button>
        </div>
      </div>
    `).join("");
  }

  // ---------- REPORT FAULT VIEW ----------
  function fillPoleForm(pole) {
    $("rep-pole").value = pole.poleId;
    $("rep-road").value = pole.road;
    $("rep-ward").value = pole.ward;
    $("rep-lat").value = pole.lat;
    $("rep-lng").value = pole.lng;
    $("report-map-hint").textContent = `Selected Pole ${pole.poleId} • ${pole.road} (${pole.watt})`;
    checkDuplicatePole(pole.poleId);
  }

  function checkDuplicatePole(poleId) {
    const existing = window.LuminaStore.findOpenByPole(poleId);
    const dupBox = $("duplicate-alert");
    if (existing) {
      dupBox.style.display = "flex";
      dupBox.innerHTML = `
        <div>
          <strong>Existing Active Report Detected for ${escapeHtml(existing.poleId)}!</strong>
          <div>Complaint <span class="mono-tag">${escapeHtml(existing.id)}</span> (${escapeHtml(existing.faultType)}) is already <strong>${escapeHtml(existing.status)}</strong> with ${existing.confirmations} citizen confirmations.</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" onclick="window.AppActions.upvote('${existing.id}')">Confirm (+1)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.AppActions.trackById('${existing.id}')">View</button>
        </div>`;
    } else {
      dupBox.style.display = "none";
    }
  }

  function renderReportView() {
    const list = window.LuminaStore.getAll();
    window.LuminaMap.render("report-map-canvas", {
      mode: "select",
      complaints: list,
      selectedPin: selectedReportPin,
      onSelectPole: (pole) => {
        selectedReportPin = { x: pole.x, y: pole.y, poleId: pole.poleId, lat: pole.lat, lng: pole.lng };
        fillPoleForm(pole);
        renderReportView();
        showToast(`Snapped to Pole ${pole.poleId}`, "success");
      },
      onClickEmpty: (pt) => {
        selectedReportPin = { x: pt.x, y: pt.y, poleId: "", lat: pt.lat, lng: pt.lng };
        $("rep-pole").value = `BLR-GPS-${Math.floor(100 + Math.random() * 899)}`;
        $("rep-lat").value = pt.lat;
        $("rep-lng").value = pt.lng;
        if (!$("rep-road").value) $("rep-road").value = "Custom GPS Pin — Mallathahalli / Nagarbhavi Sector";
        $("report-map-hint").textContent = `Custom Pin Dropped at ${pt.lat}° N, ${pt.lng}° E`;
        checkDuplicatePole("");
        renderReportView();
      }
    });
  }

  function handlePhotoFile(file, callback) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function setReportPhotoPreview(dataUrl) {
    uploadedPhotoData = dataUrl;
    const box = $("rep-photo-preview");
    if (dataUrl) {
      box.style.display = "block";
      box.querySelector("img").src = dataUrl;
    } else {
      box.style.display = "none";
    }
  }

  function openReceiptModal(complaint) {
    $("receipt-content").innerHTML = `
      <div style="text-align:center;margin-bottom:16px;">
        <div style="width:52px;height:52px;border-radius:50%;background:#d1fae5;color:#047857;display:inline-flex;align-items:center;justify-content:center;font-size:1.6rem;margin-bottom:8px;">✓</div>
        <h3 style="font-size:1.3rem;">Fault Report Successfully Submitted</h3>
        <p style="color:#64748b;font-size:0.88rem;">Your complaint has been logged into the Municipal Street Lighting Registry.</p>
      </div>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:16px;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px dashed #cbd5e1;padding-bottom:10px;margin-bottom:10px;">
          <div>
            <div style="font-size:0.74rem;color:#64748b;text-transform:uppercase;font-weight:700;">Official Tracking ID</div>
            <div style="font-size:1.35rem;font-weight:800;font-family:var(--font-mono);color:#0f172a;">${escapeHtml(complaint.id)}</div>
          </div>
          <div style="text-align:right;">
            ${priorityBadge(complaint.priority)}
            <div style="font-size:0.74rem;color:#64748b;margin-top:4px;">${escapeHtml(complaint.createdAt)}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.84rem;">
          <div><strong>Pole ID:</strong> <span class="mono-tag">${escapeHtml(complaint.poleId)}</span></div>
          <div><strong>Fault:</strong> ${escapeHtml(complaint.faultType)}</div>
          <div><strong>Location:</strong> ${escapeHtml(complaint.road)}</div>
          <div><strong>Ward:</strong> ${escapeHtml(complaint.ward)}</div>
          <div><strong>GPS Coords:</strong> ${complaint.lat}° N, ${complaint.lng}° E</div>
          <div><strong>SLA Target:</strong> ${complaint.priority === "Critical" ? "Within 4 Hours" : complaint.priority === "High" ? "Within 24 Hours" : "Within 48 Hours"}</div>
        </div>
      </div>
      <p style="font-size:0.8rem;color:#64748b;text-align:center;">Save your Tracking ID <strong>${escapeHtml(complaint.id)}</strong> to monitor technician assignment and repair photos.</p>
    `;
    $("receipt-track-btn").onclick = () => {
      closeModal("receipt-modal");
      activeTrackId = complaint.id;
      switchView("track");
    };
    openModal("receipt-modal");
  }

  // ---------- TRACK & PUBLIC FEED VIEW ----------
  function renderTrackView() {
    const list = window.LuminaStore.getAll();
    const query = ($("track-search-input").value || "").trim().toLowerCase();
    const statusFilter = $("feed-status-filter").value;

    // Render Selected Complaint Detail Panel
    let target = window.LuminaStore.getById(activeTrackId);
    if (!target && list.length > 0) target = list[0];

    const detailBox = $("track-detail-card");
    if (!target) {
      detailBox.innerHTML = `<div class="card-body"><p>No complaints found.</p></div>`;
    } else {
      const stages = ["Pending", "Assigned", "In Progress", "Resolved"];
      const stageIdx = Math.max(0, stages.indexOf(target.status));

      detailBox.innerHTML = `
        <div class="card-header">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="mono-tag" style="font-size:0.9rem;">${escapeHtml(target.id)}</span>
              ${statusBadge(target.status)}
              ${priorityBadge(target.priority)}
            </div>
            <div class="card-subtitle" style="margin-top:4px;">Pole <strong>${escapeHtml(target.poleId)}</strong> • ${escapeHtml(target.road)} • ${escapeHtml(target.ward)}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" onclick="window.AppActions.upvote('${target.id}')">👍 Confirm Outage (${target.confirmations})</button>
            <button class="btn btn-outline btn-sm no-print" onclick="window.print()">🖨 Print Receipt</button>
          </div>
        </div>
        <div class="card-body">
          <!-- 4-Step Progress Stepper -->
          <div class="stepper">
            ${stages.map((st, idx) => {
              const cls = idx < stageIdx || (idx === 3 && stageIdx === 3) ? "done" : idx === stageIdx ? "current" : "";
              const subs = ["Citizen logged", "Squad allocated", "Field repair", "Light restored"];
              return `
                <div class="stepper-item ${cls}">
                  <div class="stepper-circle">${idx < stageIdx || (idx === 3 && stageIdx === 3) ? "✓" : idx + 1}</div>
                  <div class="stepper-label">${st}</div>
                  <div class="stepper-sub">${subs[idx]}</div>
                </div>`;
            }).join("")}
          </div>

          <div class="grid-2" style="margin-top:18px;">
            <div>
              <h4 style="font-size:0.95rem;margin-bottom:10px;">Complaint Details</h4>
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;font-size:0.86rem;display:grid;gap:7px;">
                <div><strong>Fault Category:</strong> ${escapeHtml(target.faultType)}</div>
                <div><strong>Description:</strong> ${escapeHtml(target.description)}</div>
                <div><strong>Landmark:</strong> ${escapeHtml(target.landmark || "—")}</div>
                <div><strong>GPS Coordinates:</strong> <span class="mono-tag">${target.lat}° N, ${target.lng}° E</span></div>
                <div><strong>Reported By:</strong> ${escapeHtml(target.citizenName)} (${escapeHtml(target.citizenPhone.slice(0, 4))}****${escapeHtml(target.citizenPhone.slice(-2))})</div>
                <div><strong>Assigned Squad:</strong> ${escapeHtml(target.assignedSquad)}</div>
                <div><strong>Last Updated:</strong> ${escapeHtml(target.updatedAt)}</div>
              </div>

              <h4 style="font-size:0.95rem;margin:16px 0 10px;">Activity Audit Trail</h4>
              <div class="timeline-list">
                ${(target.timeline || []).map((t) => `
                  <div class="timeline-entry">
                    <div class="timeline-time">${escapeHtml(t.time)}</div>
                    <div class="timeline-title">${escapeHtml(t.title)}</div>
                    <div class="timeline-note">${escapeHtml(t.note)}</div>
                  </div>
                `).join("")}
              </div>
            </div>

            <div>
              <h4 style="font-size:0.95rem;margin-bottom:10px;">Visual Evidence</h4>
              <div style="display:grid;gap:12px;">
                <div class="photo-preview-box" style="margin-top:0;">
                  <img src="${target.photo}" alt="Reported fault evidence" />
                </div>
                ${target.repairPhoto ? `
                  <div>
                    <div style="font-size:0.8rem;font-weight:700;color:#047857;margin-bottom:5px;">✓ Post-Repair Verification Photo</div>
                    <div class="photo-preview-box" style="margin-top:0;border-color:#10b981;">
                      <img src="${target.repairPhoto}" alt="Repaired streetlight proof" />
                    </div>
                  </div>
                ` : ""}
              </div>

              ${target.status === "Resolved" ? renderFeedbackBlock(target) : `
                <div class="alert-banner alert-info" style="margin-top:14px;margin-bottom:0;">
                  <div><strong>Live Monitoring Active:</strong> Once our maintenance crew resolves this fault, you can verify the repair photo and submit a satisfaction rating here.</div>
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    }

    // Render Public Community Feed
    const filtered = list.filter((c) => {
      const matchesStatus = statusFilter === "All" || c.status === statusFilter;
      const matchesQuery =
        !query ||
        c.id.toLowerCase().includes(query) ||
        c.poleId.toLowerCase().includes(query) ||
        c.road.toLowerCase().includes(query) ||
        c.citizenPhone.includes(query);
      return matchesStatus && matchesQuery;
    });

    $("public-feed-grid").innerHTML = filtered.length
      ? filtered.map((c) => `
        <div class="complaint-card" style="${c.id === activeTrackId ? "border-color:#2563eb;box-shadow:0 0 0 2px rgba(37,99,235,0.18);" : ""}">
          <div class="complaint-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="mono-tag">${escapeHtml(c.id)}</span>
              ${statusBadge(c.status)}
            </div>
            <h4 style="font-size:0.95rem;">${escapeHtml(c.faultType)}</h4>
            <div style="font-size:0.82rem;color:#475569;">📍 ${escapeHtml(c.road)}</div>
            <div style="font-size:0.77rem;color:#64748b;">Pole: <strong>${escapeHtml(c.poleId)}</strong> • ${escapeHtml(c.ward)}</div>
          </div>
          <div class="complaint-card-footer">
            <span style="font-size:0.78rem;color:#64748b;">👍 ${c.confirmations} confirmed</span>
            <button class="btn btn-blue btn-sm" onclick="window.AppActions.trackById('${c.id}')">Inspect</button>
          </div>
        </div>
      `).join("")
      : `<div style="grid-column:1/-1;text-align:center;padding:30px;color:#64748b;">No complaints match your filter criteria.</div>`;
  }

  function renderFeedbackBlock(c) {
    if (c.rating > 0) {
      return `
        <div class="alert-banner alert-success" style="margin-top:14px;margin-bottom:0;display:block;">
          <div style="font-weight:700;margin-bottom:4px;">Citizen Verification Recorded (${"★".repeat(c.rating)}${"☆".repeat(5 - c.rating)})</div>
          <div style="font-size:0.84rem;">"${escapeHtml(c.feedback || "Verified as resolved.")}"</div>
        </div>`;
    }
    return `
      <div style="margin-top:14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;">
        <div style="font-weight:700;font-size:0.9rem;margin-bottom:6px;">Rate This Repair</div>
        <div class="star-row" id="feedback-stars">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn ${n <= selectedRating ? "active" : ""}" onclick="window.AppActions.setRating(${n})">★</button>`).join("")}
        </div>
        <textarea id="feedback-comment" class="form-control" style="margin-top:8px;min-height:60px;" placeholder="Is the street light working brightly now? Share feedback..."></textarea>
        <button type="button" class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="window.AppActions.submitRating('${c.id}')">Submit Citizen Verification</button>
      </div>`;
  }

  // ---------- ADMIN COMMAND CENTER VIEW ----------
  function renderAdminView() {
    $("admin-login-box").style.display = isAdminLoggedIn ? "none" : "block";
    $("admin-dashboard").style.display = isAdminLoggedIn ? "block" : "none";
    if (!isAdminLoggedIn) return;

    const list = window.LuminaStore.getAll();
    const pending = list.filter((c) => c.status === "Pending").length;
    const assigned = list.filter((c) => c.status === "Assigned").length;
    const progress = list.filter((c) => c.status === "In Progress").length;
    const resolved = list.filter((c) => c.status === "Resolved").length;
    const rated = list.filter((c) => c.rating > 0);
    const avgRating = rated.length ? (rated.reduce((s, c) => s + c.rating, 0) / rated.length).toFixed(1) : "4.8";
    const ratePct = list.length ? Math.round((resolved / list.length) * 100) : 0;

    $("adm-kpi-open").textContent = pending + assigned + progress;
    $("adm-kpi-critical").textContent = list.filter((c) => c.status !== "Resolved" && c.priority === "Critical").length;
    $("adm-kpi-resolved").textContent = `${resolved} (${ratePct}%)`;
    $("adm-kpi-rating").textContent = `${avgRating} ★`;

    // Render Live GIS Map
    window.LuminaMap.render("admin-map-canvas", {
      mode: "admin",
      complaints: list,
      onClickComplaint: (compId) => openAdminEditModal(compId)
    });

    // Render Charts
    window.LuminaCharts.drawDonut("chart-status", [
      { label: "Pending", value: pending, color: "#ef4444" },
      { label: "Assigned", value: assigned, color: "#8b5cf6" },
      { label: "In Progress", value: progress, color: "#f59e0b" },
      { label: "Resolved", value: resolved, color: "#10b981" }
    ]);

    const faultCounts = {};
    window.LuminaStore.FAULT_TYPES.forEach((ft) => (faultCounts[ft] = 0));
    list.forEach((c) => {
      faultCounts[c.faultType] = (faultCounts[c.faultType] || 0) + 1;
    });
    const barColors = ["#2563eb", "#f59e0b", "#ef4444", "#8b5cf6", "#0ea5e9", "#10b981"];
    window.LuminaCharts.drawHorizontalBars(
      "chart-faults",
      Object.entries(faultCounts).map(([label, value], i) => ({
        label,
        value,
        color: barColors[i % barColors.length]
      }))
    );

    // Filter table
    const fStatus = $("adm-filter-status").value;
    const fWard = $("adm-filter-ward").value;
    const fSearch = ($("adm-search").value || "").trim().toLowerCase();

    const rows = list.filter((c) => {
      if (fStatus !== "All" && c.status !== fStatus) return false;
      if (fWard !== "All" && c.ward !== fWard) return false;
      if (fSearch && !(c.id.toLowerCase().includes(fSearch) || c.poleId.toLowerCase().includes(fSearch) || c.road.toLowerCase().includes(fSearch) || c.citizenName.toLowerCase().includes(fSearch))) return false;
      return true;
    });

    $("admin-table-body").innerHTML = rows.length
      ? rows.map((c) => `
        <tr>
          <td>
            <div class="mono-tag">${escapeHtml(c.id)}</div>
            <div style="font-size:0.74rem;color:#64748b;margin-top:3px;">${escapeHtml(c.createdAt)}</div>
          </td>
          <td>
            <div style="font-weight:700;">${escapeHtml(c.poleId)}</div>
            <div style="font-size:0.8rem;color:#475569;">${escapeHtml(c.road)}</div>
            <div style="font-size:0.74rem;color:#64748b;">${escapeHtml(c.ward)}</div>
          </td>
          <td>
            <div style="font-weight:600;">${escapeHtml(c.faultType)}</div>
            <div style="font-size:0.76rem;color:#64748b;">👍 ${c.confirmations} citizen confirmations</div>
          </td>
          <td>${priorityBadge(c.priority)}</td>
          <td>${statusBadge(c.status)}</td>
          <td style="font-size:0.8rem;color:#334155;">${escapeHtml(c.assignedSquad)}</td>
          <td>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-blue btn-sm" onclick="window.AppActions.editComplaint('${c.id}')">Manage</button>
              <button class="btn btn-outline btn-sm" onclick="window.AppActions.printWorkOrder('${c.id}')">Order</button>
            </div>
          </td>
        </tr>
      `).join("")
      : `<tr><td colspan="7" style="text-align:center;padding:24px;color:#64748b;">No matching complaints found.</td></tr>`;
  }

  function openAdminEditModal(id) {
    const c = window.LuminaStore.getById(id);
    if (!c) return;
    activeAdminEditId = id;
    adminRepairPhotoData = c.repairPhoto || "";

    $("adm-edit-title").textContent = `Manage Complaint ${c.id}`;
    $("adm-edit-summary").innerHTML = `
      <div style="display:grid;grid-template-columns:120px 1fr;gap:14px;align-items:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:16px;">
        <img src="${c.photo}" alt="Evidence" style="width:120px;height:82px;object-fit:cover;border-radius:8px;" />
        <div style="font-size:0.84rem;">
          <div style="font-weight:700;font-size:0.95rem;">${escapeHtml(c.faultType)} — <span class="mono-tag">${escapeHtml(c.poleId)}</span></div>
          <div style="color:#475569;">📍 ${escapeHtml(c.road)} (${escapeHtml(c.ward)})</div>
          <div style="color:#64748b;margin-top:3px;">Citizen: ${escapeHtml(c.citizenName)} (${escapeHtml(c.citizenPhone)}) • 👍 ${c.confirmations} confirmed</div>
        </div>
      </div>
    `;

    $("adm-edit-status").value = c.status;
    $("adm-edit-priority").value = c.priority;
    $("adm-edit-squad").value = c.assignedSquad;
    $("adm-edit-note").value = "";

    const preview = $("adm-repair-preview");
    if (adminRepairPhotoData) {
      preview.style.display = "block";
      preview.querySelector("img").src = adminRepairPhotoData;
    } else {
      preview.style.display = "none";
    }

    openModal("admin-edit-modal");
  }

  function printWorkOrder(id) {
    const c = window.LuminaStore.getById(id);
    if (!c) return;
    const w = window.open("", "_blank", "width=760,height=680");
    w.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>Work Order — ${c.id}</title>
        <style>
          body { font-family: 'Segoe UI', system-ui, sans-serif; padding: 32px; color: #0f172a; }
          .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 20px; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; }
          .box { border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 8px; }
          .lbl { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
          .val { font-size: 15px; font-weight: 700; margin-top: 2px; }
          img { max-width: 100%; height: 210px; object-fit: cover; border-radius: 8px; border: 1px solid #cbd5e1; }
          .sign { display: flex; justify-content: space-between; margin-top: 42px; padding-top: 16px; border-top: 1px dashed #94a3b8; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="hdr">
          <div>
            <h2 style="margin:0;">LuminaGrid — Municipal Street Lighting</h2>
            <div style="color:#475569;font-size:13px;">Official Field Maintenance Work Order</div>
          </div>
          <div style="text-align:right;">
            <div style="font-family:monospace;font-size:20px;font-weight:800;">${c.id}</div>
            <div style="font-size:12px;color:#64748b;">Issued: ${new Date().toLocaleString()}</div>
          </div>
        </div>
        <div class="grid">
          <div class="box"><div class="lbl">Pole ID</div><div class="val">${c.poleId}</div></div>
          <div class="box"><div class="lbl">Priority / Status</div><div class="val">${c.priority} — ${c.status}</div></div>
          <div class="box"><div class="lbl">Location & Road</div><div class="val">${c.road}</div></div>
          <div class="box"><div class="lbl">Ward & GPS</div><div class="val">${c.ward} (${c.lat}, ${c.lng})</div></div>
          <div class="box"><div class="lbl">Fault Category</div><div class="val">${c.faultType}</div></div>
          <div class="box"><div class="lbl">Assigned Maintenance Squad</div><div class="val">${c.assignedSquad}</div></div>
        </div>
        <div class="box" style="margin-bottom:18px;">
          <div class="lbl">Citizen Fault Description</div>
          <div style="margin-top:4px;font-size:14px;">${c.description}</div>
        </div>
        <img src="${c.photo}" alt="Site Photo" />
        <div class="sign">
          <div>Control Room Officer Signature</div>
          <div>Field Technician Verification</div>
          <div>Completion Timestamp</div>
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    w.document.close();
  }

  function exportCSV() {
    const list = window.LuminaStore.getAll();
    const headers = ["TrackingID", "PoleID", "Ward", "Road", "GPS_Lat", "GPS_Lng", "FaultType", "Priority", "Status", "AssignedSquad", "CitizenName", "Confirmations", "Rating", "CreatedAt", "UpdatedAt"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      headers.join(","),
      ...list.map((c) =>
        [c.id, c.poleId, c.ward, c.road, c.lat, c.lng, c.faultType, c.priority, c.status, c.assignedSquad, c.citizenName, c.confirmations, c.rating || "", c.createdAt, c.updatedAt]
          .map(esc)
          .join(",")
      )
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `StreetLight_Complaints_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Municipal CSV report downloaded!", "success");
  }

  // ---------- Modals ----------
  function openModal(id) { $(id).classList.add("open"); }
  function closeModal(id) { $(id).classList.remove("open"); }

  // ---------- Public Global Actions ----------
  window.AppActions = {
    switchView,
    trackById: (id) => {
      activeTrackId = id;
      $("track-search-input").value = id;
      switchView("track");
    },
    upvote: async (id) => {
      const updated = await window.LuminaStore.upvoteComplaint(id);
      if (updated) {
        showToast(`Confirmed outage for ${id} (${updated.confirmations} citizens).`, "success");
        if (currentView === "home") renderHome();
        if (currentView === "track") renderTrackView();
        if (currentView === "report") checkDuplicatePole($("rep-pole").value);
      }
    },
    setRating: (n) => {
      selectedRating = n;
      document.querySelectorAll("#feedback-stars .star-btn").forEach((btn, idx) => {
        btn.classList.toggle("active", idx < n);
      });
    },
    submitRating: async (id) => {
      const comment = ($("feedback-comment").value || "").trim();
      await window.LuminaStore.submitFeedback(id, selectedRating, comment);
      showToast("Thank you! Your repair verification has been saved.", "success");
      renderTrackView();
    },
    editComplaint: openAdminEditModal,
    printWorkOrder,
    closeModal
  };

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Nav clicks
    document.querySelectorAll("[data-view]").forEach((el) => {
      el.addEventListener("click", () => switchView(el.getAttribute("data-view")));
    });

    $("mobile-menu-btn").addEventListener("click", () => {
      $("nav-links").classList.toggle("open");
    });

    // Hero quick track
    $("hero-track-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const q = $("hero-track-input").value.trim();
      if (!q) {
        switchView("track");
        return;
      }
      const found = window.LuminaStore.getAll().find(
        (c) => c.id.toLowerCase() === q.toLowerCase() || c.poleId.toLowerCase() === q.toLowerCase() || c.citizenPhone.includes(q)
      );
      if (found) {
        activeTrackId = found.id;
        $("track-search-input").value = found.id;
        switchView("track");
      } else {
        showToast(`No complaint found matching "${q}". Try SL-2026-1001.`, "error");
      }
    });

    // Report Form: Auto-priority indicator
    $("rep-fault").addEventListener("change", (e) => {
      const p = window.LuminaStore.computePriority(e.target.value);
      $("rep-priority-hint").innerHTML = `Auto-assessed severity: ${priorityBadge(p)}`;
    });

    $("rep-pole").addEventListener("input", (e) => checkDuplicatePole(e.target.value));

    // GPS Geolocation Button
    $("btn-detect-gps").addEventListener("click", () => {
      const fallbackPick = () => {
        const pole = window.LuminaStore.STREET_POLES[0];
        selectedReportPin = { x: pole.x, y: pole.y, poleId: pole.poleId, lat: pole.lat, lng: pole.lng };
        fillPoleForm(pole);
        renderReportView();
        showToast(`GPS locked near ${pole.road} (Snapped to ${pole.poleId}).`, "success");
      };

      if (!navigator.geolocation) {
        fallbackPick();
        return;
      }
      showToast("Acquiring GPS coordinates…", "info");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = +pos.coords.latitude.toFixed(5);
          const lng = +pos.coords.longitude.toFixed(5);
          $("rep-lat").value = lat;
          $("rep-lng").value = lng;
          if (!$("rep-pole").value) $("rep-pole").value = `BLR-GPS-${Math.floor(100 + Math.random() * 899)}`;
          if (!$("rep-road").value) $("rep-road").value = "Live GPS Location (Bengaluru Urban)";
          selectedReportPin = { x: 48, y: 46, poleId: "", lat, lng };
          renderReportView();
          showToast(`Live GPS locked: ${lat}° N, ${lng}° E`, "success");
        },
        () => fallbackPick(),
        { timeout: 3500 }
      );
    });

    // Pick Sample Pole (great for live demo)
    $("btn-sample-pole").addEventListener("click", () => {
      const poles = window.LuminaStore.STREET_POLES;
      const pick = poles[Math.floor(Math.random() * poles.length)];
      selectedReportPin = { x: pick.x, y: pick.y, poleId: pick.poleId, lat: pick.lat, lng: pick.lng };
      fillPoleForm(pick);
      renderReportView();
      showToast(`Demo pole selected: ${pick.poleId}`, "info");
    });

    // Photo File Upload
    $("rep-photo-input").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) {
        handlePhotoFile(file, (dataUrl) => {
          setReportPhotoPreview(dataUrl);
          showToast("Photo attached and compressed.", "success");
        });
      }
    });

    // Sample Fault Photo Generator buttons
    document.querySelectorAll("[data-sample-photo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const type = btn.getAttribute("data-sample-photo");
        const pole = $("rep-pole").value || "BLR-W129-P112";
        const img = window.LuminaStore.generateRealisticFaultPhoto(type, pole, false);
        setReportPhotoPreview(img);
        $("rep-fault").value = type;
        $("rep-priority-hint").innerHTML = `Auto-assessed severity: ${priorityBadge(window.LuminaStore.computePriority(type))}`;
        showToast(`Sample ${type} photo attached.`, "success");
      });
    });

    $("btn-clear-photo").addEventListener("click", () => {
      setReportPhotoPreview("");
      $("rep-photo-input").value = "";
    });

    // Submit Citizen Report
    $("report-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        poleId: $("rep-pole").value.trim(),
        road: $("rep-road").value.trim(),
        ward: $("rep-ward").value,
        landmark: $("rep-landmark").value.trim(),
        lat: $("rep-lat").value || 12.9614,
        lng: $("rep-lng").value || 77.5062,
        mapX: selectedReportPin ? selectedReportPin.x : 45,
        mapY: selectedReportPin ? selectedReportPin.y : 45,
        faultType: $("rep-fault").value,
        description: $("rep-desc").value.trim(),
        citizenName: $("rep-name").value.trim(),
        citizenPhone: $("rep-phone").value.trim(),
        photo: uploadedPhotoData
      };

      const created = await window.LuminaStore.createComplaint(payload);
      e.target.reset();
      setReportPhotoPreview("");
      selectedReportPin = null;
      $("duplicate-alert").style.display = "none";
      $("rep-priority-hint").innerHTML = `Auto-assessed severity: ${priorityBadge("High")}`;
      renderReportView();
      openReceiptModal(created);
      showToast(`Complaint ${created.id} submitted!`, "success");
    });

    // Track Search & Filter
    $("track-search-btn").addEventListener("click", () => {
      const q = $("track-search-input").value.trim().toLowerCase();
      if (q) {
        const match = window.LuminaStore.getAll().find(
          (c) => c.id.toLowerCase() === q || c.poleId.toLowerCase() === q || c.citizenPhone.includes(q)
        );
        if (match) {
          activeTrackId = match.id;
          showToast(`Loaded complaint ${match.id}`, "success");
        } else {
          showToast("No exact ID match — showing filtered feed below.", "info");
        }
      }
      renderTrackView();
    });

    $("track-search-input").addEventListener("input", renderTrackView);
    $("feed-status-filter").addEventListener("change", renderTrackView);

    // Admin Login
    $("admin-login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = $("adm-user").value.trim();
      const p = $("adm-pass").value.trim();
      if ((u === "admin@luminagrid.gov.in" || u === "admin") && p === "admin123") {
        isAdminLoggedIn = true;
        showToast("Welcome to Municipal Control Room.", "success");
        renderAdminView();
      } else {
        showToast("Invalid credentials. Use admin@luminagrid.gov.in / admin123", "error");
      }
    });

    $("btn-demo-admin").addEventListener("click", () => {
      isAdminLoggedIn = true;
      showToast("Logged in via Demo Officer Access.", "success");
      renderAdminView();
    });

    $("btn-admin-logout").addEventListener("click", () => {
      isAdminLoggedIn = false;
      showToast("Signed out of Control Room.", "info");
      renderAdminView();
    });

    // Admin Filters & Exports
    $("adm-filter-status").addEventListener("change", renderAdminView);
    $("adm-filter-ward").addEventListener("change", renderAdminView);
    $("adm-search").addEventListener("input", renderAdminView);
    $("btn-export-csv").addEventListener("click", exportCSV);

    $("btn-reset-demo").addEventListener("click", async () => {
      if (confirm("Reset all records back to the original 8 Bengaluru demo complaints?")) {
        await window.LuminaStore.resetDemoData();
        showToast("Demo dataset restored cleanly.", "success");
        renderAdminView();
      }
    });

    // Admin Repair Proof Photo
    $("adm-repair-photo-input").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) {
        handlePhotoFile(file, (dataUrl) => {
          adminRepairPhotoData = dataUrl;
          const p = $("adm-repair-preview");
          p.style.display = "block";
          p.querySelector("img").src = dataUrl;
        });
      }
    });

    $("btn-gen-repair-photo").addEventListener("click", () => {
      const c = window.LuminaStore.getById(activeAdminEditId);
      adminRepairPhotoData = window.LuminaStore.generateRealisticFaultPhoto(
        c ? c.faultType : "Complete Light Outage",
        c ? c.poleId : "BLR-POLE",
        true
      );
      const p = $("adm-repair-preview");
      p.style.display = "block";
      p.querySelector("img").src = adminRepairPhotoData;
      showToast("Sample verified repair photo attached.", "success");
    });

    // Admin Save Changes
    $("btn-adm-save").addEventListener("click", async () => {
      if (!activeAdminEditId) return;
      const newStatus = $("adm-edit-status").value;
      const updates = {
        status: newStatus,
        priority: $("adm-edit-priority").value,
        assignedSquad: $("adm-edit-squad").value,
        repairPhoto: adminRepairPhotoData
      };
      // Automatically attach repair proof photo if marked resolved and none uploaded
      if (newStatus === "Resolved" && !updates.repairPhoto) {
        const c = window.LuminaStore.getById(activeAdminEditId);
        updates.repairPhoto = window.LuminaStore.generateRealisticFaultPhoto(c.faultType, c.poleId, true);
      }
      const note = $("adm-edit-note").value.trim();
      await window.LuminaStore.updateComplaint(activeAdminEditId, updates, note);
      closeModal("admin-edit-modal");
      showToast(`Complaint ${activeAdminEditId} updated to ${newStatus}.`, "success");
      renderAdminView();
    });

    $("btn-adm-delete").addEventListener("click", async () => {
      if (!activeAdminEditId) return;
      if (confirm(`Permanently delete complaint ${activeAdminEditId}?`)) {
        await window.LuminaStore.deleteComplaint(activeAdminEditId);
        closeModal("admin-edit-modal");
        showToast(`Complaint ${activeAdminEditId} deleted.`, "info");
        renderAdminView();
      }
    });
  }

  // ---------- Bootstrap ----------
  async function bootstrap() {
    const info = await window.LuminaStore.init();
    const statusPill = $("storage-mode-pill");
    if (info.backendOnline) {
      statusPill.innerHTML = `<span class="dot-live"></span> SQLite Server Connected (Live DB)`;
    } else {
      statusPill.innerHTML = `<span class="dot-local"></span> Standalone Browser Mode (LocalStorage)`;
    }

    // Populate squad select in admin modal
    $("adm-edit-squad").innerHTML = window.LuminaStore.SQUADS.map(
      (s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`
    ).join("");

    bindEvents();
    renderHome();
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
