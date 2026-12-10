//! Exact, deterministic single-output minimization for classroom Karnaugh maps.
//!
//! Index 0 is all-zero and A is the most significant bit. None denotes a
//! don't-care input: it can enlarge groups but cannot change a specified bit.
//! This is Boolean minimization, not gate synthesis or hazard elimination.

use std::{cmp::Ordering, collections::HashMap};

use crate::{fault, Fault};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum NormalForm {
    Sop,
    Pos,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Group {
    pub pattern: String,
    pub cells: Vec<u8>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MinimumCover {
    pub variables: u8,
    pub form: NormalForm,
    pub groups: Vec<Group>,
    pub expression: String,
}

struct Cube {
    pattern: String,
    cells: u16,
    literals: u8,
}

#[derive(Clone, Copy, Default)]
struct Choice {
    members: u128,
    terms: u8,
    literals: u8,
}

impl Choice {
    fn compare(self, other: Self) -> Ordering {
        (self.terms, self.literals)
            .cmp(&(other.terms, other.literals))
            .then_with(|| {
                let different = self.members ^ other.members;
                if different == 0 {
                    Ordering::Equal
                } else {
                    // For equal-size sets, the first differing pattern makes
                    // the sorted list containing that pattern the smaller one.
                    let first = 1u128 << different.trailing_zeros();
                    (other.members & first).cmp(&(self.members & first))
                }
            })
    }
}

fn choose(remaining: u16, cubes: &[Cube], memo: &mut HashMap<u16, Choice>) -> Choice {
    if remaining == 0 {
        return Choice::default();
    }
    if let Some(result) = memo.get(&remaining) {
        return *result;
    }
    // Any cover must include a cube through this particular required cell.
    let pivot = 1u16 << remaining.trailing_zeros();
    let result = cubes
        .iter()
        .enumerate()
        .filter(|(_, cube)| cube.cells & pivot != 0)
        .map(|(i, cube)| {
            let child = choose(remaining & !cube.cells, cubes, memo);
            Choice {
                members: child.members | (1u128 << i),
                terms: child.terms + 1,
                literals: child.literals + cube.literals,
            }
        })
        .min_by(|a, b| a.compare(*b))
        .expect("each required cell has a legal singleton or its legal superset");
    memo.insert(remaining, result);
    result
}

fn expression(groups: &[Group], form: NormalForm) -> String {
    if groups.is_empty() {
        return if form == NormalForm::Sop { "0" } else { "1" }.into();
    }
    let mut terms = Vec::new();
    for group in groups {
        let literals: Vec<String> = b"ABCD"
            .iter()
            .zip(group.pattern.bytes())
            .filter(|(_, bit)| *bit != b'-')
            .map(|(&name, bit)| {
                let mut literal = (name as char).to_string();
                if (form == NormalForm::Sop && bit == b'0')
                    || (form == NormalForm::Pos && bit == b'1')
                {
                    literal.push('\'');
                }
                literal
            })
            .collect();
        if literals.is_empty() {
            return if form == NormalForm::Sop { "1" } else { "0" }.into();
        }
        terms.push(if form == NormalForm::Sop {
            literals.concat()
        } else {
            format!("({})", literals.join(" + "))
        });
    }
    terms.join(if form == NormalForm::Sop { " + " } else { " · " })
}

/// Minimize term count, then literal count, then sorted ASCII cube patterns.
/// At most 81 cubes and 65,536 remaining-cell masks can enter the search.
pub fn minimize(values: &[Option<u8>], form: NormalForm) -> Result<MinimumCover, Fault> {
    let n: u8 = match values.len() {
        4 => 2,
        8 => 3,
        16 => 4,
        _ => return Err(fault("KMAP_SIZE", "Expected a 2–4 variable map")),
    };
    let target = u8::from(form == NormalForm::Sop);
    let mut required = 0u16;
    let mut forbidden = 0u16;
    for (i, &v) in values.iter().enumerate() {
        match v {
            Some(bit @ (0 | 1)) if bit == target => required |= 1u16 << i,
            Some(0 | 1) => forbidden |= 1u16 << i,
            None => (),
            _ => return Err(fault("KMAP_VALUE", format!("Invalid value at cell {i}"))),
        }
    }

    let mut legal = Vec::new();
    // Base-3 digits enumerate '-', '0', '1' in ASCII order.
    for number in 0..3u16.pow(n.into()) {
        let (mut value, mut fixed, mut ones) = (number, 0u16, 0u16);
        let mut pattern = vec![b'-'; n.into()];
        for bit in 0..n {
            let digit = value % 3;
            value /= 3;
            if digit != 0 {
                pattern[usize::from(n - bit - 1)] = b'0' + digit as u8 - 1;
                fixed |= 1 << bit;
                if digit == 2 {
                    ones |= 1 << bit;
                }
            }
        }
        let cells = (0..values.len() as u16)
            .filter(|index| index & fixed == ones)
            .fold(0u16, |mask, index| mask | (1 << index));
        if cells & required != 0 && cells & forbidden == 0 {
            legal.push(Cube {
                pattern: String::from_utf8(pattern).expect("cube patterns are ASCII"),
                cells,
                literals: fixed.count_ones() as u8,
            });
        }
    }
    // Replacing a nonmaximal cube by a legal superset never adds terms and
    // removes at least one literal, so no optimal cover needs that cube.
    let masks: Vec<_> = legal.iter().map(|cube| cube.cells).collect();
    legal.retain(|cube| !masks.iter().any(|&m| m != cube.cells && m & cube.cells == cube.cells));
    let best = choose(required, &legal, &mut HashMap::new());
    let groups: Vec<_> = legal
        .into_iter()
        .enumerate()
        .filter(|(index, _)| best.members & (1u128 << index) != 0)
        .map(|(_, cube)| Group {
            pattern: cube.pattern,
            cells: (0..values.len() as u8).filter(|i| cube.cells & (1 << i) != 0).collect(),
        })
        .collect();
    Ok(MinimumCover {
        variables: n,
        form,
        expression: expression(&groups, form),
        groups,
    })
}
