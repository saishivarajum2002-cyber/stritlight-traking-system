#!/usr/bin/env python3
"""
LuminaGrid — Street Light Fault Reporting System
Lightweight Zero-Dependency Backend Server (Python Standard Library + SQLite3)

Usage:
    python server.py
    Then open http://localhost:8000 in your browser.
"""

import json
import os
import sqlite3
import urllib.parse
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8000
DB_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "streetlights.db")


def init_db():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS complaints (
            id TEXT PRIMARY KEY,
            pole_id TEXT NOT NULL,
            ward TEXT NOT NULL,
            road TEXT NOT NULL,
            status TEXT NOT NULL,
            priority TEXT NOT NULL,
            created_at TEXT NOT NULL,
            payload TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()


def get_all_complaints():
    conn = sqlite3.connect(DB_FILE)
    rows = conn.execute("SELECT payload FROM complaints ORDER BY created_at DESC, id DESC").fetchall()
    conn.close()
    return [json.loads(r[0]) for r in rows]


def save_complaint(record):
    conn = sqlite3.connect(DB_FILE)
    conn.execute(
        """
        INSERT OR REPLACE INTO complaints
        (id, pole_id, ward, road, status, priority, created_at, payload)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["id"],
            record.get("poleId", ""),
            record.get("ward", ""),
            record.get("road", ""),
            record.get("status", "Pending"),
            record.get("priority", "Medium"),
            record.get("createdAt", ""),
            json.dumps(record),
        ),
    )
    conn.commit()
    conn.close()


def delete_complaint(comp_id):
    conn = sqlite3.connect(DB_FILE)
    conn.execute("DELETE FROM complaints WHERE id = ?", (comp_id,))
    conn.commit()
    conn.close()


def reset_complaints(records):
    conn = sqlite3.connect(DB_FILE)
    conn.execute("DELETE FROM complaints")
    for record in records:
        conn.execute(
            """
            INSERT INTO complaints
            (id, pole_id, ward, road, status, priority, created_at, payload)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record.get("poleId", ""),
                record.get("ward", ""),
                record.get("road", ""),
                record.get("status", "Pending"),
                record.get("priority", "Medium"),
                record.get("createdAt", ""),
                json.dumps(record),
            ),
        )
    conn.commit()
    conn.close()


class LuminaHandler(SimpleHTTPRequestHandler):
    def _send_json(self, data, status=200):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        if length == 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/health":
            return self._send_json({"status": "ok", "database": "sqlite3", "file": os.path.basename(DB_FILE)})
        if parsed.path == "/api/complaints":
            return self._send_json(get_all_complaints())
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/complaints":
            record = self._read_json()
            save_complaint(record)
            return self._send_json(record, status=201)
        if parsed.path == "/api/reset":
            records = self._read_json()
            if isinstance(records, list):
                reset_complaints(records)
            return self._send_json({"reset": True})
        return self._send_json({"error": "Not Found"}, status=404)

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/complaints/"):
            record = self._read_json()
            save_complaint(record)
            return self._send_json(record)
        return self._send_json({"error": "Not Found"}, status=404)

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/complaints/"):
            comp_id = urllib.parse.unquote(parsed.path.split("/api/complaints/", 1)[1])
            delete_complaint(comp_id)
            return self._send_json({"deleted": comp_id})
        return self._send_json({"error": "Not Found"}, status=404)


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    init_db()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), LuminaHandler)
    url = f"http://localhost:{PORT}"
    print("=" * 62)
    print("  LuminaGrid — Street Light Fault Reporting System")
    print(f"  Live Server URL : {url}")
    print(f"  SQLite Database : {DB_FILE}")
    print("  Press Ctrl+C to stop the server.")
    print("=" * 62)
    try:
        webbrowser.open(url)
    except Exception:
        pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped cleanly.")
