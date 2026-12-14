import {readFileSync} from "node:fs";

const channelByIdentifier=new Map([
 ["io.manostudio.gen2.preview","preview"],
 ["io.manostudio.gen2.beta","beta"],
 ["io.manostudio.gen2","stable"],
]);
const versionShape=/^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)(?:-beta\.[1-9][0-9]*)?$/;
const quotedField=(section,name)=>{
 const values=[...section.matchAll(new RegExp(`^\\s*${name}\\s*=\\s*"([^"\\r\\n]+)"\\s*(?:#.*)?$`,"gm"))];
 return values.length===1?values[0][1]:null;
};

/** The packaging intent is public build metadata, never updater trust. */
export function resolveDesktopBuildIdentity(config,cargoToml,cargoLock){
 const channel=channelByIdentifier.get(config?.identifier);
 const version=config?.version;
 if(!channel||typeof version!=="string"||version.length>80||!versionShape.test(version)
    ||(channel==="beta")!==version.includes("-beta."))throw Error("Invalid Mano desktop build identity");
 const sections=cargoToml.split(/^\s*\[([^\[\]\r\n]+)\]\s*$/m);
 const packages=sections.filter((value,index)=>index%2===1&&value.trim()==="package");
 const pkg=sections[sections.findIndex((value,index)=>index%2===1&&value.trim()==="package")+1]??"";
 const app="mano-studio-gen2";
 const lockRows=cargoLock.split(/^\[\[package\]\]\s*$/m).slice(1).filter(row=>quotedField(row,"name")===app);
 if(packages.length!==1||quotedField(pkg,"name")!==app||quotedField(pkg,"version")!==version
    ||lockRows.length!==1||quotedField(lockRows[0],"version")!==version)throw Error("Tauri, Cargo and locked app versions must agree");
 return Object.freeze({version,channel});
}

export function desktopBuildIdentity(){
 const read=name=>readFileSync(new URL("../desktop/src-tauri/"+name,import.meta.url),"utf8");
 return resolveDesktopBuildIdentity(JSON.parse(read("tauri.conf.json")),read("Cargo.toml"),read("Cargo.lock"));
}
