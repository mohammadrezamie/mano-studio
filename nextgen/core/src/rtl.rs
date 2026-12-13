//! Initial instruction-level Mano RTL recognizer.
//! Deliberately separate from the future timed microoperation parser.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Instruction {
    pub line: usize,
    pub mnemonic: &'static str,
    pub operand: Option<u16>,
    pub indirect: bool,
}
impl Instruction {
    pub fn assembly(&self) -> String {
        match self.operand {
            Some(address) => format!("{} {}{:03X}", self.mnemonic, if self.indirect {"I "} else {""}, address),
            None => self.mnemonic.into(),
        }
    }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Diagnostic {
    pub line: usize,
    pub column: usize,
    pub code: &'static str,
    pub message: &'static str,
}
fn diag(line:usize,column:usize,code:&'static str,message:&'static str)->Diagnostic{
    Diagnostic{line,column,code,message}
}
fn misplaced_bom(line:usize,column:usize)->Diagnostic{
    diag(line,column,"RTL_BOM","Remove this byte-order marker (BOM). Only one is allowed at the start of the document.")
}
#[derive(Clone,Debug)]
struct Token { text:String, column:usize }

// Normalize decimal characters only in explicitly scoped syntax.
fn localized_decimal_digit(c:char)->char{
 match c{
  '\u{0660}'..='\u{0669}'=>(b'0'+(c as u32-0x0660) as u8) as char,
  '\u{06f0}'..='\u{06f9}'=>(b'0'+(c as u32-0x06f0) as u8) as char,
  _=>c,
 }
}

fn single_assignment_arrow(c:char)->bool{
    matches!(c,'\u{2190}'|'\u{27f5}'|'\u{21d0}'|'\u{27f8}'|'\u{2254}')
}
fn double_assignment_arrow(first:char,second:Option<char>)->bool{
    matches!((first,second),('<',Some('-'|'='))|(':',Some('=')))
}

// Recognize only the complete decoder destination, not a series of
// unrelated assignments. Keep offsets into the original characters.
fn decoder_vector(chars:&[char])->Option<(usize,usize,usize)>{
    let starts_decoder=|index:usize,expected:u32|match chars.get(index..){
        Some(['D'|'d',digit,..])=> {
            localized_decimal_digit(*digit) as u32==u32::from(b'0')+expected
                || *digit as u32=='₀' as u32+expected
        }
        _=>false,
    };
    let comma_at=|index:usize|matches!(chars.get(index),Some(','|'،'));
    if !starts_decoder(0,0){return None;}
    let skip_space=|mut i:usize|{
        while chars.get(i).is_some_and(|c|c.is_whitespace()){i+=1;}
        i
    };
    let mut at=skip_space(2);
    let comma=comma_at(at);
    let separator=at;
    if comma{at=skip_space(at+1);}
    let (separator,right)=if comma&&starts_decoder(at,1){
        // The unabbreviated vector has exactly eight ordered destinations;
        // every comma between them belongs to this single transfer.
        for expected in 1..=7 {
            if !starts_decoder(at,expected){return None;}
            if expected==7{break;}
            at=skip_space(at+2);
            if !comma_at(at){return None;}
            at=skip_space(at+1);
        }
        (separator,at)
    }else{
        let abbreviation=at;
        at=match chars.get(at..)?{
            ['.', '.', '.', ..]=>at+3,
            ['…', ..]=>at+1,
            ['-'|'−'|'–', ..] if !comma=>at+1,
            _=>return None,
        };
        at=skip_space(at);
        if comma{
            if !comma_at(at){return None;}
            at=skip_space(at+1);
        }
        if !starts_decoder(at,7){return None;}
        (abbreviation,at)
    };
    let end=right+2;
    let arrow=skip_space(end);
    let c=*chars.get(arrow)?;
    if c!='='&&!single_assignment_arrow(c)&&!double_assignment_arrow(c,chars.get(arrow+1).copied()){
        return None;
    }
    Some((separator,right,end))
}

fn supported_bit_index(register:&str,index:&str)->bool{
    matches!((register,index),("AC","0"|"15")|("IR","15"))
}

fn ordered_bit_range<'a>(register:&str,first:&'a str,last:&'a str)->Option<(&'a str,&'a str)>{
    let allowed=|lo:&str,hi:&str|matches!((register,lo,hi),
        ("AC","0","7"|"14")|("AC","1","15")|("IR","0","11")|("IR","12","14"));
    if allowed(first,last){Some((first,last))}
    else if allowed(last,first){Some((last,first))}
    else{None}
}

