/* ==========================================================================
   LuminaGrid — Lightweight Pure Canvas Analytics Charts (Offline-Ready)
   ========================================================================== */

window.LuminaCharts = (function () {
  function drawDonut(canvasId, items) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const W = 420, H = 220;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    const cx = 108, cy = 110, rOuter = 78, rInner = 48;
    let start = -Math.PI / 2;

    items.forEach((it) => {
      const slice = (it.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, start, start + slice);
      ctx.arc(cx, cy, rInner, start + slice, start, true);
      ctx.closePath();
      ctx.fillStyle = it.color;
      ctx.fill();
      start += slice;
    });

    // Center total label
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(items.reduce((s, i) => s + i.value, 0)), cx, cy + 5);
    ctx.fillStyle = "#64748b";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillText("TOTAL", cx, cy + 22);

    // Legend on right
    let ly = 44;
    items.forEach((it) => {
      const pct = Math.round((it.value / total) * 100);
      ctx.fillStyle = it.color;
      ctx.beginPath();
      ctx.roundRect(218, ly - 10, 12, 12, 3);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(it.label, 238, ly);

      ctx.fillStyle = "#64748b";
      ctx.font = "700 12px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${it.value} (${pct}%)`, W - 12, ly);
      ly += 38;
    });
  }

  function drawHorizontalBars(canvasId, items) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const W = 460, H = 220;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const maxVal = Math.max(...items.map((i) => i.value), 1);
    const barLeft = 178;
    const maxBarW = W - barLeft - 46;
    const rowH = Math.min(34, (H - 16) / Math.max(items.length, 1));

    items.forEach((it, idx) => {
      const y = 14 + idx * rowH;
      // Label
      ctx.fillStyle = "#334155";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.textAlign = "right";
      const shortLabel = it.label.length > 24 ? it.label.slice(0, 23) + "…" : it.label;
      ctx.fillText(shortLabel, barLeft - 10, y + 14);

      // Track
      ctx.fillStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.roundRect(barLeft, y + 2, maxBarW, 18, 6);
      ctx.fill();

      // Bar fill
      const bw = Math.max(6, (it.value / maxVal) * maxBarW);
      ctx.fillStyle = it.color || "#2563eb";
      ctx.beginPath();
      ctx.roundRect(barLeft, y + 2, bw, 18, 6);
      ctx.fill();

      // Count
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 12px monospace";
      ctx.textAlign = "left";
      ctx.fillText(String(it.value), barLeft + bw + 8, y + 15);
    });
  }

  return { drawDonut, drawHorizontalBars };
})();
