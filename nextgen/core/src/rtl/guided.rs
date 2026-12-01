//! Explicit opt-in architectural guidance. Strict translation stays unchanged.
use super::{canonicalize,diag,lex,translate_auto,AssemblyLine,Diagnostic};

#[derive(Debug,PartialEq,Eq)]
pub struct GuidedTranslation {
    pub lines:Vec<AssemblyLine>,
    pub guidance:Option<&'static str>,
}

// A constant assignment is decimal by default; 0x and 0b are explicit
// radix prefixes. No implicit truncation, signed or expression evaluation.
fn constant(s:&str)->Option<u16>{
    let (radix,digits)=if let Some(x)=s.strip_prefix("0X"){(16,x)}
        else if let Some(x)=s.strip_prefix("0B"){(2,x)}else{(10,s)};
    if digits.is_empty()||!digits.chars().all(|c|c.is_ascii()&&c.is_digit(radix)){return None;}
    u16::from_str_radix(digits,radix).ok()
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
    let (instructions,guidance):(Vec<&str>,Option<&str>)=match t.as_slice(){
        ["AC","←"|"=",literal]=>{
            let value=constant(literal).ok_or_else(||diag(line,tokens[2].column,"RTL_CONSTANT","Expected an unsigned 16-bit decimal, 0x hexadecimal or 0b binary constant"))?;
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
        ["E","←"|"=","1"]=>(vec!["CLE","CME"],Some("MANO_SEQUENCE_DATA_STATE_ONLY")),
        _=>return Err(original),
    };
    Ok(GuidedTranslation{
        lines:instructions.iter().map(|s|AssemblyLine{line,assembly:(*s).into()}).collect(),
        guidance,
    })
}