// Normalize a complete, supported AC/IR selector only. Never change a
// surrounding numeral, address, identifier, or the physical source column.
fn localized_register_selector(register:&str,chars:&[char])->Option<(String,usize)>{
    if !matches!(register,"AC"|"IR"){return None;}
    let close=match chars.first()?{'('=>')','['=>']',_=>return None};
    let skip_space=|at:&mut usize|{
        while chars.get(*at).is_some_and(|c|c.is_whitespace()){*at+=1;}
    };
    let number=|at:&mut usize,localized:&mut bool|->Option<String>{
        skip_space(at);
        let mut value=String::new();
        while let Some(&c)=chars.get(*at){
            let digit=match c{
                '₀'..='₉'=>(b'0'+(c as u32-'₀' as u32) as u8) as char,
                _=>localized_decimal_digit(c),
            };
            if !digit.is_ascii_digit(){break;}
            if value.len()==2{return None;}
            *localized|=c!=digit;
            value.push(digit);
            *at+=1;
        }
        (!value.is_empty()).then_some(value)
    };
    let mut at=1;
    let mut localized=false;
    let first=number(&mut at,&mut localized)?;
    skip_space(&mut at);
    let canonical=if matches!(chars.get(at),Some('-'|'−'|'–'|':')){
        at+=1;
        let last=number(&mut at,&mut localized)?;
        skip_space(&mut at);
        let (lo,hi)=ordered_bit_range(register,&first,&last)?;
        format!("{register}({lo}-{hi})")
    }else if supported_bit_index(register,&first){
        format!("{register}({first})")
    }else{return None;};
    (localized&&chars.get(at)==Some(&close)).then_some((canonical,at+1))
}

