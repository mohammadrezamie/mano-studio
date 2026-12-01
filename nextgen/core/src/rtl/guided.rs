//! Explicit opt-in architectural guidance. Strict translation stays unchanged.
use super::{diag,translate_auto,AssemblyLine,Diagnostic};
mod expr;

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
    for (i,raw) in source.strip_prefix('\u{feff}').unwrap_or(source).lines().enumerate(){
        let text=raw.split('#').next().unwrap_or("").split("//").next().unwrap_or("");
        if text.trim().is_empty(){continue;}
        if row.is_some(){return Err(original);}
        row=Some((i+1,text));
    }
    let Some((line,text))=row else{return Err(original);};
    // Only standalone destination assignment. Parse the RHS separately
    // so new arithmetic characters never relax the strict RTL lexer.
    let leading=text.chars().take_while(|c|c.is_whitespace()).count();
    let trimmed=text.trim_start();
    let head_end=trimmed.find(|c:char|!c.is_ascii_alphanumeric()&&c!='_').unwrap_or(trimmed.len());
    let head=trimmed[..head_end].to_ascii_uppercase();
    if head!="AC"&&head!="E"{return Err(original);}
    let rest=&trimmed[head_end..];
    let spaces=rest.chars().take_while(|c|c.is_whitespace()).count();
    let rest=rest.trim_start();
    let Some(arrow)=["←","⟵","<-","<=",":=","="].into_iter().find(|a|rest.starts_with(a)) else{return Err(original);};
    let rhs=&rest[arrow.len()..];
    let offset=leading+head.chars().count()+spaces+arrow.chars().count();
    // Preserve the original diagnostic for actual nonconstant microoperations.
    if rhs.trim_start().chars().next().is_some_and(|c|c.is_ascii_alphabetic()){return Err(original);}
    let value=expr::evaluate(rhs,line,offset)?;
    let (instructions,guidance):(Vec<&str>,Option<&str>)=match head.as_str(){
        "AC"=>{
            match value{
                0=>(vec!["CLA"],None),
                1=>(vec!["CLA","INC"],Some("MANO_SEQUENCE_DATA_STATE_ONLY")),
                2=>(vec!["CLA","INC","INC"],Some("MANO_SEQUENCE_DATA_STATE_ONLY")),
                65535=>(vec!["CLA","CMA"],Some("MANO_SEQUENCE_DATA_STATE_ONLY")),
                _=>{
                    // Start with known E=0 and build the bits high to low.
                    // Before every rotate AC fits in 15 bits, so CIL cannot
                    // introduce a carry into E. This deliberately clears E.
                    let mut seq=vec!["CLA","CLE","INC"];
                    let highest=15-value.leading_zeros();
                    for bit in (0..highest).rev(){
                        seq.push("CIL");
                        if value&(1u16<<bit)!=0{seq.push("INC");}
                    }
                    (seq,Some("MANO_SEQUENCE_CLEARS_E"))
                }
            }
        }
        "E" if value==0=>(vec!["CLE"],None),
        "E" if value==1=>(vec!["CLE","CME"],Some("MANO_SEQUENCE_DATA_STATE_ONLY")),
        "E"=>return Err(diag(line,offset+1,"RTL_BIT_RANGE","E is a one-bit register; expected 0 or 1")),
        _=>return Err(original),
    };
    // A folded expression is not itself a named instruction template.
    let guidance=if guidance.is_none()&&!matches!(rhs.trim(),"0"|"0x0000"|"0X0000"){Some("MANO_SEQUENCE_DATA_STATE_ONLY")}else{guidance};
    Ok(GuidedTranslation{
        lines:instructions.iter().map(|s|AssemblyLine{line,assembly:(*s).into()}).collect(),
        guidance,
    })
}
