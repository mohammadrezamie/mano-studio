//! Native, fail-closed Gen 2 update pipeline.
//! Release checks are channel-bound; installation requires signed-version
//! verification, an exact manifest/asset match and a bounded SHA-256-checked download.
use std::{
    sync::atomic::{AtomicBool, AtomicU8, Ordering},
    time::Duration,
};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use futures_util::StreamExt;
use minisign_verify::PublicKey;
use mano_core::updates::{eligible, Candidate, Channel, Version, BETA_FEED, RELEASE_BASE, STABLE_FEED};
use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::{Update, UpdaterExt};

const TARGET: &str = "windows-x86_64-nsis";
const MAX_UPDATE_BYTES: u64 = 512 * 1024 * 1024;
const MAX_REDIRECTS: usize = 5;

// Release-blocking invariant: architecture or a configured key does not prove
// an installed NSIS package. Until runtime package identity and channel data
// separation are qualified, no build may fetch a feed or launch an update.
fn package_qualified() -> bool { false }

pub fn embedded_public_key() -> &'static str {
    option_env!("TAURI_UPDATER_PUBLIC_KEY").unwrap_or("")
}

// Match the Tauri updater wire format: base64 of the two-line Minisign
// public-key document. Parsing establishes configuration only, not ownership
// or a valid signature. Never log the supplied value.
fn valid_public_key(value: &str) -> bool {
    if value.is_empty() || value.len() > 1024 { return false; }
    let Ok(bytes) = STANDARD.decode(value) else { return false; };
    let Ok(text) = std::str::from_utf8(&bytes) else { return false; };
    let mut lines = text.lines();
    let Some(comment) = lines.next() else { return false; };
    let Some(encoded) = lines.next() else { return false; };
    if !comment.starts_with("untrusted comment: minisign public key")
        || lines.next().is_some() || encoded.len() != 56 {
        return false;
    }
    PublicKey::decode(text).is_ok()
}

fn key_is_configured() -> bool {
    valid_public_key(embedded_public_key())
}

pub(crate) fn installed_channel() -> &'static str {
    match option_env!("MANO_RELEASE_CHANNEL") {
        Some("stable") => "stable",
        Some("beta") => "beta",
        _ => "preview",
    }
}

fn target_supported() -> bool {
    cfg!(all(target_os = "windows", target_arch = "x86_64"))
}

const UPDATE_IDLE: u8 = 0;
const UPDATE_DOWNLOADING: u8 = 1;
const UPDATE_CANCELLED: u8 = 2;
const UPDATE_VERIFYING: u8 = 3;
const UPDATE_INSTALLING: u8 = 4;

#[derive(Default)]
pub struct UpdateRuntimeState {
    busy: AtomicBool,
    phase: AtomicU8,
}

#[derive(Serialize)]
pub struct UpdateCenterStatus {
    app_version: String,
    installed_channel: String,
    target: String,
    supported: bool,
    updater_configured: bool,
    package_qualified: bool,
    package_evidence: &'static str,
    automatic_checks_enabled: bool,
}

#[tauri::command]
pub fn update_center_status(app: AppHandle) -> UpdateCenterStatus {
    UpdateCenterStatus {
        app_version: app.package_info().version.to_string(),
        installed_channel: installed_channel().to_owned(),
        target: if target_supported() { TARGET.to_owned() } else { "unsupported".to_owned() },
        supported: target_supported(),
        updater_configured: key_is_configured(),
        package_qualified: package_qualified(),
        package_evidence: crate::package_evidence::observe(&app, installed_channel()),
        automatic_checks_enabled: false,
    }
}

#[derive(Clone, Serialize)]
pub struct UpdateCandidateView {
    version: String,
    notes: String,
    published_at: Option<String>,
    size_bytes: u64,
    sha256: String,
}

#[derive(Serialize)]
pub struct UpdateCheckResult {
    ok: bool,
    code: String,
    message: String,
    current_version: String,
    channel: String,
    available: bool,
    update: Option<UpdateCandidateView>,
}

fn check_failure(code: &str, message: impl Into<String>, current: &str, channel: &str) -> UpdateCheckResult {
    UpdateCheckResult {
        ok: false,
        code: code.to_owned(),
        message: message.into(),
        current_version: current.to_owned(),
        channel: channel.to_owned(),
        available: false,
        update: None,
    }
}

