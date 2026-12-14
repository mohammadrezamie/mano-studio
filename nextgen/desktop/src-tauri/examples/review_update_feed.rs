//! Offline review of an update feed candidate. Never publishes or authorizes installation.
//! Uses the same locked Minisign verifier and version policy as the desktop.
use std::{fs::File, io::Read, path::Path};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use mano_core::updates::{eligible, Candidate, Channel, Version, RELEASE_BASE, STABLE_FEED, BETA_FEED};
use minisign_verify::{PublicKey, Signature};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

const TARGET: &str = "windows-x86_64-nsis";
const MAX_BYTES: u64 = 512 * 1024 * 1024;
type ReviewResult<T> = Result<T, String>;

#[derive(Deserialize)]
struct Release {
    id: u64,
    tag_name: String,
    draft: bool,
    prerelease: bool,
    published_at: String,
    body: String,
    assets: Vec<Asset>,
}
#[derive(Deserialize)]
struct Asset {
    id: u64,
    name: String,
    state: String,
    size: u64,
    digest: String,
    browser_download_url: String,
}

fn sha(bytes: &[u8]) -> String { hex::encode(Sha256::digest(bytes)) }
fn require(ok: bool, message: &str) -> ReviewResult<()> {
    if ok { Ok(()) } else { Err(message.to_owned()) }
}
fn read_small(path: &Path, max: u64) -> ReviewResult<Vec<u8>> {
    let file = File::open(path).map_err(|_| "Cannot open local review input")?;
    require(file.metadata().map_err(|_| "Cannot inspect local review input")?.is_file(),
            "Review input is not a regular file")?;
    let mut bytes = Vec::new();
    file.take(max + 1).read_to_end(&mut bytes).map_err(|_| "Cannot read local review input")?;
    require(bytes.len() as u64 <= max, "Review input exceeds bound")?;
    Ok(bytes)
}
fn wire_text(bytes: &[u8], max: usize) -> ReviewResult<&str> {
    let text = std::str::from_utf8(bytes).map_err(|_| "Invalid UTF-8 in public signing input")?;
    // Permit only an optional final LF/CRLF as emitted by text files.
    let text = text.strip_suffix("\r\n").or_else(|| text.strip_suffix('\n')).unwrap_or(text);
    require(!text.is_empty() && text.len() <= max &&
            text.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b,b'+'|b'/'|b'=')),
            "Invalid base64 signing input")?;
    Ok(text)
}
fn decode_wire(text: &str) -> ReviewResult<String> {
    let bytes = STANDARD.decode(text).map_err(|_| "Invalid base64 signing input")?;
    require(STANDARD.encode(&bytes) == text, "Noncanonical base64 signing input")?;
    String::from_utf8(bytes).map_err(|_| "Invalid signing document UTF-8".into())
}
fn signed_version(comment: &str, version: &str) -> ReviewResult<()> {
    // Reject missing, duplicate and ambiguous version fields, even if signed.
    let mut fields = comment.split('\t').filter_map(|f| f.strip_prefix("version:"));
    require(fields.next() == Some(version) && fields.next().is_none(),
            "Signature does not bind exactly one matching version")
}
fn asset<'a>(release: &'a Release, name: &str) -> ReviewResult<&'a Asset> {
    let mut found = release.assets.iter().filter(|a| a.name == name);
    let a = found.next().ok_or("Required public asset missing")?;
    require(found.next().is_none() && a.id > 0 && a.state == "uploaded" &&
            a.size > 0 && a.size <= MAX_BYTES, "Invalid or duplicate public asset")?;
    require(a.browser_download_url == format!("{RELEASE_BASE}{}/{name}", release.tag_name),
            "Public asset URL mismatch")?;
    Ok(a)
}
fn verify_asset(a: &Asset, size: u64, hash: &str) -> ReviewResult<()> {
    require(a.size == size && a.digest == format!("sha256:{hash}"),
            "Local bytes differ from public asset metadata")
}

// Hash and verify the same stream once, with bounded memory. The key pin is an
// independently supplied fingerprint; matching it is NOT proof of key ownership.
fn verify_payload(mut input: impl Read, key_text: &str, sig_text: &str,
                  version: &str, expected_size: u64) -> ReviewResult<(u64,String)> {
    require(expected_size > 0 && expected_size <= MAX_BYTES, "Invalid installer length")?;
    let key_doc = decode_wire(key_text)?;
    let signature_doc = decode_wire(sig_text)?;
    require(key_doc.lines().count() == 2 && signature_doc.lines().count() == 4,
            "Unexpected Minisign document shape")?;
    let key = PublicKey::decode(&key_doc).map_err(|_| "Invalid public key")?;
    let signature = Signature::decode(&signature_doc).map_err(|_| "Invalid installer signature")?;
    let mut verifier = key.verify_stream(&signature).map_err(|_| "Cannot initialize signature verifier")?;
    let mut digest = Sha256::new();
    let mut total = 0u64;
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = input.read(&mut buf).map_err(|_| "Cannot read installer bytes")?;
        if n == 0 { break; }
        total += n as u64;
        require(total <= expected_size && total <= MAX_BYTES, "Installer exceeds declared length")?;
        verifier.update(&buf[..n]);
        digest.update(&buf[..n]);
    }
    require(total == expected_size, "Installer length mismatch")?;
    verifier.finalize().map_err(|_| "Installer signature verification failed")?;
    signed_version(signature.trusted_comment(), version)?;
    Ok((total, hex::encode(digest.finalize())))
}

