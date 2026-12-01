//! Explicit opt-in architectural guidance. Strict translation stays unchanged.
use super::{canonicalize,lex,translate_auto,AssemblyLine,Diagnostic};

#[derive(Debug,PartialEq,Eq)]
pub struct GuidedTranslation {
    pub lines:Vec<AssemblyLine>,
    pub guidance:Option<&'static str>,
}

/// First attempt the standard engine. Only exact, independently justified
/// standalone assignments may expand into an instruction sequence. This is
/// final AC/E data-state equivalence, not PC, SC, timing or interrupt equivalence.
pub fn translate_guided(source:&str)->Result<GuidedTranslation,Diagnostic>{
    let original=match translate_auto(source){
        Ok(lines)=>return Ok(GuidedTranslation{lines,guidance:None}),
        Err(e)=>e,
    };
    if source.len()>1_048_576{return Err(original);}
    let mut row=None;
    for (i,line) in source.strip_prefix('\u{feff}').unwrap_or(source).lines().enumerate(){
        let tokens=canonicalize(lex(line,i+1,false)?);
        if tokens.is_empty(){continue;}
        if row.is_some(){return Err(original);}
        row=Some((i+1,tokens));
    }
    let Some((line,tokens))=row else{return Err(original);};
    let t=tokens.iter().map(|t|t.text.as_str()).collect::<Vec<_>>();
    let instructions:&[&str]=match t.as_slice(){
        ["AC","←"|"=","1"]=>&["CLA","INC"],
        ["AC","←"|"=","2"]=>&["CLA","INC","INC"],
        ["E","←"|"=","1"]=>&["CLE","CME"],
        _=>return Err(original),
    };
    Ok(GuidedTranslation{
        lines:instructions.iter().map(|s|AssemblyLine{line,assembly:(*s).into()}).collect(),
        guidance:Some("MANO_SEQUENCE_DATA_STATE_ONLY"),
    })
}
