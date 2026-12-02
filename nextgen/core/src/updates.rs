//! Offline eligibility policy for generation-2 updater manifests.
//! This is not a network client, signature verifier or installer.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Channel { Stable, Beta }
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Stage { Beta(u32), Stable }
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Version { major:u32, minor:u32, patch:u32, stage:Stage }
fn number(s:&str)->Option<u32>{
 if s.is_empty() || (s.len()>1 && s.starts_with('0')) || !s.bytes().all(|b|b.is_ascii_digit()){return None;}
 s.parse().ok()
}
impl Version {
 pub fn parse(s:&str)->Option<Self>{
  let (base,stage)=match s.split_once('-'){
   Some((base,suffix))=>{let n=number(suffix.strip_prefix("beta.")?)?;if n==0{return None;} (base,Stage::Beta(n))},
   None=>(s,Stage::Stable)
  };
  let mut parts=base.split('.');
  let version=Self{major:number(parts.next()?)?,minor:number(parts.next()?)?,patch:number(parts.next()?)?,stage};
  if parts.next().is_some(){return None;} Some(version)
 }
 pub fn channel(self)->Channel{match self.stage{Stage::Stable=>Channel::Stable,Stage::Beta(_)=>Channel::Beta}}
}
pub const RELEASE_BASE:&str="https://github.com/mohammadrezamie/mano-studio/releases/download/";
pub const STABLE_FEED:&str="https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-stable-feed/mano-gen2-stable.json";
// Beta is served by a separately maintained GitHub release feed; never use latest
// (which excludes prereleases). The release workflow must provision and verify it.
pub const BETA_FEED:&str="https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-beta-feed/mano-gen2-beta.json";
#[derive(Debug)]
pub struct Candidate<'a>{
 pub version:&'a str,
 pub tag:&'a str,
 pub draft:bool,
 pub prerelease:bool,
 pub generation:u8,
 pub target:&'a str,
 pub url:&'a str,
 pub signature:&'a str,
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Reject{Version,NotNewer,Channel,Draft,Generation,Target,Tag,Asset,MissingSignature}
/// A channel switch is not an ordinary unattended update. This plan is only
/// preflight: the release signature and actual data compatibility still need
/// independent verification before downloading/installing anything.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct SwitchPlan {
 pub from:Channel, pub to:Channel, pub downgrade:bool,
 pub backup_required:bool, pub confirmation_required:bool,
}
pub fn plan_switch(installed:Version,requested:Channel,c:&Candidate<'_>)->Result<SwitchPlan,Reject>{
 let version=validate_candidate(requested,c)?;
 let from=installed.channel();
 if from==requested{return Err(Reject::Channel);}
 Ok(SwitchPlan{from,to:requested,downgrade:version<installed,backup_required:true,confirmation_required:true})
}

/// Strict allowlist before any download. Signature verification by the native
/// updater remains mandatory; a nonempty signature is not proof of authenticity.
/// Only Windows x64 Setup updates are eligible in the first distribution lane.
pub fn eligible(installed:Version,channel:Channel,c:&Candidate<'_>)->Result<Version,Reject>{
 let version=validate_candidate(channel,c)?;
 if installed.channel()!=channel{return Err(Reject::Channel);}
 if version<=installed{return Err(Reject::NotNewer);}
 Ok(version)
}
fn validate_candidate(channel:Channel,c:&Candidate<'_>)->Result<Version,Reject>{
 if c.draft{return Err(Reject::Draft);}
 if c.generation!=2{return Err(Reject::Generation);}
 if c.target!="windows-x86_64-nsis"{return Err(Reject::Target);}
 let version=Version::parse(c.version).ok_or(Reject::Version)?;
 if version.channel()!=channel || c.prerelease!=(channel==Channel::Beta){return Err(Reject::Channel);}
 let tag=format!("gen2-v{}",c.version);
 if c.tag!=tag{return Err(Reject::Tag);}
 let expected=format!("{RELEASE_BASE}{tag}/ManoStudio-Gen2-Setup-v{}-x64.exe",c.version);
 if c.url!=expected{return Err(Reject::Asset);}
 if c.signature.trim().is_empty(){return Err(Reject::MissingSignature);}
 Ok(version)
}
