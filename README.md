# KAFEN Launcher

**KAFEN Launcher** is a Minecraft Java launcher project for Windows 10/11 and Linux, with a purple-neon interface and a free core experience.

## Implemented in the current development source

- Official Mojang version catalogue (releases, snapshots, old beta and alpha)
- Electron desktop shell for Windows/Linux
- Download of client JAR, libraries, native archives and indexed assets
- SHA-1 verification of downloaded files
- Local offline profile launch for single-player use
- Java availability/version check and local launch log
- Install progress and installed-version detection
- Local Windows NSIS and Linux AppImage/DEB packaging scripts
- GitHub Actions workflow that builds Windows and Linux installers and uploads them as workflow artifacts

## Planned / incomplete capabilities

- Microsoft account sign-in and Xbox/Minecraft entitlement validation
- Online-mode multiplayer authentication
- Fabric, Forge and Quilt mod-loader integration in the current desktop flow
- Local mod management and multiple profiles
- Java auto-download and memory settings
- Optional Premium features (backend and entitlement checks are not production-ready)

## Build and download

See `START_HERE_RU.md` for local setup instructions and `BUILD_STATUS.md` for verification status.

Every push to `main` starts the desktop installer workflow. When its jobs finish successfully, open the repository's **Actions** tab, select **KAFEN desktop installers**, open the latest successful run, and download the `KAFEN-Windows` or `KAFEN-Linux` artifact. Artifacts are temporary CI downloads, not signed public releases.

A GitHub Release with installer files is created automatically when a version tag beginning with `v` is pushed, after both platform builds succeed.

## Security and limitations

Never commit Microsoft passwords, OAuth client secrets, access tokens, or other credentials. The offline profile is intended for local single-player use; it does not authenticate to online-mode servers and does not prove Minecraft ownership.

The installer workflow builds packages, but a successful package build does not replace testing installation and game launch on clean Windows/Linux machines. Do not consider the project production-ready until Microsoft sign-in, entitlement validation, and real game launches are implemented and tested.
