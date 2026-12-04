# KAFEN Launcher — build status

Version: 0.3.2 source snapshot

## Added in the source tree
- React + TypeScript + Vite app entry point and purple-neon version hub
- Live official Mojang catalogue: releases, snapshots, old beta and old alpha
- Search, type filters, latest release/snapshot labels, selected-version display

## Available in the source snapshot
- React + TypeScript + Vite interface
- Electron desktop wrapper
- Microsoft device-code authentication flow (requires a valid Microsoft app registration)
- Minecraft Java launch integration
- Fabric / Forge / Quilt installer integration
- Local mod and profile management
- Windows and Linux build scripts
- Static purple-neon website

## Not verified as production-ready
- Full dependency installation and complete TypeScript build (not yet run after adding the version hub)
- Windows installer and Linux package generation
- Real Microsoft sign-in and Xbox/Minecraft entitlement exchange
- Installation and launch of Minecraft on a clean Windows/Linux machine
- Premium entitlement backend and billing
- Production auto-update feed and signed releases
- Public website deployment

Do not advertise these items as working until tested. The website is staged in `website/`; GitHub Pages still needs to be enabled/configured and a successful deployment run verified.
