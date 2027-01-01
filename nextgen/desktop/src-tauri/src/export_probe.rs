//! Smoke-only native export sink. Production exports always use the native Save dialog.
use std::{
    fs,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};

use crate::export::write_atomically;

const ASM: &str = "LDA 100\nADD 101\nSTA 102\nHLT\n";
const GUIDED: &str = "# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_STORE_CLOBBERS_AC\n# This is not one named Mano instruction. The sequence reproduces the stated data result using standard instructions; timing, PC, SC and interrupt behavior are not equivalent.\n# The destination must be writable data memory. AC is overwritten.\nCLA\nINC\nSTA 200\n";
// The production guided export intentionally localizes annotation comments.
// Keep two independent literal byte oracles, not an instruction-only comparison.
const GUIDED_FA: &str = "# Mano Studio\n# توالی راهنما؛ خارج از دستور مستقل مانو\n# MANO_SEQUENCE_STORE_CLOBBERS_AC\n# این ریزعملیات یک دستور مستقل مانو نیست. توالی پیشنهادی با دستورهای استاندارد نتیجه داده‌ای موردنظر را ایجاد می‌کند؛ زمان‌بندی، PC، SC و رفتار وقفه معادل نیستند.\n# مقصد باید حافظه داده قابل‌نوشتن باشد. مقدار قبلی AC از بین می‌رود.\nCLA\nINC\nSTA 200\n";
const RTL: &str = "# LDA 300 | program address 100\nAC ← M[300]\n\n# ADD 301 | program address 101\nAC ← AC + M[301]\n\n# STA 302 | program address 102\nM[302] ← AC\n\n# HLT | program address 103\nS ← 0\n\n# Incomplete program listing: 3 data words and non-default program layout not reproduced. Keep the original assembly to rebuild the complete program.\n";
const MANO: &str = "{\n  \"format\": \"mano-project\",\n  \"version\": 1,\n  \"kind\": \"circuit\",\n  \"payload\": {\n    \"nodes\": [\n      {\n        \"id\": \"A\",\n        \"type\": \"INPUT\",\n        \"x\": 70,\n        \"y\": 110,\n        \"value\": 0\n      },\n      {\n        \"id\": \"B\",\n        \"type\": \"INPUT\",\n        \"x\": 70,\n        \"y\": 250,\n        \"value\": 0\n      },\n      {\n        \"id\": \"X\",\n        \"type\": \"XOR\",\n        \"x\": 300,\n        \"y\": 100\n      },\n      {\n        \"id\": \"G\",\n        \"type\": \"AND\",\n        \"x\": 300,\n        \"y\": 260\n      },\n      {\n        \"id\": \"SUM\",\n        \"type\": \"PROBE\",\n        \"x\": 550,\n        \"y\": 100\n      },\n      {\n        \"id\": \"CARRY\",\n        \"type\": \"PROBE\",\n        \"x\": 550,\n        \"y\": 260\n      }\n    ],\n    \"wires\": [\n      {\n        \"from\": \"A\",\n        \"to\": \"X\",\n        \"pin\": 0\n      },\n      {\n        \"from\": \"B\",\n        \"to\": \"X\",\n        \"pin\": 1\n      },\n      {\n        \"from\": \"A\",\n        \"to\": \"G\",\n        \"pin\": 0\n      },\n      {\n        \"from\": \"B\",\n        \"to\": \"G\",\n        \"pin\": 1\n      },\n      {\n        \"from\": \"X\",\n        \"to\": \"SUM\",\n        \"pin\": 0\n      },\n      {\n        \"from\": \"G\",\n        \"to\": \"CARRY\",\n        \"pin\": 0\n      }\n    ]\n  }\n}\n";

