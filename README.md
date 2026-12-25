# LuminaGrid — Street Light Fault Reporting System

**Community Project** — Department of Computer Science & Business Systems (CSBS)  
**Institution:** Dr. Ambedkar Institute of Technology, Bengaluru  
**Team:** Vishal, Shrikant, Saishivaraju M., Lokesh  
**Project Guide:** Sahana R.

---

## How to Run (2 Easy Ways — Works 100% Offline!)

### Option A: Zero-Setup Mode (Fastest — Just Double-Click!)
1. Extract this ZIP folder.
2. Double-click **`index.html`** — it opens directly in Chrome, Edge, or Firefox.
3. No internet connection and no software installation required. Data automatically persists in browser `localStorage`.

### Option B: Full-Stack Mode with Live SQLite Database (Recommended for Review!)
1. Extract this ZIP folder.
2. On **Windows**, double-click **`start_windows.bat`** (or run `python server.py` in terminal).  
   On **Linux (Zorin OS / Ubuntu) / macOS**, run `python3 server.py` in terminal.
3. Your browser opens **`http://localhost:8000`** with a live **SQLite3 database (`streetlights.db`)** and REST API — zero `pip install` needed!
4. Notice the green indicator in the top bar: **`SQLite Server Connected (Live DB)`**.

---

## Live Demo Script for Tomorrow's Review (3 Minutes)

1. **Home Overview:** Show the live KPI counters and the interactive GIS map of **Dr. AIT / Mallathahalli / Nagarbhavi**.
2. **Report a Fault (Citizen View):**
   - Click **"+ Report a Fault"**.
   - Click any pole on the map (or click **Detect My GPS Location**) — watch the Pole ID, Road, Ward, and GPS coordinates auto-fill.
   - Try clicking **Pole P014** first to show the **Smart Duplicate Outage Detection** alert!
   - Pick an operational pole (e.g., **P112**), click **Dark Outage** (or upload a real photo), enter name & mobile, and submit.
   - Show the **Official Acknowledgment Receipt** with the generated Tracking ID (e.g., `SL-2026-1009`).
3. **Track Complaint:**
   - Click **"Track This Complaint Live"** to show the 4-stage stepper, photo evidence, and live audit trail.
4. **Admin Command Center:**
   - Open **Admin Portal** and click **One-Click Demo Admin Access** (or enter `admin@luminagrid.gov.in` / `admin123`).
   - Show the KPI cards, live Canvas charts (Status Donut & Fault Category Bars), and the GIS Dispatch Map.
   - Click **Manage** on your newly submitted complaint → Assign a maintenance squad → Change status to **Resolved** → Attach Sample Repaired Photo → Save.
   - Show **Print Work Order** and **Export CSV Report**.
   - Go back to **Track Status** to show the updated **Resolved** status, post-repair photo, and submit a **5-Star Citizen Rating**!
5. **Architecture & Team Tab:** Show the 6-stage architecture diagram, implemented tech stack, future IoT/AI roadmap, and team credits.

---

## Project Folder Structure

```
StreetLight_Fault_Reporting_System/
├── index.html             # Unified Multi-View Web Application
├── server.py              # Optional Python 3 + SQLite3 REST API Server
├── start_windows.bat      # 1-Click Windows Launcher
├── start_linux_mac.sh     # 1-Click Linux/macOS Launcher
├── css/
│   └── styles.css         # Complete Offline Civic-Tech Design System
├── js/
│   ├── storage.js         # Dual-Mode Storage (SQLite API + LocalStorage) & Seed Data
│   ├── map-engine.js      # Interactive Bengaluru Ward SVG GIS Map Engine
│   ├── charts.js          # Pure HTML5 Canvas Analytics Charts
│   └── app.js             # Application Controller (Reporting, Tracking, Admin, CSV)
└── README.md              # Setup & Presentation Guide
```
