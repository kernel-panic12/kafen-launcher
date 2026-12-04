# KAFEN Launcher — build status

Version: 0.4.3 development snapshot

## Implemented in source
- React + TypeScript + Vite interface with purple-neon styling
- Live official Mojang catalogue: releases, snapshots, old beta and old alpha
- Electron desktop shell with isolated preload bridge
- Mojang metadata-based installation: client JAR, libraries, native archives and assets
- SHA-1 verification for official downloads
- Microsoft Device Code OAuth flow for personal Microsoft accounts
- Xbox Live user-token and XSTS exchange
- Minecraft Services authentication, entitlement check and Java profile retrieval
- Encrypted refresh-token storage through Electron safeStorage; Linux requires GNOME Keyring or KWallet
- Authenticated launch arguments for Microsoft accounts and offline fallback
- Install progress, installed-version detection, Java check and local launch log
- Windows NSIS installer packaging
- Linux AppImage and DEB installer packaging

## Verification
- GitHub Actions run #34 for commit `bae4ffce1828174bf6e033f1e57909c4039bd8a8` completed successfully on 2026-12-04.
- Windows installer job: success.
- Linux installer job: success; `KAFEN-Linux` artifact was created (about 184 MB ZIP, containing AppImage/DEB outputs).
- Web/type-check build run #56: success.
- Linux CI artifact is temporary and expires on 2026-12-18. It is not yet a permanent GitHub Release asset.
- Build success confirms packaging on GitHub's Ubuntu runner; it does not prove installation, desktop launch, Microsoft sign-in or Minecraft launch on every Linux distribution.
- Microsoft/Xbox/Minecraft sign-in has not yet been tested end-to-end with a registered KAFEN Client ID.
- Authenticated game launch has not yet been tested on clean Windows/Linux systems.

## Linux notes
- Supported packaging targets in this development build: AppImage and DEB.
- Microsoft refresh-token storage on Linux requires a functioning GNOME Keyring or KWallet backend. If Electron reports `basic_text`, KAFEN refuses to save the refresh token in plaintext.
- A compatible Java runtime must be installed separately.
- Linux package installation and game launch still need manual tests on target distributions.

## Required configuration
A Microsoft Entra public application registration is required. Configure supported account types to include personal Microsoft accounts, enable public client/device-code flow, and enter its Application (client) ID in the launcher. No client secret is used. See `START_HERE_RU.md`.

## Not implemented or not verified
- End-to-end Microsoft/Xbox/Minecraft authentication test using the final registered Client ID
- Clean-machine authenticated game-launch testing on Windows/Linux
- Compatibility testing across every historical Minecraft release and Java runtime
- Linux installation and launch testing across supported distributions
- Fabric / Forge / Quilt integration in the current desktop UI
- Java auto-installation, memory settings and full mod/profile management
- Premium entitlement backend and billing
- Signed production releases and production auto-update feed

Microsoft family/account restrictions are respected; KAFEN does not bypass them. Offline profile is for local single-player use and does not authenticate to online-mode servers. Do not advertise unverified capabilities as production-ready.
