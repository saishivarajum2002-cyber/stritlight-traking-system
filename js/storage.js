/* ==========================================================================
   LuminaGrid — Storage & Realistic Data Engine
   Supports BOTH:
     1) Live Python SQLite Backend (python server.py -> /api/complaints)
     2) Zero-Setup Offline Browser Mode (localStorage fallback)
   ========================================================================== */

window.LuminaStore = (function () {
  const STORAGE_KEY = "luminagrid_complaints_v2";
  let backendOnline = false;
  let cache = [];

  // Realistic Street Light Poles around Dr. AIT, Nagarbhavi, Mallathahalli (Bengaluru)
  const STREET_POLES = [
    { poleId: "BLR-W129-P014", road: "Dr. AIT Main Road (Near Gate 1)", ward: "Ward 129 - Jnana Bharathi", lat: 12.9614, lng: 77.5062, x: 24, y: 36, watt: "90W Smart LED" },
    { poleId: "BLR-W129-P021", road: "Mallathahalli Lake Cross Road", ward: "Ward 129 - Jnana Bharathi", lat: 12.9648, lng: 77.5095, x: 42, y: 24, watt: "70W LED" },
    { poleId: "BLR-W129-P033", road: "Outer Ring Road - Papareddypalya", ward: "Ward 129 - Jnana Bharathi", lat: 12.9681, lng: 77.5152, x: 64, y: 20, watt: "150W High-Mast" },
    { poleId: "BLR-W128-P042", road: "Nagarbhavi 2nd Stage Circle", ward: "Ward 128 - Nagarbhavi", lat: 12.9602, lng: 77.5168, x: 72, y: 44, watt: "120W LED" },
    { poleId: "BLR-W128-P056", road: "BDA Complex Service Road", ward: "Ward 128 - Nagarbhavi", lat: 12.9571, lng: 77.5112, x: 54, y: 58, watt: "90W LED" },
    { poleId: "BLR-W129-P067", road: "Jnana Bharathi University East Gate", ward: "Ward 129 - Jnana Bharathi", lat: 12.9522, lng: 77.5021, x: 20, y: 72, watt: "90W LED" },
    { poleId: "BLR-W130-P074", road: "Annapoorneshwari Nagar 4th Cross", ward: "Ward 130 - Ullalu", lat: 12.9690, lng: 77.4998, x: 18, y: 20, watt: "70W LED" },
    { poleId: "BLR-W131-P088", road: "Chandra Layout 80ft Road", ward: "Ward 131 - Nayandahalli", lat: 12.9554, lng: 77.5236, x: 84, y: 66, watt: "120W LED" },
    { poleId: "BLR-W128-P092", road: "Kengeri Ring Road Bus Stop", ward: "Ward 128 - Nagarbhavi", lat: 12.9498, lng: 77.5145, x: 60, y: 80, watt: "150W High-Mast" },
    { poleId: "BLR-W130-P105", road: "Muddanapalya Main Junction", ward: "Ward 130 - Ullalu", lat: 12.9631, lng: 77.4962, x: 12, y: 48, watt: "90W LED" },
    { poleId: "BLR-W129-P112", road: "Dr. AIT Hostel Approach Lane", ward: "Ward 129 - Jnana Bharathi", lat: 12.9592, lng: 77.5044, x: 34, y: 50, watt: "70W LED" },
    { poleId: "BLR-W131-P119", road: "Vijayanagar Metro Feeder Rd", ward: "Ward 131 - Nayandahalli", lat: 12.9665, lng: 77.5260, x: 86, y: 32, watt: "120W Smart LED" }
  ];

  const SQUADS = [
    "Unassigned",
    "Squad Alpha — Nagarbhavi Electrical Unit",
    "Squad Beta — Mallathahalli Rapid Response",
    "Squad Gamma — High-Mast & Crane Team",
    "Squad Delta — Emergency Hazard Unit"
  ];

  const FAULT_TYPES = [
    "Complete Light Outage",
    "Flickering / Dim LED",
    "Exposed Wiring / Short Circuit",
    "Damaged / Tilted Pole",
    "Light Stays On During Daytime",
    "Broken Fixture / Glass Cover"
  ];

  // Procedurally generates realistic night-street photographic evidence on HTML5 Canvas
  function generateRealisticFaultPhoto(type, poleId, isRepaired) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 380;
    const ctx = canvas.getContext("2d");

    // Sky gradient (night vs repaired warm dusk)
    const sky = ctx.createLinearGradient(0, 0, 0, 250);
    if (isRepaired) {
      sky.addColorStop(0, "#0b1930");
      sky.addColorStop(1, "#1e3a5f");
    } else if (type === "Light Stays On During Daytime") {
      sky.addColorStop(0, "#38bdf8");
      sky.addColorStop(1, "#bae6fd");
    } else {
      sky.addColorStop(0, "#040812");
      sky.addColorStop(1, "#0f172a");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 380);

    // Subtle stars at night
    if (type !== "Light Stays On During Daytime") {
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      for (let i = 0; i < 36; i++) {
        const sx = (i * 97) % 620 + 10;
        const sy = (i * 53) % 160 + 10;
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
    }

    // Distant buildings silhouette
    ctx.fillStyle = type === "Light Stays On During Daytime" ? "#64748b" : "#0b1220";
    const buildings = [[0, 175, 90, 95], [95, 155, 75, 115], [180, 190, 110, 80], [390, 165, 95, 105], [495, 180, 145, 90]];
    buildings.forEach(([bx, by, bw, bh]) => ctx.fillRect(bx, by, bw, bh));

    // Road perspective
    ctx.fillStyle = type === "Light Stays On During Daytime" ? "#475569" : "#111827";
    ctx.beginPath();
    ctx.moveTo(0, 265);
    ctx.lineTo(640, 265);
    ctx.lineTo(640, 380);
    ctx.lineTo(0, 380);
    ctx.closePath();
    ctx.fill();

    // Road lane dashes
    ctx.strokeStyle = isRepaired ? "rgba(251, 191, 36, 0.75)" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.moveTo(0, 322);
    ctx.lineTo(640, 322);
    ctx.stroke();
    ctx.setLineDash([]);

    // Streetlight pole (tilted if damaged)
    ctx.save();
    ctx.translate(310, 275);
    if (!isRepaired && type === "Damaged / Tilted Pole") {
      ctx.rotate(0.18);
    }
    // Pole shaft
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -210);
    ctx.stroke();

    // Arm
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, -206);
    ctx.lineTo(82, -214);
    ctx.stroke();

    // Lamp housing
    ctx.fillStyle = "#334155";
    ctx.fillRect(62, -220, 44, 14);

    // Light beam / sparks / outage state
    if (isRepaired || type === "Light Stays On During Daytime") {
      const glow = ctx.createRadialGradient(84, -205, 5, 84, -120, 200);
      glow.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      glow.addColorStop(0.25, "rgba(251, 191, 36, 0.45)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(68, -206);
      ctx.lineTo(250, 80);
      ctx.lineTo(-90, 80);
      ctx.lineTo(100, -206);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fef9c3";
      ctx.fillRect(68, -209, 32, 6);
    } else if (type === "Flickering / Dim LED") {
      const dim = ctx.createRadialGradient(84, -205, 3, 84, -170, 95);
      dim.addColorStop(0, "rgba(253, 224, 71, 0.55)");
      dim.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = dim;
      ctx.beginPath();
      ctx.arc(84, -190, 95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.fillRect(72, -209, 14, 5);
    } else if (type === "Exposed Wiring / Short Circuit") {
      // Exposed dangling cable + electric sparks
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(5, -70);
      ctx.quadraticCurveTo(28, -50, 16, -22);
      ctx.stroke();

      ctx.strokeStyle = "#38bdf8";
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(16, -34);
        ctx.lineTo(16 + Math.cos(ang) * 18, -34 + Math.sin(ang) * 18);
        ctx.stroke();
      }
    } else {
      // Completely dark lamp
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(68, -209, 32, 6);
    }
    ctx.restore();

    // Camera HUD overlay (makes it look like genuine field inspection evidence)
    ctx.fillStyle = "rgba(6, 11, 22, 0.78)";
    ctx.fillRect(0, 340, 640, 40);
    ctx.fillStyle = isRepaired ? "#34d399" : "#fbbf24";
    ctx.font = "bold 13px monospace";
    ctx.fillText(
      (isRepaired ? "VERIFIED REPAIR PROOF • " : "CITIZEN FIELD EVIDENCE • ") + (poleId || "GPS-PIN"),
      14,
      364
    );
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px monospace";
    ctx.textAlign = "right";
    ctx.fillText(type.toUpperCase(), 626, 364);

    return canvas.toDataURL("image/jpeg", 0.82);
  }

  function getSeedComplaints() {
    return [
      {
        id: "SL-2026-1001",
        poleId: "BLR-W129-P014",
        road: "Dr. AIT Main Road (Near Gate 1)",
        ward: "Ward 129 - Jnana Bharathi",
        landmark: "Opposite college bus stop & pedestrian crossing",
        lat: 12.9614,
        lng: 77.5062,
        mapX: 24,
        mapY: 36,
        faultType: "Complete Light Outage",
        priority: "High",
        status: "In Progress",
        description: "Two consecutive LED street lights near Gate 1 have been completely dark since Tuesday evening. Students walking back after evening lab hours face visibility risks.",
        citizenName: "Raghavendra K.",
        citizenPhone: "9845012341",
        assignedSquad: "Squad Beta — Mallathahalli Rapid Response",
        confirmations: 7,
        photo: generateRealisticFaultPhoto("Complete Light Outage", "BLR-W129-P014", false),
        repairPhoto: "",
        createdAt: "2026-12-23 19:40",
        updatedAt: "2026-12-25 11:15",
        rating: 0,
        feedback: "",
        timeline: [
          { time: "2026-12-23 19:40", title: "Complaint Registered", note: "Reported by Raghavendra K. with GPS & field photo." },
          { time: "2026-12-24 09:10", title: "Verified by Control Room", note: "Pole BLR-W129-P014 verified in GIS database. Priority set to High due to student zone." },
          { time: "2026-12-25 11:15", title: "Technician Dispatched", note: "Squad Beta on-site replacing damaged 90W LED driver module." }
        ]
      },
      {
        id: "SL-2026-1002",
        poleId: "BLR-W128-P042",
        road: "Nagarbhavi 2nd Stage Circle",
        ward: "Ward 128 - Nagarbhavi",
        landmark: "Near junction signal east corner",
        lat: 12.9602,
        lng: 77.5168,
        mapX: 72,
        mapY: 44,
        faultType: "Exposed Wiring / Short Circuit",
        priority: "Critical",
        status: "Pending",
        description: "Junction box cover at base of pole is broken and live insulated wires are hanging out with occasional sparking during drizzle.",
        citizenName: "Meenakshi Devi",
        citizenPhone: "9900221845",
        assignedSquad: "Unassigned",
        confirmations: 11,
        photo: generateRealisticFaultPhoto("Exposed Wiring / Short Circuit", "BLR-W128-P042", false),
        repairPhoto: "",
        createdAt: "2026-12-25 18:22",
        updatedAt: "2026-12-25 18:22",
        rating: 0,
        feedback: "",
        timeline: [
          { time: "2026-12-25 18:22", title: "Emergency Hazard Reported", note: "Auto-escalated to Critical Priority (Exposed Wiring). Awaiting squad dispatch." }
        ]
      },
      {
        id: "SL-2026-1003",
        poleId: "BLR-W129-P021",
        road: "Mallathahalli Lake Cross Road",
        ward: "Ward 129 - Jnana Bharathi",
        landmark: "Adjacent to walking track north gate",
        lat: 12.9648,
        lng: 77.5095,
        mapX: 42,
        mapY: 24,
        faultType: "Flickering / Dim LED",
        priority: "Medium",
        status: "Assigned",
        description: "Lamp flickers rapidly every 5 seconds making it difficult for two-wheelers turning near the lake curve.",
        citizenName: "Karthik N.",
        citizenPhone: "9741189023",
        assignedSquad: "Squad Beta — Mallathahalli Rapid Response",
        confirmations: 4,
        photo: generateRealisticFaultPhoto("Flickering / Dim LED", "BLR-W129-P021", false),
        repairPhoto: "",
        createdAt: "2026-12-24 20:05",
        updatedAt: "2026-12-25 10:00",
        rating: 0,
        feedback: "",
        timeline: [
          { time: "2026-12-24 20:05", title: "Complaint Registered", note: "Citizen report received with pole ID BLR-W129-P021." },
          { time: "2026-12-25 10:00", title: "Assigned to Maintenance Squad", note: "Scheduled for afternoon inspection by Squad Beta." }
        ]
      },
      {
        id: "SL-2026-1004",
        poleId: "BLR-W128-P056",
        road: "BDA Complex Service Road",
        ward: "Ward 128 - Nagarbhavi",
        landmark: "Behind SBI ATM lane",
        lat: 12.9571,
        lng: 77.5112,
        mapX: 54,
        mapY: 58,
        faultType: "Complete Light Outage",
        priority: "High",
        status: "Resolved",
        description: "Entire stretch of 3 poles went off due to tripped feeder MCB near BDA service lane.",
        citizenName: "Suresh Babu",
        citizenPhone: "9880445190",
        assignedSquad: "Squad Alpha — Nagarbhavi Electrical Unit",
        confirmations: 9,
        photo: generateRealisticFaultPhoto("Complete Light Outage", "BLR-W128-P056", false),
        repairPhoto: generateRealisticFaultPhoto("Complete Light Outage", "BLR-W128-P056", true),
        createdAt: "2026-12-21 19:15",
        updatedAt: "2026-12-22 17:45",
        rating: 5,
        feedback: "Fixed within 24 hours! Street is super bright and safe now.",
        timeline: [
          { time: "2026-12-21 19:15", title: "Complaint Registered", note: "Logged by Suresh Babu." },
          { time: "2026-12-22 09:30", title: "Assigned to Squad Alpha", note: "Feeder line fuse failure suspected." },
          { time: "2026-12-22 14:20", title: "Repair In Progress", note: "Replaced 32A MCB and tested phase voltage." },
          { time: "2026-12-22 17:45", title: "Resolved & Verified", note: "All 3 LED luminaires restored. Post-repair photo uploaded." }
        ]
      },
      {
        id: "SL-2026-1005",
        poleId: "BLR-W129-P033",
        road: "Outer Ring Road - Papareddypalya",
        ward: "Ward 129 - Jnana Bharathi",
        landmark: "Near skywalk ramp",
        lat: 12.9681,
        lng: 77.5152,
        mapX: 64,
        mapY: 20,
        faultType: "Damaged / Tilted Pole",
        priority: "Critical",
        status: "In Progress",
        description: "High-mast streetlight pole tilted slightly after a heavy tempo brushed against the base last night.",
        citizenName: "Ananya Sharma",
        citizenPhone: "9611230984",
        assignedSquad: "Squad Gamma — High-Mast & Crane Team",
        confirmations: 6,
        photo: generateRealisticFaultPhoto("Damaged / Tilted Pole", "BLR-W129-P033", false),
        repairPhoto: "",
        createdAt: "2026-12-24 07:45",
        updatedAt: "2026-12-25 14:10",
        rating: 0,
        feedback: "",
        timeline: [
          { time: "2026-12-24 07:45", title: "Complaint Registered", note: "Structural safety hazard logged with photo." },
          { time: "2026-12-24 11:00", title: "Assigned to Crane Unit", note: "Power isolated to pole; crane vehicle booked." },
          { time: "2026-12-25 14:10", title: "Re-alignment Underway", note: "Squad Gamma reinforcing concrete anchor bolts." }
        ]
      },
      {
        id: "SL-2026-1006",
        poleId: "BLR-W131-P088",
        road: "Chandra Layout 80ft Road",
        ward: "Ward 131 - Nayandahalli",
        landmark: "Near bakery & medical store",
        lat: 12.9554,
        lng: 77.5236,
        mapX: 84,
        mapY: 66,
        faultType: "Light Stays On During Daytime",
        priority: "Low",
        status: "Resolved",
        description: "Automatic timer switch appears stuck; street light remains ON all afternoon wasting electricity.",
        citizenName: "Praveen Hegde",
        citizenPhone: "9448120931",
        assignedSquad: "Squad Alpha — Nagarbhavi Electrical Unit",
        confirmations: 3,
        photo: generateRealisticFaultPhoto("Light Stays On During Daytime", "BLR-W131-P088", false),
        repairPhoto: generateRealisticFaultPhoto("Complete Light Outage", "BLR-W131-P088", true),
        createdAt: "2026-12-20 13:15",
        updatedAt: "2026-12-21 12:30",
        rating: 4,
        feedback: "Good response to save municipal power.",
        timeline: [
          { time: "2026-12-20 13:15", title: "Complaint Registered", note: "Daytime power wastage reported." },
          { time: "2026-12-21 12:30", title: "Resolved & Verified", note: "Replaced faulty dusk-to-dawn photocell relay." }
        ]
      },
      {
        id: "SL-2026-1007",
        poleId: "BLR-W130-P074",
        road: "Annapoorneshwari Nagar 4th Cross",
        ward: "Ward 130 - Ullalu",
        landmark: "Corner residential turn near park",
        lat: 12.9690,
        lng: 77.4998,
        mapX: 18,
        mapY: 20,
        faultType: "Broken Fixture / Glass Cover",
        priority: "Medium",
        status: "Pending",
        description: "Outer glass diffuser shattered during heavy wind; bulb exposed to rain.",
        citizenName: "Deepak Gowda",
        citizenPhone: "9844761239",
        assignedSquad: "Unassigned",
        confirmations: 2,
        photo: generateRealisticFaultPhoto("Broken Fixture / Glass Cover", "BLR-W130-P074", false),
        repairPhoto: "",
        createdAt: "2026-12-25 08:50",
        updatedAt: "2026-12-25 08:50",
        rating: 0,
        feedback: "",
        timeline: [
          { time: "2026-12-25 08:50", title: "Complaint Registered", note: "Queued for Ward 130 supervisor review." }
        ]
      },
      {
        id: "SL-2026-1008",
        poleId: "BLR-W129-P067",
        road: "Jnana Bharathi University East Gate",
        ward: "Ward 129 - Jnana Bharathi",
        landmark: "Main bus bay shelter",
        lat: 12.9522,
        lng: 77.5021,
        mapX: 20,
        mapY: 72,
        faultType: "Complete Light Outage",
        priority: "High",
        status: "Resolved",
        description: "Bus bay light off for 2 days; commuters struggling in the evening.",
        citizenName: "Lakshmi Narayanan",
        citizenPhone: "9980112244",
        assignedSquad: "Squad Beta — Mallathahalli Rapid Response",
        confirmations: 8,
        photo: generateRealisticFaultPhoto("Complete Light Outage", "BLR-W129-P067", false),
        repairPhoto: generateRealisticFaultPhoto("Complete Light Outage", "BLR-W129-P067", true),
        createdAt: "2026-12-19 20:10",
        updatedAt: "2026-12-20 18:15",
        rating: 5,
        feedback: "Very easy to track status online without calling anyone!",
        timeline: [
          { time: "2026-12-19 20:10", title: "Complaint Registered", note: "Submitted via citizen portal." },
          { time: "2026-12-20 11:20", title: "Assigned & Dispatched", note: "Squad Beta dispatched with new 90W LED luminaire." },
          { time: "2026-12-20 18:15", title: "Resolved & Verified", note: "Luminaire replaced and illuminated." }
        ]
      }
    ];
  }

  function nowStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    } catch (e) {
      console.warn("LocalStorage quota warning:", e);
    }
  }

  async function init() {
    // Check if running via Python SQLite server (http://localhost:8000)
    if (window.location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (res.ok) {
          backendOnline = true;
          const listRes = await fetch("/api/complaints", { cache: "no-store" });
          const data = await listRes.json();
          if (Array.isArray(data) && data.length > 0) {
            cache = data;
          } else {
            // Seed server DB if empty
            const seeds = getSeedComplaints();
            for (const item of seeds) {
              await fetch("/api/complaints", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(item)
              });
            }
            const refreshed = await fetch("/api/complaints", { cache: "no-store" });
            cache = await refreshed.json();
          }
          return { backendOnline, count: cache.length };
        }
      } catch (err) {
        backendOnline = false;
      }
    }

    // Fallback: Offline Browser Mode (localStorage)
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        cache = JSON.parse(saved);
        if (!Array.isArray(cache) || cache.length === 0) throw new Error("empty");
      } catch {
        cache = getSeedComplaints();
        saveLocal();
      }
    } else {
      cache = getSeedComplaints();
      saveLocal();
    }
    return { backendOnline, count: cache.length };
  }

  function getAll() {
    return cache;
  }

  function getById(id) {
    return cache.find((c) => c.id.toLowerCase() === String(id).trim().toLowerCase());
  }

  function findOpenByPole(poleId) {
    if (!poleId) return null;
    return cache.find(
      (c) => c.poleId.toLowerCase() === poleId.trim().toLowerCase() && c.status !== "Resolved"
    );
  }

  function computePriority(faultType) {
    if (faultType === "Exposed Wiring / Short Circuit" || faultType === "Damaged / Tilted Pole") return "Critical";
    if (faultType === "Complete Light Outage") return "High";
    if (faultType === "Flickering / Dim LED" || faultType === "Broken Fixture / Glass Cover") return "Medium";
    return "Low";
  }

  function generateNextId() {
    let maxNum = 1008;
    cache.forEach((c) => {
      const m = String(c.id).match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    });
    return `SL-2026-${maxNum + 1}`;
  }

  async function createComplaint(payload) {
    const ts = nowStamp();
    const id = generateNextId();
    const priority = payload.priority || computePriority(payload.faultType);
    const record = {
      id,
      poleId: payload.poleId || `BLR-GPS-${Math.floor(100 + Math.random() * 899)}`,
      road: payload.road,
      ward: payload.ward,
      landmark: payload.landmark || "",
      lat: Number(payload.lat) || 12.9614,
      lng: Number(payload.lng) || 77.5062,
      mapX: Number(payload.mapX) || 50,
      mapY: Number(payload.mapY) || 50,
      faultType: payload.faultType,
      priority,
      status: "Pending",
      description: payload.description,
      citizenName: payload.citizenName,
      citizenPhone: payload.citizenPhone,
      assignedSquad: "Unassigned",
      confirmations: 1,
      photo: payload.photo || generateRealisticFaultPhoto(payload.faultType, payload.poleId, false),
      repairPhoto: "",
      createdAt: ts,
      updatedAt: ts,
      rating: 0,
      feedback: "",
      timeline: [
        {
          time: ts,
          title: priority === "Critical" ? "Emergency Hazard Reported" : "Complaint Registered",
          note: `Submitted by ${payload.citizenName} (${payload.ward}). Priority classified as ${priority}.`
        }
      ]
    };

    if (backendOnline) {
      await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record)
      });
    }
    cache.unshift(record);
    saveLocal();
    return record;
  }

  async function updateComplaint(id, updates, noteText) {
    const idx = cache.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const item = { ...cache[idx], ...updates, updatedAt: nowStamp() };
    item.timeline = [...(cache[idx].timeline || [])];

    const statusChanged = updates.status && updates.status !== cache[idx].status;
    const squadChanged = updates.assignedSquad && updates.assignedSquad !== cache[idx].assignedSquad;

    if (statusChanged || squadChanged || noteText) {
      let title = "Officer Update";
      if (statusChanged) title = `Status Changed to ${updates.status}`;
      else if (squadChanged) title = `Assigned to ${updates.assignedSquad}`;
      const note =
        noteText ||
        (squadChanged ? `Work order routed to ${updates.assignedSquad}.` : `Complaint updated by Municipal Control Room.`);
      item.timeline.push({ time: item.updatedAt, title, note });
    }

    if (backendOnline) {
      await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item)
      });
    }
    cache[idx] = item;
    saveLocal();
    return item;
  }

  async function upvoteComplaint(id) {
    const idx = cache.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const item = { ...cache[idx], confirmations: (cache[idx].confirmations || 1) + 1, updatedAt: nowStamp() };
    if (item.confirmations >= 10 && item.priority === "Medium") {
      item.priority = "High";
    }
    if (backendOnline) {
      await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item)
      });
    }
    cache[idx] = item;
    saveLocal();
    return item;
  }

  async function submitFeedback(id, rating, feedback) {
    const idx = cache.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const item = { ...cache[idx], rating, feedback, updatedAt: nowStamp() };
    item.timeline = [
      ...(cache[idx].timeline || []),
      { time: item.updatedAt, title: `Citizen Rated ${rating}/5 ★`, note: feedback || "Citizen confirmed repair satisfaction." }
    ];
    if (backendOnline) {
      await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item)
      });
    }
    cache[idx] = item;
    saveLocal();
    return item;
  }

  async function deleteComplaint(id) {
    if (backendOnline) {
      await fetch(`/api/complaints/${encodeURIComponent(id)}`, { method: "DELETE" });
    }
    cache = cache.filter((c) => c.id !== id);
    saveLocal();
  }

  async function resetDemoData() {
    cache = getSeedComplaints();
    if (backendOnline) {
      await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cache)
      });
    }
    saveLocal();
    return cache;
  }

  return {
    STREET_POLES,
    SQUADS,
    FAULT_TYPES,
    init,
    isBackendOnline: () => backendOnline,
    getAll,
    getById,
    findOpenByPole,
    computePriority,
    createComplaint,
    updateComplaint,
    upvoteComplaint,
    submitFeedback,
    deleteComplaint,
    resetDemoData,
    generateRealisticFaultPhoto
  };
})();