fn channel_policy(channel: &str) -> Result<Channel, UpdateFailure> {
    match channel {
        "stable" => Ok(Channel::Stable),
        "beta" => Ok(Channel::Beta),
        _ => Err(UpdateFailure::new("INVALID_CHANNEL", "Only Stable and Beta channels are supported.")),
    }
}

#[derive(Debug)]
struct UpdateFailure {
    code: &'static str,
    message: String,
}

impl UpdateFailure {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self { code, message: message.into() }
    }
}

#[derive(Clone, Debug)]
struct ValidatedCandidate {
    version: String,
    notes: String,
    published_at: Option<String>,
    size_bytes: u64,
    sha256: String,
}

fn allowed_download_url(url: &reqwest::Url) -> bool {
    url.scheme() == "https"
        && url.username().is_empty()
        && url.password().is_none()
        && url.port().is_none()
        && matches!(
            url.host_str(),
            Some(
                "github.com"
                    | "release-assets.githubusercontent.com"
                    | "objects.githubusercontent.com"
                    | "github-releases.githubusercontent.com"
            )
        )
}

fn validate_manifest(
    raw: &serde_json::Value,
    installed_version: &str,
    version: &str,
    target: &str,
    download_url: &str,
    signature: &str,
    requested_channel: &str,
) -> Result<ValidatedCandidate, UpdateFailure> {
    let channel = channel_policy(requested_channel)?;
    let generation = raw.get("generation").and_then(serde_json::Value::as_u64)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_GENERATION", "Manifest generation is missing."))?;
    let draft = raw.get("draft").and_then(serde_json::Value::as_bool)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_DRAFT", "Manifest draft state is missing."))?;
    let prerelease = raw.get("prerelease").and_then(serde_json::Value::as_bool)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_PRERELEASE", "Manifest prerelease state is missing."))?;
    let manifest_channel = raw.get("channel").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_CHANNEL", "Manifest channel is missing."))?;
    let manifest_version = raw.get("version").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_VERSION", "Manifest version is missing."))?;
    let tag = raw.get("tag").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_TAG", "Manifest tag is missing."))?;
    let manifest_target = raw.get("target").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("MANIFEST_TARGET", "Manifest target is missing."))?;

    if generation != 2 || manifest_channel != requested_channel || manifest_target != TARGET {
        return Err(UpdateFailure::new("MANIFEST_IDENTITY", "Manifest generation, channel or target does not match this installation."));
    }
    if draft || prerelease != (requested_channel == "beta") {
        return Err(UpdateFailure::new("MANIFEST_RELEASE_STATE", "Draft or prerelease state does not match the selected channel."));
    }
    if target != TARGET {
        return Err(UpdateFailure::new("UPDATE_TARGET", "This build only accepts Windows x64 NSIS updates."));
    }

    if manifest_version != version {
        return Err(UpdateFailure::new("MANIFEST_VERSION", "Manifest version differs from the updater-selected version."));
    }
    let expected_tag = format!("v{version}");
    if tag != expected_tag {
        return Err(UpdateFailure::new("MANIFEST_TAG", "Release tag does not match the announced version."));
    }
    let expected_url = format!("{RELEASE_BASE}{expected_tag}/ManoStudio-Setup-v{version}-x64.exe");
    if download_url != expected_url {
        return Err(UpdateFailure::new("UPDATE_ASSET", "Installer URL does not match the approved Gen 2 release asset."));
    }
    let parsed_url = reqwest::Url::parse(download_url)
        .map_err(|_| UpdateFailure::new("UPDATE_ASSET", "Installer URL is invalid."))?;
    if parsed_url.host_str() != Some("github.com") || !allowed_download_url(&parsed_url) {
        return Err(UpdateFailure::new("UPDATE_ASSET_HOST", "Installer must originate from the official GitHub release host."));
    }

    let platform = raw.get("platforms")
        .and_then(|platforms| platforms.get(TARGET))
        .ok_or_else(|| UpdateFailure::new("UPDATE_PLATFORM", "Windows x64 NSIS manifest entry is missing."))?;
    let manifest_url = platform.get("url").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("UPDATE_ASSET", "Platform installer URL is missing."))?;
    let manifest_signature = platform.get("signature").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("UPDATE_SIGNATURE", "Platform signature is missing."))?;
    if manifest_url != download_url || manifest_signature != signature {
        return Err(UpdateFailure::new("UPDATE_ASSET_BINDING", "Updater-selected URL or signature differs from the release feed entry."));
    }

    let size_bytes = platform.get("size").and_then(serde_json::Value::as_u64)
        .ok_or_else(|| UpdateFailure::new("UPDATE_SIZE", "Installer size is missing."))?;
    if size_bytes == 0 || size_bytes > MAX_UPDATE_BYTES {
        return Err(UpdateFailure::new("UPDATE_SIZE", "Installer size is outside the permitted limit."));
    }
    let sha256 = platform.get("sha256").and_then(serde_json::Value::as_str)
        .ok_or_else(|| UpdateFailure::new("UPDATE_DIGEST", "Installer SHA-256 digest is missing."))?;
    if sha256.len() != 64
        || !sha256.bytes().all(|byte| byte.is_ascii_hexdigit())
        || sha256.bytes().any(|byte| byte.is_ascii_uppercase())
    {
        return Err(UpdateFailure::new("UPDATE_DIGEST", "Installer SHA-256 digest must be 64 lowercase hexadecimal characters."));
    }

    let installed = Version::parse(installed_version)
        .ok_or_else(|| UpdateFailure::new("INSTALLED_VERSION", "Installed version cannot be parsed by the Gen 2 release policy."))?;
    let candidate = Candidate {
        version,
        tag,
        draft,
        prerelease,
        generation: generation as u8,
        target,
        url: download_url,
        signature,
    };
    eligible(installed, channel, &candidate)
        .map_err(|_| UpdateFailure::new("UPDATE_POLICY", "Release does not satisfy the installed channel and monotonic version policy."))?;

    Ok(ValidatedCandidate {
        version: version.to_owned(),
        notes: raw.get("notes").and_then(serde_json::Value::as_str).unwrap_or("").to_owned(),
        published_at: raw.get("pub_date").and_then(serde_json::Value::as_str).map(str::to_owned),
        size_bytes,
        sha256: sha256.to_owned(),
    })
}

