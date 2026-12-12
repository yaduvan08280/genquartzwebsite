@echo off
rem Runs the public site from this computer: the built site and the Cloudflare Tunnel for
rem genquartz.com, restarting either if it stops. See README, "Hosting from this laptop".
cd /d "%~dp0"
node scripts\live.mjs
