@echo off
title Crumb & Cup — Launching Standalone Desktop App
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo Building Crumb ^& Cup for first launch...
  call npm run build
)
node scripts\launch-desktop.mjs