async fn checked_update(
    app: &AppHandle,
    requested_channel: &str,
) -> Result<Option<(Update, ValidatedCandidate)>, UpdateFailure> {
    if !target_supported() {
        return Err(UpdateFailure::new("UNSUPPORTED_TARGET", "In-app updates are currently supported only for installed Windows x64 NSIS builds."));
    }
    if !key_is_configured() {
        return Err(UpdateFailure::new("SIGNING_KEY_NOT_CONFIGURED", "The owner-controlled Minisign public key is not embedded in this build. Update checks and installation are disabled."));
    }
    if !package_qualified() {
        return Err(UpdateFailure::new("PACKAGE_NOT_QUALIFIED", "Installed package identity and channel isolation have not yet been qualified. No update network request was made."));
    }
    if requested_channel != installed_channel() {
        return Err(UpdateFailure::new("CHANNEL_SWITCH_REQUIRES_BACKUP", "Channel switching is disabled until the explicit backup, compatibility and rollback flow is available."));
    }
    let endpoint = match requested_channel {
        "stable" => STABLE_FEED,
        "beta" => BETA_FEED,
        _ => return Err(UpdateFailure::new("INVALID_CHANNEL", "Only Stable and Beta channels are supported.")),
    };
    let endpoint = reqwest::Url::parse(endpoint)
        .map_err(|_| UpdateFailure::new("FEED_URL", "Configured update feed URL is invalid."))?;
    let updater = app.updater_builder()
        .target(TARGET)
        .endpoints(vec![endpoint])
        .map_err(|error| UpdateFailure::new("UPDATER_CONFIG", error.to_string()))?
        .timeout(Duration::from_secs(20))
        .configure_client(|client| {
            client
                .https_only(true)
                .redirect(reqwest::redirect::Policy::custom(|attempt| {
                    if attempt.previous().len() >= MAX_REDIRECTS || !allowed_download_url(attempt.url()) {
                        attempt.stop()
                    } else {
                        attempt.follow()
                    }
                }))
        })
        .build()
        .map_err(|error| UpdateFailure::new("UPDATER_CONFIG", error.to_string()))?;
    let update = updater.check().await
        .map_err(|error| UpdateFailure::new("NETWORK_OR_SIGNATURE", error.to_string()))?;
    let Some(update) = update else { return Ok(None); };
    let current_version = app.package_info().version.to_string();
    let candidate = validate_manifest(
        &update.raw_json,
        &current_version,
        &update.version,
        &update.target,
        update.download_url.as_str(),
        &update.signature,
        requested_channel,
    )?;
    Ok(Some((update, candidate)))
}

