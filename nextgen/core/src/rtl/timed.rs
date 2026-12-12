//! Strict, bounded recognition of complete timed Mano instruction traces.
//! Each microstep is an unordered set of simultaneous transfers; steps are ordered.
//! A decoder qualifier must agree with the recognized instruction and timing.
use super::{canonicalize,diag,lex,unwrap_accumulator_value,validate_delimiters,Diagnostic};
use std::{collections::HashMap, sync::OnceLock};

#[derive(Clone,Copy,Debug,PartialEq,Eq)]
enum Control { Bare, NormalFetch, Memory(u8), Register, Io, Indirect, RegisterBit(u8), IoBit(u8) }
#[derive(Clone,Debug)]
struct Step { time:u8, control:Control, line:usize, column:usize, transfers:Vec<Vec<String>> }
impl Step {
    fn diagnostic(&self,code:&'static str,message:&'static str)->Diagnostic {
        diag(self.line,self.column,code,message)
    }
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct TimedInstruction {
    pub line:usize, pub mnemonic:&'static str, pub memory:bool, pub indirect:bool, pub operand:Option<u16>,
}
impl TimedInstruction {
    pub fn assembly(&self)->String {
        if self.memory { format!("{} {}{}", self.mnemonic, if self.indirect {"I "} else {""}, self.operand.map_or_else(||"X".into(),|a|format!("{a:03X}"))) }
        else { self.mnemonic.into() }
    }
}
fn error(line:usize,code:&'static str,message:&'static str)->Diagnostic {diag(line,1,code,message)}
fn timing_prefix_symbol(c:char)->char{
    match c {
        '′'|'’'=>'\'', '₀'=>'0','₁'=>'1','₂'=>'2','₃'=>'3','₄'=>'4','₅'=>'5','₆'=>'6','₇'=>'7','₈'=>'8','₉'=>'9',
        _=>super::localized_decimal_digit(c).to_ascii_uppercase(),
    }
}
fn normalized_timing_head(raw:&str)->String{
    raw.chars().filter(|c|!c.is_whitespace()).map(timing_prefix_symbol).collect()
}
fn clock_sign(c:char)->bool{matches!(c,'+'|'-'|'−')}
fn looks_like_clock_label(label:&str)->bool{
    let Some(clock)=label.strip_prefix('T') else{return false;};
    let mut chars=clock.chars();
    match chars.next(){
        None=>true,
        Some(c) if c.is_ascii_digit()=>true,
        // A signed number is not a valid clock but still belongs to the
        // timed parser. Do not treat arbitrary T-prefixed words as labels.
        Some(c) if clock_sign(c)=>chars.next().is_none_or(|digit|digit.is_ascii_digit()),
        _=>false,
    }
}
fn split_timing_number(raw:&str)->Option<usize>{
    let mut previous_digit=false;
    let mut gap_after_digit=false;
    for (index,c) in raw.chars().enumerate(){
        if c.is_whitespace(){
            gap_after_digit|=previous_digit;
            continue;
        }
        let digit=timing_prefix_symbol(c).is_ascii_digit();
        if digit&&gap_after_digit{return Some(index+1);}
        previous_digit=digit;
        gap_after_digit=false;
    }
    None
}
fn prefix(raw:&str,line:usize)->Result<(Control,u8),Diagnostic>{
    if let Some(index)=raw.chars().position(|c|c=='\u{feff}'){
        return Err(super::misplaced_bom(line,index+1));
    }
    // Spacing around prefix terms is flexible, but the digits of one
    // clock or instruction-bit selector may not be joined across a gap.
    if let Some(column)=split_timing_number(raw){
        return Err(diag(line,column,"RTL_TIMING_NUMBER","Keep the digits of a timing-prefix number together"));
    }
    let label_column=raw.chars().take_while(|c|c.is_whitespace()).count()+1;
    let s=normalized_timing_head(raw);
    // No supported control term contains T. A later T must be diagnosed
    // inside the clock or selector, not reinterpreted as a new delimiter.
    let (control,t)=s.split_once('T').ok_or_else(||diag(line,label_column,"RTL_TIMING","Expected a T timing label"))?;
    // The normalized label has no whitespace; recover the original scalar
    // column only on error, so localized digits and spacing do not move it.
    let column_at=|index|raw.chars().enumerate().filter(|(_,c)|!c.is_whitespace())
        .nth(index).map_or_else(||raw.chars().count()+1,|(i,_)|i+1);
    let clock_start=control.chars().count()+1;
    // Explicit textbook instruction-bit selectors must not be discarded.
    // rB is register-reference; pB is I/O. See upstream reference review.
    // The first selector in source order owns its suffix. A mixed or
    // duplicated selector is diagnosed at the first unexpected character.
    let (t,selector)=if let Some(at)=t.find("RB").into_iter().chain(t.find("PB")).min(){
        (&t[..at],Some((&t[at..at+2],&t[at+2..])))
    }else{(t,None)};
    if t.is_empty(){
        return Err(diag(line,column_at(clock_start),"RTL_TIMING_MISSING_CLOCK","Add a clock number after T (T0 through T15)"));
    }
    if t.chars().next().is_some_and(clock_sign){
        return Err(diag(line,column_at(clock_start),"RTL_TIMING_SIGN","Clock numbers cannot have a sign; use T0 through T15"));
    }
    if let Some(index)=t.chars().position(|c|!c.is_ascii_digit()){
        return Err(diag(line,column_at(clock_start+index),"RTL_TIMING","Invalid sequence-counter label"));
    }
    let time=t.parse::<u8>().ok().filter(|n|*n<=15)
        .ok_or_else(||diag(line,column_at(clock_start-1),"RTL_TIMING","Sequence counter must be T0 through T15"))?;
    let control=match control{
        ""=>Control::Bare,"R'" if time<=2=>Control::NormalFetch,
        "R"=>return Err(diag(line,label_column,"RTL_INTERRUPT_CYCLE","An interrupt cycle is not an Assembly instruction")),
        "D0"=>Control::Memory(0),"D1"=>Control::Memory(1),"D2"=>Control::Memory(2),
        "D3"=>Control::Memory(3),"D4"=>Control::Memory(4),"D5"=>Control::Memory(5),"D6"=>Control::Memory(6),
        // The D7 and I terms are a conjunction; reversing their order does
        // not change which term is complemented or what a selector means.
        "D7I'"|"I'D7"=>Control::Register,"D7I"|"ID7"=>Control::Io,"D7'I"|"ID7'"=>Control::Indirect,
        _=>return Err(diag(line,label_column,"RTL_CONTROL","Unsupported or ambiguous decoder qualifier")),
    };
    let control=if let Some((kind,raw_bit))=selector{
        let selector_start=clock_start+t.len();
        let bit_start=selector_start+kind.len();
        const BIT_ERROR:&str="Invalid instruction-bit selector; use B0 through B11";
        if raw_bit.is_empty(){
            return Err(diag(line,column_at(bit_start-1),"RTL_CONTROL",BIT_ERROR));
        }
        if let Some(index)=raw_bit.chars().position(|c|!c.is_ascii_digit()){
            return Err(diag(line,column_at(bit_start+index),"RTL_CONTROL",BIT_ERROR));
        }
        let bit=raw_bit.parse::<u8>().ok().filter(|b|*b<=11)
            .ok_or_else(||diag(line,column_at(bit_start),"RTL_CONTROL",BIT_ERROR))?;
        match (control,kind){
            (Control::Register,"RB")=>Control::RegisterBit(bit),
            (Control::Io,"PB") if bit>=6=>Control::IoBit(bit),
            _=>return Err(diag(line,column_at(selector_start),"RTL_CONTROL","Instruction-bit selector contradicts the decoder group")),
        }
    }else{control};
    Ok((control,time))
}
fn transfers(raw:&str,line:usize)->Result<Vec<Vec<String>>,Diagnostic>{
    let tokens=unwrap_accumulator_value(canonicalize(lex(raw,line,false)?));
    transfers_from_tokens(&tokens,line)
}
fn transfers_from_tokens(tokens:&[Token],line:usize)->Result<Vec<Vec<String>>,Diagnostic>{
    let mut groups=Vec::new();let mut group=Vec::new();
    for token in tokens{
        if token.text==","{
            if group.is_empty(){return Err(diag(line,token.column,"RTL_SYNTAX","Empty transfer"));}
            validate_delimiters(&group,line)?;
            let transfers=std::mem::take(&mut group).into_iter().map(|token|token.text).collect();
            groups.push(normalize_transfer(transfers));
        }else{group.push(token.clone());}
    }
    if group.is_empty(){
        // If a transfer cannot follow a trailing comma, select that comma.
        // A truly empty timed body still points just after its label.
        let column=tokens.last().map_or(1,|token|token.column);
        return Err(diag(line,column,"RTL_SYNTAX","Missing transfer after timing label or comma"));
    }
    validate_delimiters(&group,line)?;
    groups.push(normalize_transfer(group.into_iter().map(|token|token.text).collect()));
    // Keep an ordered multiset: duplicate microtransfers remain visible.
    groups.sort_unstable();
    Ok(groups)
}
fn normalize_transfer(mut t:Vec<String>)->Vec<String>{
    // Only unwrap IF (condition) THEN, not nested expressions or register slices.
    if t.first().is_some_and(|s|s=="IF")&&t.get(1).is_some_and(|s|s=="("){
        if let Some(i)=t.iter().position(|s|s=="THEN"){
            if i>=4&&t[i-1]==")"&&!t[2..i-1].iter().any(|s|s=="("||s==")"){
                t.remove(i-1);t.remove(1);
            }
        }
    }
    // A bare '=' assignment is allowed only at the destination boundary.
    // IF conditions retain their equality token.
    if t.first().is_some_and(|s|s!="IF"){
        let mut depth=0usize;
        for token in &mut t{
            if token=="["||token=="("{depth+=1;}
            else if token=="]"||token==")"{depth=depth.saturating_sub(1);}
            else if depth==0&&(token=="←"||token=="="){*token="←".into();break;}
        }
    }else if let Some(i)=t.iter().position(|s|s=="THEN"){
        if t.get(i+2).is_some_and(|s|s=="="){t[i+2]="←".into();}
    }
    // The documented SHR(AC)/SHL(AC) spelling is the same transfer as
    // SHR AC/SHL AC. The rotate template still requires both E transfers
    // in the same step, and unsupported operands or grouping stay intact.
    if t.len()==6&&t[0]=="AC"&&t[1]=="←"&&matches!(t[2].as_str(),"SHR"|"SHL")
        &&t[3]=="("&&t[4]=="AC"&&t[5]==")"{
        t.pop();
        t.remove(3);
    }
    // A unit increment is commutative only in this exact self-assignment.
    // The only conditional variant used by the templates increments PC.
    let action_start=if t.first().is_some_and(|s|s=="IF"){
        t.iter().position(|s|s=="THEN").map(|index|index+1)
    }else{Some(0)};
    if let Some(start)=action_start{
        let action=&mut t[start..];
        if action.len()==5&&action[1]=="←"&&action[2]=="1"&&action[3]=="+"&&action[0]==action[4]
            &&(action[0]=="PC"||(start==0&&matches!(action[0].as_str(),"AC"|"AR"|"DR"))){
            action.swap(2,4);
        }
    }
    // Normalize only the exact commutative AC/DR operation, preserving
    // the destination, other transfers, carry, and timing requirements.
    if t.len()==5&&t[0]=="AC"&&t[1]=="←"&&t[2]=="DR"&&matches!(t[3].as_str(),"+"|"&")&&t[4]=="AC"{t.swap(2,4);}
    t
}
const RESET: [&str; 3] = ["SC", "←", "0"];

fn is_reset_transfer(transfer: &[String]) -> bool {
    transfer.iter().map(String::as_str).eq(RESET)
}

struct TransferPattern {
    full: Vec<Vec<String>>,
    without_reset: Option<Vec<Vec<String>>>,
}

fn compile_transfer_pattern(body: &str) -> TransferPattern {
    let full = transfers(body, 1).expect("static transfer pattern");
    let without_reset = full.iter().any(|g| is_reset_transfer(g)).then(|| {
        full.iter().filter(|g| !is_reset_transfer(g)).cloned().collect()
    });
    TransferPattern { full, without_reset }
}

fn transfer_patterns() -> &'static HashMap<&'static str, TransferPattern> {
    static PATTERNS: OnceLock<HashMap<&'static str, TransferPattern>> = OnceLock::new();
    PATTERNS.get_or_init(|| {
        let auxiliary = [
            "AR ← PC",
            "IR ← M[AR], PC ← PC + 1",
            "D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
            "Decode IR, AR ← IR(0-11), I ← IR(15)",
            "AR ← M[AR]",
            "IF I = 1 THEN AR ← M[AR]",
            "DR ← M[AR]",
            "AC ← AC + DR, SC ← 0",
        ];
        let bodies = MEMORY.iter().chain(REG_IO).flat_map(|p| p.steps.iter().map(|(_, body)| *body));
        let mut compiled = HashMap::new();
        for body in auxiliary.into_iter().chain(bodies) {
            compiled.entry(body).or_insert_with(|| compile_transfer_pattern(body));
        }
        compiled
    })
}

fn same_transfers(step: &Step, expected: &str, optional_reset: bool) -> bool {
    let check = |pattern: &TransferPattern| {
        step.transfers == pattern.full ||
            (optional_reset && pattern.without_reset.as_ref() == Some(&step.transfers))
    };
    // Compile only constant reference patterns, never user-provided text.
    // A caller adding a new auxiliary literal still gets the same comparison.
    transfer_patterns().get(expected)
        .map_or_else(|| check(&compile_transfer_pattern(expected)), check)
}

fn matches(step:&Step,expected:&str)->bool{
    same_transfers(step, expected, false)
}
fn reset(step:&Step)->bool{
    step.transfers.iter().any(|g| is_reset_transfer(g))
}
fn timed_transfer_limit() -> usize {
    static LIMIT: OnceLock<usize> = OnceLock::new();
    *LIMIT.get_or_init(|| transfer_patterns().values().map(|p| p.full.len()).max().expect("static transfer patterns"))
}
fn check_transfer_limit(count: usize, line: usize, column: usize) -> Result<(), Diagnostic> {
    if count > timed_transfer_limit() {
        return Err(diag(line, column, "RTL_TRANSFER_LIMIT", "This timing step has more simultaneous transfers than any supported Mano step"));
    }
    Ok(())
}
fn append_transfers(step: &mut Step, current: Vec<Vec<String>>, line: usize, column: usize) -> Result<(), Diagnostic> {
    // Split rows only add transfers. Once the canonical ceiling is exceeded,
    // a later row cannot complete this step. Do not keep sorting a growing group.
    check_transfer_limit(step.transfers.len()+current.len(), line, column)?;
    step.transfers.extend(current);
    step.transfers.sort_unstable();
    Ok(())
}
struct Pattern { name:&'static str, control:Control, steps:&'static [(u8,&'static str)] }
const MEMORY:&[Pattern]=&[
    Pattern{name:"AND",control:Control::Memory(0),steps:&[(4,"DR ← M[AR]"),(5,"AC ← AC & DR, SC ← 0")]},
    Pattern{name:"ADD",control:Control::Memory(1),steps:&[(4,"DR ← M[AR]"),(5,"AC ← AC + DR, E ← COUT, SC ← 0")]},
    Pattern{name:"LDA",control:Control::Memory(2),steps:&[(4,"DR ← M[AR]"),(5,"AC ← DR, SC ← 0")]},
    Pattern{name:"STA",control:Control::Memory(3),steps:&[(4,"M[AR] ← AC, SC ← 0")]},
    Pattern{name:"BUN",control:Control::Memory(4),steps:&[(4,"PC ← AR, SC ← 0")]},
    Pattern{name:"BSA",control:Control::Memory(5),steps:&[(4,"M[AR] ← PC, AR ← AR + 1"),(5,"PC ← AR, SC ← 0")]},
    Pattern{name:"ISZ",control:Control::Memory(6),steps:&[(4,"DR ← M[AR]"),(5,"DR ← DR + 1"),(6,"M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0")]},
];
const REG_IO:&[Pattern]=&[
    Pattern{name:"CLA",control:Control::Register,steps:&[(3,"AC ← 0, SC ← 0")]},
    Pattern{name:"CLE",control:Control::Register,steps:&[(3,"E ← 0, SC ← 0")]},
    Pattern{name:"CMA",control:Control::Register,steps:&[(3,"AC ← AC', SC ← 0")]},
    Pattern{name:"CMA",control:Control::Register,steps:&[(3,"AC ← ~AC, SC ← 0")]},
    Pattern{name:"CME",control:Control::Register,steps:&[(3,"E ← E', SC ← 0")]},
    Pattern{name:"CME",control:Control::Register,steps:&[(3,"E ← ~E, SC ← 0")]},
    Pattern{name:"CIR",control:Control::Register,steps:&[(3,"AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0")]},
    Pattern{name:"CIR",control:Control::Register,steps:&[(3,"AC(0-14) ← AC(1-15), AC(15) ← E, E ← AC(0), SC ← 0")]},
    Pattern{name:"CIL",control:Control::Register,steps:&[(3,"AC ← SHL AC, AC(0) ← E, E ← AC(15), SC ← 0")]},
    Pattern{name:"CIL",control:Control::Register,steps:&[(3,"AC(1-15) ← AC(0-14), AC(0) ← E, E ← AC(15), SC ← 0")]},
    Pattern{name:"INC",control:Control::Register,steps:&[(3,"AC ← AC + 1, SC ← 0")]},
    Pattern{name:"SPA",control:Control::Register,steps:&[(3,"IF AC(15) = 0 THEN PC ← PC + 1, SC ← 0")]},
    Pattern{name:"SNA",control:Control::Register,steps:&[(3,"IF AC(15) = 1 THEN PC ← PC + 1, SC ← 0")]},
    Pattern{name:"SZA",control:Control::Register,steps:&[(3,"IF AC = 0 THEN PC ← PC + 1, SC ← 0")]},
    Pattern{name:"SZE",control:Control::Register,steps:&[(3,"IF E = 0 THEN PC ← PC + 1, SC ← 0")]},
    Pattern{name:"HLT",control:Control::Register,steps:&[(3,"S ← 0, SC ← 0")]},
    Pattern{name:"INP",control:Control::Io,steps:&[(3,"AC(0-7) ← INPR, FGI ← 0, SC ← 0")]},
    Pattern{name:"OUT",control:Control::Io,steps:&[(3,"OUTR ← AC(0-7), FGO ← 0, SC ← 0")]},
    Pattern{name:"SKI",control:Control::Io,steps:&[(3,"IF FGI = 1 THEN PC ← PC + 1, SC ← 0")]},
    Pattern{name:"SKO",control:Control::Io,steps:&[(3,"IF FGO = 1 THEN PC ← PC + 1, SC ← 0")]},
    Pattern{name:"ION",control:Control::Io,steps:&[(3,"IEN ← 1, SC ← 0")]},
    Pattern{name:"IOF",control:Control::Io,steps:&[(3,"IEN ← 0, SC ← 0")]},
];
// Share the assembler's fixed machine words, not another opcode-bit table.
// The transfer pattern remains mandatory: a bit label alone never translates.
fn control_matches(control:Control,pattern:&Pattern)->bool{
    if control==pattern.control{return true;}
    let bit=match (control,pattern.control){
        (Control::RegisterBit(bit),Control::Register)|(Control::IoBit(bit),Control::Io)=>bit,
        _=>return false,
    };
    crate::assembly::FIXED.iter().find(|(name,_)|*name==pattern.name)
        .is_some_and(|(_,word)|(*word&0x0fff)==(1u16<<bit))
}
// A diagnostic can advance over a verified prefix, but cannot infer an
// instruction from that prefix. This is consulted only after recognition fails.
fn execution_prefix_len<'a>(
    steps: impl Iterator<Item=&'a Step> + Clone,
    step_matches: impl Fn(&Step,&Pattern,u8,&str,bool)->bool,
)->usize{
    MEMORY.iter().filter(|pattern|pattern.steps.len()>1)
        .map(|pattern|steps.clone().zip(pattern.steps).enumerate()
            .take_while(|(i,(step,(time,body)))|
                step_matches(step,pattern,*time,body,*i+1==pattern.steps.len()))
            .count())
        .max().unwrap_or(0)
}
fn timed_fetch_step(step:&Step,index:usize,fetch:Control)->bool{
    matches!(fetch,Control::Bare|Control::NormalFetch)
        &&step.time==index as u8&&step.control==fetch&&match index{
            0=>matches(step,"AR ← PC"),
            1=>matches(step,"IR ← M[AR], PC ← PC + 1"),
            _=>matches(step,"D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)")
                ||matches(step,"Decode IR, AR ← IR(0-11), I ← IR(15)"),
        }
}

fn validate_timed_fetch(block:&[Step])->Result<(),Diagnostic>{
    // R′ is the normal-cycle guard, not an instruction. Point to a wrong
    // step when one is present; otherwise explain what must follow.
    let fetch=block[0].control;
    for (index,step) in block.iter().take(3).enumerate(){
        if !timed_fetch_step(step,index,fetch){
            return Err(step.diagnostic("RTL_FETCH","Incomplete or inconsistent fetch/decode sequence"));
        }
    }
    let missing=match block.len(){
        1=>("RTL_FETCH_MISSING_READ","Add the T1 instruction read after AR ← PC"),
        2=>("RTL_FETCH_MISSING_DECODE","Add the T2 decode after the instruction read"),
        3=>("RTL_FETCH_NO_EXECUTION","Fetch and decode are complete; add the instruction's execution steps"),
        _=>return Ok(()),
    };
    Err(block[block.len()-1].diagnostic(missing.0,missing.1))
}

fn timed_indirect_pointer(step:&Step,fetched:bool)->bool{
    step.time==3&&(
        (step.control==Control::Indirect&&matches(step,"AR ← M[AR]"))||
        (step.control==Control::Bare&&(matches(step,"IF I = 1 THEN AR ← M[AR]")||
            (fetched&&matches(step,"AR ← M[AR]")))))
}
fn timed_execution_suffix(block:&[Step])->Option<&[Step]>{
    let fetched=block.first()?.time<=2;
    let mut exec=block;
    if fetched{
        let control=block[0].control;
        if block.len()<4||!block.iter().take(3).enumerate()
            .all(|(i,step)|timed_fetch_step(step,i,control)){return None;}
        exec=&block[3..];
    }
    if exec.first().is_some_and(|step|timed_indirect_pointer(step,fetched)){exec=&exec[1..];}
    Some(exec)
}
fn is_truncated_memory_execution(exec:&[Step])->bool{
    let Some(first)=exec.first() else{return false;};
    let bare=first.control==Control::Bare;
    MEMORY.iter().any(|pattern|exec.len()<pattern.steps.len()
        &&exec.iter().zip(pattern.steps).all(|(step,(time,body))|step.time==*time
            &&(if bare{step.control==Control::Bare}else{control_matches(step.control,pattern)})
            &&matches(step,body)))
}
fn missing_add_carry(read:&Step,sum:&Step)->bool{
    matches(read,"DR ← M[AR]")&&same_transfers(sum,"AC ← AC + DR, SC ← 0",true)
}
fn missing_carry(step:&Step)->Diagnostic{
    step.diagnostic("RTL_MISSING_CARRY","ADD must also transfer carry-out to E: E ← Cout")
}
fn timed_missing_carry(exec:&[Step])->Option<Diagnostic>{
    let [read,sum]=exec else{return None;};
    // A missing reset must not hide a missing carry. Conversely, never
    // suggest an ADD repair for a different decoder, clock or extra effect.
    (read.time==4&&sum.time==5&&read.control==sum.control
        &&matches!(read.control,Control::Bare|Control::Memory(1))
        &&missing_add_carry(read,sum)).then(||missing_carry(sum))
}
fn indirect_needs_execution(step:&Step)->Diagnostic{
    step.diagnostic("RTL_INDIRECT_NO_EXECUTION","The indirect address is resolved; add the memory instruction's execution steps")
}

fn recognize(block:&[Step])->Result<TimedInstruction,Diagnostic>{
    let mut exec=block;let mut indirect=false;
    let fetched=block[0].time<=2;
    if fetched{
        validate_timed_fetch(block)?;
        exec=&block[3..];
    }
    // A qualified D7'I or explicit I=1 pointer step is sufficient evidence
    // even in an execution fragment. A bare unconditional pointer transfer
    // still requires the preceding complete canonical fetch/decode sequence.
    if exec.first().is_some_and(|step|timed_indirect_pointer(step,fetched)){
        indirect=true;exec=&exec[1..];
    }
    if exec.is_empty(){return Err(block[0].diagnostic("RTL_NO_INSTRUCTION","Fetch or pointer path contains no execution"));}
    for (patterns,memory) in [(MEMORY,true),(REG_IO,false)]{
        if indirect&&!memory{continue;}
        for pattern in patterns{
            if exec.len()!=pattern.steps.len(){continue;}
            // Do not mix qualified and bare execution steps: the decoder must be
            // consistent throughout a qualified instruction.
            let uniform=exec.iter().all(|s|s.control==Control::Bare)||exec.iter().all(|s|control_matches(s.control,pattern));
            if uniform&&exec.iter().zip(pattern.steps).all(|(s,(t,body))|s.time==*t&&matches(s,body)){
                return Ok(TimedInstruction{line:exec[0].line,mnemonic:pattern.name,memory,indirect,operand:None});
            }
        }
    }
    // Only diagnose a known exact transfer pattern; do not guess an opcode
    // from a partial or otherwise conflicting trace.
    for (patterns,memory) in [(MEMORY,true),(REG_IO,false)]{
        if indirect&&!memory{continue;}
        for pattern in patterns{
            if exec.len()!=pattern.steps.len()||!exec.iter().zip(pattern.steps).all(|(s,(_,body))|matches(s,body)){continue;}
            if let Some((s,_))=exec.iter().zip(pattern.steps).find(|(s,(t,_))|s.time!=*t){
                return Err(s.diagnostic("RTL_STEP_TIMING","Transfers match a known instruction but occur at the wrong timing step"));
            }
            if let Some(s)=exec.iter().find(|s|s.control!=Control::Bare&&!control_matches(s.control,pattern)){
                return Err(s.diagnostic("RTL_DECODER_MISMATCH","Decoder or instruction-bit qualifier contradicts the instruction's actual transfers"));
            }
            // The first execution group establishes the notation style.
            // Highlight the later group that actually changes it, not the
            // first valid group. Match timing and decoder errors above first.
            let bare = exec[0].control == Control::Bare;
            if let Some(s) = exec.iter().skip(1).find(|s| (s.control == Control::Bare) != bare) {
                return Err(s.diagnostic("RTL_CONTROL_MIXED","Use consistent decoder qualifiers throughout the instruction"));
            }
        }
    }
    if let Some(d)=timed_missing_carry(exec){return Err(d);}
    let bare=exec[0].control==Control::Bare;
    let matched=execution_prefix_len(exec.iter(),|step,pattern,time,body,_|{
        step.time==time&&(if bare{step.control==Control::Bare}else{control_matches(step.control,pattern)})
            &&matches(step,body)
    });
    let offending=exec.get(matched).unwrap_or(&exec[0]);
    Err(offending.diagnostic("RTL_TIMED_NO_EQUIVALENT","No complete supported instruction matches the timing, decoder and transfers"))
}
/// Accept strict timed blocks, optional canonical fetch/decode and indirect path,
/// plus decoder-qualified or bare execution fragments. An explicit indirect
/// pointer step may precede a memory execution fragment without fetch.
/// Every block must end in SC=0.
/// Plain timing traces emit X; explicit validated #@mano-word annotations may preserve operands. Untimed shorthand is separate.
pub fn translate_timed(source:&str)->Result<Vec<TimedInstruction>,Diagnostic>{
    if source.len()>1_048_576{return Err(error(1,"RTL_LIMIT","RTL input exceeds one MiB"));}
    super::reverse::reject_program_metadata(source)?;
    if super::reverse::has_address_metadata(source){return super::reverse::translate_addressed(source);}
    translate_timed_body(super::document_body(source))
        .map(|items|items.into_iter().map(|item|item.instruction).collect())
}
// A semicolon starts another explicitly labelled group, never an inferred
// clock or an implicit comment. Preserve the physical row and scalar offset.
fn timed_groups(body:&str)->impl Iterator<Item=(usize,super::SequentialPart<'_>)>{
    super::physical_rows(body).enumerate().flat_map(|(idx,raw)|
        super::sequential_parts(raw).map(move |part|(idx+1,part)))
}

// A word body can diagnose the start of a second block, even when both
// instructions share one physical row. Keep this location internal so the
// public TimedInstruction line continues to identify its first execution step.
pub(super) struct LocatedTimedInstruction {
    pub(super) instruction: TimedInstruction,
    pub(super) start: (usize,usize),
}
fn recognize_located(block:&[Step])->Result<LocatedTimedInstruction,Diagnostic>{
    let instruction=recognize(block)?;
    Ok(LocatedTimedInstruction{instruction,start:(block[0].line,block[0].column)})
}
// The caller has already checked the complete document and handled its BOM.
// Addressed instruction bodies are fragments, not individual documents.
pub(super) fn translate_timed_body(body:&str)->Result<Vec<LocatedTimedInstruction>,Diagnostic>{
    let mut instructions=Vec::new();let mut block:Vec<Step>=Vec::new();
    for (line,super::SequentialPart{text:raw,offset,separator_column}) in timed_groups(body){
        if raw.trim().is_empty(){
            return Err(diag(line,separator_column,"RTL_SYNTAX","Empty timed transfer group"));
        }
        let column=offset+raw.chars().take_while(|c|c.is_whitespace()).count()+1;
        let (head,body)=raw.split_once(':').ok_or_else(||diag(line,column,"RTL_TIMING","Timed input requires a label on each transfer group"))?;
        let (control,time)=prefix(head,line).map_err(|mut d|{d.column+=offset;d})?;
        let trimmed=body.trim_start();
        if trimmed.starts_with('='){
            let extra=body[..body.len()-trimmed.len()].chars().count();
            return Err(diag(line,offset+head.chars().count()+extra+2,
                "RTL_TIMING_SEPARATOR","Use only a colon after the timing label; remove this equals sign"));
        }
        let current=transfers(body,line).map_err(|mut d|{d.column+=offset+head.chars().count()+1;d})?;
        check_transfer_limit(current.len(), line, column)?;
        if let Some(last)=block.last_mut(){
            // A completed reset ends the instruction even if the next
            // instruction uses the same decoder and timing (e.g. CLA, INC).
            // A reset may be written first on a split physical timing line.
            // Only continue a reset-bearing block when it is not already a
            // complete instruction and the following line has the same label.
            // A completed instruction still starts a fresh block, including
            // consecutive register operations at T3.
            let same=last.time==time&&last.control==control;
            let ended=reset(last);
            if same&&!ended{
                append_transfers(last, current, line, column)?;continue;
            }
            if ended{
                match recognize_located(&block){
                    Ok(item)=>{instructions.push(item);block.clear();}
                    Err(_) if same=>{append_transfers(block.last_mut().expect("nonempty block"), current, line, column)?;continue;}
                    Err(d)=>return Err(d),
                }
            }else if time<=last.time{
                return Err(diag(line,column,"RTL_TIMING_ORDER","Timing must advance within an instruction; split same-time transfers must share the qualifier"));
            }
        }
        block.push(Step{time,control,line,column,transfers:current});
        if block.len()>16{return Err(diag(line,column,"RTL_TIMING","Too many distinct timing steps"));}
    }
    if let Some(last)=block.last(){
        if !reset(last){
            // A document ending within a recognizable fetch needs more than
            // an SC reset. Never suggest resetting the fetch/decode step.
            if last.time<=2&&timed_fetch_step(&block[0],0,block[0].control){
                validate_timed_fetch(&block)?;
            }
            let fetched=block.len()==4&&timed_fetch_step(&block[0],0,block[0].control);
            if (block.len()==1||fetched)&&timed_indirect_pointer(last,fetched){
                if fetched{validate_timed_fetch(&block)?;}
                return Err(indirect_needs_execution(last));
            }
            if let Some(exec)=timed_execution_suffix(&block){
                if let Some(d)=timed_missing_carry(exec){return Err(d);}
                if is_truncated_memory_execution(exec){
                    return Err(last.diagnostic("RTL_TIMED_MISSING_EXECUTION",
                        "Add the remaining memory execution steps before resetting SC"));
                }
            }
            return Err(last.diagnostic("RTL_INCOMPLETE","Instruction requires final SC reset"));
        }
        instructions.push(recognize_located(&block)?);
    }
    if instructions.is_empty(){return Err(error(1,"RTL_NO_INSTRUCTION","No timed instructions provided"));}
    Ok(instructions)
}

// Untimed microsteps use a physical line or semicolon-separated sequential group.
// Reuse the same semantic patterns; do not generate timing labels or infer a
// missing data transfer. Only the final sequence-counter reset may be omitted.
use super::{Instruction, Rule, Token, compiled_rules};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AssemblyLine {
    pub line: usize,
    pub assembly: String,
}
fn collect_untimed(source:&str)->Result<Vec<(Step,Vec<Token>)>,Diagnostic>{
    let mut rows=Vec::new();
    for (i,raw) in super::source_lines(source).enumerate(){
        let line=i+1;
        for tokens in super::sequential_groups(raw,line)?{
            let column=tokens[0].column; // sequential_groups only returns nonempty groups
            rows.push((Step{time:0,control:Control::Bare,line,column,transfers:transfers_from_tokens(&tokens,line)?},tokens));
        }
    }
    Ok(rows)
}
fn matches_untimed(step:&Step,expected:&str,final_step:bool)->bool{
    same_transfers(step, expected, final_step)
}
fn validate_untimed_fetch(rows:&[(Step,Vec<Token>)],i:usize)->Result<(),Diagnostic>{
    let first=&rows[i].0;
    let read=rows.get(i+1).map(|row|&row.0)
        .ok_or_else(||first.diagnostic("RTL_UNTIMED_FETCH_MISSING_READ","Add the instruction read after AR ← PC"))?;
    if !matches(read,"IR ← M[AR], PC ← PC + 1"){
        return Err(read.diagnostic("RTL_FETCH","Expected IR ← M[AR] and PC ← PC + 1 together"));
    }
    let decode=rows.get(i+2).map(|row|&row.0)
        .ok_or_else(||read.diagnostic("RTL_UNTIMED_FETCH_MISSING_DECODE","Add the decode step after the instruction read"))?;
    if !matches(decode,"D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)")
        && !matches(decode,"Decode IR, AR ← IR(0-11), I ← IR(15)"){
        return Err(decode.diagnostic("RTL_FETCH","Expected decode, AR ← IR(0-11) and I ← IR(15) together"));
    }
    Ok(())
}
fn compact(row:&(Step,Vec<Token>),rules:&[(&Rule,Vec<Token>)],symbols:Option<&std::collections::BTreeMap<String,u16>>)->Result<Instruction,Diagnostic>{
    super::recognize(&row.1,rules,row.0.line,symbols)
}
/// Untimed instruction-level RTL and complete execution microsteps may be
/// combined. A complete canonical fetch is optional. A bare pointer transfer
/// is accepted only following that fetch; conditional I=1 pointer transfer is
/// explicit enough without fetch. Missing final SC reset is allowed; missing
/// data transfers (including ADD carry-out) are not. Ambiguous matches fail.
pub fn translate_untimed(source:&str)->Result<Vec<AssemblyLine>,Diagnostic>{
    translate_untimed_impl(source,None)
}
pub fn translate_untimed_with_symbols(source:&str,program:&crate::assembly::Program)->Result<Vec<AssemblyLine>,Diagnostic>{
    translate_untimed_impl(source,Some(&program.symbols))
}
fn translate_untimed_impl(source:&str,symbols:Option<&std::collections::BTreeMap<String,u16>>)->Result<Vec<AssemblyLine>,Diagnostic>{
    if source.len()>1_048_576{return Err(error(1,"RTL_LIMIT","RTL input exceeds one MiB"));}
    super::reverse::reject_address_metadata(source)?;
    let rows=collect_untimed(source)?;
    if rows.is_empty(){return Err(error(1,"RTL_NO_INSTRUCTION","No untimed instructions provided"));}
    let rules=compiled_rules();
    let mut output=Vec::new();let mut i=0;
    while i<rows.len(){
        let mut exec=i;let mut indirect=false;
        let fetch=matches(&rows[i].0,"AR ← PC");
        if fetch{
            validate_untimed_fetch(&rows,i)?;
            exec+=3;
        }
        if exec<rows.len()&&(matches(&rows[exec].0,"IF I = 1 THEN AR ← M[AR]")
            ||(fetch&&matches(&rows[exec].0,"AR ← M[AR]"))){
            indirect=true;exec+=1;
        }
        if exec>=rows.len(){
            let last=&rows[exec-1].0;
            return Err(if indirect{indirect_needs_execution(last)}
                else{last.diagnostic("RTL_FETCH_NO_EXECUTION","Fetch and decode are complete; add the instruction's execution steps")});
        }
        let mut candidates:Vec<(usize,AssemblyLine)>=Vec::new();
        if !fetch&&!indirect{
            if let Ok(instruction)=compact(&rows[exec],rules,symbols){
                candidates.push((1,AssemblyLine{line:instruction.line,assembly:instruction.assembly()}));
            }
        }
        for (patterns,memory) in [(MEMORY,true),(REG_IO,false)]{
            if indirect&&!memory{continue;}
            for pattern in patterns{
                let count=pattern.steps.len();
                if exec+count>rows.len(){continue;}
                if pattern.steps.iter().enumerate().all(|(j,(_,expected))|
                    matches_untimed(&rows[exec+j].0,expected,j+1==count)){
                    let item=TimedInstruction{line:rows[exec].0.line,mnemonic:pattern.name,memory,indirect,operand:None};
                    let candidate=(count,AssemblyLine{line:item.line,assembly:item.assembly()});
                    if !candidates.contains(&candidate){candidates.push(candidate);}
                }
            }
        }
        match candidates.len(){
            1=>{let (count,item)=candidates.pop().unwrap();output.push(item);i=exec+count;}
            0=>{
                if !fetch&&!indirect {
                    if let Err(d)=compact(&rows[exec],rules,symbols){
                        if d.code!="RTL_UNSUPPORTED"{return Err(d);}
                    }
                }
                if exec+1<rows.len()&&missing_add_carry(&rows[exec].0,&rows[exec+1].0){
                    return Err(missing_carry(&rows[exec+1].0));
                }
                let matched=execution_prefix_len(rows[exec..].iter().map(|row|&row.0),
                    |step,_,_,body,final_step|matches_untimed(step,body,final_step));
                if matched>0&&exec+matched==rows.len(){
                    return Err(rows[exec+matched-1].0.diagnostic("RTL_UNTIMED_MISSING_EXECUTION",
                        "Add the remaining memory execution steps; untimed RTL does not require an SC reset"));
                }
                let offending=rows.get(exec+matched).unwrap_or(&rows[exec]);
                return Err(offending.0.diagnostic("RTL_UNTIMED_NO_EQUIVALENT","No complete instruction matches the untimed transfers"));
            }
            _=>return Err(rows[exec].0.diagnostic("RTL_AMBIGUOUS","Multiple instruction interpretations; use explicit timing or instruction shorthand")),
        }
    }
    Ok(output)
}

/// Auto selects a dialect for the entire document. It never silently removes
/// labels or retries a failed timed parse as untimed. Malformed T/D labels with
/// a colon remain timed errors; E:AC and memory slice colons are not labels.
pub fn translate_auto(source:&str)->Result<Vec<AssemblyLine>,Diagnostic>{
    translate_auto_impl(source,None)
}
/// Symbol resolution is explicit and applies only to compact operands;
/// timed microoperations still cannot recover an unspecified address.
pub fn translate_auto_with_symbols(source:&str,program:&crate::assembly::Program)->Result<Vec<AssemblyLine>,Diagnostic>{
    translate_auto_impl(source,Some(&program.symbols))
}
fn translate_auto_impl(source:&str,symbols:Option<&std::collections::BTreeMap<String,u16>>)->Result<Vec<AssemblyLine>,Diagnostic>{
    if source.len()>1_048_576{return Err(error(1,"RTL_LIMIT","RTL input exceeds one MiB"));}
    super::reverse::reject_program_metadata(source)?;
    // A physical row may start with shorthand or an assignment colon and
    // still contain a timing label in a later sequential group. Inspect
    // exactly the same comment-stripped groups used by the timed parser.
    let labelled=timed_groups(super::document_body(source)).any(|(_,part)|{
        let clean=part.text.trim();
        if let Some((head,body))=clean.split_once(':'){
            if head.contains(['←','⟵','⇐','⟸','≔','<','=']){return false;}
            let normalized=normalized_timing_head(head);
            if let Some(after)=normalized.strip_prefix("R'").or_else(||normalized.strip_prefix('R')){
                // Route normal and explicitly unsupported interrupt cycles
                // to the timed parser rather than interpreting their bodies as shorthand.
                return looks_like_clock_label(after);
            }
            // An initial I (possibly complemented) can precede a D term.
            // Keep malformed control labels in timed mode for diagnostics.
            let prefix=match normalized.strip_prefix('I'){
                Some(after)=>{
                    let after=after.strip_prefix('\'').unwrap_or(after);
                    if !after.starts_with('D'){return false;}
                    after
                }
                None=>normalized.as_str(),
            };
            if looks_like_clock_label(prefix){return true;}
            let decoder=matches!(prefix.as_bytes(),[b'D', second, ..] if second.is_ascii_digit());
            // A decoder vector can be assigned with :=. A qualified clock
            // before := instead belongs to timed mode and needs a diagnostic.
            decoder&&(!body.starts_with('=')||
                prefix.find('T').is_some_and(|at|looks_like_clock_label(&prefix[at..])))
        }else{false}
    });
    if labelled||super::reverse::has_address_metadata(source){
        translate_timed(source).map(|items|items.into_iter().map(|i|AssemblyLine{line:i.line,assembly:i.assembly()}).collect())
    }else{translate_untimed_impl(source,symbols)}
}


// Shared canonical instruction definitions, not another opcode table.
pub(super) fn canonical_microsteps(name:&str,indirect:bool,fetch:bool,timed:bool)->Option<Vec<String>>{
    let pattern=MEMORY.iter().chain(REG_IO).find(|p|p.name==name)?;
    if indirect&&!matches!(pattern.control,Control::Memory(_)){return None;}
    let mut rows=Vec::new();
    let mut emit=|prefix:&str,body:&str|rows.push(if timed{format!("{prefix}: {body}")}else{body.to_owned()});
    if fetch{
        emit("T0","AR ← PC");
        emit("T1","IR ← M[AR], PC ← PC + 1");
        emit("T2","D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)");
    }
    if indirect{
        if timed{emit("D7' I T3","AR ← M[AR]");}
        else{emit("","IF I = 1 THEN AR ← M[AR]");}
    }
    let control=match pattern.control{Control::Memory(d)=>format!("D{d}"),Control::Register=>"D7 I' ".into(),Control::Io=>"D7 I ".into(),_=>return None};
    for (time,body) in pattern.steps{emit(&format!("{control}T{time}"),body);}
    Some(rows)
}