// Preserve token boundaries: "A C" is not "AC". Columns count Unicode scalar values.
fn lex(line:&str,number:usize,template:bool)->Result<Vec<Token>,Diagnostic>{
    let chars:Vec<char>=line.chars().collect();
    let mut result:Vec<Token>=Vec::new();let mut i=0;
    while i<chars.len(){
        let c=chars[i];let col=i+1;
        if c.is_whitespace(){i+=1;continue;}
        if c=='#'||(c=='/'&&chars.get(i+1)==Some(&'/')){break;}
        if matches!(c,'('|'['){
            if let Some(register)=result.last_mut(){
                if let Some((selector,length))=localized_register_selector(&register.text,&chars[i..]){
                    register.text=selector;
                    i+=length;
                    continue;
                }
            }
        }
        if matches!(c,'D'|'d')&&result.last().map_or(true,|t|t.text==","){
            if let Some((separator,right,end))=decoder_vector(&chars[i..]){
                result.extend([("D0",col),("-",col+separator),("D7",col+right)]
                    .map(|(text,column)|Token{text:text.into(),column}));
                i+=end;
                continue;
            }
        }
        // A named radix already fixes the interpretation. Only its single
        // operand token may use Persian or Arabic-Indic decimal digits.
        let radix_digits=matches!(result.as_slice(),[..,base,open]
            if open.text=="("&&matches!(base.text.as_str(),"HEX"|"DEC"|"BIN"|"OCT"));
        let word_char=|ch:char|ch.is_ascii_alphanumeric()||ch=='_'
            ||(radix_digits&&localized_decimal_digit(ch).is_ascii_digit());
        let text=if word_char(c){
            let start=i;i+=1;
            while i<chars.len()&&word_char(chars[i]){i+=1;}
            let mut word:String=if radix_digits{
                chars[start..i].iter().copied().map(localized_decimal_digit).collect()
            }else{chars[start..i].iter().collect()};
            word.make_ascii_uppercase();
            if word=="AND" {"&".into()} else {word}
        }else if double_assignment_arrow(c,chars.get(i+1).copied()){
            i+=2;"←".into()
        }else{
            i+=1;
            match c{
                arrow if single_assignment_arrow(arrow)=>"←".into(),'∧'|'&'=>"&".into(),'−'|'–'=>"-".into(),'′'|'’'|'\''=>"'".into(),'¬'|'~'=>"~".into(),
                '،'|','=>",".into(),
                '='|'+'|'-'|'('|')'|'['|']'|':'=>c.to_string(),
                '@' if template=>"@".into(),
                '\u{feff}'=>return Err(misplaced_bom(number,col)),
                digit if localized_decimal_digit(digit)!=digit=>return Err(diag(
                    number,col,"RTL_LOCALIZED_DIGIT",
                    "Use ASCII digits here. In an explicit address radix, such as HEX(۱۰۰), localized digits are allowed.",
                )),
                _=>return Err(diag(number,col,"RTL_SYNTAX","Unrecognized token in instruction-level RTL")),
            }
        };
        result.push(Token{text,column:col});
    }
    Ok(result)
}
// Normalize known equivalent notations, not arbitrary expressions.
// Memory parentheses are distinguished from register slices and function calls.
fn canonicalize(mut tokens:Vec<Token>)->Vec<Token>{
    let mut stack=Vec::new();
    for i in 0..tokens.len(){
        match tokens[i].text.as_str(){
            "("|"["=>{
                let memory=tokens[i].text=="("&&i>0&&tokens[i-1].text=="M";
                let opening=tokens[i].text.clone();
                stack.push((i,opening,memory));
            }
            ")"|"]"=>{
                let closing=tokens[i].text.clone();
                if let Some((index,opening,memory))=stack.pop(){
                    if !matches!((opening.as_str(),closing.as_str()),("(",")")|("[","]")){stack.clear();}
                    else if memory{tokens[index].text="[".into();tokens[i].text="]".into();}
                }
            }
            _=>{}
        }
    }
    let mut out=Vec::new();let mut i=0;
    while i<tokens.len(){
        // Only a whole AC or E can complement itself. Rewrite one exact
        // standalone transfer to the existing prefix-complement template.
        // Leave slices, nested groups, and extra operands for strict matching.
        if (i==0 || tokens[i-1].text==",") && matches!(tokens[i].text.as_str(),"AC"|"E")
            && tokens.get(i+1).is_some_and(|a|matches!(a.text.as_str(),"←"|"="))
        {
            let register=&tokens[i].text;
            let at_boundary=|end:usize|tokens.get(end).map_or(true,|t|t.text==",");
            let operand=match &tokens[i+2..]{
                [op,open,value,close,..] if matches!(op.text.as_str(),"~"|"NOT")&&open.text=="("
                    && value.text.as_str()==register.as_str()&&close.text==")"&&at_boundary(i+6)=>Some((op,value,6)),
                [op,value,..] if op.text=="NOT"&& value.text.as_str()==register.as_str()&&at_boundary(i+4)=>Some((op,value,4)),
                _=>None,
            };
            if let Some((op,value,len))=operand{
                out.extend([tokens[i].clone(),tokens[i+1].clone(),Token{text:"~".into(),column:op.column},value.clone()]);
                i+=len;
                continue;
            }
        }
        // Treat an explicit address wrapper as one literal token. Emit it
        // directly rather than shifting the remaining input for every match.
        // Bare 0B10 still means hexadecimal; only operands interpret wrappers.
        if let [base, open, digits, close, ..] = &tokens[i..] {
            if matches!(base.text.as_str(), "HEX" | "DEC" | "BIN" | "OCT")
                && open.text == "(" && close.text == ")"
                && !digits.text.is_empty()
                && digits.text.bytes().all(|c|c.is_ascii_alphanumeric()||c==b'_')
            {
                out.push(Token {
                    text: format!("{}({})", base.text, digits.text),
                    column: base.column,
                });
                i += 4;
                continue;
            }
        }
        if matches!(tokens[i].text.as_str(),"AC"|"IR"){
            let register=tokens[i].text.as_str();
            let tail=&tokens[i+1..];
            let pair=|open:&str,close:&str|matches!((open,close),("(",")")|("[","]"));
            if tail.len()>=3&&pair(&tail[0].text,&tail[2].text)&&
                supported_bit_index(register,&tail[1].text){
                out.push(Token{text:format!("{}({})",register,tail[1].text),column:tokens[i].column});i+=4;continue;
            }
            if tail.len()>=5&&pair(&tail[0].text,&tail[4].text)&&matches!(tail[2].text.as_str(),"-"|":"){
                let (a,b)=(&tail[1].text,&tail[3].text);
                let bounds=ordered_bit_range(register,a,b);
                if let Some((lo,hi))=bounds{
                    out.push(Token{text:format!("{register}({lo}-{hi})"),column:tokens[i].column});i+=6;continue;
                }
            }
        }
        out.push(tokens[i].clone());i+=1;
    }
    let mut tokens=normalize_conditional_actions(unwrap_conditions(out));
    // Equality is symmetric, but only admit literal-first versions of the
    // existing single-register predicates. The opcode, transfer, clock and
    // decoder still have to match the complete reference pattern.
    let mut i=0;
    while i+5<=tokens.len(){
        if let [head,literal,comparison,state,then]=&mut tokens[i..i+5]{
            if head.text=="IF"&&comparison.text=="="&&then.text=="THEN"&&
                matches!((literal.text.as_str(),state.text.as_str()),
                    ("0","AC"|"AC(15)"|"E"|"DR")|("1","AC(15)"|"FGI"|"FGO"|"I")){
                // Keep source-column slots tied to their original offsets.
                std::mem::swap(&mut literal.text,&mut state.text);
                i+=5;
                continue;
            }
        }
        i+=1;
    }
    tokens
}