#[tauri::command]
pub async fn check_for_update(
    app: AppHandle,
    state: State<'_, UpdateRuntimeState>,
    channel: String,
) -> Result<UpdateCheckResult, String> {
    let current = app.package_info().version.to_string();
    if state.busy.load(Ordering::SeqCst) {
        return Ok(check_failure("UPDATE_BUSY", "An update installation is already in progress.", &current, &channel));
    }
    let result = match checked_update(&app, &channel).await {
        Ok(None) => UpdateCheckResult {
            ok: true,
            code: "UP_TO_DATE".to_owned(),
            message: "No update is currently available for this channel.".to_owned(),
            current_version: current,
            channel,
            available: false,
            update: None,
        },
        Ok(Some((update, candidate))) => UpdateCheckResult {
            ok: true,
            code: "UPDATE_AVAILABLE".to_owned(),
            message: "A channel-matched update is available. The installer signature and package identity will be checked again before installation.".to_owned(),
            current_version: current,
            channel,
            available: true,
            update: Some(UpdateCandidateView {
                version: update.version,
                notes: candidate.notes,
                published_at: candidate.published_at,
                size_bytes: candidate.size_bytes,
                sha256: candidate.sha256,
            }),
        },
        Err(error) => check_failure(error.code, error.message, &current, &channel),
    };
    Ok(result)
}

#[derive(Serialize)]
pub struct UpdateActionResult {
    ok: bool,
    code: String,
    message: String,
}

fn action_failure(code: &str, message: impl Into<String>) -> UpdateActionResult {
    UpdateActionResult { ok: false, code: code.to_owned(), message: message.into() }
}

fn ensure_download_active(state: &UpdateRuntimeState) -> Result<(), UpdateFailure> {
    match state.phase.load(Ordering::SeqCst) {
        UPDATE_DOWNLOADING => Ok(()),
        UPDATE_CANCELLED => Err(UpdateFailure::new("DOWNLOAD_CANCELLED", "Update download was cancelled.")),
        _ => Err(UpdateFailure::new("UPDATE_NOT_DOWNLOADING", "The update is no longer in its download phase.")),
    }
}

fn request_cancel(state: &UpdateRuntimeState) -> UpdateActionResult {
    if !state.busy.load(Ordering::SeqCst) {
        return action_failure("NO_UPDATE_RUNNING", "There is no active update download to cancel.");
    }
    match state.phase.compare_exchange(
        UPDATE_DOWNLOADING, UPDATE_CANCELLED, Ordering::SeqCst, Ordering::SeqCst,
    ) {
        Ok(_) => UpdateActionResult {
            ok: true, code: "CANCEL_REQUESTED".to_owned(), message: "Cancellation requested.".to_owned(),
        },
        Err(UPDATE_CANCELLED) => action_failure("CANCEL_ALREADY_REQUESTED", "Cancellation has already been requested."),
        Err(_) => action_failure("CANCEL_NOT_AVAILABLE", "The update can no longer be cancelled because verification or installation has started."),
    }
}

#[derive(Clone, Serialize)]
struct UpdateProgress {
    phase: String,
    downloaded: u64,
    total: u64,
}