// Independent literal oracle for the two classroom report smoke exports.
fn audit_json_expected() -> serde_json::Value {
    serde_json::json!({
        "format":"mano-machine-word-audit","version":1,"scope":"instruction-listing",
        "method":"generated-addressed-rtl-recompiled","guided_sequence":false,
        "original_forward_rtl_semantics_proven":false,"cpu_execution_equivalence_proven":false,
        "timing_equivalence_proven":false,"interrupt_equivalence_proven":false,
        "matches":true,"expected_entry":null,"actual_entry":null,
        "omitted_data":0,"omitted_layout":false,"expected_count":2,"actual_count":2,"different_rows":0,
        "rows":[
            {"key":1,"reference":{"hex":"7800","data":false},"rebuilt":{"hex":"7800","data":false},"same":true,"difference":"equal","xor":"0000","differing_bits":[],"data_kind_changed":false},
            {"key":2,"reference":{"hex":"7001","data":false},"rebuilt":{"hex":"7001","data":false},"same":true,"difference":"equal","xor":"0000","differing_bits":[],"data_kind_changed":false}
        ]
    })
}
const AUDIT_CSV: &str = concat!(
    "scope,method,guided_sequence,original_forward_rtl_semantics_proven,cpu_execution_equivalence_proven,timing_equivalence_proven,interrupt_equivalence_proven,matches,expected_entry,actual_entry,omitted_data,omitted_layout,expected_count,actual_count,different_rows,key,reference_hex,reference_data,rebuilt_hex,rebuilt_data,same,difference,xor,differing_bits,data_kind_changed\r\n",
    "instruction-listing,displayed-rtl-recompiled,false,false,false,false,false,true,,,3,true,4,4,0,1,2300,false,2300,false,true,equal,0000,,false\r\n",
    "instruction-listing,displayed-rtl-recompiled,false,false,false,false,false,true,,,3,true,4,4,0,2,1301,false,1301,false,true,equal,0000,,false\r\n",
    "instruction-listing,displayed-rtl-recompiled,false,false,false,false,false,true,,,3,true,4,4,0,3,3302,false,3302,false,true,equal,0000,,false\r\n",
    "instruction-listing,displayed-rtl-recompiled,false,false,false,false,false,true,,,3,true,4,4,0,4,7001,false,7001,false,true,equal,0000,,false\r\n"
);

struct Inner {
    directory: PathBuf,
    rtl_first: bool,
    progress: Mutex<Progress>,
}
#[derive(Default)]
struct Progress {
    count: u8,
    failure: u8,
    guided: bool,
    source_count: u8,
    trace_count: u8,
    audit_count: u8,
}
pub struct Probe(Arc<Inner>);
#[derive(serde::Serialize)]
pub struct Status {
    count: u8,
    failure: u8,
    rtl_first: bool,
    guided: bool,
    source_count: u8,
    trace_count: u8,
    audit_count: u8,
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

        // Audit reports are independently counted; exact fixture, no real Save dialog.
        if matches!(kind, "audit_json" | "audit_csv") {
            let valid = match (state.audit_count, kind) {
                (0, "audit_json") => content.ends_with('\n')
                    && serde_json::from_str::<serde_json::Value>(content).ok().is_some_and(|v|v==audit_json_expected()),
                (1, "audit_csv") => content.as_bytes()==AUDIT_CSV.as_bytes(),
                _ => false,
            };
            if !valid {state.failure=28;return Err("Audit report does not match independent fixture or order".into());}
            let path=self.0.directory.join(if kind=="audit_json"{"audit.json"}else{"audit.csv"});
            if path.exists(){state.failure=24;return Err("Audit report already exists".into());}
            if let Err(e)=write_atomically(&path,content.as_bytes()){state.failure=27;return Err(format!("Audit report write failed: {e}"));}
            if fs::read(&path).ok().as_deref()!=Some(content.as_bytes()){state.failure=28;return Err("Audit report disk readback differs".into());}
            state.audit_count+=1;
            return Ok(path.to_string_lossy().into_owned());
        }

        // Dedicated report fixture: validate native interrupt lesson evidence
        // independently without changing the existing source/output counters.
        if matches!(kind, "trace_json" | "trace_csv") {
            let valid = if kind == "trace_json" && state.trace_count == 0 {
                serde_json::from_str::<serde_json::Value>(content).ok().is_some_and(|v|
                    v["format"] == "mano-cpu-trace-report" && v["version"] == 1
                    && v["source"].is_null() && v["selection"] == "recorded_endpoint"
                    && v["selectedClock"] == 28 && v["recordedClocks"] == 28 && v["recordedStop"] == "HALT"
                    && v["stats"]["instructions"] == 6 && v["stats"]["interrupts"] == 1
                    && v["stats"]["writes"] == 1 && v["stats"]["deviceEvents"] == 0
                    && v["frames"].as_array().is_some_and(|f| f.len() == 28)
                    && v["frames"][9]["interrupt"] == true
                    && v["frames"][9]["memory_write"] == serde_json::json!([0,258])
                    && v["frames"][27]["registers"]["ac"] == 66
                    && v["touched"] == serde_json::json!([{"address":0,"before":0,"after":258,"count":1,"lastClock":10}]))
            } else if kind == "trace_csv" && state.trace_count == 1 {
                content.lines().count() == 30
                    && content.lines().next().is_some_and(|line| line.starts_with("\"clock\",\"kind\",\"timing\",\"address\",\"word\""))
                    && content.lines().any(|line| line.starts_with("\"10\",\"write\",\"RT1\",\"0\",\"258\",\"\""))
                    && content.lines().last().is_some_and(|line| line.starts_with("\"28\",\"clock\",\"T3\"") && line.ends_with("\"28\",\"28\",\"HALT\",\"recorded_endpoint\""))
            } else { false };
            if !valid { state.failure = 28; return Err("Trace report does not match native interrupt fixture".into()); }
            let path = self.0.directory.join(if kind=="trace_json"{"trace.json"}else{"trace.csv"});
            if path.exists() { state.failure=24; return Err("Trace report already exists".into()); }
            if let Err(error)=write_atomically(&path,content.as_bytes()) { state.failure=27; return Err(format!("Trace report write failed: {error}")); }
            if fs::read(&path).ok().as_deref()!=Some(content.as_bytes()) { state.failure=28; return Err("Trace report disk readback differs".into()); }
            state.trace_count += 1;
            return Ok(path.to_string_lossy().into_owned());
        }