// In strict RTL, a single pair around the entire AC value is notation only.
// Keep the original token columns and require the unwrapped transfer to match
// an existing instruction. This never changes the guided expression grammar.
fn unwrap_accumulator_value(mut tokens:Vec<Token>)->Vec<Token>{
    let mut at=0;
    let mut remove=Vec::new();
    for transfer in tokens.split(|token|token.text==","){
        if let [dst,arrow,open,value @ ..,close] = transfer{
            if dst.text=="AC"&&matches!(arrow.text.as_str(),"←"|"=")
                &&open.text=="("&&close.text==")"&&!value.is_empty()
                &&validate_delimiters(value,1).is_ok(){
                remove.extend([at+2,at+transfer.len()-1]);
            }
        }
        at+=transfer.len()+1;
    }
    let mut remove=remove.into_iter().peekable();
    let mut at=0;
    tokens.retain(|_|{
        let keep=remove.peek()!=Some(&at);
        if !keep{remove.next();}
        at+=1;
        keep
    });
    tokens
}

// Allow one pair around an exact conditional PC increment or the canonical
// indirect pointer read. Preserve every other action and grouping so strict
// templates still prove the clock, condition and execution sequence.
fn normalize_conditional_actions(mut tokens:Vec<Token>)->Vec<Token>{
    let mut remove=vec![false;tokens.len()];
    let mut start=0;
    for i in 0..tokens.len(){
        if tokens[i].text==","{start=i+1;continue;}
        if tokens[i].text!="THEN"||tokens[start].text!="IF"{continue;}
        let grouped=tokens.get(i+1).is_some_and(|t|t.text=="(");
        let action=i+1+usize::from(grouped);
        if grouped&&matches!(tokens.get(start+1..i),
            Some([lhs,eq,rhs]) if eq.text=="="&&matches!((lhs.text.as_str(),rhs.text.as_str()),("I","1")|("1","I")))
            &&matches!(tokens.get(action..action+7),
                Some([dst,arrow,m,open,src,close,end]) if dst.text=="AR"&&matches!(arrow.text.as_str(),"←"|"=")
                    &&m.text=="M"&&open.text=="["&&src.text=="AR"&&close.text=="]"&&end.text==")")
            &&tokens.get(action+7).map_or(true,|t|t.text==","){
            remove[i+1]=true;
            remove[action+6]=true;
            continue;
        }
        let end=action+5;
        let boundary=end+usize::from(grouped);
        let Some([pc,arrow,lhs,plus,rhs])=tokens.get(action..end) else{continue;};
        if pc.text!="PC"||!matches!(arrow.text.as_str(),"←"|"=")||plus.text!="+"
            ||(grouped&&!tokens.get(end).is_some_and(|t|t.text==")"))
            ||!tokens.get(boundary).map_or(true,|t|t.text==","){continue;}
        match (lhs.text.as_str(),rhs.text.as_str()){
            ("PC","1")=>{},
            ("1","PC")=>{
                let (left,right)=tokens.split_at_mut(action+4);
                std::mem::swap(&mut left[action+2].text,&mut right[0].text);
            },
            _=>continue,
        }
        if grouped{remove[i+1]=true;remove[end]=true;}
    }
    let mut at=0;
    tokens.retain(|_|{let keep=!remove[at];at+=1;keep});
    tokens
}

