//! Numeric Basic Computer instruction encoding, independent of RTL matching.
//! Input is an instruction listing, not a complete symbolic assembler.
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct EncodeError {
    pub line:usize,
    pub column:Option<usize>,
    pub code:&'static str,
    pub message:&'static str,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct EncodedWord {pub line:usize,pub word:u16}
fn fault(line:usize,code:&'static str,message:&'static str)->EncodeError{
    EncodeError{line,column:None,code,message}
}
const UNRESOLVED_ADDRESS:&str="RTL did not identify a concrete address; supply the effective address before execution";

/// Locate a diagnosed operand in the actual input, not an uppercased or
/// label-stripped copy. Inspect only the few tokens of the valid instruction shape.
fn operand_fault(
    raw: &str, index: usize, line: usize, code: &'static str, message: &'static str,
) -> EncodeError {
    let source=assembly_code(raw);
    token_fault(source,symbolic_operand_prefix(source),index,line,code,message)
}
fn symbolic_operand_prefix(code:&str)->usize{
    assembly_label_separator(code).map_or(0,|at|at+1)
}
/// Once a known mnemonic or directive has an operand, punctuation in that
/// operand is not a label separator. A bare reserved name followed by a
/// separator still goes through label validation.
pub(crate) fn assembly_label_separator(code:&str)->Option<usize>{
    let at=code.find([',',':'])?;
    let mut parts=code[..at].split_whitespace();
    if let (Some(first),Some(_))=(parts.next(),parts.next()){
        let known=MEMORY.iter().copied().chain(FIXED.iter().map(|(name,_)|*name))
            .chain(["ORG","DEC","HEX","END"])
            .any(|name|name.eq_ignore_ascii_case(first));
        if known{return None;}
    }
    Some(at)
}
/// Parse the same memory operand shape in numeric and symbolic Assembly.
fn memory_operand<'a>(
    tokens:&[&'a str],code:&str,prefix:usize,line:usize,
)->Result<(&'a str,bool,usize),EncodeError>{
    const MESSAGE:&str="Expected one memory address and optional I";
    let at=|index|token_fault(code,prefix,index,line,"ASM_OPERAND",MESSAGE);
    let Some(first)=tokens.get(1).copied() else{return Err(fault(line,"ASM_OPERAND",MESSAGE));};
    if first=="I"{
        let Some(address)=tokens.get(2).copied()else{return Err(fault(line,"ASM_OPERAND",MESSAGE));};
        if address=="I"{return Err(at(2));}
        if tokens.len()>3{return Err(at(3));}
        return Ok((address,true,2));
    }
    match tokens.get(2).copied(){
        None=>Ok((first,false,1)),
        Some("I") if tokens.len()==3=>Ok((first,true,1)),
        Some("I")=>Err(at(3)),
        Some(_)=>Err(at(2)),
    }
}
fn token_fault(
    source:&str,prefix:usize,index:usize,line:usize,code:&'static str,message:&'static str,
)->EncodeError{
    let mut in_word=false;
    let column=source[prefix..].char_indices().filter_map(|(offset,c)|{
        let next=!c.is_whitespace();
        let start=(!in_word&&next).then_some(prefix+offset);
        in_word=next;
        start
    }).nth(index).map(|offset|source[..offset].chars().count()+1);
    EncodeError{column,..fault(line,code,message)}
}
pub(crate) const MEMORY:[&str;7]=["AND","ADD","LDA","STA","BUN","BSA","ISZ"];
pub(crate) const FIXED:[(&str,u16);18]=[
    ("CLA",0x7800),("CLE",0x7400),("CMA",0x7200),("CME",0x7100),
    ("CIR",0x7080),("CIL",0x7040),("INC",0x7020),("SPA",0x7010),
    ("SNA",0x7008),("SZA",0x7004),("SZE",0x7002),("HLT",0x7001),
    ("INP",0xf800),("OUT",0xf400),("SKI",0xf200),("SKO",0xf100),
    ("ION",0xf080),("IOF",0xf040),
];
/// Shared comment grammar for numeric assembly, symbolic assembly and reverse RTL.
fn assembly_code(raw:&str)->&str{
    raw.split(['#','/',';']).next().unwrap_or("")
}
pub(crate) fn assembly_body(raw:&str)->&str{
    assembly_code(raw).trim()
}
/// Split physical source lines before interpreting comments or directives.
pub(crate) fn assembly_lines(body: &str) -> impl Iterator<Item = &str> {
    body.split_terminator('\n')
        .flat_map(|line| line.strip_suffix('\r').unwrap_or(line).split('\r'))
}

// Validate code before per-line delegation can strip a second BOM. Unicode
// comments are intentionally excluded; one file-initial BOM is accepted.
pub(super) fn assembly_source(source:&str)->Result<&str,EncodeError>{
    let body=source.strip_prefix('\u{feff}').unwrap_or(source);
    for (i,raw) in assembly_lines(body).enumerate(){
        if let Some(byte)=assembly_code(raw).find('\u{feff}'){
            let error=fault(i+1,"ASM_BOM","Remove this byte-order marker (BOM). Only one is allowed at the start of the document.");
            return Err(EncodeError{column:Some(raw[..byte].chars().count()+1),..error});
        }
    }
    Ok(body)
}
// Normalize only the two decimal digit sets used by the Persian and Arabic
// input methods. Keep original source text for token columns and diagnostics.
// ASCII input borrows its original token and incurs no allocation.
fn localized_digit(c: char) -> char {
    match c {
        '\u{0660}'..='\u{0669}' => (b'0' + (c as u32 - 0x0660) as u8) as char,
        '\u{06f0}'..='\u{06f9}' => (b'0' + (c as u32 - 0x06f0) as u8) as char,
        _ => c,
    }
}
fn normalize_numeric_digits(token: &str) -> std::borrow::Cow<'_, str> {
    if token.chars().any(|c| localized_digit(c) != c) {
        std::borrow::Cow::Owned(token.chars().map(localized_digit).collect())
    } else {
        std::borrow::Cow::Borrowed(token)
    }
}
// In memory operands, a digit-led token or explicit 0x prefix establishes
// numeric intent. Do not normalize a letter-led token into a different symbol.
fn normalize_memory_address(token: &str) -> std::borrow::Cow<'_, str> {
    if token.starts_with("0X") || token.chars().next().is_some_and(|c| localized_digit(c).is_ascii_digit()) {
        normalize_numeric_digits(token)
    } else {
        std::borrow::Cow::Borrowed(token)
    }
}

