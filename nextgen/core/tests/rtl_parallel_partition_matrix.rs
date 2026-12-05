//! Independent textbook fixture stress: all ordered partitions of each
//! simultaneous microstep, plus single-transfer and timing mutations.
//! Expected opcodes are literal fixture answers, not engine round trips.
use mano_core::rtl::{translate_auto, translate_timed};
use std::collections::BTreeSet;

fn fixture() -> Vec<(Vec<&'static str>, &'static str)> {
    let mut blocks: Vec<Vec<&str>> = Vec::new();
    for row in include_str!("../../../examples/textbook_decoder_qualified.rtl")
        .lines().filter(|row| !row.trim().is_empty())
    {
        if row.starts_with("T0:") { blocks.push(Vec::new()); }
        blocks.last_mut().expect("canonical fetch").push(row);
    }
    let answers = include_str!("../../../examples/textbook_decoder_qualified.asm")
        .lines().collect::<Vec<_>>();
    assert_eq!(blocks.len(), 32);
    assert_eq!(answers.len(), blocks.len());
    blocks.into_iter().zip(answers).collect()
}

fn permutations(items: &mut [usize], first: usize, output: &mut Vec<Vec<usize>>) {
    if first == items.len() {
        output.push(items.to_vec());
        return;
    }
    for i in first..items.len() {
        items.swap(first, i);
        permutations(items, first + 1, output);
        items.swap(first, i);
    }
}

fn parts(row: &str) -> (&str, Vec<&str>) {
    let (label, body) = row.split_once(':').expect("literal timing row");
    (label, body.split(',').map(str::trim).collect())
}

fn row_variants(label: &str, transfers: &[&str]) -> Vec<Vec<String>> {
    let mut orders = Vec::new();
    permutations(&mut (0..transfers.len()).collect::<Vec<_>>(), 0, &mut orders);
    let mut variants = Vec::new();
    for order in orders {
        // Every possible cut between neighboring transfers. A cut creates
        // another physical row of the SAME timing step, never a new clock.
        for cuts in 0..(1usize << (order.len() - 1)) {
            let mut rows = Vec::new();
            let mut group = Vec::new();
            for (i, index) in order.iter().enumerate() {
                group.push(transfers[*index]);
                if i + 1 == order.len() || cuts & (1 << i) != 0 {
                    rows.push(format!("{label}: {}", group.join(", ")));
                    group.clear();
                }
            }
            variants.push(rows);
        }
    }
    variants
}

fn notation(row: &str, style: usize) -> String {
    match style {
        0 => row.to_owned(),
        1 => row.to_ascii_lowercase().replace('←', "<-").replace('∧', "&"),
        2 => row.replace('←', ":=").replace(' ', "\t").replace('\'', "′"),
        3 => row.replace('←', "⟵").replace('[', "(").replace(']', ")"),
        _ => unreachable!(),
    }
}

#[test]
fn every_simultaneous_row_permutation_and_partition_6308_cases() {
    let mut cases = 0;
    for (block_index, (block, answer)) in fixture().into_iter().enumerate() {
        for (row_index, row) in block.iter().enumerate() {
            let (label, transfers) = parts(row);
            let mut seen = BTreeSet::new();
            for variant in row_variants(label, &transfers) {
                assert!(seen.insert(variant.clone()), "duplicate ordered partition");
                for style in 0..4 {
                    let mut rows = Vec::new();
                    for (i, original) in block.iter().enumerate() {
                        if i == row_index {
                            rows.extend(variant.iter().map(|line| notation(line, style)));
                        } else {
                            rows.push(notation(original, style));
                        }
                    }
                    // Vary physical comments and CRLF without changing clock semantics.
                    let source = rows.iter().map(|row| format!("  {row}  # textbook"))
                        .collect::<Vec<_>>().join(if style % 2 == 0 { "\n" } else { "\r\n" });
                    let timed = translate_timed(&source).unwrap_or_else(|e|
                        panic!("block={block_index}, row={row_index}, style={style}: {e:?}\n{source}"));
                    assert_eq!(timed.len(), 1, "{source}");
                    assert_eq!(timed[0].assembly(), answer, "{source}");
                    let auto = translate_auto(&source).unwrap_or_else(|e| panic!("{e:?}\n{source}"));
                    assert_eq!(auto.len(), 1, "{source}");
                    assert_eq!(auto[0].assembly, answer, "{source}");
                    let execution_line = if answer.contains(" I X") { 4 } else { 3 };
                    let added_rows = if row_index < execution_line { variant.len() - 1 } else { 0 };
                    assert_eq!(timed[0].line, execution_line + added_rows + 1, "{source}");
                    assert_eq!(auto[0].line, timed[0].line, "{source}");
                    cases += 1;
                }
            }
        }
    }
    assert_eq!(cases, 6308);
}

fn reject(source: &str) {
    for fault in [translate_timed(source).unwrap_err(), translate_auto(source).unwrap_err()] {
        assert!((1..=source.lines().count()).contains(&fault.line), "{fault:?}\n{source}");
        assert!(fault.column >= 1, "{fault:?}\n{source}");
    }
}

#[test]
fn every_row_rejects_missing_duplicate_transfer_and_wrong_clock_2730_cases() {
    let mut cases = 0;
    for (block, _) in fixture() {
        for (index, row) in block.iter().enumerate() {
            let (label, transfers) = parts(row);
            let mutate = |replacement: String| {
                let mut changed = block.iter().map(|row| (*row).to_owned()).collect::<Vec<_>>();
                changed[index] = replacement;
                reject(&changed.join("\n"));
            };
            for i in 0..transfers.len() {
                if transfers.len() > 1 {
                    let remaining = transfers.iter().enumerate()
                        .filter_map(|(j, value)| (j != i).then_some(*value)).collect::<Vec<_>>();
                    mutate(format!("{label}: {}", remaining.join(", ")));
                    cases += 1;
                }
                let mut duplicate = transfers.clone();
                duplicate.push(transfers[i]);
                mutate(format!("{label}: {}", duplicate.join(", ")));
                cases += 1;
            }
            let (control, clock) = label.rsplit_once('T').expect("canonical timing");
            let clock: u8 = clock.parse().unwrap();
            for wrong in (0..=15).filter(|time| *time != clock) {
                mutate(format!("{control}T{wrong}: {}", transfers.join(", ")));
                cases += 1;
            }
        }
    }
    assert_eq!(cases, 2730);
}
