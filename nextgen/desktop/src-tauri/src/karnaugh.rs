use mano_core::karnaugh::{minimize, NormalForm};

#[derive(serde::Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum Form {
    Sop,
    Pos,
}

#[derive(serde::Serialize)]
pub struct Group {
    pattern: String,
    cells: Vec<u8>,
}

#[derive(serde::Serialize)]
pub struct Answer {
    variables: u8,
    form: &'static str,
    groups: Vec<Group>,
    expression: String,
}

#[tauri::command]
pub fn minimize_karnaugh(
    values: Vec<Option<u8>>,
    form: Form,
) -> Result<Answer, super::CircuitFault> {
    let (form, label) = match form {
        Form::Sop => (NormalForm::Sop, "SOP"),
        Form::Pos => (NormalForm::Pos, "POS"),
    };
    let answer = minimize(&values, form).map_err(|error| super::CircuitFault {
        code: error.code.into(), detail: error.detail,
    })?;
    Ok(Answer {
        variables: answer.variables,
        form: label,
        expression: answer.expression,
        groups: answer.groups.into_iter().map(|group| Group {
            pattern: group.pattern, cells: group.cells,
        }).collect(),
    })
}