        // Guided ASM uses the same native IPC and atomic writer, but is tracked
        // separately so it does not change the normal ASM/RTL/.mano order.
        if kind == "guided" {
            if state.guided {
                state.failure = 21;
                return Err("Guided ASM was exported more than once".into());
            }
            let expected = match content {
                GUIDED => GUIDED,
                GUIDED_FA => GUIDED_FA,
                _ => {
                    state.failure = 28;
                    return Err("Guided ASM content differs from the English and Persian literal fixtures".into());
                }
            };
            let path = self.0.directory.join("program.guided.asm");
            if path.exists() {
                state.failure = 24;
                return Err("Guided ASM target already exists".into());
            }
            if let Err(error) = write_atomically(&path, content.as_bytes()) {
                state.failure = 27;
                return Err(format!("Guided ASM write failed: {error}"));
            }
            match fs::read(&path) {
                Ok(bytes) if bytes == expected.as_bytes() => {}
                _ => {
                    state.failure = 28;
                    return Err("Guided ASM bytes differ after disk readback".into());
                }
            }
            state.guided = true;
            return Ok(path.to_string_lossy().into_owned());
        }

        // Source Save As follows the unchanged output-export sequence.
        // Match literal invalid drafts, without the output-only newline suffix.
        let normal_count = if self.0.rtl_first { 4 } else { 6 };
        let source_phase = state.count == normal_count;
        let expected = if source_phase {
            match (state.source_count, kind) {
                (0, "rtl") => ("draft.rtl", "AC ← ?\n# draft RTL"),
                (1, "asm") => ("reverse-draft.asm", "INVALID\n# draft ASM"),
                (2, "asm") => ("cpu-draft.asm", "INVALID\n# draft CPU"),
                _ => {
                    state.failure = 21;
                    return Err("Unexpected native source save order or format".into());
                }
            }
        } else { match (self.0.rtl_first, state.count, kind) {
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
        }};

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
        if source_phase { state.source_count += 1; } else { state.count += 1; }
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
            guided: state.guided,
            source_count: state.source_count,
            trace_count: state.trace_count,
            audit_count: state.audit_count,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::{Probe, ASM, RTL, MANO, GUIDED, GUIDED_FA};

    #[test]
    fn exact_bilingual_guided_export_preserves_warnings_and_bytes() {
        for rtl_first in [false, true] {
            for fixture in [GUIDED, GUIDED_FA] {
                let probe = Probe::new(rtl_first).unwrap();
                let path = probe.save("guided", fixture).unwrap();
                assert_eq!(std::fs::read(path).unwrap(), fixture.as_bytes());
                let status = probe.status().unwrap();
                assert_eq!(status.count, 0);
                assert_eq!(status.failure, 0);
                assert!(status.guided);
                assert!(probe.save("guided", fixture).is_err());
                assert_eq!(probe.status().unwrap().failure, 21);
            }
        }
    }

    #[test]
    fn localized_guided_export_rejects_mutated_warnings_instructions_and_line_endings() {
        for fixture in [GUIDED, GUIDED_FA] {
            let mutations = [
                fixture.replace("MANO_SEQUENCE_STORE_CLOBBERS_AC", "MANO_SEQUENCE_WRAP16"),
                fixture.replace("STA 200", "STA 201"),
                fixture.replace("# Mano Studio\n", ""),
                fixture.lines().filter(|line| !line.starts_with("# ")).collect::<Vec<_>>().join("\n") + "\n",
                fixture.trim_end().to_owned(),
                fixture.replace('\n', "\r\n"),
            ];
            for invalid in mutations {
                let probe = Probe::new(false).unwrap();
                assert!(probe.save("guided", &invalid).is_err());
                let status = probe.status().unwrap();
                assert_eq!(status.failure, 28);
                assert!(!status.guided);
                assert_eq!(status.count, 0);
            }
        }
    }

