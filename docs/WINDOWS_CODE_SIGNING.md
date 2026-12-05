# Windows code-signing plan

The initial v1.0.0 candidate is unsigned and has exact SHA-256 checksums. A checksum is not Authenticode. A self-signed certificate is not a publicly trusted publisher certificate; never ask users to import it or disable Windows protections.

## Publicly trusted signing

Preferred path for this MIT-licensed public student project: [SignPath Foundation](https://signpath.org/). Its [eligibility conditions](https://signpath.org/terms) require an already released project, qualifying open-source contents (system-library exception subject to provider review), active maintenance, verifiable reputation and build provenance, MFA, named project signing roles, and manual approval of signing requests. The provider determines eligibility, including the embedded WebView2 system runtime. Do not claim acceptance or credit SignPath as an existing signer until approved. Repository owner must submit or authorize an account/application and confirm team roles; do not create an account or accept external terms on their behalf. No secrets in the repository or chat.

Alternative: [Microsoft Azure Artifact Signing](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart) or a publicly trusted code-signing provider. Identity verification, account eligibility, costs and owner authorization apply. A signed executable can still receive a reputation warning. See [Microsoft signing options](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options).

## Engineering acceptance for the first signed update

- Sign the project's own application EXE before embedding it in the installer, then sign the final installer. Never modify or re-sign Microsoft's redistributable. Use a provider-approved build integration and timestamping; do not export a private key to CI.
- Build Portable from the actual installed signed application, verify the expected trusted signer and Authenticode status on Setup and installed/Portable EXE, preserve notices, verify offline prerequisite configuration, and regenerate all checksums/provenance for the new bytes.
- Use the next patch version, do not overwrite published v1.0.0 assets. Re-run applicable exact package smoke and data-preservation gates. Keep automatic update execution disabled until the separate authenticated manifest/upgrade trust contract passes.

Status: provider application, account, certificate profile, signer identity and trusted signatures not established. No claim of signed release. The initial already-approved manual unsigned release can proceed independently; this plan is not a signing credential or external application submission.