// Remove one balanced pair per IF condition, without rewriting nested
// expressions or moving tokens across a parallel-transfer comma.
fn unwrap_conditions(mut tokens:Vec<Token>)->Vec<Token>{
    if !tokens.windows(2).any(|p|p[0].text=="IF"&&p[1].text=="("){
        return tokens;
    }
    let mut matched=vec![None;tokens.len()];
    let mut open=Vec::new();
    for (i,t) in tokens.iter().enumerate(){
        match t.text.as_str(){
            "("=>open.push(i),
            ")"=>if let Some(start)=open.pop(){matched[start]=Some(i);},
            ","=>open.clear(),
            _=>{},
        }
    }
    // Preserve the existing left-to-right normalization. A removed closer
    // certifies that its next surviving token is THEN, so an adjacent inner
    // condition need not scan through all of its enclosing parentheses.
    let mut remove=vec![false;tokens.len()];
    for (i,pair) in tokens.windows(2).enumerate(){
        if pair[0].text!="IF"||pair[1].text!="("{continue;}
        let Some(end)=matched[i+1] else{continue};
        if end>i+2&&tokens.get(end+1).is_some_and(|next|
            next.text=="THEN"||(next.text==")"&&remove[end+1])){
            remove[i+1]=true;
            remove[end]=true;
        }
    }
    let mut at=0;
    tokens.retain(|_|{let keep=!remove[at];at+=1;keep});
    tokens
}
#[derive(Clone,Copy)]
struct Rule { pattern:&'static str, mnemonic:&'static str, indirect:bool }
const RULES:&[Rule]=&[
    Rule{pattern:"AC ← AC & M[@]",mnemonic:"AND",indirect:false},
    Rule{pattern:"AC ← M[@] & AC",mnemonic:"AND",indirect:false},
    Rule{pattern:"AC ← AC + M[@]",mnemonic:"ADD",indirect:false},
    Rule{pattern:"AC ← M[@] + AC",mnemonic:"ADD",indirect:false},
    Rule{pattern:"AC ← M[@]",mnemonic:"LDA",indirect:false},
    Rule{pattern:"M[@] ← AC",mnemonic:"STA",indirect:false},
    Rule{pattern:"PC ← @",mnemonic:"BUN",indirect:false},
    Rule{pattern:"M[@] ← PC, PC ← @ + 1",mnemonic:"BSA",indirect:false},
    Rule{pattern:"M[@] ← M[@] + 1, IF M[@] = 0 THEN PC ← PC + 1",mnemonic:"ISZ",indirect:false},
    Rule{pattern:"M[@] ← M[@] + 1, IF 0 = M[@] THEN PC ← PC + 1",mnemonic:"ISZ",indirect:false},
    Rule{pattern:"AC ← AC & M[M[@]]",mnemonic:"AND",indirect:true},
    Rule{pattern:"AC ← M[M[@]] & AC",mnemonic:"AND",indirect:true},
    Rule{pattern:"AC ← AC + M[M[@]]",mnemonic:"ADD",indirect:true},
    Rule{pattern:"AC ← M[M[@]] + AC",mnemonic:"ADD",indirect:true},
    Rule{pattern:"AC ← M[M[@]]",mnemonic:"LDA",indirect:true},
    Rule{pattern:"M[M[@]] ← AC",mnemonic:"STA",indirect:true},
    Rule{pattern:"PC ← M[@]",mnemonic:"BUN",indirect:true},
    Rule{pattern:"M[M[@]] ← PC, PC ← M[@] + 1",mnemonic:"BSA",indirect:true},
    Rule{pattern:"M[M[@]] ← M[M[@]] + 1, IF M[M[@]] = 0 THEN PC ← PC + 1",mnemonic:"ISZ",indirect:true},
    Rule{pattern:"M[M[@]] ← M[M[@]] + 1, IF 0 = M[M[@]] THEN PC ← PC + 1",mnemonic:"ISZ",indirect:true},
    Rule{pattern:"AC ← 0",mnemonic:"CLA",indirect:false},
    Rule{pattern:"E ← 0",mnemonic:"CLE",indirect:false},
    Rule{pattern:"AC ← AC'",mnemonic:"CMA",indirect:false},
    Rule{pattern:"AC ← ~AC",mnemonic:"CMA",indirect:false},
    Rule{pattern:"E ← E'",mnemonic:"CME",indirect:false},
    Rule{pattern:"E ← ~E",mnemonic:"CME",indirect:false},
    Rule{pattern:"E:AC ← CIR(E:AC)",mnemonic:"CIR",indirect:false},
    Rule{pattern:"E:AC ← CIL(E:AC)",mnemonic:"CIL",indirect:false},
    Rule{pattern:"AC ← AC + 1",mnemonic:"INC",indirect:false},
    Rule{pattern:"IF AC(15) = 0 THEN PC ← PC + 1",mnemonic:"SPA",indirect:false},
    Rule{pattern:"IF AC(15) = 1 THEN PC ← PC + 1",mnemonic:"SNA",indirect:false},
    Rule{pattern:"IF AC = 0 THEN PC ← PC + 1",mnemonic:"SZA",indirect:false},
    Rule{pattern:"IF E = 0 THEN PC ← PC + 1",mnemonic:"SZE",indirect:false},
    Rule{pattern:"S ← 0",mnemonic:"HLT",indirect:false},
    Rule{pattern:"AC(0-7) ← INPR, FGI ← 0",mnemonic:"INP",indirect:false},
    Rule{pattern:"OUTR ← AC(0-7), FGO ← 0",mnemonic:"OUT",indirect:false},
    Rule{pattern:"IF FGI = 1 THEN PC ← PC + 1",mnemonic:"SKI",indirect:false},
    Rule{pattern:"IF FGO = 1 THEN PC ← PC + 1",mnemonic:"SKO",indirect:false},
    Rule{pattern:"IEN ← 1",mnemonic:"ION",indirect:false},
    Rule{pattern:"IEN ← 0",mnemonic:"IOF",indirect:false},
    // Equivalent ordering of complete parallel templates. Keep the primary
    // patterns above for deterministic Assembly-to-RTL output.
    Rule{pattern:"PC ← @ + 1, M[@] ← PC",mnemonic:"BSA",indirect:false},
    Rule{pattern:"PC ← M[@] + 1, M[M[@]] ← PC",mnemonic:"BSA",indirect:true},
    Rule{pattern:"FGI ← 0, AC(0-7) ← INPR",mnemonic:"INP",indirect:false},
    Rule{pattern:"FGO ← 0, OUTR ← AC(0-7)",mnemonic:"OUT",indirect:false},
    Rule{pattern:"AC ← 1 + AC",mnemonic:"INC",indirect:false},
    // A unit increment may put 1 first. ISZ still tests the new value
    // of the very same memory operand after incrementing it.
    Rule{pattern:"M[@] ← PC, PC ← 1 + @",mnemonic:"BSA",indirect:false},
    Rule{pattern:"PC ← 1 + @, M[@] ← PC",mnemonic:"BSA",indirect:false},
    Rule{pattern:"M[M[@]] ← PC, PC ← 1 + M[@]",mnemonic:"BSA",indirect:true},
    Rule{pattern:"PC ← 1 + M[@], M[M[@]] ← PC",mnemonic:"BSA",indirect:true},
    Rule{pattern:"M[@] ← 1 + M[@], IF M[@] = 0 THEN PC ← PC + 1",mnemonic:"ISZ",indirect:false},
    Rule{pattern:"M[@] ← 1 + M[@], IF 0 = M[@] THEN PC ← PC + 1",mnemonic:"ISZ",indirect:false},
    Rule{pattern:"M[M[@]] ← 1 + M[M[@]], IF M[M[@]] = 0 THEN PC ← PC + 1",mnemonic:"ISZ",indirect:true},
    Rule{pattern:"M[M[@]] ← 1 + M[M[@]], IF 0 = M[M[@]] THEN PC ← PC + 1",mnemonic:"ISZ",indirect:true},
];
// Compile immutable templates once per process; all callers share read-only tokens.
fn compiled_rules()->&'static [(&'static Rule,Vec<Token>)]{
    static COMPILED:std::sync::OnceLock<Vec<(&'static Rule,Vec<Token>)>>=std::sync::OnceLock::new();
    COMPILED.get_or_init(||RULES.iter().map(|r|(r,canonicalize(lex(r.pattern,1,true).expect("valid static rule")))).collect())
}
fn address(token:&Token,number:usize,symbols:Option<&std::collections::BTreeMap<String,u16>>)->Result<u16,Diagnostic>{
    let original=&token.text;
    // Explicit wrappers bypass symbol resolution, but never width validation.
    if let Some((name,rest))=original.split_once('('){
        let radix=match name{"HEX"=>16,"DEC"=>10,"BIN"=>2,"OCT"=>8,_=>0};
        if radix!=0{
            let digits=rest.strip_suffix(')').unwrap_or("");
            if digits.is_empty()||!digits.bytes().all(|c|(c as char).is_digit(radix)){
                return Err(diag(number,token.column,"RTL_ADDRESS","Invalid digits for the explicit address radix"));
            }
            return u16::from_str_radix(digits,radix).ok().filter(|n|*n<=0xfff)
                .ok_or_else(||diag(number,token.column,"ADDRESS_RANGE","Effective address exceeds 12 bits"));
        }
    }
    let s=original.strip_prefix("0X").unwrap_or(original);
    // Register names can also look hexadecimal; never guess in this initial dialect.
    if matches!(original.as_str(),"AC"|"DR"|"AR"|"PC"|"IR"|"TR"|"E"|"I"|"S"){
        return Err(diag(number,token.column,"RTL_ADDRESS","Ambiguous register-like address; use a zero-padded hexadecimal literal"));
    }
    if symbols.is_some()&&matches!(original.as_str(),"X"|"INPR"|"OUTR"|"FGI"|"FGO"|"IEN"|"SC"|"R"|"D0"|"D1"|"D2"|"D3"|"D4"|"D5"|"D6"|"D7"){
        return Err(diag(number,token.column,"RTL_ADDRESS","Reserved RTL name cannot denote a declared address; use an explicit numeric address"));
    }
    if !original.starts_with("0X"){
        if let Some(table)=symbols{
            if let Some(&value)=table.get(original){
                return if value<=0xFFF{Ok(value)}else{Err(diag(number,token.column,"ADDRESS_RANGE","Symbol address exceeds 12 bits"))};
            }
            if original.as_bytes().first().is_some_and(|c|c.is_ascii_uppercase())&&!original.bytes().all(|c|c.is_ascii_hexdigit()){
                return Err(diag(number,token.column,"RTL_UNDEFINED_SYMBOL","Unknown address symbol; define it in the explicit symbol table"));
            }
        }
    }
    if !s.bytes().all(|c|c.is_ascii_hexdigit())||s.is_empty(){
        return Err(diag(number,token.column,"RTL_ADDRESS","Expected a hexadecimal effective address"));
    }
    u16::from_str_radix(s,16).ok().filter(|n|*n<=0xFFF)
        .ok_or_else(||diag(number,token.column,"ADDRESS_RANGE","Effective address exceeds 12 bits"))
}
fn validate_delimiters(tokens:&[Token],line:usize)->Result<(),Diagnostic>{
    let mut stack:Vec<(&str,usize)>=Vec::new();
    for token in tokens{
        match token.text.as_str(){
            "("|"["=>stack.push((token.text.as_str(),token.column)),
            ")"|"]"=>{
                let Some((opening,_))=stack.pop() else{
                    return Err(diag(line,token.column,"RTL_SYNTAX","Unmatched closing delimiter"));
                };
                if !matches!((opening,token.text.as_str()),("(",")")|("[","]")){
                    return Err(diag(line,token.column,"RTL_SYNTAX","Mismatched closing delimiter"));
                }
            }
            _=>{}
        }
    }
    if let Some((_,column))=stack.last(){
        return Err(diag(line,*column,"RTL_SYNTAX","Unclosed opening delimiter"));
    }
    Ok(())
}
fn recognize(tokens:&[Token],compiled:&[(&Rule,Vec<Token>)],line:usize,symbols:Option<&std::collections::BTreeMap<String,u16>>)->Result<Instruction,Diagnostic>{
    let mut address_fault=None;
    for (rule,pattern) in compiled{
        if pattern.len()!=tokens.len(){continue;}
        // Match every fixed token before interpreting any operand.
        if !pattern.iter().zip(tokens).all(|(a,b)|a.text=="@"||a.text==b.text||(a.text=="←"&&b.text=="=")){continue;}
        let mut operand=None;let mut failed=false;
        for (a,b) in pattern.iter().zip(tokens){
            if a.text!="@"{continue;}
            match address(b,line,symbols){
                Ok(n) if operand.is_none()||operand==Some(n)=>operand=Some(n),
                Ok(_)=>{address_fault=Some(diag(line,b.column,"RTL_ADDRESS_MISMATCH","Repeated effective addresses must agree"));failed=true;break;}
                Err(e)=>{address_fault=Some(e);failed=true;break;}
            }
        }
        if !failed{return Ok(Instruction{line,mnemonic:rule.mnemonic,operand,indirect:rule.indirect});}
    }
    Err(address_fault.unwrap_or_else(||diag(line,tokens.first().map_or(1,|t|t.column),"RTL_UNSUPPORTED","This group does not match a complete supported RTL instruction in the selected notation")))
}
// Semicolon separates sequential groups, never simultaneous transfers.
// Strip comments before splitting, preserve physical line and Unicode columns.
// Split physical rows before finding comments or recognizing a dialect. CRLF
// consumes one boundary; a lone CR is also a boundary, not inline whitespace.
fn document_body(source:&str)->&str{
    source.strip_prefix('\u{feff}').unwrap_or(source)
}
fn physical_rows(source:&str)->impl Iterator<Item=&str>{
    source.split_terminator('\n')
        .flat_map(|line|line.strip_suffix('\r').unwrap_or(line).split('\r'))
}
fn source_lines(source:&str)->impl Iterator<Item=&str>{
    physical_rows(document_body(source))
}

// Both spellings take one Unicode scalar column and have sequential semantics.
fn sequential_separator(symbol:char)->bool{matches!(symbol,';'|'؛')}

struct SequentialPart<'a>{
    text:&'a str,
    offset:usize,
    separator_column:usize,
}

