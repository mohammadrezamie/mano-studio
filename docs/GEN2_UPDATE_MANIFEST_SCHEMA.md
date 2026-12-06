# Gen 2 update feed manifest schema

The feed is a static Tauri v2 updater manifest with additional Mano identity fields. Each channel has its own feed tag and manifest. The updater target is Windows x64 NSIS only.

## Required shape

```json
{
  "generation": 2,
  "channel": "stable",
  "tag": "v0.2.1",
  "target": "windows-x86_64-nsis",
  "draft": false,
  "prerelease": false,
  "version": "0.2.1",
  "notes": "Release notes in Markdown.",
  "pub_date": "2026-12-02T18:00:00Z",
  "platforms": {
    "windows-x86_64-nsis": {
      "url": "https://github.com/mohammadrezamie/mano-studio/releases/download/v0.2.1/ManoStudio-Setup-v0.2.1-x64.exe",
      "signature": "<Tauri Minisign artifact signature>",
      "sha256": "<64 lowercase hexadecimal characters>",
      "size": 12345678
    }
  }
}
```

For Beta, the channel must be `beta`, version must use a supported `-beta.N` prerelease, and `prerelease` must be `true`. Stable versions must not be prereleases. `draft` must be `false`. The tag and asset filename are deterministic from the version.

## Verification contract

1. Feed is fetched over HTTPS from the channel's fixed GitHub Releases feed tag, never the shared `latest` alias.
2. Native code requires generation 2, the installed channel, a monotonic same-channel version, exact tag, exact target and exact official GitHub asset URL.
3. Declared size must be positive and no larger than 512 MiB. Actual content length must match. Only approved HTTPS GitHub release hosts and a maximum of five redirects are accepted.
4. SHA-256 is recomputed over the downloaded bytes and compared with `platforms.windows-x86_64-nsis.sha256`.
5. Tauri updater Minisign verification must pass, including the signed version trusted comment (`requireSignedVersion=true`). The updater verifies again immediately before installation.
6. Install is possible only after a second feed check confirms the same expected version and the user explicitly confirms installation.

The manifest JSON itself is not separately detached-signed in this implementation slice. TLS, deterministic identity checks, digest comparison and the signed installer/version protect the current path; a detached manifest signature remains a release hardening gate if the final threat model requires cryptographic authentication of every feed field. Never claim that the manifest JSON itself is signed.

## Signing and release prerequisites

- Embed the owner-approved public key at build time as `TAURI_UPDATER_PUBLIC_KEY`.
- Keep `TAURI_SIGNING_PRIVATE_KEY` and optional `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` only in protected release secrets.
- Set `MANO_RELEASE_CHANNEL=stable` or `beta` at build time. An unset channel is a preview build and cannot check for updates.
- Enable `bundle.createUpdaterArtifacts` only in the qualified release build after signing material is provisioned. The preview configuration deliberately leaves artifact generation disabled.
- Do not publish a feed until the exact signed installer, signature, SHA-256 and size have been independently recomputed from the public release asset.

## Current integration gate

The native candidate refuses all network checks and installer execution until installed NSIS identity and channel isolation are qualified. A configured key alone cannot open the package gate. The release naming is the actual public `v<version>` contract. No production feed or signing credentials are provisioned by this change.