fn review(release: &Release, channel: &str, previous: &str,
          key_bytes: &[u8], expected_key_hash: &str, sig_bytes: &[u8],
          installer_name: &str, installer: impl Read) -> ReviewResult<Value> {
    let (lane, feed_url) = match channel {
        "stable" => (Channel::Stable, STABLE_FEED),
        "beta" => (Channel::Beta, BETA_FEED),
        _ => return Err("Unknown update channel".into()),
    };
    require(release.id > 0 && !release.draft && !release.published_at.trim().is_empty(),
            "Snapshot is not a published release")?;
    let version = release.tag_name.strip_prefix('v').ok_or("Noncanonical release tag")?;
    require(Version::parse(version).is_some(), "Invalid release version")?;
    let installed = Version::parse(previous).ok_or("Invalid previous version")?;
    let name = format!("ManoStudio-Setup-v{version}-x64.exe");
    require(installer_name == name, "Installer file name mismatch")?;
    let setup = asset(release, &name)?;
    let sidecar = asset(release, &format!("{name}.sig"))?;
    require(setup.id != sidecar.id, "Duplicate asset ID")?;
    require(release.body.len() <= 65536 && release.published_at.len() <= 64,
            "Release description exceeds bound")?;
    let key = wire_text(key_bytes, 1024)?;
    require(sha(key.as_bytes()) == expected_key_hash, "Public key fingerprint mismatch")?;
    let signature = wire_text(sig_bytes, 4096)?;
    verify_asset(sidecar, sig_bytes.len() as u64, &sha(sig_bytes))?;
    eligible(installed, lane, &Candidate {
        version, tag: &release.tag_name, draft: release.draft, prerelease: release.prerelease,
        generation: 2, target: TARGET, url: &setup.browser_download_url, signature,
    }).map_err(|e| format!("Release eligibility rejected: {e:?}"))?;
    let (size, digest) = verify_payload(installer, key, signature, version, setup.size)?;
    verify_asset(setup, size, &digest)?;
    // Intentionally NOT a live Tauri manifest. Never use this report as approval.
    Ok(json!({
        "schema": 1, "scope": "offline-signed-feed-review-only",
        "publication_approved": false, "automatic_install_approved": false,
        "public_readback_independently_verified": false,
        "windows_publisher_verified": false, "native_upgrade_verified": false,
        "key_ownership_verified": false,
        "signature_and_version_verified_against_supplied_key": true,
        "public_key_sha256": expected_key_hash, "release_id": release.id,
        "setup_asset_id": setup.id, "signature_asset_id": sidecar.id,
        "previous_version": previous, "feed_url": feed_url,
        "proposed_manifest": {
            "generation": 2, "channel": channel, "tag": release.tag_name, "target": TARGET,
            "draft": false, "prerelease": release.prerelease, "version": version,
            "notes": release.body, "pub_date": release.published_at,
            "platforms": { (TARGET): {
                "url": setup.browser_download_url, "signature": signature,
                "sha256": digest, "size": size
            }}
        }
    }))
}

fn run() -> ReviewResult<()> {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    require(args.len() == 7,
        "Usage: review_update_feed <stable|beta> <previous-version> <public-release.json> <Setup.exe> <Setup.exe.sig> <public-key-file> <pinned-key-sha256>")?;
    let channel = args[0].to_str().ok_or("Invalid channel")?;
    let previous = args[1].to_str().ok_or("Invalid previous version")?;
    let release_raw = read_small(Path::new(&args[2]), 1024 * 1024)?;
    let release: Release = serde_json::from_slice(&release_raw).map_err(|_| "Invalid release snapshot")?;
    let installer_path = Path::new(&args[3]);
    let installer_name = installer_path.file_name().and_then(|n| n.to_str()).ok_or("Invalid installer name")?;
    let installer = File::open(installer_path).map_err(|_| "Cannot open installer")?;
    require(installer.metadata().map_err(|_| "Cannot inspect installer")?.is_file(), "Installer must be a regular file")?;
    let sig = read_small(Path::new(&args[4]), 4098)?;
    let key = read_small(Path::new(&args[5]), 1026)?;
    let pin = args[6].to_str().ok_or("Invalid key fingerprint")?;
    let report = review(&release, channel, previous, &key, pin, &sig, installer_name, installer)?;
    println!("{}", serde_json::to_string_pretty(&report).map_err(|_| "Cannot serialize review")?);
    Ok(())
}
fn main() {
    if let Err(error) = run() {
        eprintln!("Update feed review rejected: {error}");
        std::process::exit(1);
    }
}
