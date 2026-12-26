# Security reporting

Do not post exploitable vulnerability details, credentials, signing keys, personal information or private evidence in issues or pull requests. If GitHub private vulnerability reporting is enabled, use the repository's Security tab and private reporting form. Otherwise contact the maintainer through an existing trusted private channel, or request a private reporting channel without disclosing sensitive details.

Include the affected Stable or Beta release or exact source revision, a minimal reproducible example using synthetic data, the observed impact, and the relevant platform. Do not test systems or accounts without authorization.

Current public downloads are unsigned, manual-only Windows installers. Use the [official download ledger](docs/DOWNLOADS.md) and verify recorded checksums; SHA-256 provides byte integrity, not Authenticode or independent publisher authentication. Do not disable Windows protections or install an untrusted certificate. Automatic installation remains disabled until its separately reviewed signing, authenticity and acceptance gates are satisfied. See [Windows signing policy](docs/WINDOWS_CODE_SIGNING.md), [release policy](docs/RELEASE_POLICY.md), and [privacy policy](PRIVACY.md).

Preserve independent Stable and Beta channels, the exact released bytes and historical records. Repository maintenance does not authorize release publication, signing, remote execution, or application changes while development is paused.
