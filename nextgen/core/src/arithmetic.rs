//! Chapter 10 educational register algorithms. These are not Basic Computer opcodes.
//! Ported from this repository's mano/arithmetic/arithmetic_algorithms.py;
//! independent literal arithmetic and register-transition tests qualify the port.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Algorithm { Booth, Restoring, NonRestoring, SignedDivision }
impl Algorithm {
    pub fn parse(name:&str)->Option<Self>{match name{
        "booth"=>Some(Self::Booth),"restoring"=>Some(Self::Restoring),
        "nonrestoring"=>Some(Self::NonRestoring),"signed_division"=>Some(Self::SignedDivision),_=>None
    }}
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error { Width, Operand, DivideByZero }
/// A is the signed (n+1)-bit accumulator/remainder, Q the n-bit word.
/// Each row preserves the selected operation, intermediate and post-edge values.
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Step{
    pub cycle:u8,pub operation:&'static str,pub pair:Option<u8>,
    pub before_a:i64,pub before_q:u32,pub before_q_minus_1:Option<u8>,
    pub shifted:Option<i64>,pub trial:i64,pub restored:bool,
    pub a:i64,pub q:u32,pub q_minus_1:Option<u8>,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Trace{
    pub width:u8,pub operand_a:i64,pub operand_b:i64,pub initial_q:u32,
    pub steps:Vec<Step>,pub product:Option<i64>,pub quotient:Option<i64>,
    pub remainder:Option<i64>,pub correction:i64,pub overflow:bool,
}
fn signed(word:u32,width:u8)->i64{
    let range=1i64<<width;
    if i64::from(word)>=range/2{i64::from(word)-range}else{i64::from(word)}
}
pub fn trace(algorithm:Algorithm,width:u8,left:u32,right:u32)->Result<Trace,Error>{
    if !matches!(width,4|8|12|16){return Err(Error::Width);}
    let mask=(1u32<<width)-1;
    if left>mask||right>mask{return Err(Error::Operand);}
    let signed_mode=matches!(algorithm,Algorithm::Booth|Algorithm::SignedDivision);
    let operand_a=if signed_mode{signed(left,width)}else{i64::from(left)};
    let operand_b=if signed_mode{signed(right,width)}else{i64::from(right)};
    if algorithm!=Algorithm::Booth&&operand_b==0{return Err(Error::DivideByZero);}
    let initial_q=if algorithm==Algorithm::Booth{right}else{operand_a.unsigned_abs() as u32};
    let mut result=Trace{width,operand_a,operand_b,initial_q,steps:Vec::with_capacity(width as usize),
        product:None,quotient:None,remainder:None,correction:0,overflow:false};
    let (mut a,mut q,mut prev)=(0i64,initial_q,0u8);
    if algorithm==Algorithm::Booth{
        for cycle in 1..=width{
            let bit=(q&1) as u8;let pair=(bit<<1)|prev;
            let (operation,trial)=match pair{1=>("add_m",a+operand_a),2=>("sub_m",a-operand_a),_=>("noop",a)};
            let next_a=trial>>1;
            let next_q=(q>>1)|(((trial&1) as u32)<<(width-1));
            result.steps.push(Step{cycle,operation,pair:Some(pair),before_a:a,before_q:q,before_q_minus_1:Some(prev),
                shifted:None,trial,restored:false,a:next_a,q:next_q,q_minus_1:Some(bit)});
            a=next_a;q=next_q;prev=bit;
        }
        result.product=Some((a<<width)|i64::from(q));
    }else{
        let divisor=operand_b.abs();
        for cycle in 1..=width{
            let shifted=2*a+i64::from(q>>(width-1));
            let add=algorithm==Algorithm::NonRestoring&&a<0;
            let trial=if add{shifted+divisor}else{shifted-divisor};
            let restored=algorithm!=Algorithm::NonRestoring&&trial<0;
            let next_a=if restored{trial+divisor}else{trial};
            let next_q=((q<<1)&mask)|u32::from(trial>=0);
            result.steps.push(Step{cycle,operation:if add{"add_b"}else{"sub_b"},pair:None,before_a:a,before_q:q,before_q_minus_1:None,
                shifted:Some(shifted),trial,restored,a:next_a,q:next_q,q_minus_1:None});
            a=next_a;q=next_q;
        }
        if algorithm==Algorithm::NonRestoring&&a<0{result.correction=divisor;a+=divisor;}
        let mut quotient=i64::from(q);
        if algorithm==Algorithm::SignedDivision{
            if (operand_a<0)!=(operand_b<0){quotient=-quotient;}
            if operand_a<0{a=-a;}
            let bound=1i64<<(width-1);
            result.overflow=quotient < -bound || quotient>=bound;
        }
        result.quotient=Some(quotient);result.remainder=Some(a);
    }
    Ok(result)
}