/// Accept numeric hexadecimal operands (optional 0x prefix) and either
/// Mano Studio prefix I or textbook postfix I. X is an unresolved RTL
/// operand, never address zero. No partial words escape on failure.
pub fn encode_listing(source:&str)->Result<Vec<EncodedWord>,EncodeError>{
    if source.len()>1_048_576{return Err(fault(1,"ASM_LIMIT","Assembly input exceeds one MiB"));}
    let mut result=Vec::new();
    for (i,raw) in assembly_lines(assembly_source(source)?).enumerate(){
        let line=i+1;
        let clean=assembly_body(raw);
        let text=clean.to_ascii_uppercase();
        let tokens=text.split_whitespace().collect::<Vec<_>>();
        let Some(mnemonic)=tokens.first().copied() else{continue;};
        let word=if let Some(op)=MEMORY.iter().position(|&n|n==mnemonic){
            // Numeric listings do not have a label prefix, including on malformed rows.
            let code=assembly_code(raw);
            let (literal,indirect,operand_index)=memory_operand(&tokens,code,0,line)?;
            let diagnose=|error,message|token_fault(code,0,operand_index,line,error,message);
            if literal=="X"{return Err(diagnose("ASM_UNRESOLVED",UNRESOLVED_ADDRESS));}
            let normalized=normalize_memory_address(literal);
            let digits=normalized.strip_prefix("0X").unwrap_or(&normalized);
            if digits.is_empty()||!digits.bytes().all(|c|c.is_ascii_hexdigit()){
                return Err(diagnose("ASM_ADDRESS","Expected a hexadecimal address; labels and directives are not supported in this numeric listing"));
            }
            let a=u16::from_str_radix(digits,16).ok().filter(|v|*v<=0xfff)
                .ok_or_else(||diagnose("ASM_RANGE","Address exceeds 12 bits"))?;
            ((op as u16)<<12)|a|if indirect{0x8000}else{0}
        }else if let Some((_,word))=FIXED.iter().find(|(n,_)|*n==mnemonic){
            if tokens.len()!=1{return Err(token_fault(assembly_code(raw),0,1,line,"ASM_OPERAND","Register and I/O instructions take no operand"));}
            *word
        }else{return Err(token_fault(assembly_code(raw),0,0,line,"ASM_OPCODE","Unknown named Basic Computer instruction"));};
        result.push(EncodedWord{line,word});
    }
    if result.is_empty(){return Err(fault(1,"ASM_EMPTY","No instructions provided"));}
    Ok(result)
}

mod symbolic;
pub use symbolic::{assemble_program,LocatedWord,Program};
