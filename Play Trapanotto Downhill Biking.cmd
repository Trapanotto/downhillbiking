@echo off
title Trapanotto Downhill Biking
cd /d "%~dp0"
node play.mjs
if errorlevel 1 pause
