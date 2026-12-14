//! Two-pass symbolic assembler for the Basic Computer's named instructions.
//! Explicit labels use the textbook comma or a colon; symbols are case-insensitive.
use super::{assembly_body,assembly_label_separator,assembly_code,symbolic_operand_prefix,assembly_lines,assembly_source,encode_listing,fault,operand_fault,memory_operand,EncodeError,MEMORY,FIXED,UNRESOLVED_ADDRESS,normalize_numeric_digits,normalize_memory_address};
use std::collections::{BTreeMap,BTreeSet};

#[derive(Clone,Debug,PartialEq,Eq)]
pub struct LocatedWord{pub line:usize,pub address:u16,pub word:u16}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Program{
    pub entry:u16,
    pub words:Vec<LocatedWord>,
    pub symbols:BTreeMap<String,u16>,
}
struct Pending<'a>{line:usize,address:u16,text:String,raw:&'a str}
fn hex(s:&str,max:u16,line:usize)->Result<u16,EncodeError>{
    let normalized=normalize_numeric_digits(s);
    let s=normalized.strip_prefix("0X").unwrap_or(&normalized);
    if s.is_empty()||!s.bytes().all(|c|c.is_ascii_hexdigit()){
        return Err(fault(line,"ASM_ADDRESS","Expected hexadecimal digits"));
    }
    u16::from_str_radix(s,16).ok().filter(|v|*v<=max)
        .ok_or_else(||fault(line,"ASM_RANGE","Hexadecimal value out of range"))
}
fn label_shape(s:&str)->bool{
    let mut chars=s.bytes();
    matches!(chars.next(),Some(b'A'..=b'Z'))&&s.len()<=32&&chars.all(|c|c.is_ascii_alphanumeric()||c==b'_')
}
fn valid_label(s:&str)->bool{
    label_shape(s)&&!matches!(s,"I"|"X"|"ORG"|"DEC"|"HEX"|"END")
        &&!MEMORY.contains(&s)&&!FIXED.iter().any(|(n,_)|*n==s)
}
// Anchor a whole-row rejection or an invalid label at its first source scalar.
// For an empty label the first non-whitespace scalar is the separator itself.
fn row_start_fault(raw:&str,line:usize,code:&'static str,message:&'static str)->EncodeError{
    let leading=raw.len()-raw.trim_start().len();
    EncodeError{column:Some(raw[..leading].chars().count()+1),..fault(line,code,message)}
}
/// Assemble a complete source with optional ORG, DEC, HEX, and final END.
/// Unprefixed all-hex operands resolve as symbols first if declared;
/// explicit 0x literals always denote numeric addresses.
pub fn assemble_program(source:&str)->Result<Program,EncodeError>{
    if source.len()>1_048_576{return Err(fault(1,"ASM_LIMIT","Assembly input exceeds one MiB"));}
    let mut location=0usize;
    let mut symbols=BTreeMap::new();
    let mut used=BTreeSet::new();
    let mut pending=Vec::new();
    let mut ended=false;
    for (i,raw) in assembly_lines(assembly_source(source)?).enumerate(){
        let line=i+1;
        // Slash comments are traditional Mano assembly syntax.
        let text=assembly_body(raw).to_ascii_uppercase();
        if text.is_empty(){continue;}
        if ended{return Err(row_start_fault(raw,line,"ASM_AFTER_END","Unexpected source after END"));}
        let (label,body)=if let Some(at)=assembly_label_separator(&text){
            let name=text[..at].trim();
            if !valid_label(name){return Err(row_start_fault(raw,line,"ASM_LABEL","Invalid or reserved label"));}
            (Some(name),text[at+1..].trim())
        }else{(None,text.as_str())};
        let tokens=body.split_whitespace().collect::<Vec<_>>();
        let opcode=tokens.first().copied().unwrap_or("");
        if opcode=="ORG"||opcode=="END"{
            if label.is_some(){return Err(row_start_fault(raw,line,"ASM_LABEL","ORG and END cannot have labels"));}
            if opcode=="ORG"{
                if tokens.len()!=2{
                    let token=if tokens.len()==1{0}else{2};
                    return Err(operand_fault(raw,token,line,"ASM_DIRECTIVE","ORG requires one hexadecimal address"));
                }
                location=usize::from(hex(tokens[1],0xfff,line)
                    .map_err(|d|operand_fault(raw,1,line,d.code,d.message))?);
            }else{
                if tokens.len()!=1{return Err(operand_fault(raw,1,line,"ASM_DIRECTIVE","END takes no operand"));}
                ended=true;
            }
            continue;
        }
        if location>=4096{return Err(fault(line,"ASM_RANGE","Program exceeds 4096 memory words"));}
        if let Some(name)=label{
            if symbols.insert(name.to_owned(),location as u16).is_some(){
                return Err(row_start_fault(raw,line,"ASM_DUPLICATE_LABEL","Duplicate label"));
            }
        }
        if body.is_empty(){continue;}
        if !used.insert(location){return Err(operand_fault(raw,0,line,"ASM_OVERLAP","Memory address already allocated by this program"));}
        pending.push(Pending{line,address:location as u16,text:body.to_owned(),raw});
        location+=1;
    }
    if pending.is_empty(){return Err(fault(1,"ASM_EMPTY","No words provided"));}
    let mut words=Vec::with_capacity(pending.len());
    let mut entry=None;
    for p in pending{
        let t=p.text.split_whitespace().collect::<Vec<_>>();
        let word=match t.as_slice(){
            ["DEC",v]=>{
                let n=normalize_numeric_digits(v).parse::<i32>().ok().filter(|n|(-32768..=65535).contains(n))
                    .ok_or_else(||operand_fault(p.raw,1,p.line,"ASM_DATA","DEC requires a signed or unsigned 16-bit decimal value"))?;
                n as u16
            }
            ["HEX",v]=>hex(v,0xffff,p.line)
                .map_err(|d|operand_fault(p.raw,1,p.line,d.code,d.message))?,
            ["DEC"|"HEX",..]=>{
                let token=if t.len()==1{0}else{2};
                return Err(operand_fault(p.raw,token,p.line,"ASM_DIRECTIVE","Data directive requires exactly one value"));
            }
            _=>{
                let mut listing=p.text.clone();
                let mut memory_operand_index=None;
                if MEMORY.contains(&t[0]){
                    let code=assembly_code(p.raw);
                    let (operand,indirect,operand_index)=memory_operand(&t,code,symbolic_operand_prefix(code),p.line)?;
                    memory_operand_index=Some(operand_index);
                    let numeric=normalize_memory_address(operand);
                    if let Some(a)=symbols.get(operand){
                        listing=format!("{} {}{:03X}",t[0],if indirect{"I "}else{""},a);
                    }else if operand=="X"{
                        return Err(operand_fault(p.raw,operand_index,p.line,"ASM_UNRESOLVED",UNRESOLVED_ADDRESS));
                    }else if operand.contains([',',':']){
                        return Err(operand_fault(p.raw,operand_index,p.line,"ASM_ADDRESS","An address cannot contain a comma or colon"));
                    }else if !numeric.starts_with("0X")&&!numeric.bytes().all(|c|c.is_ascii_hexdigit()){
                        let (code,message)=if valid_label(operand){
                            ("ASM_UNDEFINED_LABEL","Undefined label")
                        }else{
                            ("ASM_ADDRESS","Expected a hexadecimal address or valid label name")
                        };
                        return Err(operand_fault(p.raw,operand_index,p.line,code,message));
                    }
                }
                let encoded=encode_listing(&listing).map_err(|mut d|{
                    if d.column.is_some(){
                        let token_index=match d.code{
                            "ASM_OPCODE"=>Some(0),
                            "ASM_OPERAND"=>Some(1),
                            "ASM_ADDRESS"|"ASM_RANGE"=>memory_operand_index,
                            _=>None,
                        };
                        if let Some(index)=token_index{
                            return operand_fault(p.raw,index,p.line,d.code,d.message);
                        }
                    }
                    d.line=p.line;
                    d
                })?;
                entry.get_or_insert(p.address);
                encoded[0].word
            }
        };
        words.push(LocatedWord{line:p.line,address:p.address,word});
    }
    let entry=entry.ok_or_else(||fault(1,"ASM_EMPTY","No executable instruction provided"))?;
    Ok(Program{entry,words,symbols})
}
