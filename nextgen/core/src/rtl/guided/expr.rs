//! Bounded integer expression parser, only for the explicitly guided mode.
//! No host language evaluation; all arithmetic is checked before narrowing.
use super::super::{diag,Diagnostic};
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
enum Kind{Number(i64),Plus,Minus,Mul,Div,Rem,Open,Close,End}
#[derive(Clone,Copy)]
struct Lexeme{kind:Kind,column:usize}
struct Parser{tokens:Vec<Lexeme>,pos:usize,line:usize}

fn ascii_digit(c:char)->char{
 match c{
  '\u{0660}'..='\u{0669}'=>(b'0'+(c as u32-0x0660) as u8) as char,
  '\u{06f0}'..='\u{06f9}'=>(b'0'+(c as u32-0x06f0) as u8) as char,
  _=>c,
 }
}

pub(super) fn literal_char(c:char)->bool{ascii_digit(c).is_ascii_alphanumeric()}

pub(super) fn plain_zero(source:&str)->bool{
 let mut chars=source.trim().chars().map(ascii_digit);
 match (chars.next(),chars.next()){
  (Some('0'),None)=>true,
  (Some('0'),Some('x'|'X'))=>chars.eq("0000".chars()),
  _=>false,
 }
}

impl Parser{
 fn error(&self,code:&'static str,message:&'static str)->Diagnostic{diag(self.line,self.tokens[self.pos].column,code,message)}
 fn kind(&self)->Kind{self.tokens[self.pos].kind}
 fn take(&mut self)->Lexeme{let t=self.tokens[self.pos];if t.kind!=Kind::End{self.pos+=1;}t}
 fn expression(&mut self,min:u8,depth:u8)->Result<i64,Diagnostic>{
  if depth>64{return Err(self.error("RTL_EXPR_LIMIT","Expression nesting exceeds 64 levels"));}
  let first=self.take();
  let mut lhs=match first.kind{
   Kind::Number(n)=>n,
   Kind::Plus=>self.expression(3,depth+1)?,
   Kind::Minus=>self.expression(3,depth+1)?.checked_neg().ok_or_else(||diag(self.line,first.column,"RTL_EXPR_OVERFLOW","Intermediate integer overflow"))?,
   Kind::Open=>{let v=self.expression(0,depth+1)?;if self.kind()!=Kind::Close{return Err(self.error("RTL_EXPR_SYNTAX","Expected closing parenthesis"));}self.take();v},
   _=>return Err(diag(self.line,first.column,"RTL_EXPR_SYNTAX","Expected an integer or parenthesized expression")),
  };
  loop{
   let precedence=match self.kind(){Kind::Plus|Kind::Minus=>1,Kind::Mul|Kind::Div|Kind::Rem=>2,_=>break};
   if precedence<min{break;}
   let op=self.take();let rhs=self.expression(precedence+1,depth+1)?;
   if matches!(op.kind,Kind::Div|Kind::Rem)&&rhs==0{return Err(diag(self.line,op.column,"RTL_DIV_ZERO","Division or remainder by zero"));}
   lhs=match op.kind{Kind::Plus=>lhs.checked_add(rhs),Kind::Minus=>lhs.checked_sub(rhs),Kind::Mul=>lhs.checked_mul(rhs),Kind::Div=>lhs.checked_div(rhs),Kind::Rem=>lhs.checked_rem(rhs),_=>unreachable!()}
       .ok_or_else(||diag(self.line,op.column,"RTL_EXPR_OVERFLOW","Intermediate integer overflow"))?;
  }
  Ok(lhs)
 }
}
pub(super) fn evaluate(source:&str,line:usize,offset:usize)->Result<u16,Diagnostic>{
 let result=evaluate_signed(source,line,offset)?;
 if !(-32768..=65535).contains(&result){return Err(diag(line,offset+1,"RTL_VALUE_RANGE","Result must fit signed or unsigned 16-bit range; no implicit wrapping"));}
 Ok(result as u16)
}
pub(super) fn evaluate_signed(source:&str,line:usize,offset:usize)->Result<i64,Diagnostic>{
 let chars:Vec<char>=source.chars().collect();let mut i=0;let mut tokens=Vec::new();
 while i<chars.len(){
  let c=chars[i];let column=offset+i+1;
  if c.is_whitespace(){i+=1;continue;}
  if tokens.len()>=1024{return Err(diag(line,column,"RTL_EXPR_LIMIT","Expression exceeds 1024 tokens"));}
  let kind=if ascii_digit(c).is_ascii_digit(){
   let start=i;i+=1;
   while i<chars.len()&&literal_char(chars[i]){i+=1;}
   let literal=chars[start..i].iter().copied().map(ascii_digit).collect::<String>().to_ascii_uppercase();
   let (radix,digits)=if let Some(s)=literal.strip_prefix("0X"){(16,s)}else if let Some(s)=literal.strip_prefix("0B"){(2,s)}else if let Some(s)=literal.strip_prefix("0O"){(8,s)}else{(10,literal.as_str())};
   if digits.is_empty()||!digits.chars().all(|d|d.is_digit(radix)){return Err(diag(line,column,"RTL_CONSTANT","Invalid integer literal or radix"));}
   Kind::Number(i64::from_str_radix(digits,radix).map_err(|_|diag(line,column,"RTL_EXPR_OVERFLOW","Integer literal exceeds signed 64-bit range"))?)
  }else{
   i+=1;
   match c{'+' =>Kind::Plus,'-'|'−'=>Kind::Minus,'*'|'×'=>Kind::Mul,'/'|'÷'=>Kind::Div,'%'=>Kind::Rem,'('=>Kind::Open,')'=>Kind::Close,_=>return Err(diag(line,column,"RTL_EXPR_SYNTAX","Only constant integer arithmetic is supported"))}
  };
  tokens.push(Lexeme{kind,column});
 }
 tokens.push(Lexeme{kind:Kind::End,column:offset+chars.len()+1});
 let mut parser=Parser{tokens,pos:0,line};let result=parser.expression(0,0)?;
 if parser.kind()!=Kind::End{return Err(parser.error("RTL_EXPR_SYNTAX","Unexpected token after expression"));}
 Ok(result)
}
