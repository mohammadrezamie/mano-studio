use mano_core::updates::{Candidate,Channel,Version,Reject,eligible,STABLE_FEED,BETA_FEED};
fn version(v:&str)->Version{Version::parse(v).unwrap()}
fn candidate()->Candidate<'static>{Candidate{version:"1.0.1",tag:"v1.0.1",draft:false,prerelease:false,generation:2,target:"windows-x86_64-nsis",url:"https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/ManoStudio-Setup-v1.0.1-x64.exe",signature:"test fixture, NOT a valid cryptographic signature"}}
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
 (Candidate{tag:"gen2-v1.0.1",..candidate()},Reject::Tag),
 (Candidate{url:"https://github.com.evil.example/release.exe",..candidate()},Reject::Asset),
 (Candidate{url:"https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/ManoStudio-Setup-v1.0.1-x64.exe?x=1",..candidate()},Reject::Asset),
 (Candidate{signature:" ",..candidate()},Reject::MissingSignature),
 ]{assert_eq!(eligible(current,Channel::Stable,&c),Err(reason));}
}
#[test]
fn beta_isolated_from_stable(){
 let c=Candidate{version:"1.1.0-beta.10",tag:"v1.1.0-beta.10",prerelease:true,url:"https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.10/ManoStudio-Setup-v1.1.0-beta.10-x64.exe",..candidate()};
 assert_eq!(eligible(version("1.1.0-beta.2"),Channel::Beta,&c),Ok(version("1.1.0-beta.10")));
 assert_eq!(eligible(version("1.0.0"),Channel::Stable,&c),Err(Reject::Channel));
 assert_eq!(eligible(version("1.1.0-beta.11"),Channel::Beta,&c),Err(Reject::NotNewer));
}

#[test]
fn explicit_channel_switch_requires_backup_and_confirmation(){
 use mano_core::updates::plan_switch;
 let beta=Candidate{version:"1.1.0-beta.10",tag:"v1.1.0-beta.10",prerelease:true,url:"https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.10/ManoStudio-Setup-v1.1.0-beta.10-x64.exe",..candidate()};
 let forward=plan_switch(version("1.0.0"),Channel::Beta,&beta).unwrap();
 assert_eq!((forward.from,forward.to,forward.downgrade,forward.backup_required,forward.confirmation_required),(Channel::Stable,Channel::Beta,false,true,true));
 let back=plan_switch(version("1.1.0-beta.10"),Channel::Stable,&candidate()).unwrap();
 assert_eq!((back.from,back.to,back.downgrade,back.backup_required,back.confirmation_required),(Channel::Beta,Channel::Stable,true,true,true));
 assert_eq!(eligible(version("1.0.0"),Channel::Beta,&beta),Err(Reject::Channel));
 assert_eq!(plan_switch(version("1.0.0"),Channel::Stable,&candidate()),Err(Reject::Channel));
 assert_eq!(plan_switch(version("1.1.0-beta.10"),Channel::Stable,&Candidate{signature:"",..candidate()}),Err(Reject::MissingSignature));
 assert_eq!(plan_switch(version("1.1.0-beta.10"),Channel::Stable,&Candidate{generation:1,..candidate()}),Err(Reject::Generation));
}


#[test]
fn stable_and_beta_feed_routes_are_separate_and_never_use_latest_aliases(){
 assert_eq!(STABLE_FEED,"https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-stable-feed/mano-gen2-stable.json");
 assert_eq!(BETA_FEED,"https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-beta-feed/mano-gen2-beta.json");
 assert_ne!(STABLE_FEED,BETA_FEED);
 assert!(!STABLE_FEED.contains("/latest/"));
 assert!(!BETA_FEED.contains("/latest/"));
 assert!(STABLE_FEED.starts_with("https://github.com/mohammadrezamie/mano-studio/"));
 assert!(BETA_FEED.starts_with("https://github.com/mohammadrezamie/mano-studio/"));
}

#[test]
fn actual_public_release_naming_does_not_authorize_unsigned_installation(){
 let stable=Candidate{version:"1.0.0",tag:"v1.0.0",url:"https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe",signature:"",..candidate()};
 assert_eq!(eligible(version("0.9.9"),Channel::Stable,&stable),Err(Reject::MissingSignature));
 let beta=Candidate{version:"1.1.0-beta.1",tag:"v1.1.0-beta.1",prerelease:true,url:"https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe",..candidate()};
 assert_eq!(eligible(version("1.0.0-beta.1"),Channel::Beta,&beta),Ok(version("1.1.0-beta.1")));
 assert_eq!(eligible(version("1.0.0"),Channel::Stable,&beta),Err(Reject::Channel));
}
