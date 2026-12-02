//! Smoke-only native export sink. Production exports always use the native Save dialog.
use std::{
    fs,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};

use crate::export::write_atomically;

const ASM: &str = "LDA 100\nADD 101\nSTA 102\nHLT\n";
const RTL: &str = "# LDA 300 | program address 100\nAC ← M[300]\n\n# ADD 301 | program address 101\nAC ← AC + M[301]\n\n# STA 302 | program address 102\nM[302] ← AC\n\n# HLT | program address 103\nS ← 0\n";
const MANO: &str = "{\n  \"format\": \"mano-project\",\n  \"version\": 1,\n  \"kind\": \"circuit\",\n  \"payload\": {\n    \"nodes\": [\n      {\n        \"id\": \"A\",\n        \"type\": \"INPUT\",\n        \"x\": 70,\n        \"y\": 110,\n        \"value\": 0\n      },\n      {\n        \"id\": \"B\",\n        \"type\": \"INPUT\",\n        \"x\": 70,\n        \"y\": 250,\n        \"value\": 0\n      },\n      {\n        \"id\": \"X\",\n        \"type\": \"XOR\",\n        \"x\": 300,\n        \"y\": 100\n      },\n      {\n        \"id\": \"G\",\n        \"type\": \"AND\",\n        \"x\": 300,\n        \"y\": 260\n      },\n      {\n        \"id\": \"SUM\",\n        \"type\": \"PROBE\",\n        \"x\": 550,\n        \"y\": 100\n      },\n      {\n        \"id\": \"CARRY\",\n        \"type\": \"PROBE\",\n        \"x\": 550,\n        \"y\": 260\n      }\n    ],\n    \"wires\": [\n      {\n        \"from\": \"A\",\n        \"to\": \"X\",\n        \"pin\": 0\n      },\n      {\n        \"from\": \"B\",\n        \"to\": \"X\",\n        \"pin\": 1\n      },\n      {\n        \"from\": \"A\",\n        \"to\": \"G\",\n        \"pin\": 0\n      },\n      {\n        \"from\": \"B\",\n        \"to\": \"G\",\n        \"pin\": 1\n      },\n      {\n        \"from\": \"X\",\n        \"to\": \"SUM\",\n        \"pin\": 0\n      },\n      {\n        \"from\": \"G\",\n        \"to\": \"CARRY\",\n        \"pin\": 0\n      }\n    ]\n  }\n}\n";

struct Inner {
    directory: PathBuf,
    rtl_first: bool,
    progress: Mutex<Progress>,
}
#[derive(Default)]
struct Progress {
    count: u8,
    failure: u8,
}
pub struct Probe(Arc<Inner>);
#[derive(serde::Serialize)]
pub struct Status {
    count: u8,
    failure: u8,
    rtl_first: bool,
}

impl Drop for Inner {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.directory);
    }
}

impl Probe {
    pub fn new(rtl_first: bool) -> std::io::Result<Self> {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let directory = std::env::temp_dir().join(format!(
            "mano-export-{}-{nonce}",
            std::process::id()
        ));
        fs::create_dir(&directory)?;
        Ok(Self(Arc::new(Inner {
            directory,
            rtl_first,
            progress: Mutex::new(Progress::default()),
        })))
    }

    pub fn save(&self, kind: &str, content: &str) -> Result<String, String> {
        let mut state = self
            .0
            .progress
            .lock()
            .map_err(|_| "Export probe lock failed".to_string())?;
        if state.failure != 0 {
            return Err(format!("Export probe already failed: {}", state.failure));
        }

        let expected = match (self.0.rtl_first, state.count, kind) {
            (false, 0, "asm") => ("program-first.asm", ASM),
            (false, 1, "asm") => ("program-second.asm", ASM),
            (false, 2, "rtl") => ("program-first.rtl", RTL),
            (false, 3, "rtl") => ("program-second.rtl", RTL),
            (false, 4, "mano") => ("circuit-first.mano", MANO),
            (false, 5, "mano") => ("circuit-second.mano", MANO),
            (true, 0, "rtl") => ("program-first.rtl", RTL),
            (true, 1, "rtl") => ("program-second.rtl", RTL),
            (true, 2, "mano") => ("circuit-first.mano", MANO),
            (true, 3, "mano") => ("circuit-second.mano", MANO),
            _ => {
                state.failure = 21;
                return Err("Unexpected native export order or format".into());
            }
        };

        if content.as_bytes() != expected.1.as_bytes() {
            state.failure = 28;
            return Err("Native export content differs from literal fixture".into());
        }

        let path = self.0.directory.join(expected.0);
        if path.exists() {
            state.failure = 24;
            return Err("Native export target already exists".into());
        }
        if let Err(error) = write_atomically(&path, content.as_bytes()) {
            state.failure = 27;
            return Err(format!("Native export write failed: {error}"));
        }
        match fs::read(&path) {
            Ok(bytes) if bytes == expected.1.as_bytes() => {}
            _ => {
                state.failure = 28;
                return Err("Native export bytes differ after disk readback".into());
            }
        }
        state.count += 1;
        Ok(path.to_string_lossy().into_owned())
    }

    pub fn status(&self) -> Result<Status, String> {
        let state = self
            .0
            .progress
            .lock()
            .map_err(|_| "Export probe lock failed".to_string())?;
        Ok(Status {
            count: state.count,
            failure: state.failure,
            rtl_first: self.0.rtl_first,
        })
    }
}
