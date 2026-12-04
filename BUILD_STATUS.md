# KAFEN Launcher — build status

Version: 0.4.2 development snapshot

## Implemented in source
- React + TypeScript + Vite interface with purple-neon styling
- Live official Mojang catalogue: releases, snapshots, old beta and old alpha
- Electron desktop shell with isolated preload bridge
- Mojang metadata-based installation: client JAR, libraries, native archives and assets
- SHA-1 verification for official downloads
- Microsoft Device Code OAuth flow for personal Microsoft accounts
- Xbox Live user-token and XSTS exchange
- Minecraft Services authentication, entitlement check and Java profile retrieval
- Encrypted refresh-token storage through Electron safeStorage; no password/client secret storage
- Authenticated launch arguments for Microsoft accounts and offline fallback
- Install progress, installed-version detection, Java check and local launch log
- Windows NSIS and Linux AppImage/DEB packaging workflows

## Verification
- Previous web/type-check build passed for commit `1f7045be6bd02f7de4ffdf2d3c2c947d8c212bd4`.
- Authentication source and UI have been added; the new CI run must pass before the updated code is considered build-verified.
- Microsoft/Xbox/Minecraft sign-in has not yet been tested end-to-end with a registered KAFEN Client ID.
- Authenticated game launch has not yet been tested on clean Windows/Linux systems.
- Desktop installer jobs must finish successfully before generated installers are considered build-verified.

## Required configuration
A Microsoft Entra public application registration is required. Configure supported account types to include personal Microsoft accounts, enable public client/device-code flow, and enter its Application (client) ID in the launcher. No client secret is used. See `START_HERE_RU.md`.

## Not implemented or not verified
- End-to-end Microsoft/Xbox/Minecraft authentication test using the final registered Client ID
- Clean-machine authenticated game-launch testing on Windows/Linux
- Compatibility testing across every historical Minecraft release and Java runtime
- Fabric / Forge / Quilt integration in the current desktop UI
- Java auto-installation, memory settings and full mod/profile management
- Premium entitlement backend and billing
- Signed production releases and production auto-update feed
- Public website deployment

Microsoft family/account restrictions are respected; KAFEN does not bypass them. Offline profile is for local single-player use and does not authenticate to online-mode servers. Do not advertise unverified capabilities as production-ready.
