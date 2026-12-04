# KAFEN Launcher

**KAFEN Launcher** is a Minecraft Java launcher project for Windows 10/11 and Linux, with a purple-neon interface and a free core experience.

## Implemented in the current development source

- Official Mojang version catalogue (releases, snapshots, old beta and alpha)
- Electron desktop shell for Windows/Linux
- Download of client JAR, libraries, native archives and indexed assets
- SHA-1 verification of official downloads
- Microsoft Device Code sign-in flow (requires the developer's public Client ID)
- Xbox Live and XSTS token exchange, Minecraft Services login, Java entitlement and profile checks
- Encrypted local storage for the Microsoft refresh token using Electron safeStorage
- Authenticated Minecraft launch arguments for signed-in accounts
- Local offline profile fallback for single-player use
- Install progress, installed-version detection, Java check and local launch log
- GitHub Actions workflows for Windows/Linux installer builds

## Planned / incomplete capabilities

- End-to-end Microsoft/Xbox/Minecraft sign-in testing with the project's registered Client ID
- Testing authenticated launch on clean Windows and Linux installations
- Fabric, Forge and Quilt integration in the current desktop flow
- Local mod management, multiple profiles, Java auto-download and memory settings
- Optional Premium features (backend and entitlement checks are not production-ready)

## Microsoft app setup

KAFEN is a public desktop client and does not use a client secret. Register an application in Microsoft Entra, enable public-client/device-code authentication, and use the application's **Application (client) ID** in KAFEN. The sign-in flow requests `XboxLive.signin offline_access`, exchanges the Microsoft token with Xbox Live/XSTS, then checks Minecraft Services entitlements and the Java profile.

Official references:
- [Microsoft device code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code)
- [Microsoft app registration](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)

The account must have an Xbox profile and a Minecraft Java entitlement. Family/account restrictions imposed by Microsoft or Xbox cannot be bypassed by KAFEN.

## Build and download

See `START_HERE_RU.md` for setup instructions and `BUILD_STATUS.md` for verification status.

Every push to `main` starts the desktop installer workflow. When its jobs finish successfully, open the repository's **Actions** tab, select **KAFEN desktop installers**, open the latest successful run, and download the `KAFEN-Windows` or `KAFEN-Linux` artifact. Artifacts are temporary CI downloads, not signed public releases.

A GitHub Release with installer files is created automatically when a version tag beginning with `v` is pushed, after both platform builds succeed.

## Security and limitations

Microsoft passwords are entered only on Microsoft's own website. KAFEN does not ask for or store a password or client secret. Refresh tokens use Electron safeStorage (Windows DPAPI; Linux requires GNOME Keyring or KWallet). If Linux has no protected keyring, KAFEN refuses to save the token. Access tokens remain in memory. Do not share device codes, tokens, or account credentials.

Offline mode is not Microsoft authentication and does not prove Minecraft ownership. Online-mode servers require a valid authenticated account. A successful source build does not replace testing installation and launch on clean systems.
