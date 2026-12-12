fn main() {
    // This is the frozen unsigned Beta 2 candidate, not the development preview.
    println!("cargo:rerun-if-env-changed=MANO_RELEASE_CHANNEL");
    if let Ok(channel) = std::env::var("MANO_RELEASE_CHANNEL") {
        assert_eq!(channel, "beta", "Conflicting release channel");
    }
    println!("cargo:rustc-env=MANO_RELEASE_CHANNEL=beta");
    tauri_build::build()
}
