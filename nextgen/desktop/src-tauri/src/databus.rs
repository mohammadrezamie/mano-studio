use mano_core::databus::{self, Bus, Checkpoint, Controls, Destination, Operation, Source};
use serde::Deserialize;
use serde_json::{json, Value};
use super::CircuitFault;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SavedControls {
    sources: Vec<String>,
    destinations: Vec<String>,
    external: u8,
    operation: String,
    carry: u8,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SavedCheckpoint {
    registers: [u8; 3],
    ram: [u8; 16],
    events: Vec<SavedControls>,
    controls: SavedControls,
}

fn invalid(code: &str, detail: &str) -> CircuitFault {
    CircuitFault {code:code.into(),detail:detail.into()}
}
fn controls(raw:SavedControls)->Result<Controls,CircuitFault>{
    if raw.sources.len()>6 || raw.destinations.len()>4 {
        return Err(invalid("BUS_PINS","Invalid saved pin count"));
    }
    let sources=raw.sources.iter().map(|name|Source::parse(name).ok_or_else(||
        invalid("BUS_PINS","Unknown source pin"))).collect::<Result<_,_>>()?;
    let destinations=raw.destinations.iter().map(|name|Destination::parse(name).ok_or_else(||
        invalid("BUS_PINS","Unknown destination pin"))).collect::<Result<_,_>>()?;
    let operation=Operation::parse(&raw.operation).ok_or_else(||
        invalid("BUS_CONTROL","Unknown ALU operation"))?;
    Ok(Controls{sources,destinations,external:raw.external,operation,carry:raw.carry})
}
fn bus_json(bus:Bus)->Value{
    let alu=bus.arithmetic.map(|a|json!({
        "word":a.word,"carry":a.carry,"overflow":a.overflow,"negative":a.negative,"zero":a.zero
    }));
    json!({"bits":bus.bits,"drivers":bus.drivers,"word":bus.word,"arithmetic":alu})
}

#[tauri::command]
pub fn replay_databus(checkpoint:SavedCheckpoint)->Result<Value,CircuitFault>{
    if checkpoint.events.len()>databus::HISTORY_LIMIT{
        return Err(invalid("BUS_LIMIT","At most 64 saved clock events"));
    }
    let saved=Checkpoint{
        registers:checkpoint.registers,ram:checkpoint.ram,
        events:checkpoint.events.into_iter().map(controls).collect::<Result<_,_>>()?,
        controls:controls(checkpoint.controls)?,
    };
    let history=databus::replay(&saved).map_err(|f|CircuitFault{code:f.code.into(),detail:f.detail})?;
    let cycles:Vec<Value>=history.cycles.into_iter().map(|c|json!({
        "before":c.before, "after":c.after,"address":c.address,"bus":bus_json(c.bus),
        "write":c.write.map(|w|json!({"address":w.address,"before":w.before,"after":w.after})),
    })).collect();
    Ok(json!({
        "cycles":cycles,"registers":history.registers,"ram":history.ram,
        "staged":bus_json(history.staged),"stagedCanClock":history.staged_can_clock,
    }))
}
