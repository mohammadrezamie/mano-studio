//! Test-only line protocol for comparing engines without per-case startup overhead.
//! Input: one hex-encoded UTF-8 RTL document per line. Output: OK + hex
//! assembly + line mapping, or ERR + diagnostic code + line + column.
use std::io::{self,BufRead,Write};
use mano_core::rtl::translate_auto;
fn encode(s:&str)->String{s.as_bytes().iter().map(|b|format!("{b:02x}")).collect()}
fn decode(s:&str)->Option<String>{
    if !s.is_ascii()||s.len()%2!=0{return None;}
    let bytes=(0..s.len()).step_by(2).map(|i|u8::from_str_radix(&s[i..i+2],16).ok()).collect::<Option<Vec<_>>>()?;
    String::from_utf8(bytes).ok()
}
fn main()->io::Result<()>{
    let stdin=io::stdin();let mut out=io::BufWriter::new(io::stdout().lock());
    for line in stdin.lock().lines(){
        let line=line?;
        let Some(source)=decode(&line) else{writeln!(out,"ERR\tAUDIT_PROTOCOL\t1\t1")?;continue;};
        match translate_auto(&source){
            Ok(items)=>{
                let asm=items.iter().map(|i|i.assembly.as_str()).collect::<Vec<_>>().join("\n");
                let lines=items.iter().map(|i|i.line.to_string()).collect::<Vec<_>>().join(",");
                writeln!(out,"OK\t{}\t{}",encode(&asm),lines)?;
            }
            Err(d)=>writeln!(out,"ERR\t{}\t{}\t{}",d.code,d.line,d.column)?,
        }
        out.flush()?;
    }
    Ok(())
}
