# KAFEN Premium — architecture and rollout

## Current state

KAFEN remains free to use. Premium is **not active** in 0.7.0: there is no payment checkout, paid account flag, or local bypass switch. Do not treat a UI label or a local settings value as proof of entitlement.

## Proposed Premium features

- Custom launcher themes and accent presets
- Export/import and backup of launcher profiles
- Cloud profile sync (only after a secure account service exists)
- Extended per-profile launcher settings

Core Minecraft installation, Java setup, offline single-player mode, and basic profile/mod-loader management remain available in the free tier.

## Required architecture before taking payments

1. A server-side account and entitlement service.
2. A payment provider account owned and administered by an adult/legal project owner, with its own verified merchant setup.
3. A webhook endpoint that validates provider signatures and updates subscription state.
4. Short-lived, signed entitlement tokens issued by the server.
5. A public verification key embedded in KAFEN; never embed a payment secret or private signing key in the desktop app.
6. Graceful offline behavior with a limited cached entitlement and explicit expiry.
7. A privacy policy, terms, refund/cancellation process, and support contact.

## Security rules

- Never unlock Premium from a plain local JSON setting.
- Never store payment card details in KAFEN.
- Never ask users to paste Microsoft passwords or access tokens into the launcher.
- Keep Microsoft game authentication separate from KAFEN Premium accounts.
- Do not advertise a feature as paid/available until the server verifies its entitlement.

## Release gate

Premium billing stays disabled until the backend, merchant ownership, webhook verification, entitlement signature validation, privacy/terms pages, and end-to-end tests are ready.
