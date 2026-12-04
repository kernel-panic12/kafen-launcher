# KAFEN Launcher — build status

Version: 0.4.2 development snapshot

## Implemented in source
- React + TypeScript + Vite interface with purple-neon styling
- Live official Mojang catalogue: releases, snapshots, old beta and old alpha
- Search, type filters, latest release/snapshot labels and selected-version display
- Electron desktop shell with isolated preload bridge
- Mojang metadata-based installation: client JAR, libraries, native archives and assets
- SHA-1 verification for downloaded files
- Offline local-player launch flow for installed versions
- Install progress, installed-version detection, Java check and local launch log
- Local Windows NSIS and Linux AppImage/DEB packaging scripts
- GitHub Actions desktop workflow for Windows and Linux installer artifacts
- Automatic GitHub Release publishing on pushed version tags beginning with `v`

## Verification
- GitHub Actions web/type-check build passed for commit `1f7045be6bd02f7de4ffdf2d3c2c947d8c212bd4`.
- Desktop installer workflow has been added and triggered; Windows/Linux package jobs must complete successfully before installers can be called build-verified.
- A successful TypeScript build does not prove that the packaged Electron app installs or launches Minecraft correctly.

## Not implemented or not verified
- Microsoft OAuth sign-in, Xbox authentication and Minecraft entitlement validation
- Online-mode multiplayer
- Automatic Java installation
- Clean-machine installation and real game-launch testing on Windows/Linux
- Full compatibility testing across every historical Minecraft release and Java runtime
- Fabric / Forge / Quilt integration in the current desktop UI
- Premium entitlement backend and billing
- Signed production releases and a production auto-update feed
- Public website deployment

The offline profile is for local single-player use. It does not authenticate to online-mode servers and does not replace a licensed Microsoft account. Java is currently expected to be installed separately. Do not advertise unverified capabilities as production-ready.
