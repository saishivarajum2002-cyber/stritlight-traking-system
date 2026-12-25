@echo off
title LuminaGrid - Street Light Fault Reporting System
echo Starting LuminaGrid Server with SQLite Database...
python server.py
if errorlevel 1 (
    echo Python not found in PATH. Opening standalone browser version instead...
    start index.html
)
pause