async fn download_bounded(
    app: &AppHandle,
    update: &Update,
    candidate: &ValidatedCandidate,
    state: &UpdateRuntimeState,
) -> Result<Vec<u8>, UpdateFailure> {
    let policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= MAX_REDIRECTS || !allowed_download_url(attempt.url()) {
            attempt.stop()
        } else {
            attempt.follow()
        }
    });
    let client = reqwest::Client::builder()
        .https_only(true)
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(180))
        .redirect(policy)
        .build()
        .map_err(|error| UpdateFailure::new("DOWNLOAD_CLIENT", error.to_string()))?;
    let response = client.get(update.download_url.clone())
        .header(reqwest::header::ACCEPT, "application/octet-stream")
        .send().await
        .map_err(|error| UpdateFailure::new("DOWNLOAD_NETWORK", error.to_string()))?;
    if !response.status().is_success() {
        return Err(UpdateFailure::new("DOWNLOAD_HTTP", format!("Installer download returned HTTP {}.", response.status().as_u16())));
    }
    if !allowed_download_url(response.url()) {
        return Err(UpdateFailure::new("DOWNLOAD_REDIRECT", "Installer redirected to an unapproved host or insecure URL."));
    }
    if response.content_length().is_some_and(|length| length != candidate.size_bytes) {
        return Err(UpdateFailure::new("DOWNLOAD_LENGTH", "Installer Content-Length differs from the release manifest."));
    }

    let _ = app.emit("mano-update-progress", UpdateProgress {
        phase: "download".to_owned(),
        downloaded: 0,
        total: candidate.size_bytes,
    });
    let mut stream = response.bytes_stream();
    let mut bytes = Vec::with_capacity(candidate.size_bytes as usize);
    let mut downloaded = 0_u64;
    while let Some(chunk) = stream.next().await {
        if state.phase.load(Ordering::SeqCst) == UPDATE_CANCELLED {
            return Err(UpdateFailure::new("DOWNLOAD_CANCELLED", "Update download was cancelled."));
        }
        let chunk = chunk.map_err(|error| UpdateFailure::new("DOWNLOAD_STREAM", error.to_string()))?;
        downloaded = downloaded.saturating_add(chunk.len() as u64);
        if downloaded > candidate.size_bytes || downloaded > MAX_UPDATE_BYTES {
            return Err(UpdateFailure::new("DOWNLOAD_LIMIT", "Installer exceeded the declared or maximum permitted size."));
        }
        bytes.extend_from_slice(&chunk);
        let _ = app.emit("mano-update-progress", UpdateProgress {
            phase: "download".to_owned(),
            downloaded,
            total: candidate.size_bytes,
        });
    }
    if downloaded != candidate.size_bytes {
        return Err(UpdateFailure::new("DOWNLOAD_LENGTH", "Downloaded installer length differs from the release manifest."));
    }
    Ok(bytes)
}

// Bind the second feed check to the exact package identity shown at confirmation.
// A release asset can be replaced without changing its semantic version.
fn ensure_confirmed_candidate(
    candidate: &ValidatedCandidate,
    expected_version: &str,
    expected_sha256: &str,
    expected_size_bytes: u64,
) -> Result<(), UpdateFailure> {
    if candidate.version != expected_version
        || candidate.sha256 != expected_sha256
        || candidate.size_bytes != expected_size_bytes
    {
        return Err(UpdateFailure::new(
            "UPDATE_CHANGED",
            "The available installer changed after confirmation. Check again before installing.",
        ));
    }
    Ok(())
}

async fn install_checked_update(
    app: &AppHandle,
    state: &UpdateRuntimeState,
    channel: &str,
    expected_version: &str,
    expected_sha256: &str,
    expected_size_bytes: u64,
) -> Result<(), UpdateFailure> {
    let Some((update, candidate)) = checked_update(app, channel).await? else {
        return Err(UpdateFailure::new("UPDATE_NO_LONGER_AVAILABLE", "The previously offered update is no longer available."));
    };
    ensure_confirmed_candidate(&candidate, expected_version, expected_sha256, expected_size_bytes)?;
    ensure_download_active(state)?;

    let bytes = download_bounded(app, &update, &candidate, state).await?;
    state.phase.compare_exchange(
        UPDATE_DOWNLOADING, UPDATE_VERIFYING, Ordering::SeqCst, Ordering::SeqCst,
    ).map_err(|_| UpdateFailure::new("DOWNLOAD_CANCELLED", "Update download was cancelled."))?;
    let _ = app.emit("mano-update-progress", UpdateProgress {
        phase: "verifying".to_owned(),
        downloaded: candidate.size_bytes,
        total: candidate.size_bytes,
    });
    let digest = hex::encode(Sha256::digest(&bytes));
    if digest != candidate.sha256 {
        return Err(UpdateFailure::new("UPDATE_DIGEST_MISMATCH", "Downloaded installer SHA-256 does not match the release manifest."));
    }
    update.verify(&bytes)
        .map_err(|_| UpdateFailure::new("UPDATE_SIGNATURE_INVALID", "Minisign signature or signed-version verification failed."))?;
    state.phase.store(UPDATE_INSTALLING, Ordering::SeqCst);
    let _ = app.emit("mano-update-progress", UpdateProgress {
        phase: "installing".to_owned(),
        downloaded: candidate.size_bytes,
        total: candidate.size_bytes,
    });
    update.install(&bytes)
        .map_err(|error| UpdateFailure::new("UPDATE_INSTALL_FAILED", error.to_string()))?;
    Ok(())
}

