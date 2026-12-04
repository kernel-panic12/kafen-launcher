# KAFEN Launcher — build status

Version: 0.4.2 development snapshot

## Added in the source tree
- React + TypeScript + Vite app entry point and purple-neon version hub
- Live official Mojang catalogue: releases, snapshots, old beta and old alpha
- Search, type filters, latest release/snapshot labels, selected-version display

## Added in 0.4.2 source
- Electron desktop shell with isolated preload bridge
- Mojang metadata-based Minecraft version installation (client, libraries, assets and native archives)
- SHA-1 verification for official downloads
- Offline local-player launch flow for installed versions
- Install progress, installed-version detection, Java check and Windows/Linux packaging scripts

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
- Full dependency installation, TypeScript build and Electron packaging (CI verification pending)
- Windows installer and Linux package generation
- Real Microsoft sign-in and Xbox/Minecraft entitlement exchange
- Installation and launch of Minecraft on clean Windows/Linux machines, including older releases and every Java runtime combination
- Premium entitlement backend and billing
- Production auto-update feed and signed releases
- Public website deployment

Offline launch is not Microsoft authentication and is not expected to work on online-mode servers. Microsoft/Xbox/Minecraft account authentication, entitlement validation and online multiplayer remain unimplemented. Java is currently expected to be installed separately. Do not advertise unverified items as production-ready until tested. The website is staged in `website/`; GitHub Pages still needs to be enabled/configured and a successful deployment run verified.
