//! Explicit opt-in architectural guidance. Strict translation stays unchanged.
use super::{diag,translate_auto,AssemblyLine,Diagnostic};
mod expr;
mod runtime;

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
    // Metadata declares a machine word. Never bypass a failed verification
    // by treating its body as an unrelated guided assignment.
    if source.len()>1_048_576||original.code=="RTL_BOM"||super::reverse::has_address_metadata(source)||super::reverse::is_program_rtl(source){return Err(original);}
    let mut row=None;
    for (i,raw) in super::source_lines(source).enumerate(){
        let text=raw.split('#').next().unwrap_or("").split("//").next().unwrap_or("");
        if text.trim().is_empty(){continue;}
        // A semicolon starts another group even on the same physical row.
        // Leave multi-group diagnostics to the standard engine.
        if row.is_some()||text.contains(super::sequential_separator){return Err(original);}
        row=Some((i+1,text));
    }
    let Some((line,text))=row else{return Err(original);};
    // Only standalone destination assignment. Parse the RHS separately
    // so new arithmetic characters never relax the strict RTL lexer.
    let leading=text.chars().take_while(|c|c.is_whitespace()).count();
    let trimmed=text.trim_start();
    let head_end=trimmed.find(|c:char|!c.is_ascii_alphanumeric()&&c!='_').unwrap_or(trimmed.len());
    let head=trimmed[..head_end].to_ascii_uppercase();
    let (destination_end,store)=if head=="M"{
        let after=&trimmed[head_end..];
        let inner=after.trim_start();
        let Some(open)=inner.chars().next() else{return Err(original);};
        let close=match open{'['=>']','('=>')',_=>return Err(original)};
        // Find the matching outer memory delimiter, including an explicit
        // radix wrapper inside M(...). Validate the same token shape as the
        // strict engine; nested indirect stores are still not guided targets.
        let mut depth=0usize;
        let mut end=None;
        for (index,c) in inner.char_indices(){
            if c==open{depth+=1;}
            else if c==close{
                depth-=1;
                if depth==0{end=Some(index);break;}
            }
        }
        let Some(end)=end else{return Err(original);};
        let destination_end=head_end+after.len()-inner.len()+end+1;
        let tokens=super::canonicalize(super::lex(&trimmed[..destination_end],line,false)
            .map_err(|mut d|{d.column+=leading;d})?);
        if tokens.len()!=4||tokens[0].text!="M"||tokens[1].text!="["||tokens[3].text!="]"{
            return Err(original);
        }
        let mut token=tokens[2].clone();token.column+=leading;
        let address=super::address(&token,line,None)?;
        (destination_end,Some(address))
    }else{
        if head!="AC"&&head!="E"{return Err(original);}
        (head_end,None)
    };
    let rest=&trimmed[destination_end..];
    let spaces=rest.chars().take_while(|c|c.is_whitespace()).count();
    let rest=rest.trim_start();
    let mut arrow_chars=rest.chars();
    let Some(first)=arrow_chars.next() else{return Err(original);};
    let arrow_bytes=if first=='='||super::single_assignment_arrow(first){first.len_utf8()}
        else if super::double_assignment_arrow(first,arrow_chars.next()){2}
        else{return Err(original);};
    let arrow=&rest[..arrow_bytes];
    let rhs=&rest[arrow.len()..];
    let offset=leading+trimmed[..destination_end].chars().count()+spaces+arrow.chars().count();
    if head=="AC"{
        if let Some((instructions,flag))=runtime::lower(rhs,line,offset)?{
            return Ok(GuidedTranslation{lines:instructions.into_iter().map(|assembly|AssemblyLine{line,assembly}).collect(),guidance:Some(flag)});
        }
    }
    // Preserve the original diagnostic for actual nonconstant microoperations.
    if rhs.trim_start().chars().next().is_some_and(|c|c.is_ascii_alphabetic()){return Err(original);}
    let value=expr::evaluate(rhs,line,offset)?;
    let (instructions,guidance):(Vec<&str>,Option<&str>)=match head.as_str(){
        "AC"|"M"=>{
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
    let guidance=if guidance.is_none()&&!expr::plain_zero(rhs){Some("MANO_SEQUENCE_DATA_STATE_ONLY")}else{guidance};
    let mut lines=instructions.into_iter().map(|s|AssemblyLine{line,assembly:s.into()}).collect::<Vec<_>>();
    let guidance=if let Some(address)=store{
        lines.push(AssemblyLine{line,assembly:format!("STA {address:03X}")});
        Some(if guidance==Some("MANO_SEQUENCE_CLEARS_E"){"MANO_SEQUENCE_STORE_CLEARS_E"}else{"MANO_SEQUENCE_STORE_CLOBBERS_AC"})
    }else{guidance};
    Ok(GuidedTranslation{lines,guidance})
}
