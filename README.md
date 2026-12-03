# KAFEN Launcher

**KAFEN Launcher** is a Minecraft Java launcher project for Windows 10/11 and Linux, with a purple-neon interface and a free core experience.

## Planned capabilities

- Microsoft account sign-in (requires a configured Microsoft application)
- Vanilla Minecraft installation and launch
- Fabric, Forge and Quilt mod-loader support
- Local mod management and multiple profiles
- Java and memory settings
- Windows and Linux packaging
- Optional Premium features (backend and entitlement checks are not yet production-ready)

## Repository status

The source project and website are being added. Builds and real Microsoft sign-in / game launch still require testing on supported systems. No installer or public website should be considered released until its build and deployment checks pass.

## Build

See `START_HERE_RU.md` for setup instructions and `BUILD_STATUS.md` for the current verification status.

## Security

Never commit Microsoft passwords, OAuth client secrets, access tokens, or other credentials. Configure only a public-client application ID where required.
