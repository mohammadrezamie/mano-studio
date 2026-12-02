//! Smoke-only native export sink. Production exports always use the native save dialog.
use std::{fs, path::PathBuf, sync::{Arc, Mutex}, time::{SystemTime, UNIX_EPOCH}};

const ASM:&str="LDA 100\nADD 101\nSTA 102\nHLT\n";
const RTL:&str="# LDA 300 | program address 100\nAC ← M[300]\n\n# ADD 301 | program address 101\nAC ← AC + M[301]\n\n# STA 302 | program address 102\nM[302] ← AC\n\n# HLT | program address 103\nS ← 0\n";

struct Inner{dir:PathBuf,rtl_only:bool,progress:Mutex<Progress>}
#[derive(Default)]
struct Progress{count:u8,failure:u8}
pub struct Probe(Arc<Inner>);
#[derive(serde::Serialize)]
pub struct Status{count:u8,failure:u8,rtl_only:bool}

impl Drop for Inner{fn drop(&mut self){let _=fs::remove_dir_all(&self.dir);}}
impl Probe{
 pub fn new(rtl_only:bool)->std::io::Result<Self>{
  let nonce=SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
  let dir=std::env::temp_dir().join(format!("mano-export-{}-{nonce}",std::process::id()));
  fs::create_dir(&dir)?;
  Ok(Self(Arc::new(Inner{dir,rtl_only,progress:Mutex::new(Progress::default())})))
 }
 pub fn save(&self,kind:&str,content:&str,file_name:&str)->Result<String,String>{
  let mut state=self.0.progress.lock().map_err(|_|"Export probe lock failed".to_string())?;
  if state.failure!=0{return Err(format!("Export probe already failed: {}",state.failure));}
  let (name,expected_kind,expected)=match (self.0.rtl_only,state.count){
   (false,0)=>("program.asm","asm",ASM),
   (false,1)=>("program.rtl","rtl",RTL),
   (true,0)=>("program.rtl","rtl",RTL),
   _=>{state.failure=21;return Err("Unexpected native export order".into());}
  };
  if kind!=expected_kind{state.failure=21;return Err("Unexpected native export type".into());}
  if file_name!=name{state.failure=23;return Err("Native export filename differs from the literal fixture".into());}
  if content.as_bytes()!=expected.as_bytes(){state.failure=28;return Err("Native export content differs from literal fixture".into());}
  let path=self.0.dir.join(name);
  if path.exists(){state.failure=24;return Err("Native export target already exists".into());}
  if let Err(e)=fs::write(&path,content.as_bytes()){state.failure=27;return Err(format!("Native export write failed: {e}"));}
  match fs::read(&path){
   Ok(bytes) if bytes==expected.as_bytes()=>{},
   _=>{state.failure=28;return Err("Native export bytes differ after disk readback".into());}
  }
  state.count+=1;
  Ok(path.to_string_lossy().into_owned())
 }
 pub fn status(&self)->Result<Status,String>{
  let state=self.0.progress.lock().map_err(|_|"Export probe lock failed".to_string())?;
  Ok(Status{count:state.count,failure:state.failure,rtl_only:self.0.rtl_only})
 }
}
