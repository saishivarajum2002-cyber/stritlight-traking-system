#!/usr/bin/env bash
cd "$(dirname "$0")"
echo "Starting LuminaGrid Server with SQLite Database..."
python3 server.py || xdg-open index.html
