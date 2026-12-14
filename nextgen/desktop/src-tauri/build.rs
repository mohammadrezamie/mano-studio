fn main() {
    // Beta 4 review candidate, never an update-authorized build.
    println!("cargo:rerun-if-env-changed=MANO_RELEASE_CHANNEL");
    println!("cargo:rerun-if-env-changed=TAURI_UPDATER_PUBLIC_KEY");
    if let Ok(channel) = std::env::var("MANO_RELEASE_CHANNEL") {
        assert_eq!(channel, "beta", "Conflicting release channel");
    }
    assert!(std::env::var("TAURI_UPDATER_PUBLIC_KEY").unwrap_or_default().is_empty(), "Review candidate must not embed an updater trust key");
    println!("cargo:rustc-env=MANO_RELEASE_CHANNEL=beta");
    tauri_build::build()
}
