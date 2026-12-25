/* ==========================================================================
   LuminaGrid — Interactive Ward Street Light GIS Map Engine (Pure SVG)
   Renders Bengaluru Nagarbhavi / Mallathahalli / Dr. AIT road network,
   interactive pole snapping, live fault status overlays, and custom pin drops.
   ========================================================================== */

window.LuminaMap = (function () {
  function statusColor(status) {
    if (status === "Resolved") return "#10b981";
    if (status === "In Progress") return "#f59e0b";
    if (status === "Assigned") return "#8b5cf6";
    return "#ef4444";
  }

  function render(containerId, options) {
    const el = document.getElementById(containerId);
    if (!el) return;

    const {
      mode = "view", // "select" | "admin" | "view"
      complaints = [],
      selectedPin = null, // { x, y, poleId }
      onSelectPole = null,
      onClickComplaint = null,
      onClickEmpty = null
    } = options;

    // Map open complaints by poleId
    const openByPole = {};
    complaints.forEach((c) => {
      if (!openByPole[c.poleId] || c.status !== "Resolved") {
        openByPole[c.poleId] = c;
      }
    });

    const poles = window.LuminaStore.STREET_POLES;

    // Build SVG road grid + green parks + lake + landmarks + poles
    let svg = `
    <svg viewBox="0 0 1000 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interactive Bengaluru Ward Street Light Map">
      <defs>
        <pattern id="grid-${containerId}" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#1e293b" stroke-width="1"/>
        </pattern>
        <filter id="glow-${containerId}" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>

      <!-- Base Dark GIS Canvas -->
      <rect width="1000" height="620" fill="#0d1628"/>
      <rect width="1000" height="620" fill="url(#grid-${containerId})"/>

      <!-- Mallathahalli Lake -->
      <path d="M 355 88 Q 415 58 478 88 Q 510 132 465 170 Q 395 190 348 148 Q 328 115 355 88 Z"
            fill="#0c3454" stroke="#1d4ed8" stroke-width="2" opacity="0.85"/>
      <text x="415" y="132" text-anchor="middle" fill="#60a5fa" font-size="12" font-weight="700" font-family="sans-serif">Mallathahalli Lake</text>

      <!-- Jnana Bharathi Green Campus -->
      <rect x="40" y="395" width="235" height="175" rx="16" fill="#0c2c24" stroke="#065f46" stroke-width="1.5" opacity="0.8"/>
      <text x="155" y="490" text-anchor="middle" fill="#34d399" font-size="12" font-weight="700" font-family="sans-serif">Jnana Bharathi Campus</text>

      <!-- Dr. AIT Campus Highlight -->
      <rect x="190" y="220" width="130" height="72" rx="10" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="255" y="253" text-anchor="middle" fill="#fbbf24" font-size="12" font-weight="800" font-family="sans-serif">Dr. AIT Campus</text>
      <text x="255" y="270" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="sans-serif">Mallathahalli</text>

      <!-- Arterial Roads -->
      <!-- Outer Ring Road -->
      <path d="M 0 135 Q 340 120 640 125 T 1000 175" fill="none" stroke="#334155" stroke-width="18" stroke-linecap="round"/>
      <path d="M 0 135 Q 340 120 640 125 T 1000 175" fill="none" stroke="#64748b" stroke-width="1.5" stroke-dasharray="10 8"/>
      <text x="585" y="106" fill="#94a3b8" font-size="11" font-weight="700" font-family="sans-serif">OUTER RING ROAD (ORR)</text>

      <!-- Dr. AIT Main Road & Nagarbhavi Road -->
      <path d="M 85 310 L 340 245 L 545 360 L 890 420" fill="none" stroke="#293548" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="415" y="318" fill="#94a3b8" font-size="10.5" font-weight="700" font-family="sans-serif">Dr. AIT — Nagarbhavi Main Rd</text>

      <!-- North-South Feeder Roads -->
      <path d="M 240 0 L 240 265 L 200 620" fill="none" stroke="#243044" stroke-width="11"/>
      <path d="M 540 125 L 540 365 L 605 620" fill="none" stroke="#243044" stroke-width="11"/>
      <path d="M 730 135 L 720 295 L 855 430 L 840 620" fill="none" stroke="#243044" stroke-width="12"/>
      <path d="M 120 132 L 120 385" fill="none" stroke="#1f2937" stroke-width="9"/>

      <!-- Nagarbhavi Circle -->
      <circle cx="720" cy="275" r="22" fill="#1e293b" stroke="#475569" stroke-width="6"/>
      <text x="720" y="315" text-anchor="middle" fill="#cbd5e1" font-size="11" font-weight="700" font-family="sans-serif">Nagarbhavi Circle</text>
      <text x="540" y="388" text-anchor="middle" fill="#94a3b8" font-size="10.5" font-weight="600" font-family="sans-serif">BDA Complex Rd</text>
      <text x="845" y="454" text-anchor="middle" fill="#94a3b8" font-size="10.5" font-weight="600" font-family="sans-serif">Chandra Layout 80ft Rd</text>
    `;

    // Render all standard GIS street poles
    poles.forEach((p) => {
      const cx = (p.x / 100) * 1000;
      const cy = (p.y / 100) * 620;
      const comp = openByPole[p.poleId];
      const isSelected = selectedPin && selectedPin.poleId === p.poleId;

      let color = "#38bdf8"; // Normal operational pole
      let radius = 8;
      if (comp) {
        color = statusColor(comp.status);
        radius = comp.status === "Resolved" ? 8 : 11;
      }

      svg += `<g class="pole-marker" data-pole="${p.poleId}" data-comp="${comp ? comp.id : ""}">`;
      if (comp && comp.status !== "Resolved") {
        svg += `<circle cx="${cx}" cy="${cy}" r="${radius + 9}" fill="${color}" opacity="0.22"/>`;
      }
      if (isSelected) {
        svg += `<circle cx="${cx}" cy="${cy}" r="22" fill="none" stroke="#fbbf24" stroke-width="3" stroke-dasharray="5 3"/>`;
      }
      svg += `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}" stroke="#0b1324" stroke-width="2.5" filter="url(#glow-${containerId})"/>`;
      svg += `<text x="${cx}" y="${cy - 15}" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="700" font-family="monospace">${p.poleId.slice(-4)}</text>`;
      svg += `</g>`;
    });

    // Render any custom complaints not tied to a standard pole
    complaints.forEach((c) => {
      const isStandard = poles.some((p) => p.poleId === c.poleId);
      if (!isStandard) {
        const cx = ((c.mapX || 50) / 100) * 1000;
        const cy = ((c.mapY || 50) / 100) * 620;
        const color = statusColor(c.status);
        svg += `<g class="pole-marker" data-pole="${c.poleId}" data-comp="${c.id}">`;
        svg += `<circle cx="${cx}" cy="${cy}" r="18" fill="${color}" opacity="0.22"/>`;
        svg += `<circle cx="${cx}" cy="${cy}" r="10" fill="${color}" stroke="#ffffff" stroke-width="2"/>`;
        svg += `<text x="${cx}" y="${cy - 14}" text-anchor="middle" fill="#fde047" font-size="10" font-weight="700" font-family="monospace">${c.id.slice(-4)}</text>`;
        svg += `</g>`;
      }
    });

    // Render custom dropped pin if user clicked open map space
    if (selectedPin && !selectedPin.poleId) {
      const px = (selectedPin.x / 100) * 1000;
      const py = (selectedPin.y / 100) * 620;
      svg += `
        <g>
          <circle cx="${px}" cy="${py}" r="18" fill="#fbbf24" opacity="0.28"/>
          <circle cx="${px}" cy="${py}" r="9" fill="#fbbf24" stroke="#0b1324" stroke-width="2.5"/>
          <text x="${px}" y="${py - 16}" text-anchor="middle" fill="#fde047" font-size="11" font-weight="800" font-family="sans-serif">NEW PIN</text>
        </g>`;
    }

    svg += `</svg>`;
    el.innerHTML = svg;

    // Event delegation on SVG
    const svgEl = el.querySelector("svg");
    svgEl.addEventListener("click", (evt) => {
      const marker = evt.target.closest(".pole-marker");
      if (marker) {
        const poleId = marker.getAttribute("data-pole");
        const compId = marker.getAttribute("data-comp");
        const poleObj = poles.find((p) => p.poleId === poleId);

        if (mode === "select" && poleObj && onSelectPole) {
          onSelectPole(poleObj);
          return;
        }
        if (compId && onClickComplaint) {
          onClickComplaint(compId);
          return;
        }
        if (poleObj && onSelectPole) {
          onSelectPole(poleObj);
          return;
        }
      } else if (mode === "select" && onClickEmpty) {
        const rect = svgEl.getBoundingClientRect();
        const xPct = Math.max(4, Math.min(96, ((evt.clientX - rect.left) / rect.width) * 100));
        const yPct = Math.max(5, Math.min(95, ((evt.clientY - rect.top) / rect.height) * 100));
        // Convert SVG coordinates into realistic Bengaluru Nagarbhavi GPS coords
        const lat = +(12.974 - (yPct / 100) * 0.028).toFixed(5);
        const lng = +(77.492 + (xPct / 100) * 0.038).toFixed(5);
        onClickEmpty({ x: xPct, y: yPct, lat, lng });
      }
    });
  }

  return { render };
})();