fn sequential_parts(raw:&str)->impl Iterator<Item=SequentialPart<'_>>{
    let visible=raw.split('#').next().unwrap_or("").split("//").next().unwrap_or("");
    let blank=visible.trim().is_empty();
    let mut parts=visible.split(sequential_separator).peekable();
    let mut offset=0;
    std::iter::from_fn(move || {
        if blank{return None;}
        let text=parts.next()?;
        let end=offset+text.chars().count();
        // An empty leading or middle group ends at the unexpected separator.
        // An empty final group is caused by the preceding trailing separator.
        let separator_column=if parts.peek().is_some(){end+1}else{offset.max(1)};
        let part=SequentialPart{text,offset,separator_column};
        offset=end+1;
        Some(part)
    })
}

// Empty groups are syntax errors; a blank/comment-only line is allowed.
fn sequential_groups(raw:&str,line:usize)->Result<Vec<Vec<Token>>,Diagnostic>{
    let mut groups=Vec::new();
    for SequentialPart{text,offset,separator_column} in sequential_parts(raw){
        let tokens=unwrap_accumulator_value(canonicalize(lex(text,line,false).map_err(|mut d|{d.column+=offset;d})?));
        if tokens.is_empty(){return Err(diag(line,separator_column,"RTL_SYNTAX","Empty sequential transfer group"));}
        groups.push(tokens.into_iter().map(|mut t|{t.column+=offset;t}).collect());
    }
    Ok(groups)
}
/// Translate one complete instruction-level RTL group per line or semicolon-separated group.
/// All or nothing: no partial assembly on error. Timed traces and arbitrary
/// microcode are explicitly outside this initial API.
pub fn translate_shorthand(source:&str)->Result<Vec<Instruction>,Diagnostic>{
    translate_shorthand_impl(source,None)
}
/// Resolve declared address labels from an assembled program. Numeric output
/// is intentional: it is directly executable and immune to later relocation.
/// No implicit labels, register reinterpretation or unresolved X substitution.
pub fn translate_shorthand_with_symbols(source:&str,program:&crate::assembly::Program)->Result<Vec<Instruction>,Diagnostic>{
    translate_shorthand_impl(source,Some(&program.symbols))
}
fn translate_shorthand_impl(source:&str,symbols:Option<&std::collections::BTreeMap<String,u16>>)->Result<Vec<Instruction>,Diagnostic>{
    if source.len()>1_048_576{return Err(diag(1,1,"RTL_LIMIT","RTL input exceeds the current one MiB bound"));}
    reverse::reject_address_metadata(source)?;
    let compiled=compiled_rules();
    let mut instructions=Vec::new();
    for (i,line) in source_lines(source).enumerate(){
        for tokens in sequential_groups(line,i+1)?{
            // A delimiter cannot span simultaneous transfers. Offsets have
            // already been rebased to the original physical line.
            for transfer in tokens.split(|token|token.text==","){
                validate_delimiters(transfer,i+1)?;
            }
            instructions.push(recognize(&tokens,compiled,i+1,symbols)?);
        }
    }
    if instructions.is_empty(){return Err(diag(1,1,"RTL_NO_INSTRUCTION","No instruction-level RTL was provided"));}
    Ok(instructions)
}

mod timed;
pub use timed::{translate_timed,translate_untimed,translate_auto,translate_untimed_with_symbols,translate_auto_with_symbols,AssemblyLine,TimedInstruction};

mod guided;
pub use guided::{translate_guided,GuidedTranslation};


mod reverse;
pub mod audit;
pub use reverse::{assembly_to_rtl,ReverseMode,ReverseTranslation,ReverseBlock,assembly_to_program_rtl,rtl_program_to_assembly,is_program_rtl,program_rtl_header_position,ProgramRtl,ProgramAssembly};

fn canonical_compact(mnemonic:&str,operand:Option<u16>,indirect:bool)->Option<String>{
    let rule=RULES.iter().find(|r|r.mnemonic==mnemonic&&r.indirect==indirect&&r.pattern.contains('@')==operand.is_some())?;
    Some(match operand{Some(a)=>rule.pattern.replace('@',&format!("{a:03X}")),None=>rule.pattern.to_owned()})
}
