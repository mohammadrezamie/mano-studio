use mano_core::updates::{Candidate,Channel,Version,Reject,eligible};
fn version(v:&str)->Version{Version::parse(v).unwrap()}
fn candidate()->Candidate<'static>{Candidate{version:"1.0.1",tag:"gen2-v1.0.1",draft:false,prerelease:false,generation:2,target:"windows-x86_64-nsis",url:"https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-v1.0.1/ManoStudio-Gen2-Setup-v1.0.1-x64.exe",signature:"test fixture, NOT a valid cryptographic signature"}}
#[test]
fn semantic_versions_and_channel_order(){
 assert!(version("1.10.0")>version("1.9.9"));
 assert!(version("1.0.0")>version("1.0.0-beta.99"));
 assert!(version("1.0.0-beta.10")>version("1.0.0-beta.2"));
 for v in ["v1.0.0","01.0.0","1.0","1.0.0-beta.0","1.0.0-beta.01","1.0.0-rc.1","1.0.0+build","1.0.0\n","4294967296.0.0","1.0.0.1"]{assert!(Version::parse(v).is_none(),"{v}");}
}
#[test]
fn strict_stable_eligibility(){
 let current=version("1.0.0");
 assert_eq!(eligible(current,Channel::Stable,&candidate()),Ok(version("1.0.1")));
 assert_eq!(eligible(version("1.0.1"),Channel::Stable,&candidate()),Err(Reject::NotNewer));
 assert_eq!(eligible(version("2.0.0"),Channel::Stable,&candidate()),Err(Reject::NotNewer));
 assert_eq!(eligible(current,Channel::Beta,&candidate()),Err(Reject::Channel));
 for (c,reason) in [
 (Candidate{draft:true,..candidate()},Reject::Draft),
 (Candidate{generation:1,..candidate()},Reject::Generation),
 (Candidate{prerelease:true,..candidate()},Reject::Channel),
 (Candidate{target:"windows-x86_64-portable",..candidate()},Reject::Target),
 (Candidate{tag:"v1.0.1",..candidate()},Reject::Tag),
 (Candidate{url:"https://github.com.evil.example/release.exe",..candidate()},Reject::Asset),
 (Candidate{url:"https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-v1.0.1/ManoStudio-Gen2-Setup-v1.0.1-x64.exe?x=1",..candidate()},Reject::Asset),
 (Candidate{signature:" ",..candidate()},Reject::MissingSignature),
 ]{assert_eq!(eligible(current,Channel::Stable,&c),Err(reason));}
}
#[test]
fn beta_isolated_from_stable(){
 let c=Candidate{version:"1.1.0-beta.10",tag:"gen2-v1.1.0-beta.10",prerelease:true,url:"https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-v1.1.0-beta.10/ManoStudio-Gen2-Setup-v1.1.0-beta.10-x64.exe",..candidate()};
 assert_eq!(eligible(version("1.1.0-beta.2"),Channel::Beta,&c),Ok(version("1.1.0-beta.10")));
 assert_eq!(eligible(version("1.0.0"),Channel::Stable,&c),Err(Reject::Channel));
 assert_eq!(eligible(version("1.1.0-beta.11"),Channel::Beta,&c),Err(Reject::NotNewer));
}