    #[test]
    fn exact_audit_reports_preserve_other_export_counters() {
        for rtl_first in [false,true] {
            let probe=Probe::new(rtl_first).unwrap();
            let json=serde_json::to_string_pretty(&super::audit_json_expected()).unwrap()+"\n";
            for (format,content) in [("audit_json",json.as_str()),("audit_csv",super::AUDIT_CSV)] {
                let path=probe.save(format,content).unwrap();
                assert_eq!(std::fs::read(path).unwrap(),content.as_bytes());
            }
            let s=probe.status().unwrap();
            assert_eq!((s.audit_count,s.count,s.source_count,s.trace_count,s.failure),(2,0,0,0,0));
            assert!(!s.guided);
            complete_output_exports(&probe,rtl_first);
            assert_eq!(probe.status().unwrap().audit_count,2);
            assert!(probe.save("audit_csv",super::AUDIT_CSV).is_err());
        }
    }

    #[test]
    fn audit_oracle_rejects_mutated_scope_words_and_limitations() {
        for (field, replacement) in [
            ("matches",serde_json::json!(false)),
            ("cpu_execution_equivalence_proven",serde_json::json!(true)),
            ("omitted_data",serde_json::json!(3)),
            ("method",serde_json::json!("displayed-rtl-recompiled")),
            ("rows",serde_json::json!([])),
        ] {
            let probe=Probe::new(false).unwrap();
            let mut v=super::audit_json_expected();
            v[field]=replacement;
            assert!(probe.save("audit_json",&(v.to_string()+"\n")).is_err());
            assert_eq!(probe.status().unwrap().audit_count,0);
        }
        let probe=Probe::new(false).unwrap();
        assert!(probe.save("audit_csv",super::AUDIT_CSV).is_err());
        let probe=Probe::new(false).unwrap();
        probe.save("audit_json",&(super::audit_json_expected().to_string()+"\n")).unwrap();
        assert!(probe.save("audit_csv",&super::AUDIT_CSV.replace("2300","2301")).is_err());
        assert_eq!(probe.status().unwrap().audit_count,1);
    }

    fn complete_output_exports(probe: &Probe, rtl_first: bool) {
        if !rtl_first {
            for _ in 0..2 { probe.save("asm", ASM).unwrap(); }
        }
        for _ in 0..2 { probe.save("rtl", RTL).unwrap(); }
        for _ in 0..2 { probe.save("mano", MANO).unwrap(); }
    }

    #[test]
    fn exact_source_drafts_do_not_increment_output_count() {
        for rtl_first in [false, true] {
            let probe = Probe::new(rtl_first).unwrap();
            complete_output_exports(&probe, rtl_first);
            let normal = if rtl_first { 4 } else { 6 };
            for (i, (kind, content)) in [
                ("rtl", "AC ← ?\n# draft RTL"),
                ("asm", "INVALID\n# draft ASM"),
                ("asm", "INVALID\n# draft CPU"),
            ].iter().enumerate() {
                let path = probe.save(kind, content).unwrap();
                assert_eq!(std::fs::read(path).unwrap(), content.as_bytes());
                let status = probe.status().unwrap();
                assert_eq!(status.count, normal);
                assert_eq!(status.source_count, (i+1) as u8);
                assert_eq!(status.failure, 0);
            }
            assert!(probe.save("asm", "INVALID\n# draft CPU").is_err());
            assert_eq!(probe.status().unwrap().source_count, 3);
            assert_eq!(probe.status().unwrap().failure, 21);
        }
    }

    #[test]
    fn source_fixture_rejects_an_extra_newline() {
        let probe = Probe::new(true).unwrap();
        complete_output_exports(&probe, true);
        assert!(probe.save("rtl", "AC ← ?\n# draft RTL\n").is_err());
        let status = probe.status().unwrap();
        assert_eq!(status.count, 4);
        assert_eq!(status.source_count, 0);
        assert_eq!(status.failure, 28);
    }

    use mano_core::rtl::{assembly_to_rtl, translate_auto, ReverseMode};

    #[test]
    fn reverse_export_fixture_preserves_incomplete_program_warning() {
        let source = "ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, DEC 5\nB, DEC 2\nSUM, DEC 0\nEND";
        let result = assembly_to_rtl(source, ReverseMode::Compact).unwrap();
        assert_eq!(format!("{}\n", result.rtl).as_bytes(), RTL.as_bytes());
        assert_eq!(result.data_words, 3);
        assert_eq!(translate_auto(RTL).unwrap().iter().map(|line| line.assembly.as_str()).collect::<Vec<_>>(), ["LDA 300", "ADD 301", "STA 302", "HLT"]);
    }
}