#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    state: State<'_, UpdateRuntimeState>,
    channel: String,
    expected_version: String,
    expected_sha256: String,
    expected_size_bytes: u64,
) -> Result<UpdateActionResult, String> {
    if state.busy.compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst).is_err() {
        return Ok(action_failure("UPDATE_BUSY", "An update installation is already in progress."));
    }
    state.phase.store(UPDATE_DOWNLOADING, Ordering::SeqCst);
    let result = install_checked_update(
        &app, &state, &channel, &expected_version, &expected_sha256, expected_size_bytes,
    ).await;
    state.phase.store(UPDATE_IDLE, Ordering::SeqCst);
    state.busy.store(false, Ordering::SeqCst);
    let response = match result {
        Ok(()) => UpdateActionResult { ok: true, code: "UPDATE_STARTED".to_owned(), message: "Installer launch requested.".to_owned() },
        Err(error) => action_failure(error.code, error.message),
    };
    Ok(response)
}

#[tauri::command]
pub fn cancel_update(state: State<'_, UpdateRuntimeState>) -> UpdateActionResult {
    request_cancel(&state)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest(channel: &str, version: &str) -> serde_json::Value {
        let tag = format!("v{version}");
        let url = format!("{RELEASE_BASE}{tag}/ManoStudio-Setup-v{version}-x64.exe");
        let mut raw = serde_json::json!({
            "generation": 2,
            "channel": channel,
            "tag": tag,
            "target": TARGET,
            "draft": false,
            "prerelease": channel == "beta",
            "version": version,
            "notes": "Release notes",
            "pub_date": "2026-12-02T18:00:00Z",
            "platforms": {}
        });
        raw["platforms"][TARGET] = serde_json::json!({
            "url": url,
            "signature": "test-signature-fixture",
            "sha256": "a".repeat(64),
            "size": 1024
        });
        raw
    }

    fn validate(raw: &serde_json::Value, version: &str, channel: &str) -> Result<ValidatedCandidate, UpdateFailure> {
        let url = raw["platforms"][TARGET]["url"].as_str().unwrap();
        let signature = raw["platforms"][TARGET]["signature"].as_str().unwrap();
        // A Beta installation must carry a Beta version. The updater intentionally
        // rejects cross-channel updates until the explicit backup/rollback flow exists.
        let installed_version = match channel {
            "stable" => "1.0.0",
            "beta" => "1.0.0-beta.1",
            _ => "1.0.0",
        };
        validate_manifest(raw, installed_version, version, TARGET, url, signature, channel)
    }

    #[test]
    fn updater_public_key_uses_cli_base64_document_not_raw_minisign_text() {
        // Public upstream test vector, never a project trust root.
        let raw = "untrusted comment: minisign public key E7620F1842B4E81F\nRWQf6LRCGA9i53mlYecO4IzT51TGPpvWucNSCh1CBM0QTaLn73Y7GFO3";
        let encoded = STANDARD.encode(raw);
        assert!(valid_public_key(&encoded));
        assert!(valid_public_key(&STANDARD.encode(format!("{raw}\n"))));
        for invalid in [
            String::new(), raw.to_owned(), "not base64!".to_owned(),
            STANDARD.encode("untrusted comment: minisign public key\n".to_owned() + &"A".repeat(56)),
            STANDARD.encode(format!("{raw}\nextra")),
            STANDARD.encode([0xff, 0xfe, 0xfd]),
            "A".repeat(1025),
            STANDARD.encode(raw.lines().next().unwrap()),
        ] {
            assert!(!valid_public_key(&invalid));
        }
    }

    #[test]
    fn offline_signed_payload_rejects_tampered_bytes_and_version_comment() {
        // Public throwaway vectors from Tauri's updater offline_tests
        // (plugins-workspace/plugins/updater/src/updater.rs). Not a release key.
        const KEY: &str = "untrusted comment: minisign public key: A49EF4746FA6E6D7\nRWTX5qZvdPSepDGWg2bz8n6ArQnBMwgQK1geVosorcbLzcunD+KJ+cYe";
        const SIG: &str = "untrusted comment: signature from tauri secret key\nRUTX5qZvdPSepPF2zsjvP/L/TQtBLRnWRvaq+4omK1UEugtQp/USrGiI1v762sDy3id3aor7bRC9ETyeot6lMHHrWoZ5hjUM1Qc=\ntrusted comment: timestamp:1791649051\tfile:payload\tversion:2.0.0\nDDq2CLOEl5cQmC2eJRHlnZPVViOZsu1CjpPKQoei4A/XBfkDqGO0B+QMrcrHgEQ5qV3mne75tdFWhJpqUXh9AA==";
        assert!(valid_public_key(&STANDARD.encode(KEY)));
        let key = PublicKey::decode(KEY).unwrap();
        let sig = minisign_verify::Signature::decode(SIG).unwrap();
        assert!(key.verify(b"test", &sig, false).is_ok());
        assert!(key.verify(b"Test", &sig, false).is_err());
        assert!(key.verify(b"test\n", &sig, false).is_err());
        let changed = SIG.replace("version:2.0.0", "version:2.0.1");
        let tampered = minisign_verify::Signature::decode(&changed).unwrap();
        assert!(key.verify(b"test", &tampered, false).is_err());
        let wrong_key = PublicKey::from_base64("RWQf6LRCGA9i53mlYecO4IzT51TGPpvWucNSCh1CBM0QTaLn73Y7GFO3").unwrap();
        assert!(wrong_key.verify(b"test", &sig, false).is_err());
    }

    #[test]
    fn package_gate_remains_closed_until_native_identity_qualification() {
        assert!(!package_qualified());
    }

    #[test]
    fn cancellation_is_atomic_and_only_available_during_download() {
        let state = UpdateRuntimeState::default();
        assert_eq!(request_cancel(&state).code, "NO_UPDATE_RUNNING");

        state.busy.store(true, Ordering::SeqCst);
        state.phase.store(UPDATE_VERIFYING, Ordering::SeqCst);
        let rejected = request_cancel(&state);
        assert_eq!(rejected.code, "CANCEL_NOT_AVAILABLE");
        assert_eq!(state.phase.load(Ordering::SeqCst), UPDATE_VERIFYING);

        state.phase.store(UPDATE_DOWNLOADING, Ordering::SeqCst);
        let accepted = request_cancel(&state);
        assert!(accepted.ok);
        assert_eq!(state.phase.load(Ordering::SeqCst), UPDATE_CANCELLED);
        assert_eq!(request_cancel(&state).code, "CANCEL_ALREADY_REQUESTED");
    }

    #[test]
    fn accepts_only_exact_stable_and_beta_manifests() {
        let stable = validate(&manifest("stable", "1.0.1"), "1.0.1", "stable").unwrap();
        assert_eq!(stable.version, "1.0.1");
        assert_eq!(stable.size_bytes, 1024);
        let beta = validate(&manifest("beta", "1.0.1-beta.1"), "1.0.1-beta.1", "beta").unwrap();
        assert_eq!(beta.version, "1.0.1-beta.1");
    }

    #[test]
    fn rejects_cross_channel_update_without_explicit_backup_flow() {
        let beta = manifest("beta", "1.0.1-beta.1");
        let beta_url = beta["platforms"][TARGET]["url"].as_str().unwrap();
        let beta_signature = beta["platforms"][TARGET]["signature"].as_str().unwrap();
        assert_eq!(
            validate_manifest(&beta, "1.0.0", "1.0.1-beta.1", TARGET, beta_url, beta_signature, "beta")
                .unwrap_err().code,
            "UPDATE_POLICY"
        );

        let stable = manifest("stable", "1.0.1");
        let stable_url = stable["platforms"][TARGET]["url"].as_str().unwrap();
        let stable_signature = stable["platforms"][TARGET]["signature"].as_str().unwrap();
        assert_eq!(
            validate_manifest(&stable, "1.0.0-beta.1", "1.0.1", TARGET, stable_url, stable_signature, "stable")
                .unwrap_err().code,
            "UPDATE_POLICY"
        );
    }

    #[test]
    fn confirmation_binds_exact_package_identity_before_download() {
        for (channel, version) in [("stable", "1.0.1"), ("beta", "1.0.1-beta.1")] {
            let raw = manifest(channel, version);
            let confirmed = validate(&raw, version, channel).unwrap();
            assert!(ensure_confirmed_candidate(
                &confirmed, version, &confirmed.sha256, confirmed.size_bytes
            ).is_ok());

            let mut changed_digest = raw.clone();
            changed_digest["platforms"][TARGET]["sha256"] = serde_json::json!("b".repeat(64));
            let changed = validate(&changed_digest, version, channel).unwrap();
            assert_eq!(ensure_confirmed_candidate(
                &changed, version, &confirmed.sha256, confirmed.size_bytes
            ).unwrap_err().code, "UPDATE_CHANGED");

            let mut changed_size = raw.clone();
            changed_size["platforms"][TARGET]["size"] = serde_json::json!(2048);
            let changed = validate(&changed_size, version, channel).unwrap();
            assert_eq!(ensure_confirmed_candidate(
                &changed, version, &confirmed.sha256, confirmed.size_bytes
            ).unwrap_err().code, "UPDATE_CHANGED");

            assert_eq!(ensure_confirmed_candidate(
                &confirmed, "0.0.1", &confirmed.sha256, confirmed.size_bytes
            ).unwrap_err().code, "UPDATE_CHANGED");
        }
    }

    #[test]
    fn rejects_manifest_version_mismatch() {
        let mut raw = manifest("stable", "1.0.1");
        raw["version"] = serde_json::json!("1.0.2");
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "MANIFEST_VERSION");
        raw = manifest("stable", "1.0.1");
        raw.as_object_mut().unwrap().remove("version");
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "MANIFEST_VERSION");
    }

    #[test]
    fn rejects_wrong_generation_channel_target_tag_and_release_state() {
        let mut raw = manifest("stable", "1.0.1");
        raw["generation"] = serde_json::json!(1);
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "MANIFEST_IDENTITY");

        let raw = manifest("beta", "1.0.1-beta.1");
        assert_eq!(validate(&raw, "1.0.1-beta.1", "stable").unwrap_err().code, "MANIFEST_IDENTITY");

        let mut raw = manifest("stable", "1.0.1");
        raw["target"] = serde_json::json!("windows-x86_64-msi");
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "MANIFEST_IDENTITY");

        let mut raw = manifest("stable", "1.0.1");
        raw["tag"] = serde_json::json!("gen2-v1.0.1");
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "MANIFEST_TAG");

        let mut raw = manifest("stable", "1.0.1");
        raw["draft"] = serde_json::json!(true);
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "MANIFEST_RELEASE_STATE");
    }

    #[test]
    fn rejects_wrong_asset_signature_digest_and_size() {
        let mut raw = manifest("stable", "1.0.1");
        raw["platforms"][TARGET]["url"] = serde_json::json!("https://example.com/installer.exe");
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "UPDATE_ASSET");

        let mut raw = manifest("stable", "1.0.1");
        raw["platforms"][TARGET]["sha256"] = serde_json::json!("xyz");
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "UPDATE_DIGEST");

        let mut raw = manifest("stable", "1.0.1");
        raw["platforms"][TARGET]["size"] = serde_json::json!(MAX_UPDATE_BYTES + 1);
        assert_eq!(validate(&raw, "1.0.1", "stable").unwrap_err().code, "UPDATE_SIZE");

        let raw = manifest("stable", "1.0.1");
        let url = raw["platforms"][TARGET]["url"].as_str().unwrap();
        assert_eq!(
            validate_manifest(&raw, "1.0.0", "1.0.1", TARGET, url, "different-signature", "stable").unwrap_err().code,
            "UPDATE_ASSET_BINDING"
        );
    }

    #[test]
    fn rejects_rollback_and_unapproved_download_hosts() {
        let raw = manifest("stable", "0.9.9");
        assert_eq!(validate(&raw, "0.9.9", "stable").unwrap_err().code, "UPDATE_POLICY");
        assert!(!allowed_download_url(&reqwest::Url::parse("http://github.com/file.exe").unwrap()));
        assert!(!allowed_download_url(&reqwest::Url::parse("https://example.com/file.exe").unwrap()));
        assert!(!allowed_download_url(&reqwest::Url::parse("https://user:pass@github.com/file.exe").unwrap()));
        assert!(allowed_download_url(&reqwest::Url::parse("https://release-assets.githubusercontent.com/file.exe").unwrap()));
    }
}
