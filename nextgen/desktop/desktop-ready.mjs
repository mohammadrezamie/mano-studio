// The installed smoke must see the React shell, rendered circuit and native result.
const invoke=window.__TAURI__?.core?.invoke;
let checked=false;
let smoke=false;
async function waitForSavedOutput(statusId,expectedFile){
 const selector='[data-testid="'+statusId+'"]';
 let status="";
 for(let i=0;i<100;i++){
  status=document.querySelector(selector)?.textContent?.trim()??"";
  const saved=status.match(/^(?:Source saved|Program saved|Saved|ورودی ذخیره شد|برنامه ذخیره شد|ذخیره شد):\s*(.+)$/);
  if(saved&&saved[1].split(/[\\/]/).at(-1)===expectedFile)return;
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 throw Error("Native Save As did not acknowledge "+expectedFile+" ("+statusId+"): "+(status||"no UI status"));
}
async function ready(){
 if(!smoke||checked)return;
 const shell=document.querySelector('[data-workbench="react"]');
 if(!shell||shell.querySelector('[data-testid="startup-splash"]'))return;
 // A test profile must leave onboarding through its real button. Synthetic
 // click events can bypass inert, but later focus checks cannot and should not.
 const skip=shell.querySelector('[data-testid="startup-tour-skip"]');
 if(skip){
  const before=localStorage.getItem("mano.tour");
  skip.click();
  // Only the React session is needed for this probe, not a preference change.
  if(before===null)localStorage.removeItem("mano.tour");else localStorage.setItem("mano.tour",before);
  return;
 }
 if(shell.querySelector(':scope > [inert]'))return;
 const home=shell.querySelector('[data-testid="home-lab"]');
 if(home){home.click();return;}
 const output=document.querySelector('[data-testid="outputs"]');
 if(!invoke||checked||!document.querySelector('[data-workbench="react"]')||output?.dataset.engine!=="rust"||document.querySelectorAll(".wire").length!==6)return;
 const probes=Object.fromEntries([...output.querySelectorAll("[data-probe]")].map(el=>[el.dataset.probe,el.textContent]));
 if(probes.SUM!=="0"||probes.CARRY!=="0")return;
 checked=true;observer.disconnect();
 let stage=10;
 const editorPreferenceKey="mano.rtl.editor";
 let previousEditorPreference;
 const restoreEditorPreference=()=>{
  if(previousEditorPreference===undefined)return;
  try{
   if(previousEditorPreference===null)localStorage.removeItem(editorPreferenceKey);
   else localStorage.setItem(editorPreferenceKey,previousEditorPreference);
  }catch{/* The installed app may have storage disabled. */}
 };
 try{
   if(!await invoke("smoke_enabled"))return;
   try{previousEditorPreference=localStorage.getItem(editorPreferenceKey);}catch{/* No stored choice is available. */}
   // The installed preview must expose native updater status but fail closed
   // before any network request while the owner-controlled public key is absent.
   const updaterStatus=await invoke("update_center_status");
   if(!updaterStatus.supported||updaterStatus.updater_configured||updaterStatus.package_qualified!==false||updaterStatus.installed_channel!=="preview"||updaterStatus.automatic_checks_enabled!==false)throw Error("Native Update Center must report a supported, unsigned preview with automatic checks disabled");
   const updateTrigger=document.querySelector('button[aria-label="Updates"],button[aria-label="به‌روزرسانی‌ها"]');
   if(!updateTrigger)throw Error("Update Center entry point is missing");
   updateTrigger.click();
   for(let i=0;i<100&&!document.querySelector('[role="dialog"]')?.textContent?.includes("Minisign public key")&&!document.querySelector('[role="dialog"]')?.textContent?.includes("کلید عمومی");i++)await new Promise(r=>setTimeout(r,50));
   const updateDialog=[...document.querySelectorAll('[role="dialog"]')].find(dialog=>dialog.textContent.includes("Minisign public key")||dialog.textContent.includes("کلید عمومی"));
   if(!updateDialog)throw Error("Installed Update Center did not show the missing-key fail-closed state");
   const updateCheck=[...updateDialog.querySelectorAll("button")].find(button=>button.textContent.includes("Check for updates")||button.textContent.includes("بررسی به‌روزرسانی"));
   if(!updateCheck||!updateCheck.disabled)throw Error("Update check must remain disabled without the owner-approved public key");
   const updateClose=[...updateDialog.querySelectorAll("button")].find(button=>button.getAttribute("aria-label")==="Close Update Center"||button.getAttribute("aria-label")==="بستن مرکز به‌روزرسانی");
   if(!updateClose)throw Error("Update Center close control is missing");
   if(!shell.querySelector(":scope > main")?.inert)throw Error("Update Center must protect its background workspace");
   updateClose.click();
   // Closing a React dialog schedules a commit. Do not exercise the native
   // workbench until both the modal and its actual inert protection are gone.
   for(let i=0;i<100&&(updateDialog.isConnected||shell.querySelector(":scope > [inert]"));i++)await new Promise(r=>setTimeout(r,50));
   if(updateDialog.isConnected||shell.querySelector(":scope > [inert]"))throw Error("Update Center did not restore the interactive workspace");
   if(document.activeElement!==updateTrigger)throw Error("Update Center did not restore its opener focus");
   // A non-zero independent literal case distinguishes a constant-zero response.
   const values=await invoke("simulate_circuit",{nodes:[{id:"A",type:"INPUT",value:1},{id:"B",type:"INPUT",value:1},{id:"SUM",type:"XOR"},{id:"CARRY",type:"AND"}],wires:[{from:"A",to:"SUM",pin:0},{from:"B",to:"SUM",pin:1},{from:"A",to:"CARRY",pin:0},{from:"B",to:"CARRY",pin:1}]});
   if(values.SUM!==0||values.CARRY!==1)throw Error("Native nonzero probe failed");
   // Compare the actual installed native package's metadata with the renderer.
   const aboutTrigger=document.querySelector('[data-testid="nav-about"]');
   if(!(aboutTrigger instanceof HTMLButtonElement))throw Error("Installed About entry is missing");
   aboutTrigger.click();
   for(let i=0;i<100&&!document.querySelector('[data-testid="about-build-version"]');i++)await new Promise(r=>setTimeout(r,50));
   const aboutVersion=document.querySelector('[data-testid="about-build-version"]');
   const aboutChannel=document.querySelector('[data-testid="about-build-channel"]');
   if(aboutVersion?.textContent!==updaterStatus.app_version||aboutChannel?.dataset.channel!==updaterStatus.installed_channel)
     throw Error("About build identity differs from native package metadata");
   const aboutClose=document.querySelector('[data-testid="about-close"]');
   if(!(aboutClose instanceof HTMLButtonElement))throw Error("Installed About close control is missing");
   aboutClose.click();
   for(let i=0;i<100&&(aboutClose.isConnected||shell.querySelector(':scope > [inert]'));i++)await new Promise(r=>setTimeout(r,50));
   if(aboutClose.isConnected||shell.querySelector(':scope > [inert]'))throw Error("About did not restore the interactive workspace");
   const capture=await invoke("capture_circuit",{nodes:[{id:"A",type:"INPUT",value:0},{id:"B",type:"INPUT",value:0},{id:"G",type:"XOR"}],wires:[{from:"A",to:"G",pin:0},{from:"B",to:"G",pin:1}],net:"G",initial:false,samples:[{clock:false,inputs:{A:0,B:1}},{clock:true,inputs:{A:0,B:1}},{clock:true,inputs:{A:1,B:1}},{clock:false,inputs:{A:1,B:1}},{clock:true,inputs:{A:1,B:1}}]});
   if(capture.map(f=>Number(f.q)).join("")!=="01110"||capture.map(f=>Number(f.rising)).join("")!=="01001")throw Error("Native composed trace mismatch");
   // Display metadata must not change native signal or probe identifiers.
   const aliasedTable=await invoke("circuit_truth_table",{nodes:[
    {id:"A",type:"INPUT",value:0},{id:"B",type:"INPUT",value:0},{id:"QtProbe-A",type:"PROBE",label:"A"},
   ],wires:[{from:"B",to:"QtProbe-A",pin:0}]});
   if(aliasedTable.inputs.join(",")!=="A,B"||aliasedTable.probes.join(",")!=="QtProbe-A"||
      aliasedTable.rows.map(({outputs})=>outputs[0]).join(",")!=="0,1,0,1")throw Error("Native Qt probe alias changed circuit identity");
   // Exact 3/4-input arity survives Tauri IPC and controls the actual native truth table.
   const wideInputs=["A","B","C","D"].map(id=>({id,type:"INPUT",value:0}));
   const wideGates=[{id:"X3",type:"XOR",arity:3},{id:"NX4",type:"XNOR",arity:4}];
   const wideProbes=[{id:"P3",type:"PROBE"},{id:"P4",type:"PROBE"}];
   const wideNodes=[...wideInputs,...wideGates,...wideProbes];
   const wideWires=[...wideGates.flatMap(g=>wideInputs.slice(0,g.arity).map(({id},pin)=>({from:id,to:g.id,pin}))),
    {from:"X3",to:"P3",pin:0},{from:"NX4",to:"P4",pin:0}];
   const wideTable=await invoke("circuit_truth_table",{nodes:wideNodes,wires:wideWires});
   if(wideTable.rows.length!==16||wideTable.rows.some(({outputs},row)=>outputs[0]!==((0x96>>(row>>1))&1)||outputs[1]!==((0x9669>>row)&1)))throw Error("Native 3/4-input truth table mismatch");
   const wideUnknown=await invoke("simulate_circuit",{nodes:wideNodes,wires:wideWires.filter(w=>w.to!=="NX4"||w.pin!==3)});
   if(wideUnknown.P3!==0||wideUnknown.P4!==null)throw Error("Native fourth input was ignored");
   // Literal independent truth tables through the installed native IPC.
   for(const [type,expected] of [["NAND",[1,1,1,0]],["NOR",[1,0,0,0]],["XNOR",[1,0,0,1]]]){
    for(let i=0;i<4;i++){
     const v=await invoke("simulate_circuit",{nodes:[{id:"A",type:"INPUT",value:i>>1},{id:"B",type:"INPUT",value:i&1},{id:"G",type}],wires:[{from:"A",to:"G",pin:0},{from:"B",to:"G",pin:1}]});
     if(v.G!==expected[i])throw Error("Native "+type+" truth table failed");
    }
   }
   const wait=async(predicate,description="RTL UI")=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(r=>setTimeout(r,50));}throw Error(description+" smoke timed out");};
   const clickWhenEnabled=async(selector,timeoutStage)=>{for(let i=0;i<100;i++){const button=document.querySelector(selector);if(button instanceof HTMLButtonElement&&!button.disabled){button.click();return;}await new Promise(r=>setTimeout(r,50));}stage=timeoutStage;throw Error("Native control did not become enabled: "+selector);};
   const initialExport=await invoke("export_count");
   if(initialExport.count!==0||initialExport.failure!==0)throw Error("Unexpected native export probe state");
   const waitExport=async expected=>{let lastStatus;for(let i=0;i<100;i++){try{lastStatus=await invoke("export_count");}catch(error){stage=expected===1?38:39;throw Error("Native export status IPC failed: "+String(error?.stack||error));}if(lastStatus.failure){stage=lastStatus.failure;throw Error("Native export probe rejected output");}if(lastStatus.count===expected)return;if(lastStatus.count>expected){stage=29;throw Error(`Native export count exceeded expected ${expected}: ${lastStatus.count}`);}await new Promise(r=>setTimeout(r,50));}stage=29;const nativeFlag=document.querySelector('[data-testid="reverse-export"]')?.getAttribute("data-native")??document.querySelector('[data-testid="rtl-export"]')?.getAttribute("data-native")??"missing";const reverseStatus=document.querySelector('[data-testid="reverse-status"]')?.textContent??"missing";const reverseDisabled=document.querySelector('[data-testid="reverse-export"]')?.disabled??"missing";throw Error(`Native export did not reach disk verification (expected=${expected}; observed=${lastStatus?.count??"unavailable"}; failure=${lastStatus?.failure??"unavailable"}; native=${nativeFlag}; reverseDisabled=${reverseDisabled}; reverseStatus=${reverseStatus})`);};
   const waitGuided=async()=>{for(let i=0;i<100;i++){const status=await invoke("export_count");if(status.failure){stage=status.failure;throw Error("Native guided export probe failed: "+status.failure);}if(status.guided)return;await new Promise(r=>setTimeout(r,50));}stage=40;throw Error("Native guided export did not reach exact disk verification");};
   stage=11;
   document.querySelector('[data-testid="truth-toggle"]').click();
   await wait(()=>!!document.querySelector('[data-testid="truth-generate"]'));
   document.querySelector('[data-testid="truth-generate"]').click();
   await wait(()=>document.querySelectorAll("[data-truth-row]").length===4);
   const rows=[...document.querySelectorAll("[data-truth-row]")].map(r=>[...r.querySelectorAll("td")].slice(0,4).map(c=>c.textContent).join(""));
   if(rows.join(",")!=="0000,0110,1010,1101")throw Error("Native truth-table mismatch");
   document.querySelector('[data-testid="truth-apply-3"]').click();
   await wait(()=>document.querySelector('[data-probe="CARRY"]')?.textContent==="1");
   document.querySelector('[data-testid="truth-apply-0"]').click();
   await wait(()=>document.querySelector('[data-probe="CARRY"]')?.textContent==="0");
   stage=18;
   document.querySelector('[data-testid="nav-rtl"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-panel"]')?.hidden===false,"Open RTL translator");
   const rtlPlainEditor=()=>document.querySelector('[data-testid="rtl-source"]');
   if(previousEditorPreference==="plain"){
    await wait(()=>rtlPlainEditor()?.getClientRects().length>0,"Restore stored plain editor");
    if(document.querySelector('[data-testid="rtl-monaco"]'))throw Error("Stored plain choice mounted Monaco");
   }
   if(rtlPlainEditor()?.getClientRects().length>0)
    await clickWhenEnabled('[data-testid="rtl-editor-toggle"]',18);
   await wait(()=>document.querySelector('[data-testid="rtl-monaco"]')?.dataset.ready==="true","Open Monaco for the native conversion check");
   if(document.querySelector('[data-testid="rtl-mode"]').value!=="auto")throw Error("Automatic RTL must be the default");
   // Convert while Monaco is mounted, before switching to the fallback.
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA 100\nADD 101\nSTA 102\nHLT");
   if(!initialExport.rtl_first){
    // React may commit the output value before the enabled state of the
    // export control. Wait for the complete UI contract, not output alone.
    stage=31;
    await clickWhenEnabled('[data-testid="rtl-export"]',32);
    stage=34;
    await waitExport(1);
    await waitForSavedOutput("rtl-status","program-first.asm");
    stage=35;
    await clickWhenEnabled('[data-testid="rtl-export"]',36);
    stage=37;
    await waitExport(2);
    await waitForSavedOutput("rtl-status","program-second.asm");
   }
   // Exercise the actual installed file-input handler and Monaco model sync.
   // In-memory File fixture: this is not a native file-picker or disk export test.
   const picker=document.querySelector('[data-testid="rtl-panel"] input[type="file"]');
   const files=new DataTransfer();
   files.items.add(new File(["\uFEFFAC ← 0\r\nS ← 0"],"smoke.rtl",{type:"text/plain"}));
   picker.files=files.files;
   picker.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>!!document.querySelector('[data-testid="rtl-file-confirm"]'));
   document.querySelector('[data-testid="rtl-file-confirm"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"").includes("AC←0S←0")&&document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nHLT");
   // Real native audit IPC + UI report export; separate smoke-only disk sink.
   {
    const savedStage=stage;stage=41;
    const a=await invoke("verify_translation_words",{assembly:"CLA\nINC",rtl:"AC ← 0\nS ← 0",program:false});
    if(a.matches!==false||a.rows?.length!==2||a.rows[1].expected?.word!==0x7020||a.rows[1].actual?.word!==0x7001)throw Error("Native audit mismatch oracle failed");
    let unresolved=false;
    try{await invoke("verify_translation_words",{assembly:"LDA X",rtl:null,program:false});}
    catch(e){unresolved=e?.stage==="reference"&&e?.code==="ASM_UNRESOLVED";}
    if(!unresolved)throw Error("Native audit guessed unresolved operand");
    await clickWhenEnabled('[data-testid="rtl-audit-run"]',41);
    await wait(()=>document.querySelector('[data-testid="rtl-audit-status"]')?.getAttribute("data-match")==="true","Forward native word audit");
    await clickWhenEnabled('[data-testid="rtl-audit-save-report"]',41);
    for(let i=0;i<100;i++){
      const s=await invoke("export_count");
      if(s.failure)throw Error("Native audit JSON rejected: "+s.failure);
      if(s.audit_count===1)break;
      if(i===99)throw Error("Native audit JSON did not reach disk");
      await new Promise(r=>setTimeout(r,50));
    }
    await wait(()=>document.querySelector('[data-testid="rtl-audit-save-status"]')?.textContent.length>0&&document.querySelector('[data-testid="rtl-audit-save-report"]')?.disabled===false,"Forward native audit save completion");
    stage=savedStage;
   }
   // BEGIN installed RTL-to-Computer handoff gate
   {
    stage=51;
    const node=id=>document.querySelector(`[data-testid="${id}"]`);
    const click=id=>{
     const button=node(id);
     if(!(button instanceof HTMLButtonElement)||button.disabled)throw Error("Unavailable handoff control: "+id);
     button.click();
    };
    const assembled="CLA\nHLT";
    const sourceBefore=node("cpu-source")?.value;
    if(typeof sourceBefore!=="string"||sourceBefore===assembled||node("cpu-clock"))
     throw Error("Unexpected initial Computer smoke fixture");
    const openHandoff=async()=>{
     await wait(()=>!node("rtl-panel")?.hidden&&node("rtl-output")?.value===assembled&&node("rtl-send-computer")?.disabled===false);
     click("rtl-send-computer");
     await wait(()=>!node("cpu-panel")?.hidden&&document.activeElement===node("cpu-rtl-cancel"));
     if(node("cpu-source").value!==sourceBefore||!node("cpu-run").disabled||node("cpu-clock"))
      throw Error("Pending transfer changed or ran the existing Computer program");
    };
    await openHandoff();
    click("cpu-rtl-cancel");
    await wait(()=>!node("cpu-rtl-confirm")&&document.activeElement===node("cpu-source"));
    if(node("cpu-source").value!==sourceBefore||node("cpu-clock"))throw Error("Cancelled transfer changed the Computer program");
    click("nav-rtl");
    await openHandoff();
    click("cpu-rtl-confirm");
    await wait(()=>node("cpu-source")?.value===assembled&&!node("cpu-rtl-confirm")&&node("cpu-run")?.disabled===false);
    if(node("cpu-clock"))throw Error("Confirmed transfer ran before the explicit trace request");
    click("cpu-run");
    await wait(()=>node("cpu-clock")?.textContent?.startsWith("0 / 8")&&/Halted|HLT/.test(node("cpu-stop")?.textContent??""));
    // Restore the original draft and reset the CPU view for the independent later tests.
    const cpuInput=node("cpu-source");
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(cpuInput,sourceBefore);
    cpuInput.dispatchEvent(new Event("input",{bubbles:true}));
    await wait(()=>cpuInput.value===sourceBefore&&!node("cpu-clock"));
    click("nav-rtl");
    await wait(()=>!node("rtl-panel")?.hidden&&node("rtl-output")?.value===assembled);
    stage=18;
   }
   // END installed RTL-to-Computer handoff gate
   document.querySelector('[data-testid="rtl-editor-toggle"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-source"]')?.value==="AC ← 0\nS ← 0");
   // BEGIN installed marked-source budget gate
   {
    const node=id=>document.querySelector(`[data-testid="${id}"]`);
    const source=node("rtl-source");
    const previous=source.value;
    const result="CLA\nHLT";
    const prefix=previous+"\n";
    const budget=1024*1024;
    const remaining=budget-new TextEncoder().encode(prefix).length;
    const line="#".padEnd(1023,"x")+"\n";
    const extra=remaining%line.length;
    const payload=prefix+line.repeat(Math.floor(remaining/line.length))+(extra?"#".padEnd(extra,"x"):"");
    if(new TextEncoder().encode(payload).length!==budget)throw Error("Invalid marked-source fixture size");
    const pick=(name,text)=>{
     const input=node("rtl-file-input");
     const files=new DataTransfer();
     files.items.add(new File(["\uFEFF",text],name,{type:"text/plain"}));
     input.files=files.files;
     input.dispatchEvent(new Event("change",{bubbles:true}));
    };
    stage=52;
    pick("too-large.rtl",payload+"x");
    await wait(()=>node("rtl-error")?.textContent?.includes("RTL_LIMIT"));
    if(source.value!==previous||node("rtl-output").value!==result||node("rtl-file-confirm"))
     throw Error("Oversized marked file altered the open draft or its result");

    stage=53;
    pick("exact-budget.rtl",payload);
    await wait(()=>!!node("rtl-file-confirm")||!!node("rtl-error"));
    if(!node("rtl-file-confirm")||source.value!==previous||node("rtl-output").value!==result)
     throw Error("A marker outside the editor budget must allow safe confirmation");
    node("rtl-file-confirm").click();
    await wait(()=>source.value===payload&&node("rtl-output").value===""&&!node("rtl-file-confirm"));

    stage=54;
    await clickWhenEnabled('[data-testid="rtl-convert"]',54);
    await wait(()=>node("rtl-output").value===result);
    if(source.value!==payload)throw Error("Native conversion lost source after exact-budget import");

    stage=55;
    pick("smoke.rtl",previous);
    await wait(()=>!!node("rtl-file-confirm"));
    node("rtl-file-confirm").click();
    await wait(()=>source.value===previous&&node("rtl-output").value==="");
    await clickWhenEnabled('[data-testid="rtl-convert"]',55);
    await wait(()=>node("rtl-output").value===result);
    stage=18;
   }
   // END installed marked-source budget gate
   // Inspect the native translation without opening a native save dialog.
   {
    const node=id=>document.querySelector(`[data-testid="${id}"]`);
    const source=node("rtl-source");
    const previous=source.value;
    const setSource=value=>{
     Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(source,value);
     source.dispatchEvent(new Event("input",{bubbles:true}));
    };
    for(const count of [4096,4097]){
     setSource("PC=0\n".repeat(count));
     await clickWhenEnabled('[data-testid="rtl-convert"]',18);
     await wait(()=>node("rtl-output").value.length===count*8-1);
     if(node("rtl-send-computer").disabled!==(count===4097)||node("rtl-export").disabled||
        !!node("rtl-computer-word-limit")!==(count===4097))
      throw Error("Native forward listing confused memory and file limits");
    }
    setSource(previous);
    await clickWhenEnabled('[data-testid="rtl-convert"]',18);
    await wait(()=>node("rtl-output").value==="CLA\nHLT"&&!node("rtl-send-computer").disabled);
   }
   document.querySelector('[data-testid="rtl-pad-toggle"]').click();
   await wait(()=>!!document.querySelector('[data-symbol="←"]'));
   const plainSource=document.querySelector('[data-testid="rtl-source"]');plainSource.focus();plainSource.setSelectionRange(3,4);
   document.querySelector('[data-symbol="←"]').click();
   await wait(()=>plainSource.value==="AC ← 0\nS ← 0");
   document.querySelector('[data-testid="rtl-pad-toggle"]').click();
   const mode=document.querySelector('[data-testid="rtl-mode"]');
   mode.value="timed";mode.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-example"]').click();
   await wait(()=>!!document.querySelector('[data-testid="rtl-example-cancel"]'));
   if(plainSource.value!=="AC ← 0\nS ← 0")throw new Error("Example replaced the draft before confirmation");
   document.querySelector('[data-testid="rtl-example-cancel"]').click();
   await wait(()=>!document.querySelector('[data-testid="rtl-example-cancel"]'));
   document.querySelector('[data-testid="rtl-example"]').click();
   await wait(()=>!!document.querySelector('[data-testid="rtl-example-confirm"]'));
   document.querySelector('[data-testid="rtl-example-confirm"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-source"]')?.value.startsWith("D2T4"));
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA X");
   await wait(()=>!!document.querySelector('[data-testid="rtl-unresolved-operands"]'));
   const assemblyOutput=document.querySelector('[data-testid="rtl-output"]');
   document.querySelector('[data-testid="rtl-unresolved-jump"]').click();
   if(document.activeElement!==assemblyOutput||assemblyOutput.selectionStart!==4||assemblyOutput.selectionEnd!==5||
    document.querySelector('[data-testid="rtl-export"]').getAttribute("aria-describedby")!=="rtl-unresolved-operands")
    throw Error("The X operand cannot be located or is not announced with export");
   const input=document.querySelector('[data-testid="rtl-source"]');
   const setSource=text=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(input,text);input.dispatchEvent(new Event("input",{bubbles:true}));};
   mode.value="auto";mode.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA X");
   setSource("DR ← M[AR]\nAC ← AC + DR, E ← Cout");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="ADD X");
   mode.value="untimed";mode.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="ADD X");
   mode.value="timed";mode.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   // Distinguish an unfinished execution from a complete execution missing
   // only its reset. Neither rejected document may expose or export Assembly.
   for(const [inputMode,source,code] of [
    ["timed","D2T4: DR ← M[AR]","RTL_TIMED_MISSING_EXECUTION"],
    ["timed","D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR","RTL_MISSING_CARRY"],
    ["timed","D2T4: DR ← M[AR]\nD2T5: AC ← DR","RTL_INCOMPLETE"],
    ["untimed","DR ← M[AR]","RTL_UNTIMED_MISSING_EXECUTION"],
   ]){
    mode.value=inputMode;mode.dispatchEvent(new Event("change",{bubbles:true}));
    setSource(source);
    await wait(()=>!document.querySelector('[data-testid="rtl-error"]')&&
     document.querySelector('[data-testid="rtl-output"]')?.value===""&&document.querySelector('[data-testid="rtl-export"]')?.disabled);
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(()=>!!document.querySelector('[data-testid="rtl-error"]')?.textContent);
    const diagnostic=document.querySelector('[data-testid="rtl-error"]').textContent;
    if(!diagnostic.includes(code))throw Error("Expected "+code+" for the execution completion fixture; received "+diagnostic);
    if(document.querySelector('[data-testid="rtl-output"]').value!==""||!document.querySelector('[data-testid="rtl-export"]').disabled)
     throw Error("Rejected execution exposed partial Assembly or export");
   }
   // Exercise the new notation and structured errors through actual native IPC.
   const notation=await invoke("translate_rtl",{source:"ac ⟵ m(0xAC)\nAC ← M(M(0x123))",mode:"auto"});
   if(notation.assembly!=="LDA 0AC\nLDA I 123")throw Error("Native notation normalization failed");
   mode.value="auto";mode.dispatchEvent(new Event("change",{bubbles:true}));
   setSource("AC ← M[ DEC ( 1۲٣ ) ]\nPC ← M[BIN(١١٠٠١٠٠)]\nM[HEX(٠F)] ← AC");
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA 07B\nBUN I 064\nSTA 00F");
   // Exercise equivalent textbook control terms in the actual workbench, not
   // just at the parser boundary. A contradictory bit must never leave output.
   const decoderTrace="# Decoder-qualified classroom trace\nI′ D₇ T₃ rB₁₁: AC ← 0, SC ← 0\nI D7′ T3: AR ← M[AR]\nD2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0\nI D7 T3 pB11: AC(0-7) ← INPR, FGI ← 0, SC ← 0";
   const expectedDecoderOutput="CLA\nLDA I X\nINP";
   mode.value="auto";mode.dispatchEvent(new Event("change",{bubbles:true}));
   setSource(decoderTrace);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value===expectedDecoderOutput);
   setSource(decoderTrace.replace("rB₁₁","rB₁₀"));
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_DECODER_MISMATCH"));
   const decoderError=document.querySelector('[data-testid="rtl-error"]')?.textContent??"";
   if(!/^(?:Line|خط)\s+2[,،]/u.test(decoderError.trim()))throw Error("Native decoder error points to the wrong physical line");
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Invalid native decoder selector left output or export available");
   setSource(decoderTrace.replace("rB₁₁","rB₁ ₁"));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_TIMING_NUMBER"));
   document.querySelector('[data-testid="rtl-error"]').click();
   await wait(()=>document.activeElement===input&&input.value.slice(input.selectionStart,input.selectionEnd)==="₁"&&input.value[input.selectionStart-1]===" ");
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Split native selector emitted assembly");
   const normalFetch="R′T₀: AR ← PC\nR′T₁: IR ← M[AR], PC ← PC + 1\nR′T₂: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\nI′ D₇ T₃ rB₁₀: E ← 0, SC ← 0";
   setSource(normalFetch);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLE");
   setSource(normalFetch.replaceAll("\n","; "));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLE");
   // Render and convert the grouped pointer through the installed workbench.
   const wrappedPointer="#@mano-word A123\nT₃: IF (1 = I) THEN (AR := M(AR)); D2T4: DR ← M[AR]; D2T5: AC ← DR, SC ← 0";
   setSource(wrappedPointer);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA I 123");
   setSource(wrappedPointer.replace("A123","2123"));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_WORD_MISMATCH"));
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Contradictory indirect bit left Assembly or export available");
   // Use real WebView input and Rust IPC for grouped sums and omitted carry.
   const wrappedSum="#@mano-word 1123\nD1T4: DR ← M[AR]; D1T5: AC ← (DR + AC), E ← Cout, SC ← 0";
   setSource(wrappedSum);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="ADD 123");
   setSource(wrappedSum.replace(", E ← Cout",""));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>!!document.querySelector('[data-testid="rtl-error"]'));
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Missing carry after a grouped sum left Assembly or export available");
   // BEGIN complete decoder-vector installed check
   const completeVector="D۰، d١, D₂, d3، D۴, D٥، D₆, D۷";
   const expandedFetch=normalFetch.replace("D₀, …, D₇",completeVector);
   setSource(expandedFetch);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLE");
   setSource(expandedFetch.replace("D۴, D٥","D٥, D۴"));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>!!document.querySelector('[data-testid="rtl-error"]'));
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Reordered decoder vector left output or export available");
   // END complete decoder-vector installed check
   setSource(normalFetch.replace("R′T₀","RT0"));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_INTERRUPT_CYCLE"));
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("An interrupt-cycle qualifier was treated as normal fetch");
   // BEGIN localized selector installed check
   // Keep the new scanner bound to real WebView input and native IPC. A
   // localized bit number is valid, but a localized strict constant is not. The SPA condition deliberately places its literal first.
   const localizedTrace="D۷ I′ T۳ rB۴: IF 0 = AC(۱۵) THEN PC ← PC + 1, SC ← 0\nD٧ I T۳ pB۱۱: AC[۷:۰] ← INPR, FGI ← 0, SC ← 0\nD۷ I′ T۳ rB۷: AC ← SHR(AC), AC(۱۵) ← E, E ← AC(۰), SC ← 0";
   const localizedExpected="SPA\nINP\nCIR";
   setSource(localizedTrace);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value===localizedExpected);
   await wait(()=>!document.querySelector('[data-testid="rtl-export"]')?.disabled);
   const invalidLine="T۳: IF AC(۱۵) = 0 THEN PC ← PC + ۱, SC ← 0";
   setSource(localizedTrace+"\n"+invalidLine);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>!!document.querySelector('[data-testid="rtl-error"]')?.textContent);
   const localizedError=document.querySelector('[data-testid="rtl-error"]').textContent;
   if(!localizedError.includes("RTL_LOCALIZED_DIGIT"))throw Error("Native localized constant diagnostic changed: "+localizedError);
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Invalid localized constant left partial output");
   document.querySelector('[data-testid="rtl-error"]').click();
   await wait(()=>document.activeElement===input&&input.value.slice(input.selectionStart,input.selectionEnd)==="۱"&&input.value.slice(0,input.selectionStart).split("\n").length===4);
   // Reject an ambiguous bare address, then accept the same digits with a radix.
   const bareAddress="AC ← M[۱۰۰]";
   setSource(bareAddress);
   await wait(()=>!document.querySelector('[data-testid="rtl-error"]'));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>!!document.querySelector('[data-testid="rtl-error"]')?.textContent);
   const bareError=document.querySelector('[data-testid="rtl-error"]');
   if(!bareError.textContent.includes("RTL_LOCALIZED_DIGIT")||!bareError.textContent.includes("HEX(۱۰۰)"))throw Error("Native bare address did not explain its radix: "+bareError.textContent);
   if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Invalid bare address left Assembly or export available");
   bareError.click();
   await wait(()=>document.activeElement===input&&input.selectionStart===bareAddress.indexOf("۱")&&input.selectionEnd===input.selectionStart+1);
   const explicitAddress="AC ← M[HEX(۱۰۰)]";
   setSource(explicitAddress);
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA 100"&&!document.querySelector('[data-testid="rtl-export"]')?.disabled);
   // END localized selector installed check
   // BEGIN precise prefix installed check
   // Start with valid work, select the exact bad character, and repair only that selection.
   for(const [malformed, marker, replacement, code, expected] of [
    ["D۲T۴   Ｘ: DR ← M[AR]; D۲T۵: AC ← DR, SC ← 0","Ｘ","","RTL_TIMING","CLE\nLDA X"],
    ["D۷I′T₃rB ۱؟: AC ← 0, SC ← 0","؟","۱","RTL_CONTROL","CLE\nCLA"],
    ["D۷ I′ T۳T: AC ← 0, SC ← 0","T","","RTL_TIMING","CLE\nCLA"],
    ["D۷\uFEFF I′ T۳: AC ← 0, SC ← 0","\uFEFF","","RTL_BOM","CLE\nCLA"],
   ]){
    const source="# Classroom trace\nT₃: E ← 0, SC ← 0; "+malformed;
    setSource(source);
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.split(/\W+/u).includes(code));
    if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Malformed prefix left partial output or export available");
    document.querySelector('[data-testid="rtl-error"]').click();
    const offset=source.lastIndexOf(marker);
    await wait(()=>document.activeElement===input&&input.selectionStart===offset&&input.selectionEnd===offset+marker.length);
    setSource(input.value.slice(0,input.selectionStart)+replacement+input.value.slice(input.selectionEnd));
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value===expected&&!document.querySelector('[data-testid="rtl-export"]')?.disabled);
   }
   // An inline timing label must select the timed dialect even after :=.
   const inlineMixed="# Classroom trace\n\u2003 AC := 0, SC ← 0; \u2003D۷ I′ T۳ rB۱۰: E ← 0, SC ← 0";
   const firstGroup=inlineMixed.indexOf("AC");
   for(const inlineMode of ["auto","guided"]){
    mode.value=inlineMode;mode.dispatchEvent(new Event("change",{bubbles:true}));
    setSource(inlineMixed);
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.split(/\W+/u).includes("RTL_TIMING"));
    if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Mixed inline dialects exposed output or export");
    document.querySelector('[data-testid="rtl-error"]').click();
    await wait(()=>document.activeElement===input&&input.selectionStart===firstGroup&&input.selectionEnd===firstGroup+1);
    setSource(input.value.slice(0,input.selectionStart)+"T3: "+input.value.slice(input.selectionStart));
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nCLE"&&!document.querySelector('[data-testid="rtl-export"]')?.disabled);
   }
   mode.value="auto";mode.dispatchEvent(new Event("change",{bubbles:true}));
   // BEGIN execution divergence installed check
   // First a real instruction succeeds, then the subsequent BSA trace must
   // fail atomically and point past its known-good write/increment group.
   for(const [source,marker,code] of [
    ["T٣: E ← 0, SC ← 0\nD5T4: M[AR] ← PC, AR ← AR + 1؛\u2003D5T5: PC ← DR, SC ← 0","D5T5","RTL_TIMED_NO_EQUIVALENT"],
    ["E ← 0\nM[AR] ← PC, AR ← AR + 1؛\u2003PC ← DR","PC ← DR","RTL_UNTIMED_NO_EQUIVALENT"],
   ]){
    const fixed=source.replace("PC ← DR","PC ← AR");
    const hasRepairedOutput=()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLE\nBSA X"&&!document.querySelector('[data-testid="rtl-export"]')?.disabled;
    setSource(fixed);
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(hasRepairedOutput);
    setSource(source);
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.split(/\W+/u).includes(code));
    if(document.querySelector('[data-testid="rtl-output"]')?.value!==""||!document.querySelector('[data-testid="rtl-export"]')?.disabled)throw Error("Divergent execution exposed assembly or export");
    document.querySelector('[data-testid="rtl-error"]').click();
    const offset=source.lastIndexOf(marker);
    await wait(()=>document.activeElement===input&&input.selectionStart===offset&&input.selectionEnd===offset+1);
    setSource(fixed);
    await clickWhenEnabled('[data-testid="rtl-convert"]',41);
    await wait(hasRepairedOutput);
   }
   // END execution divergence installed check
   setSource(localizedTrace+"\n"+invalidLine);
   // END precise prefix installed check
   const retainedDraft=input.value;
   document.querySelector('[data-testid="rtl-library-toggle"]').click();
   await wait(()=>!!document.querySelector('[data-testid="rtl-example-search"]'));
   const search=document.querySelector('[data-testid="rtl-example-search"]');
   const setExampleSearch=value=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(search,value);
    search.dispatchEvent(new Event("input",{bubbles:true}));
   };
   setExampleSearch(completeVector);
   await wait(()=>!!document.querySelector('[data-preview-example="normal-fetch"]'));
   await clickWhenEnabled('[data-testid="rtl-library-load"]',18);
   await clickWhenEnabled('[data-testid="rtl-example-cancel"]',18);
   // A click schedules a React commit. Do not treat the previous prompt
   // as evidence of a second load or click a still-disabled load button.
   await wait(()=>!document.querySelector('[data-testid="rtl-example-cancel"]')&&!document.querySelector('[data-testid="rtl-example-confirm"]'));
   if(input.value!==retainedDraft)throw Error("Keeping the draft changed it");
   await clickWhenEnabled('[data-testid="rtl-library-load"]',18);
   await clickWhenEnabled('[data-testid="rtl-example-confirm"]',18);
   await wait(()=>mode.value==="timed"&&input.value.includes("D₀…D₇"));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLE");
   // The example library intentionally retains its query while collapsed.
   // Return this probe to the unfiltered catalogue before the later full audit.
   setExampleSearch("");
   await wait(()=>document.querySelectorAll("#rtl-example-content [data-example]").length===
    Number(document.querySelector('[data-testid="rtl-library-toggle"]').dataset.exampleCount));
   document.querySelector('[data-testid="rtl-library-toggle"]').click();
   mode.value="timed";mode.dispatchEvent(new Event("change",{bubbles:true}));
   setSource(decoderTrace);
   await wait(()=>!document.querySelector('[data-testid="rtl-error"]'));
   await clickWhenEnabled('[data-testid="rtl-convert"]',41);
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value===expectedDecoderOutput);
   setSource("D1T4: DR ← M(AR)\nD1T5: AC ← AC + DR, SC ← 0");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_MISSING_CARRY"));
   if(document.querySelector('[data-testid="rtl-output"]').value!=="")throw Error("Incomplete carry emitted assembly");
   mode.value="guided";mode.dispatchEvent(new Event("change",{bubbles:true}));
   setSource("AC ← 1");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nINC"&&document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_DATA_STATE_ONLY"));
   if(!document.querySelector('[data-testid="rtl-export"]').disabled)throw Error("Unlabeled guided export permitted");
   setSource("AC ← 0b101");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nCLE\nINC\nCIL\nCIL\nINC"&&document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_CLEARS_E"));
   if(!document.querySelector('[data-testid="rtl-export"]').disabled)throw Error("Unlabeled clobbering export permitted");
   setSource("AC ← 0o2 + (0x1 × 3)");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nCLE\nINC\nCIL\nCIL\nINC"&&document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_CLEARS_E"));
   setSource("AC ← ۰o۲ + (0x١ × ٣)");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nCLE\nINC\nCIL\nCIL\nINC"&&document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_CLEARS_E"));
   setSource("AC ← 10 ÷ 0");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_DIV_ZERO"));
   if(document.querySelector('[data-testid="rtl-output"]').value!=="")throw Error("Invalid expression emitted assembly");
   setSource("AC ← AC ⊕ 0x0001");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_BITWISE_PRESERVES_E"));
   const bitwiseOutput=document.querySelector('[data-testid="rtl-output"]').value;
   if(bitwiseOutput!==["CIR","CME",...Array(16).fill("CIR")].join("\n"))throw Error("Native bitwise sequence differs from literal expected");
   if(!document.querySelector('[data-testid="rtl-export"]').disabled||document.querySelector('[data-testid="rtl-export-guided"]').disabled)throw Error("Bitwise export classification mismatch");
   setSource("AC ← AC - 2");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CMA\nINC\nINC\nCMA"&&document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_WRAP16"));
   setSource("M[200] ← 1");
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nINC\nSTA 200"&&document.querySelector('[data-testid="rtl-guidance"]')?.textContent.includes("MANO_SEQUENCE_STORE_CLOBBERS_AC"));
   if(!document.querySelector('[data-testid="rtl-export"]').disabled)throw Error("Unlabeled guided store export permitted");
   // Installed desktop guided exports use native IPC and the atomic disk writer,
   // not the browser Blob fallback used by the browser-preview test.
   stage=40;
   document.querySelector('[data-testid="rtl-export-guided"]').click();
   await waitGuided();
   await wait(()=>document.querySelector('[data-testid="rtl-status"]')?.textContent.includes("program.guided.asm"));
   document.querySelector('[data-testid="rtl-library-toggle"]').click();
   const catalogCount=Number(document.querySelector('[data-testid="rtl-library-toggle"]')?.dataset.exampleCount);
   const catalogRows=()=>[...document.querySelectorAll("#rtl-example-content [data-example]")];
   // Keep the twenty-entry coverage floor, but verify every declared example
   // even when new lessons expand the catalogue.
   if(!Number.isSafeInteger(catalogCount)||catalogCount<20)throw Error("Invalid installed catalogue count: "+catalogCount);
   try{await wait(()=>catalogRows().length===catalogCount);}
   catch{throw Error(`Installed RTL catalogue row mismatch: expected ${catalogCount}, got ${catalogRows().length}`);}
   const rowsToVerify=catalogRows();
   if(new Set(rowsToVerify.map(row=>row.dataset.example)).size!==catalogCount)throw Error("The installed RTL catalogue contains duplicate IDs");
   for(const button of rowsToVerify){
    button.click();
    await wait(()=>document.querySelector("[data-preview-example]")?.dataset.previewExample===button.dataset.example);
    const preview=document.querySelector("[data-preview-example]");
    const [source,expected]=[...preview.querySelectorAll("pre")].map(p=>p.textContent);
    const result=await invoke("translate_rtl",{source,mode:preview.dataset.previewMode});
    if(result.assembly!==expected)throw Error("Catalog mismatch: "+button.dataset.example+" got "+result.assembly);
   }
   // Real native translation and isolated CPU trace, via the actual lesson UI.
   stage=13;
   for(const [id,expected] of [["logical-shift-zero","A003 · E=1"],["arithmetic-shift-full","FFFF · E=1"],["rotate-carry-left","001E · E=1"],["rotate-carry-full","A003 · E=1"]]){
    document.querySelector('[data-example="'+id+'"]').click();
    await wait(()=>document.querySelector('[data-preview-example]')?.dataset.previewExample===id);
    await clickWhenEnabled('[data-testid="shift-native-verify"]',13);
    await wait(()=>["match","mismatch","error"].includes(document.querySelector('[data-testid="shift-native-status"]')?.dataset.status));
    if(document.querySelector('[data-testid="shift-native-status"]').dataset.status!=="match"||document.querySelector('[data-testid="shift-final"]').textContent!==expected)throw Error("Native shift lesson mismatch: "+id);
   }
   // Exercise all three constant-mask lessons through the same actual native engine.
   for(const [id,expected] of [["mask-and","005A · E=1"],["mask-or","A55B · E=1"],["mask-xor","0FF0 · E=1"]]){
    document.querySelector('[data-example="'+id+'"]').click();
    await wait(()=>document.querySelector('[data-preview-example]')?.dataset.previewExample===id);
    await clickWhenEnabled('[data-testid="mask-native-verify"]',13);
    await wait(()=>["match","mismatch","error"].includes(document.querySelector('[data-testid="mask-native-status"]')?.dataset.status));
    if(document.querySelector('[data-testid="mask-native-status"]').dataset.status!=="match"||document.querySelector('[data-testid="mask-final"]').textContent!==expected)throw Error("Native mask lesson mismatch: "+id);
   }
   // Unsigned quotient/remainder: exact native data, including E rules.
   for(const [id,expected] of [["divide-unsigned","52AD · E=1"],["remainder-unsigned","0003 · E=0"],["divide-identity","A55B · E=1"],["remainder-high","255B · E=0"]]){
    document.querySelector('[data-example="'+id+'"]').click();
    await wait(()=>document.querySelector('[data-preview-example]')?.dataset.previewExample===id);
    await clickWhenEnabled('[data-testid="division-native-verify"]',13);
    await wait(()=>["match","mismatch","error"].includes(document.querySelector('[data-testid="division-native-status"]')?.dataset.status));
    if(document.querySelector('[data-testid="division-native-status"]').dataset.status!=="match"||document.querySelector('[data-testid="division-final"]').textContent!==expected)throw Error("Native division lesson mismatch: "+id);
   }
   // Scratch multiplication checks every clock including actual memory reads/writes.
   for(const id of ["multiply","multiply-scratch-zero","multiply-scratch-full","scratch-add","scratch-subtract"]){
    document.querySelector('[data-example="'+id+'"]').click();
    await wait(()=>document.querySelector('[data-preview-example]')?.dataset.previewExample===id);
    await clickWhenEnabled('[data-testid="multiply-native-verify"]',13);
    await wait(()=>["match","mismatch","error"].includes(document.querySelector('[data-testid="multiply-native-status"]')?.dataset.status));
    if(document.querySelector('[data-testid="multiply-native-status"]').dataset.status!=="match")throw Error("Native scratch multiplication mismatch: "+id);
    await clickWhenEnabled('[data-testid="multiply-last"]',13);
    await wait(()=>document.querySelector('[data-testid="multiply-scratch"]')?.textContent==="A55B");
   }
   document.querySelector('[data-example="arithmetic-shift-right"]').click();
   await wait(()=>document.querySelector('[data-preview-example]')?.dataset.previewExample==="arithmetic-shift-right");
   const shiftInput=document.querySelector('[data-testid="shift-initial-ac"]');
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(shiftInput,"0001");shiftInput.dispatchEvent(new Event("input",{bubbles:true}));
   await wait(()=>document.querySelector('[data-testid="shift-final"]')?.textContent==="0000 · E=1");
   await clickWhenEnabled('[data-testid="shift-native-verify"]',13);
   await wait(()=>["match","mismatch","error"].includes(document.querySelector('[data-testid="shift-native-status"]')?.dataset.status));
   if(document.querySelector('[data-testid="shift-native-status"]').dataset.status!=="match")throw Error("Native positive SPA skip lesson mismatch");
   const cpuDraftBeforeShift=document.querySelector('[data-testid="cpu-source"]').value;
   document.querySelector('[data-testid="shift-replay"] summary').click();
   const replayProgram=document.querySelector('[data-testid="shift-replay-program"]').textContent;
   if(!replayProgram.includes("# MANO_SEQUENCE_ARITHMETIC_SHIFT_E\n")||!replayProgram.includes("ORG 200\nHEX 0001\nEND"))throw Error("Native shift replay provenance mismatch");
   await clickWhenEnabled('[data-testid="shift-send-cpu"]',13);
   await wait(()=>!!document.querySelector('[data-testid="cpu-rtl-cancel"]'));
   document.querySelector('[data-testid="cpu-rtl-cancel"]').click();
   await wait(()=>!document.querySelector('[data-testid="cpu-rtl-cancel"]'));
   if(document.querySelector('[data-testid="cpu-source"]').value!==cpuDraftBeforeShift)throw Error("Shift handoff cancellation replaced CPU draft");
   document.querySelector('[data-testid="nav-rtl"]').click();
   await wait(()=>document.querySelector('[data-testid="shift-native-status"]')?.dataset.status==="match");
   await clickWhenEnabled('[data-testid="shift-send-cpu"]',13);
   await wait(()=>!!document.querySelector('[data-testid="cpu-rtl-confirm"]'));
   document.querySelector('[data-testid="cpu-rtl-confirm"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-source"]').value===replayProgram);
   await wait(()=>document.querySelector('[data-testid="cpu-incomplete-choice"]'));
   const traceLimit=document.querySelector('[data-testid="cpu-limit"]'),oldTraceLimit=traceLimit.value;
   traceLimit.value="512";traceLimit.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>traceLimit.value==="512"&&document.querySelector('[data-testid="cpu-incomplete-choice"]'));
   if(!document.querySelector('[data-testid="cpu-run"]').disabled)throw Error("Guided shift replay bypassed warning");
   document.querySelector('[data-testid="cpu-incomplete-choice"]').click();
   await clickWhenEnabled('[data-testid="cpu-run"]',13);
   await wait(()=>document.querySelector('[data-testid="cpu-clock"]')?.textContent.includes("0 / 30"));
   document.querySelector('[data-testid="cpu-last"]').click();
   await wait(()=>document.querySelector('[data-register="AC"] strong')?.textContent==="0000"&&document.querySelector('[data-register="E"] strong')?.textContent==="1");
   const restoreCpu=document.querySelector('[data-testid="cpu-source"]');
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(restoreCpu,cpuDraftBeforeShift);restoreCpu.dispatchEvent(new Event("input",{bubbles:true}));
   await wait(()=>document.querySelector('[data-testid="cpu-source"]').value===cpuDraftBeforeShift);
   traceLimit.value=oldTraceLimit;traceLimit.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>traceLimit.value===oldTraceLimit);
   document.querySelector('[data-testid="nav-cpu"]').click();
   await wait(()=>!document.querySelector('[data-testid="cpu-panel"]')?.hidden);
   document.querySelector('[data-testid="cpu-run"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-clock"]')?.textContent.includes("0 / 21"));
   document.querySelector('[data-testid="cpu-next"]').click();
   await wait(()=>document.querySelector('[data-register="AR"] strong')?.textContent==="100");
   document.querySelector('[data-testid="cpu-last"]').click();
   await wait(()=>document.querySelector('[data-register="AC"] strong')?.textContent==="0001"&&document.querySelector('[data-register="E"] strong')?.textContent==="1");
   document.querySelector('[data-testid="cpu-prev"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-clock"]')?.textContent.startsWith("20 / 21"));
   const bounded=await invoke("trace_cpu",{source:"ORG 100\nBUN 100\nEND",limit:32});
   if(bounded.stop!=="LIMIT"||bounded.frames.length!==32)throw Error("CPU trace bound failed");
   const actual=await invoke("trace_cpu",{source:"ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, HEX FFFF\nB, DEC 2\nSUM, DEC 0\nEND",limit:128});
   if(actual.stop!=="HALT"||actual.frames.length!==21||!actual.frames.some(f=>f.memory_write?.[0]===0x302&&f.memory_write?.[1]===1))throw Error("Native trace semantics failed");
   if(actual.frames[1].memory_read?.[0]!==0x100||actual.frames[1].memory_read?.[1]!==0x2300||actual.frames[1].source_line!==2)throw Error("Fetch event/source mismatch");
   if(actual.frames[4].memory_read?.[0]!==0x300||actual.frames[4].memory_read?.[1]!==0xffff)throw Error("Operand event mismatch");
   if(actual.frames[16].memory_write?.[0]!==0x302||actual.frames[16].rtl!=="M[AR] ← AC")throw Error("Store event mismatch");
   const memory=()=>document.querySelector('[data-memory-address="302"] strong')?.textContent;
   const slider=document.querySelector('[data-testid="cpu-panel"] input[type="range"]');
   const seek=n=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(slider,String(n));slider.dispatchEvent(new Event("input",{bubbles:true}));slider.dispatchEvent(new Event("change",{bubbles:true}));};
   seek(16);await wait(()=>memory()==="0000");
   document.querySelector('[data-testid="cpu-next"]').click();
   await wait(()=>memory()==="0001"&&document.querySelector('[data-testid="cpu-transfer"]')?.getAttribute("aria-label")==="AC to MEMORY");
   document.querySelector('[data-testid="cpu-prev"]').click();
   await wait(()=>memory()==="0000");
   seek(2);await wait(()=>document.querySelector('[data-testid="cpu-transfer"]')?.getAttribute("aria-label")==="MEMORY to IR");
   const cpuSource=document.querySelector('[data-testid="cpu-source"]');
   document.querySelector('[data-testid="cpu-jump-source"]').click();
   await wait(()=>document.activeElement===cpuSource&&cpuSource.value.slice(cpuSource.selectionStart,cpuSource.selectionEnd)==="LDA A");
   if(!document.querySelector('[data-testid="cpu-clock"]')?.textContent.startsWith("2 / 21"))throw Error("Source jump altered the selected CPU clock");
   const originalCpuSource=cpuSource.value;
   const setCpuSource=value=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(cpuSource,value);cpuSource.dispatchEvent(new Event("input",{bubbles:true}));};
   // Use an in-memory File in the installed WebView. This checks the
   // application's import flow and real Rust trace, not the OS file chooser.
   const cpuNode=id=>document.querySelector('[data-testid="'+id+'"]');
   const importCpuFile=(kind,payload)=>{
    const files=new DataTransfer();
    const envelope={format:"mano-studio",version:1,kind,payload};
    files.items.add(new File(["\uFEFF"+JSON.stringify(envelope)],"cpu-classroom.mano",{type:"application/json"}));
    const input=cpuNode("cpu-file");
    input.files=files.files;
    input.dispatchEvent(new Event("change",{bubbles:true}));
   };
   const importedProgram="ORG 101\nCLA\nINC\nHLT\nEND";
   importCpuFile("rtl","AC ← 0");
   await wait(()=>cpuNode("cpu-file-error")?.textContent.includes("SOURCE_PROJECT_RTL"));
   if(!/RTL to Assembly|مبدل RTL به اسمبلی/.test(cpuNode("cpu-file-error").textContent))throw Error("Wrong-editor file diagnostic did not name the RTL workspace");
   if(cpuSource.value!==originalCpuSource||!cpuNode("cpu-clock")?.textContent.startsWith("2 / 21"))throw Error("Rejected CPU import changed the draft or trace");
   importCpuFile("asm",importedProgram.replace(/\n/g,"\r\n"));
   await wait(()=>document.activeElement===cpuNode("cpu-file-cancel"));
   if(cpuSource.value!==originalCpuSource||!cpuNode("cpu-clock")?.textContent.startsWith("2 / 21")||!cpuNode("cpu-run").disabled)throw Error("Pending CPU import changed the draft or trace");
   cpuNode("cpu-file-cancel").click();
   await wait(()=>!cpuNode("cpu-file-confirm")&&!cpuNode("cpu-run").disabled);
   if(cpuSource.value!==originalCpuSource||!cpuNode("cpu-clock")?.textContent.startsWith("2 / 21"))throw Error("Keeping the CPU draft changed the trace");
   importCpuFile("asm",importedProgram.replace(/\n/g,"\r\n"));
   await wait(()=>!!cpuNode("cpu-file-confirm"));
   cpuNode("cpu-file-confirm").click();
   await wait(()=>cpuSource.value===importedProgram&&!cpuNode("cpu-clock")&&!cpuNode("cpu-run").disabled);
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 12"));
   cpuNode("cpu-last").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("12 / 12")&&cpuNode("cpu-stop")?.textContent==="Halted"&&document.querySelector('[data-register="AC"] strong')?.textContent==="0001");
   const incompleteCpuProgram=[
    "CLA","HLT",
    "# Round-trip notice: original data words are not reproduced. Keep the original assembly.",
    "# Round-trip notice: the original memory layout is not reproduced.",
   ].join("\n");
   importCpuFile("asm",incompleteCpuProgram);
   await wait(()=>!!cpuNode("cpu-file-confirm"));
   cpuNode("cpu-file-confirm").click();
   await wait(()=>cpuSource.value===incompleteCpuProgram&&cpuNode("cpu-incomplete-notice")?.textContent.includes("memory layout"));
   if(!cpuNode("cpu-run").disabled||cpuNode("cpu-clock")||cpuNode("cpu-incomplete-choice")?.checked)throw Error("Incomplete Assembly did not wait for an explicit choice");
   cpuNode("cpu-incomplete-choice").click();
   await wait(()=>!cpuNode("cpu-run").disabled);
   if(cpuNode("cpu-clock"))throw Error("Acknowledging incomplete Assembly executed the draft");
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 8")&&cpuNode("cpu-stop")?.textContent==="Halted");
   setCpuSource(incompleteCpuProgram+"\n# classroom practice");
   await wait(()=>cpuNode("cpu-run").disabled&&cpuNode("cpu-incomplete-choice")?.checked===false&&!cpuNode("cpu-clock"));
   console.info("Installed Computer required a draft-specific choice before tracing incomplete Assembly.");
   const guidedCpuProgram="# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_DATA_STATE_ONLY\nCLA\nINC\nHLT";
   const guidedReverse=await invoke("translate_assembly",{source:guidedCpuProgram,mode:"compact"});
   if(guidedReverse.layout_omitted||guidedReverse.data_words!==0||
      !guidedReverse.rtl.includes("# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation."))throw Error("Guided Assembly provenance was lost or misclassified");
   const guidedRoundtrip=await invoke("translate_rtl",{source:guidedReverse.rtl,mode:"auto"});
   if(guidedRoundtrip.assembly!=="CLA\nINC\nHLT"||guidedRoundtrip.guidance)throw Error("Guided origin comment altered the reconstructed instructions");
   importCpuFile("asm",guidedCpuProgram);
   await wait(()=>!!cpuNode("cpu-file-confirm"));
   cpuNode("cpu-file-confirm").click();
   await wait(()=>cpuSource.value===guidedCpuProgram&&cpuNode("cpu-incomplete-notice")?.textContent.includes("guided sequence"));
   if(!cpuNode("cpu-run").disabled||cpuNode("cpu-clock"))throw Error("An annotated guided program appeared as ordinary executable Assembly");
   cpuNode("cpu-incomplete-choice").click();
   await wait(()=>!cpuNode("cpu-run").disabled);
   if(cpuNode("cpu-clock"))throw Error("Reviewing a guided program executed it");
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 12")&&cpuNode("cpu-stop")?.textContent==="Halted");
   const unresolvedCpuAddress="ORG 100\n  LDA MISSING ; placeholder\nHLT\nVALUE, DEC 5\nEND";
   setCpuSource(unresolvedCpuAddress);
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-error")?.textContent.includes("Line 2, column 7 · ASM_UNDEFINED_LABEL"));
   if(cpuNode("cpu-clock"))throw Error("Undefined address produced a CPU trace");
   cpuNode("cpu-jump-error").click();
   const unresolvedCpuOffset=unresolvedCpuAddress.indexOf("MISSING");
   await wait(()=>document.activeElement===cpuSource&&cpuSource.selectionStart===unresolvedCpuOffset&&cpuSource.selectionEnd===unresolvedCpuOffset+7);
   setCpuSource(cpuSource.value.slice(0,cpuSource.selectionStart)+"VALUE"+cpuSource.value.slice(cpuSource.selectionEnd));
   await wait(()=>cpuSource.value===unresolvedCpuAddress.replace("MISSING","VALUE")&&!cpuNode("cpu-run").disabled);
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Halted"&&!!cpuNode("cpu-clock"));
   cpuNode("cpu-last").click();
   await wait(()=>document.querySelector('[data-register="AC"] strong')?.textContent==="0005");
   console.info("Installed Computer selected only the undefined address and the repaired program halted with AC=0005.");
   const brokenCpuMarker="ORG 100\n   H\uFEFFLT\nEND";
   setCpuSource(brokenCpuMarker);
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-error")?.textContent.includes("Line 2, column 5 · ASM_BOM"));
   if(cpuNode("cpu-clock"))throw Error("Malformed Assembly produced a CPU trace");
   cpuNode("cpu-jump-error").click();
   await wait(()=>document.activeElement===cpuSource&&cpuSource.selectionStart===brokenCpuMarker.indexOf("\uFEFF")&&cpuSource.selectionEnd===cpuSource.selectionStart+1);
   setCpuSource(brokenCpuMarker.replace("\uFEFF",""));
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Halted"&&cpuNode("cpu-clock")?.textContent.startsWith("0 / 4"));
   setCpuSource("ORG 100\nEND");
   document.querySelector('[data-testid="cpu-run"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-error"]')?.textContent.includes("ASM_EMPTY"));
   if(document.querySelector('[data-testid="cpu-jump-error"]'))throw Error("Document-level CPU diagnostic points to a source line");
   // A store replaces the next source instruction. The native trace must
   // report the actual fetched word, not attribute it to the old source.
   const modifiedProgram="ORG 100\nLDA PATCH\nSTA TARGET\nTARGET, CLA\nHLT\nPATCH, HEX 7020\nEND";
   const modifiedTrace=await invoke("trace_cpu",{source:modifiedProgram,limit:32});
   if(modifiedTrace.stop!=="HALT"||modifiedTrace.frames.length!==19)throw Error("Self-modifying trace length/outcome mismatch");
   const storeFrame=modifiedTrace.frames[10],newFetch=modifiedTrace.frames[12];
   if(storeFrame.memory_write?.[0]!==0x102||storeFrame.memory_write?.[1]!==0x7020||storeFrame.source_line!==3)throw Error("Self-modifying store provenance mismatch");
   if(newFetch.memory_read?.[0]!==0x102||newFetch.memory_read?.[1]!==0x7020||newFetch.registers.ir!==0x7020||modifiedTrace.frames.slice(11,15).some(f=>f.source_line!==null))throw Error("Modified instruction attributed to stale source");
   if(modifiedTrace.frames[14].registers.ac!==0x7021||modifiedTrace.frames[16].source_line!==5)throw Error("Modified instruction execution or following source attribution mismatch");
   setCpuSource(modifiedProgram);
   await wait(()=>!cpuNode("cpu-run").disabled);
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 19"));
   const seekModified=n=>{const current=cpuNode("cpu-panel").querySelector('input[type="range"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(current,String(n));current.dispatchEvent(new Event("input",{bubbles:true}));current.dispatchEvent(new Event("change",{bubbles:true}));};
   seekModified(11);
   await wait(()=>cpuNode("cpu-jump-source")?.textContent.includes("3")&&!cpuNode("cpu-unmapped-source"));
   seekModified(12);
   await wait(()=>!cpuNode("cpu-jump-source")&&!cpuNode("cpu-unmapped-source"));
   seekModified(13);
   await wait(()=>!!cpuNode("cpu-unmapped-source")&&!cpuNode("cpu-jump-source"));
   seekModified(17);
   await wait(()=>cpuNode("cpu-jump-source")?.textContent.includes("5")&&!cpuNode("cpu-unmapped-source"));
   seekModified(13);
   await wait(()=>!!cpuNode("cpu-unmapped-source")&&!cpuNode("cpu-jump-source"));
   // Exercise the new debugger against the same immutable real native trace.
   const debugInput=(id,value)=>{const el=cpuNode(id);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,value);el.dispatchEvent(new Event("input",{bubbles:true}));};
   if(document.querySelectorAll('[data-testid="cpu-instruction-row"]').length!==4||!cpuNode("cpu-instruction-count").textContent.endsWith("4"))throw Error("Debugger instruction history mismatch");
   cpuNode("cpu-first").focus();
   cpuNode("cpu-first").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 19"));
   if(document.activeElement!==cpuNode("cpu-first")||cpuNode("cpu-first").getAttribute("aria-disabled")!=="true")throw Error("Replay lost keyboard focus at the initial clock");
   cpuNode("cpu-first").click();
   if(!cpuNode("cpu-clock").textContent.startsWith("0 / 19"))throw Error("Unavailable clock control did not remain inert");
   cpuNode("cpu-next-instruction").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("6 / 19"));
   cpuNode("cpu-next-instruction").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("11 / 19"));
   cpuNode("cpu-prev-instruction").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("6 / 19"));
   debugInput("cpu-watch-address","102");
   await wait(()=>cpuNode("cpu-next-match").getAttribute("aria-disabled")==="false");
   cpuNode("cpu-next-match").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("11 / 19")&&!!cpuNode("cpu-match-status"));
   debugInput("cpu-break-address","102");
   await wait(()=>cpuNode("cpu-next-match").getAttribute("aria-disabled")==="false");
   cpuNode("cpu-next-match").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("13 / 19")&&!!cpuNode("cpu-match-status")&&!!cpuNode("cpu-unmapped-source"));
   cpuNode("cpu-prev-match").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("11 / 19"));
   cpuNode("cpu-clear-markers").click();
   await wait(()=>cpuNode("cpu-next-match").getAttribute("aria-disabled")==="true"&&cpuNode("cpu-prev-match").getAttribute("aria-disabled")==="true");
   console.info("Installed Computer verified instruction navigation, data watch, fetch stop and modified source provenance on real native trace.");
   // Verify the same paging in the installed WebView with actual native clocks, not a transport fixture.
   const historyLimit=cpuNode("cpu-limit"),previousHistoryLimit=historyLimit.value;
   const changeHistoryLimit=value=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(historyLimit,value);historyLimit.dispatchEvent(new Event("change",{bubbles:true}));};
   changeHistoryLimit("512");
   setCpuSource("BUN 000");
   await wait(()=>!cpuNode("cpu-run").disabled);
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 512")&&cpuNode("cpu-instruction-history-page")?.textContent==="1–64 / 103");
   const historyRows=id=>document.querySelectorAll('[data-testid="'+id+'"]');
   if(historyRows("cpu-instruction-row").length!==64||historyRows("cpu-memory-event-row").length!==0)throw Error("Long trace rendered more than its visible window");
   cpuNode("cpu-last").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("512 / 512"));
   cpuNode("cpu-instruction-history-locate").click();
   await wait(()=>cpuNode("cpu-instruction-history-page")?.textContent==="65–103 / 103");
   if(historyRows("cpu-instruction-row").length!==39||!cpuNode("cpu-instruction-history").querySelector('tr[data-current="true"]'))throw Error("Native instruction history missed the selected clock");
   cpuNode("cpu-memory-history").querySelector("summary").click();
   await wait(()=>cpuNode("cpu-memory-history-page")?.textContent==="1–64 / 103");
   cpuNode("cpu-memory-history-locate").click();
   await wait(()=>cpuNode("cpu-memory-history-page")?.textContent==="65–103 / 103");
   const lastHistoryEvent=cpuNode("cpu-memory-history").querySelector('tr[data-current="true"] button');
   if(historyRows("cpu-memory-event-row").length!==39||lastHistoryEvent?.textContent!=="512")throw Error("Native memory history missed the fetched clock");
   cpuNode("cpu-memory-history").querySelector("summary").click();
   await wait(()=>historyRows("cpu-memory-event-row").length===0);
   changeHistoryLimit("32");
   await wait(()=>cpuNode("cpu-capture-evidence")?.dataset.captureState==="earlier");
   if(!cpuNode("cpu-clock").textContent.startsWith("512 / 512")||cpuNode("cpu-capture-evidence").dataset.recordedLimit!=="512")throw Error("Next capture limit discarded the previous 512-clock native evidence");
   cpuNode("cpu-run").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 32")&&cpuNode("cpu-capture-evidence")?.dataset.recordedLimit==="32");
   changeHistoryLimit(previousHistoryLimit);
   console.info("Installed Computer verified 512 native clocks, two history windows, the exact selected fetch and a new 32-clock capture without premature evidence loss.");
   // Real native live session, independent of immutable replay.
   setCpuSource("ORG 100\nINP\nSTA 300\nOUT\nHLT\nEND");
   await wait(()=>!cpuNode("cpu-run").disabled);
   cpuNode("cpu-live-controls").querySelector("summary").click();
   debugInput("cpu-live-ac","AB00");
   debugInput("cpu-live-input","42");
   cpuNode("cpu-live-e").click();cpuNode("cpu-live-fgi").click();
   await wait(()=>!cpuNode("cpu-live-start").disabled);
   cpuNode("cpu-live-start").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 0")&&document.querySelector('[data-register="AC"] strong')?.textContent==="AB00");
   debugInput("cpu-live-break","100");
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Stopped before fetch"&&!cpuNode("cpu-live-clock").disabled);
   if(!cpuNode("cpu-clock").textContent.startsWith("0 / 0"))throw Error("Live breakpoint executed a clock");
   cpuNode("cpu-live-clock").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("1 / 1")&&!cpuNode("cpu-live-instruction").disabled);
   cpuNode("cpu-live-instruction").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("4 / 4")&&document.querySelector('[data-register="AC"] strong')?.textContent==="AB42"&&!cpuNode("cpu-live-instruction").disabled);
   cpuNode("cpu-live-instruction").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("9 / 9")&&cpuNode("cpu-write")?.textContent.includes("AB42"));
   cpuNode("cpu-first").click();
   await wait(()=>cpuNode("cpu-live-instruction").disabled&&!!cpuNode("cpu-live-latest"));
   cpuNode("cpu-live-latest").click();
   await wait(()=>!cpuNode("cpu-live-instruction").disabled);
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Halted"&&cpuNode("cpu-clock")?.textContent.startsWith("17 / 17"));
   if(!cpuNode("cpu-live-continue").disabled||!cpuNode("cpu-panel").textContent.includes("OUTR = 42"))throw Error("Live terminal outcome mismatch");
   cpuNode("cpu-live-end").click();
   await wait(()=>!cpuNode("cpu-live-continue")&&cpuNode("cpu-clock")?.textContent.startsWith("17 / 17"));
   cpuNode("cpu-live-controls").querySelector("summary").click();
   console.info("Installed Computer verified real live session, pre-fetch breakpoint, partial-instruction resume, memory write, I/O and terminal state.");
   setCpuSource("ORG 100\nINP\nSTA 300\nOUT\nINP\nHLT\nEND");
   await wait(()=>!cpuNode("cpu-run").disabled);
   cpuNode("cpu-live-controls").querySelector("summary").click();
   if(cpuNode("cpu-live-fgi").checked)cpuNode("cpu-live-fgi").click();
   if(!cpuNode("cpu-live-fgo").checked)cpuNode("cpu-live-fgo").click();
   cpuNode("cpu-live-start").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 0")&&!cpuNode("cpu-device-input").disabled);
   debugInput("cpu-live-break","");
   debugInput("cpu-live-watch","300");
   debugInput("cpu-device-byte","42");
   cpuNode("cpu-device-input").click();
   await wait(()=>!!cpuNode("cpu-device-snapshot")&&cpuNode("cpu-device-input").disabled&&!!cpuNode("cpu-device-history")&&cpuNode("cpu-panel").textContent.includes("FGI = 1")&&!cpuNode("cpu-live-continue").disabled);
   if(!cpuNode("cpu-clock").textContent.startsWith("0 / 0"))throw Error("Device input fabricated a CPU clock");
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Stopped after memory access"&&cpuNode("cpu-clock")?.textContent.startsWith("9 / 9")&&cpuNode("cpu-write")?.textContent.includes("AB42")&&!cpuNode("cpu-live-instruction").disabled);
   cpuNode("cpu-live-instruction").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("13 / 13")&&!cpuNode("cpu-device-ack").disabled);
   cpuNode("cpu-device-ack").click();
   await wait(()=>cpuNode("cpu-device-ack").disabled&&cpuNode("cpu-panel").textContent.includes("FGO = 1")&&!cpuNode("cpu-device-input").disabled);
   debugInput("cpu-device-byte","7F");
   cpuNode("cpu-device-input").click();
   await wait(()=>cpuNode("cpu-device-history").querySelectorAll("tbody tr").length===3&&!cpuNode("cpu-live-continue").disabled);
   if(!cpuNode("cpu-clock").textContent.startsWith("13 / 13"))throw Error("Device event changed clock count");
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Halted"&&cpuNode("cpu-clock")?.textContent.startsWith("21 / 21")&&document.querySelector('[data-register="AC"] strong')?.textContent==="AB7F");
   cpuNode("cpu-first").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 21")&&!!cpuNode("cpu-device-snapshot")&&cpuNode("cpu-panel").textContent.includes("INPR = 42"));
   cpuNode("cpu-live-latest").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("21 / 21")&&!cpuNode("cpu-device-snapshot"));
   cpuNode("cpu-live-end").click();
   await wait(()=>!cpuNode("cpu-live-continue"));
   cpuNode("cpu-live-controls").querySelector("summary").click();
   console.info("Installed Computer verified live memory watch and asynchronous boundary device events without fabricated clocks.");
   const interruptProgram="ORG 100\nION\nCLA\nHLT\nORG 001\nINP\nION\nBUN I 000\nEND";
   cpuNode("cpu-interrupt-lesson").querySelector("summary").click();
   cpuNode("cpu-load-interrupt-example").click();
   await wait(()=>!!cpuNode("cpu-example-confirm"));
   cpuNode("cpu-example-confirm").click();
   await wait(()=>cpuNode("cpu-source").value===interruptProgram&&!cpuNode("cpu-start-interrupt-lesson").disabled);
   cpuNode("cpu-start-interrupt-lesson").click();
   await wait(()=>cpuNode("cpu-clock")?.textContent.startsWith("0 / 0")&&!!cpuNode("cpu-live-instruction")&&!cpuNode("cpu-live-instruction").disabled);
   cpuNode("cpu-live-controls").querySelector("summary").click();
   debugInput("cpu-live-break","102");debugInput("cpu-live-watch","000");
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Stopped after memory access"&&cpuNode("cpu-clock")?.textContent.startsWith("10 / 10")&&cpuNode("cpu-write")?.textContent.includes("0102")&&!cpuNode("cpu-live-instruction").disabled);
   if(!cpuNode("cpu-interrupt-cycle")||cpuNode("cpu-jump-source")||cpuNode("cpu-unmapped-source")||!cpuNode("cpu-transfer")?.textContent.includes("TR"))throw Error("Interrupt write source or bus provenance mismatch");
   cpuNode("cpu-live-instruction").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Interrupt cycle complete"&&cpuNode("cpu-clock")?.textContent.startsWith("11 / 11")&&cpuNode("cpu-interrupt-registers")?.textContent.includes("R = 0")&&!cpuNode("cpu-live-continue").disabled);
   debugInput("cpu-live-watch","");
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Stopped before fetch"&&cpuNode("cpu-clock")?.textContent.startsWith("24 / 24")&&!cpuNode("cpu-live-continue").disabled);
   cpuNode("cpu-live-continue").click();
   await wait(()=>cpuNode("cpu-stop")?.textContent==="Halted"&&cpuNode("cpu-clock")?.textContent.startsWith("28 / 28")&&cpuNode("cpu-interrupt-count")?.textContent.endsWith("1"));
   if(document.querySelectorAll('[data-testid="cpu-interrupt-checkpoint"][data-result="pass"]').length!==8||!cpuNode("cpu-instruction-count").textContent.endsWith("6"))throw Error("Native interrupt lesson checkpoint mismatch");
   cpuNode("cpu-trace-report").querySelector("summary").click();
   await wait(()=>cpuNode("cpu-report-metric-0")?.textContent==="28"&&cpuNode("cpu-report-metric-1")?.textContent==="6"&&cpuNode("cpu-report-metric-2")?.textContent==="1");
   if(cpuNode("cpu-report-memory-row")?.textContent!=="00000000102110")throw Error("Trace report memory diff mismatch");
   cpuNode("cpu-report-json").click();
   await wait(()=>cpuNode("cpu-report-status")?.textContent.includes("Report saved:")&&!cpuNode("cpu-report-csv").disabled);
   cpuNode("cpu-report-csv").click();
   await wait(()=>cpuNode("cpu-report-status")?.textContent.includes("trace.csv")&&!cpuNode("cpu-report-json").disabled);
   const reportEvidence=await invoke("export_count",{});
   if(reportEvidence.trace_count!==2||reportEvidence.failure!==0)throw Error("Trace reports did not pass native disk verification");
   cpuNode("cpu-trace-report").querySelector("summary").click();
   seekModified(9);
   await wait(()=>cpuNode("cpu-clock")?.textContent.includes("RT0")&&cpuNode("cpu-interrupt-registers")?.textContent.includes("TR = 0102"));
   seekModified(10);
   await wait(()=>cpuNode("cpu-transfer")?.textContent.includes("TR")&&!!cpuNode("cpu-interrupt-cycle"));
   cpuNode("cpu-live-end").click();await wait(()=>!cpuNode("cpu-live-continue"));
   cpuNode("cpu-live-controls").querySelector("summary").click();
   cpuNode("cpu-interrupt-lesson").querySelector("summary").click();
   console.info("Installed Computer verified textbook interrupt request, RT0–RT2, saved PC watchpoint, service return, source provenance and eight educational checkpoints.");
   setCpuSource(originalCpuSource);


   stage=14;
   document.querySelector('[aria-label="Circuit lab"]')?.click();
   await wait(()=>!!document.querySelector('[data-testid="circuit-experiment"]'));
   const selectExperiment=kind=>{const el=document.querySelector('[data-testid="circuit-experiment"]');el.value=kind;el.dispatchEvent(new Event("change",{bubbles:true}));};
   selectExperiment("mux");
   await wait(()=>document.querySelector('[data-node="G2"]')&&document.querySelector('[data-probe="Y"]')?.textContent==="0");
   document.querySelector('[data-testid="truth-toggle"]').click();
   await wait(()=>!!document.querySelector('[data-testid="truth-generate"]')&&!document.querySelector('[data-testid="truth-generate"]').disabled);
   document.querySelector('[data-testid="truth-generate"]').click();
   await wait(()=>document.querySelectorAll("[data-truth-row]").length===8);
   const getRows=n=>[...document.querySelectorAll("[data-truth-row]")].map(r=>[...r.querySelectorAll("td")].slice(0,n).map(c=>c.textContent).join("")).join(",");
   if(getRows(4)!=="0000,0010,0100,0111,1001,1011,1100,1111")throw Error("Native multiplexer table mismatch");
   selectExperiment("decoder");
   await wait(()=>document.querySelector('[data-node="Y3"]')&&document.querySelectorAll("[data-truth-row]").length===0);
   document.querySelector('[data-testid="truth-generate"]').click();
   await wait(()=>document.querySelectorAll("[data-truth-row]").length===4);
   if(getRows(6)!=="001000,010100,100010,110001")throw Error("Native decoder table mismatch");
   stage=12;
   // Legacy migration verification stays in memory. Do not invoke a picker or save.
   const legacyCircuit={format:"mano-logic",version:1,inputs:["LegacyA","LegacyB"],
    gates:[{output:"LegacyXor",op:"XOR",inputs:["LegacyA","LegacyB"]},{output:"LegacyAnd",op:"AND",inputs:["LegacyA","LegacyB"]}],
    outputs:[["LegacySum","LegacyXor"],["LegacyCarry","LegacyAnd"]]};
   const openLegacyCircuit=(name,body)=>{
    const picker=document.querySelector('[data-testid="project-file"]');
    const data=new DataTransfer();
    data.items.add(new File([JSON.stringify(body)],name,{type:"application/json"}));
    picker.files=data.files;
    picker.dispatchEvent(new Event("change",{bubbles:true}));
   };
   const legacyProbe=()=>[...document.querySelectorAll('[data-probe="LegacySum"],[data-probe="LegacyCarry"]')].map(e=>e.textContent).join("");
   const legacyLoaded=()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="status"
    &&document.querySelector('[data-testid="outputs"]')?.dataset.engine==="rust"&&legacyProbe()==="00";
   for(const [name,body] of [
    ["legacy-v1.mano-logic.json",legacyCircuit],
    ["legacy-v1.mano",{format:"mano-studio",version:1,kind:"circuit",payload:legacyCircuit}],
   ]){
    const edited=legacyProbe()==="10";
    openLegacyCircuit(name,body);
    if(edited){
     const circuitControl=id=>document.querySelector('[data-testid="'+id+'"]');
     await wait(()=>document.activeElement===circuitControl("project-replace-keep"));
     if(legacyProbe()!=="10")throw Error("Pending legacy project replaced the edited circuit");
     circuitControl("project-replace-keep").click();
     await wait(()=>!circuitControl("project-replace-prompt"));
     if(legacyProbe()!=="10")throw Error("Keeping the legacy project changed its output");
     openLegacyCircuit(name,body);
     await wait(()=>!!circuitControl("project-replace-confirm"));
     circuitControl("project-replace-confirm").click();
    }
    await wait(legacyLoaded);
    for(const [id,bits] of [["LegacyA","10"],["LegacyB","01"],["LegacyA","10"]]){
     document.querySelector('[data-node="'+id+'"]').dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
     await wait(()=>legacyProbe()===bits);
    }
    openLegacyCircuit("unexpected-layout.mano-logic.json",{...legacyCircuit,positions:[["LegacyA",40,50]]});
    await wait(()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="alert");
    if(legacyProbe()!=="10"||document.querySelectorAll(".wire").length!==6)throw Error("Invalid legacy layout replaced the current circuit");
   }
   const circuitButton=id=>document.querySelector('[data-testid="'+id+'"]');
   circuitButton("project-new").click();
   await wait(()=>document.activeElement===circuitButton("project-replace-keep"));
   if(legacyProbe()!=="10")throw Error("Starting a blank circuit replaced an edited project before confirmation");
   circuitButton("project-replace-keep").click();
   await wait(()=>!circuitButton("project-replace-prompt"));
   if(legacyProbe()!=="10")throw Error("Keeping an edited circuit changed its native simulator output");
   circuitButton("project-new").click();
   await wait(()=>!!circuitButton("project-replace-confirm"));
   circuitButton("project-replace-confirm").click();
   await wait(()=>document.querySelectorAll("[data-node]").length===0);
   document.querySelector('[aria-label="Undo"]').click();
   await wait(()=>legacyProbe()==="10"&&document.querySelectorAll(".wire").length===6);
   stage=15;
   document.querySelector('[data-testid="nav-sequential"]').click();
   await wait(()=>!document.querySelector('[data-testid="seq-panel"]')?.hidden);
   document.querySelector('[data-testid="seq-run"]').click();
   const qBits=()=>[...document.querySelectorAll("[data-seq-q]")].map(e=>e.textContent).join("");
   await wait(()=>qBits()==="01110");
   document.querySelector('[data-testid="seq-a-2"]').click();
   await wait(()=>qBits()==="—————");
   document.querySelector('[data-testid="seq-run"]').click();
   await wait(()=>qBits()==="01110");
   const sr=await invoke("trace_flip_flop",{kind:"SR",initial:false,samples:[{clock:true,a:true,b:true},{clock:false,a:false,b:true},{clock:true,a:false,b:true}]});
   if(sr[0].q!==null||!sr[0].forbidden||sr[1].q!==null||sr[2].q!==false)throw Error("SR unknown/recovery mismatch");
   const jk=await invoke("trace_flip_flop",{kind:"JK",initial:false,samples:[{clock:true,a:true,b:true},{clock:true,a:true,b:true},{clock:false,a:true,b:true},{clock:true,a:true,b:true}]});
   if(jk.map(f=>Number(f.q)).join("")!=="1110")throw Error("JK rising-edge mismatch");
   stage=16;
   document.querySelector('[data-testid="seq-register-tab"]').click();
   await wait(()=>!!document.querySelector('[data-testid="reg-run"]')?.getClientRects().length);
   document.querySelector('[data-testid="reg-run"]').click();
   await wait(()=>[...document.querySelectorAll("[data-reg-value]")].map(e=>e.textContent).join(",")==="1110,1111,1111,0000,0000,0001");
   const sample={clock:true,reset:false,load:false,enable:true,data:0,serial:true,down:false};
   const left=await invoke("trace_register",{kind:"LEFT",width:4,initial:9,samples:[sample]});
   if(left[0].value!==3||left[0].shifted_out!==true)throw Error("Left register shift mismatch");
   const right=await invoke("trace_register",{kind:"RIGHT",width:4,initial:9,samples:[sample]});
   if(right[0].value!==12||right[0].shifted_out!==true)throw Error("Right register shift mismatch");
   stage=17;
   for(const [font,text] of [["Inter Variable","Mano Studio"],["Vazirmatn Variable","مانو استودیو"],["JetBrains Mono Variable","AC 123"]]){
    const faces=await document.fonts.load('400 14px "'+font+'"',text);
    if(!faces.length||faces.some(f=>f.status!=="loaded"))throw Error("Bundled font not loaded: "+font);
   }
   document.querySelector('[data-testid="nav-rtl"]').click();
   await wait(()=>!document.querySelector('[data-testid="rtl-panel"]')?.hidden);
   document.querySelector('[data-testid="direction-reverse"]').click();
   await wait(()=>!document.querySelector('[data-testid="reverse-panel"]')?.hidden);
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-output"]')?.value.includes("AC ← AC + M[301]"));
   const reverseEditor=document.querySelector('[data-testid="reverse-source"]');
   const reverseInput=reverseEditor.value;
   const setReverseSource=value=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(reverseEditor,value);
    reverseEditor.dispatchEvent(new Event("input",{bubbles:true}));
   };
   const brokenReverseMarker="# Classroom listing\n   H\uFEFFLT";
   setReverseSource(brokenReverseMarker);
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-error"]')?.textContent.includes("Line 2, column 5 · ASM_BOM"));
   if(!document.querySelector('[data-testid="reverse-export"]').disabled||document.querySelector('[data-testid="reverse-output"]').value)throw Error("Malformed Assembly produced a reverse export");
   document.querySelector('[data-testid="reverse-error"]').click();
   await wait(()=>document.activeElement===reverseEditor&&reverseEditor.selectionStart===brokenReverseMarker.indexOf("\uFEFF")&&reverseEditor.selectionEnd===reverseEditor.selectionStart+1);
   setReverseSource(brokenReverseMarker.replace("\uFEFF",""));
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-output"]')?.value.includes("S ← 0"));
   const unresolvedReverseAddress="# Classroom listing\n  LDA X ; placeholder";
   setReverseSource(unresolvedReverseAddress);
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-error"]')?.textContent.includes("Line 2, column 7 · ASM_UNRESOLVED"));
   if(!document.querySelector('[data-testid="reverse-export"]').disabled||document.querySelector('[data-testid="reverse-output"]').value)throw Error("Unresolved Assembly produced a reverse export");
   document.querySelector('[data-testid="reverse-error"]').click();
   const unresolvedReverseOffset=unresolvedReverseAddress.indexOf("X");
   await wait(()=>document.activeElement===reverseEditor&&reverseEditor.selectionStart===unresolvedReverseOffset&&reverseEditor.selectionEnd===unresolvedReverseOffset+1);
   setReverseSource(reverseEditor.value.slice(0,reverseEditor.selectionStart)+"300"+reverseEditor.value.slice(reverseEditor.selectionEnd));
   await wait(()=>reverseEditor.value===unresolvedReverseAddress.replace("X","300")&&!document.querySelector('[data-testid="reverse-convert"]').disabled);
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-output"]')?.value.includes("AC ← M[300]"));
   console.info("Installed reverse editor selected only the unresolved address and translated the repaired input.");
   setReverseSource(reverseInput);
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-output"]')?.value.includes("AC ← AC + M[301]"));
   const reverseText=document.querySelector('[data-testid="reverse-output"]').value;
   if(!reverseText.includes("AC ← M[300]")||!reverseText.includes("M[302] ← AC")||!document.querySelector('[data-testid="reverse-data-note"]')?.textContent.includes("3"))throw Error("Reverse symbolic output mismatch");
   const roundtrip=await invoke("translate_rtl",{source:reverseText,mode:"auto"});
   if(roundtrip.assembly!=="LDA 300\nADD 301\nSTA 302\nHLT")throw Error("Reverse round trip mismatch");
   {
    const savedStage=stage;stage=41;
    await clickWhenEnabled('[data-testid="reverse-audit-run"]',41);
    await wait(()=>document.querySelector('[data-testid="reverse-audit-status"]')?.getAttribute("data-match")==="true"&&!!document.querySelector('[data-testid="reverse-audit-omissions"]'),"Reverse native word audit");
    const format=document.querySelector('[data-testid="reverse-audit-report-format"]');
    format.value="csv";format.dispatchEvent(new Event("change",{bubbles:true}));
    await wait(()=>format.value==="csv");
    await clickWhenEnabled('[data-testid="reverse-audit-save-report"]',41);
    for(let i=0;i<100;i++){
      const s=await invoke("export_count");
      if(s.failure)throw Error("Native audit CSV rejected: "+s.failure);
      if(s.audit_count===2)break;
      if(i===99)throw Error("Native audit CSV did not reach disk");
      await new Promise(r=>setTimeout(r,50));
    }
    await wait(()=>document.querySelector('[data-testid="reverse-audit-save-status"]')?.textContent.length>0&&document.querySelector('[data-testid="reverse-audit-save-report"]')?.disabled===false,"Reverse native audit save completion");
    stage=savedStage;
   }
   const reverseTimed=await invoke("translate_assembly",{source:"ADD 123 I",mode:"timed"});
   if(!reverseTimed.rtl.includes("D7' I T3: AR ← M[AR]")||!reverseTimed.rtl.includes("D1T5: AC ← AC + DR, E ← COUT, SC ← 0"))throw Error("Reverse timed output mismatch");
   const exactLayout=await invoke("translate_assembly",{source:"ORG 000\nCLA\nHLT\nEND",mode:"compact"});
   const shiftedLayout=await invoke("translate_assembly",{source:"ORG 100\nCLA\nHLT\nEND",mode:"compact"});
   if(exactLayout.layout_omitted!==false||shiftedLayout.layout_omitted!==true||shiftedLayout.data_words!==0)throw Error("Reverse omission metadata mismatch");
   const addressed=await invoke("translate_assembly",{source:"ADD 123 I\nCLA",mode:"addressed"});
   if(!addressed.rtl.startsWith("#@mano-word 9123\n"))throw Error("Address metadata missing");
   const exact=await invoke("translate_rtl",{source:addressed.rtl,mode:"timed"});
   if(exact.assembly!=="ADD I 123\nCLA")throw Error("Addressed round trip mismatch");
   const complement=await invoke("translate_rtl",{source:"AC ← ~(AC); E ← NOT(E)",mode:"auto"});
   if(complement.assembly!=="CMA\nCME"||String(complement.lines)!=="1,1")throw Error("Whole-register complement aliases changed the expected instructions or source lines");
   const timedComplement=await invoke("translate_rtl",{source:"D7 I′ T٣ rB9: AC ← ¬(AC), SC ← 0",mode:"timed"});
   if(timedComplement.assembly!=="CMA")throw Error("Qualified accumulator complement did not translate");
   let conflict=false;try{await invoke("translate_rtl",{source:addressed.rtl.replace("9123","1123"),mode:"auto"});}catch(e){conflict=e?.code==="RTL_WORD_MISMATCH";}
   if(!conflict)throw Error("Conflicting address metadata accepted");
   document.querySelector('[data-testid="reverse-transfer"]').click();
   await wait(()=>!!document.querySelector('[data-testid="reverse-transfer-confirm"]'));
   document.querySelector('[data-testid="reverse-transfer-confirm"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-mode"]')?.value==="auto");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-output"]')?.value===roundtrip.assembly);
   const roundTripNotice=document.querySelector('[data-testid="rtl-round-trip-notice"]')?.textContent??"";
   if(!(/original data words|کلمه‌های دادهٔ اصلی/.test(roundTripNotice)&&/original memory layout|چیدمان حافظهٔ اصلی/.test(roundTripNotice))||
      /Original operand addresses|آدرس عملوند اصلی/.test(roundTripNotice))throw Error("Forward round trip lost the reverse program notice or misreported exact operands");
   // Repeat the exact transfer on the installed WebView. This must not open
   // another replacement prompt, discard the completed output, or write a file.
   const beforeRepeat=await invoke("export_count");
   document.querySelector('[data-testid="rtl-example"]').click();
   await wait(()=>!!document.querySelector('[data-testid="rtl-example-confirm"]'));
   document.querySelector('[data-testid="direction-reverse"]').click();
   await wait(()=>!document.querySelector('[data-testid="reverse-panel"]')?.hidden);
   document.querySelector('[data-testid="reverse-transfer"]').click();
   await wait(()=>!document.querySelector('[data-testid="rtl-panel"]')?.hidden);
   if(document.querySelector('[data-testid="reverse-transfer-confirm"]')
    ||document.querySelector('[data-testid="rtl-example-confirm"]')
    ||document.querySelector('[data-testid="rtl-output"]')?.value!==roundtrip.assembly
    ||document.querySelector('[data-testid="rtl-export"]')?.disabled!==false)throw Error("Identical native reverse transfer discarded the current conversion");
   const afterRepeat=await invoke("export_count");
   if(afterRepeat.count!==beforeRepeat.count||afterRepeat.failure!==beforeRepeat.failure)throw Error("Repeating a transfer changed export probe state");
   stage=20;
   document.querySelector('[data-testid="direction-reverse"]').click();
   await wait(()=>!document.querySelector('[data-testid="reverse-panel"]')?.hidden);
   await wait(()=>!!document.querySelector('[data-testid="reverse-export"]')&&!document.querySelector('[data-testid="reverse-export"]').disabled);
   document.querySelector('[data-testid="reverse-export"]').click();
   await waitExport(initialExport.rtl_first?1:3);
   await waitForSavedOutput("reverse-status","program-first.rtl");
   document.querySelector('[data-testid="reverse-export"]').click();
   await waitExport(initialExport.rtl_first?2:4);
   await waitForSavedOutput("reverse-status","program-second.rtl");
   // Full program conversion retains actual allocated data, entry and layout.
   stage=21;
   const fullSource="ORG 300\nA, HEX FFFF\nORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 301\nB, DEC 2\nSUM, DEC 0\nEND";
   const expectedFull="ORG 300\nHEX FFFF\nORG 100\nLDA 300\nADD 301\nSTA 302\nHLT\nORG 301\nHEX 0002\nHEX 0000\nEND";
   const full=await invoke("translate_assembly",{source:fullSource,mode:"program"});
   if(full.program?.entry!==256||full.program?.words!==7||full.program?.data_words!==3||full.layout_omitted||full.data_words!==0||!full.rtl.includes("DATA 300 FFFF")||!full.rtl.includes("WORD 100 2300"))throw Error("Full program metadata mismatch");
   const rebuilt=await invoke("translate_rtl",{source:full.rtl,mode:"auto"});
   if(rebuilt.assembly!==expectedFull||rebuilt.program?.entry!==256||rebuilt.program?.words!==7)throw Error("Full program rebuild mismatch");
   let refused=false;try{await invoke("translate_rtl",{source:full.rtl.replace("WORD 100 2300","WORD 100 9300"),mode:"auto"});}catch(e){refused=e?.code==="RTL_WORD_MISMATCH";}
   if(!refused)throw Error("Full program contradicting machine word accepted");
   const annotatedFull="\uFEFF# MANO-PROGRAM 1 is only a note\r\n// copied note\r\n\r\n\u2003\t "+full.rtl.replaceAll("\n","\r\n");
   for(const mode of ["timed","untimed","shorthand","guided"]){
    refused=false;try{await invoke("translate_rtl",{source:annotatedFull,mode});}catch(e){refused=e?.code==="RTL_PROGRAM_MODE"&&e?.line===4&&e?.column===4;}
    if(!refused)throw Error("Instruction-only mode did not select the actual full-program header: "+mode);
   }
   const annotatedRebuilt=await invoke("translate_rtl",{source:annotatedFull,mode:"auto"});
   if(annotatedRebuilt.assembly!==expectedFull)throw Error("Annotated full program changed its rebuilt image");
   const originalRun=await invoke("trace_cpu",{source:fullSource,limit:32}),rebuiltRun=await invoke("trace_cpu",{source:rebuilt.assembly,limit:32});
   const architecture=trace=>({...trace,frames:trace.frames.map(({source_line,...f})=>f)});
   if(JSON.stringify(architecture(originalRun))!==JSON.stringify(architecture(rebuiltRun))||rebuiltRun.stop!=="HALT"||rebuiltRun.frames.at(-1).registers.ac!==1||!rebuiltRun.frames.some(f=>f.memory_write?.[0]===0x302&&f.memory_write?.[1]===1))throw Error("Rebuilt full program differs from original native execution");
   stage=22;
   setReverseSource(fullSource);
   const fullMode=document.querySelector('[data-testid="reverse-mode"]');
   Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(fullMode,"program");fullMode.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>fullMode.value==="program"&&document.querySelector('[data-testid="reverse-source"]')?.value===fullSource&&!document.querySelector('[data-testid="reverse-output"]')?.value&&!document.querySelector('[data-testid="reverse-convert"]').disabled,"Full program source and mode");
   document.querySelector('[data-testid="reverse-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="reverse-program-info"]')?.textContent.includes("ENTRY 100")&&document.querySelector('[data-testid="reverse-output"]')?.value===full.rtl,"Full program reverse result");
   if(document.querySelector('[data-testid="reverse-data-note"]'))throw Error("Full program incorrectly reported omitted data");
   stage=23;
   document.querySelector('[data-testid="reverse-transfer"]').click();
   await wait(()=>!!document.querySelector('[data-testid="reverse-transfer-confirm"]'),"Full program forward confirmation");
   document.querySelector('[data-testid="reverse-transfer-confirm"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-mode"]')?.value==="auto"&&!document.querySelector('[data-testid="reverse-transfer-confirm"]')&&!document.querySelector('[data-testid="rtl-convert"]').disabled,"Full program forward ready");
   document.querySelector('[data-testid="rtl-convert"]').click();
   await wait(()=>document.querySelector('[data-testid="rtl-program-info"]')?.textContent.includes("ENTRY 100")&&document.querySelector('[data-testid="rtl-output"]')?.value===expectedFull&&!document.querySelector('[data-testid="rtl-send-computer"]').disabled,"Full program forward result");
   if(document.querySelector('[data-testid="rtl-round-trip-notice"]'))throw Error("Complete program has false loss warning");
   stage=24;
   document.querySelector('[data-testid="rtl-send-computer"]').click();
   await wait(()=>!!document.querySelector('[data-testid="cpu-rtl-confirm"]'),"Full program CPU confirmation");
   document.querySelector('[data-testid="cpu-rtl-confirm"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-source"]')?.value===expectedFull&&!document.querySelector('[data-testid="cpu-run"]').disabled);
   if(document.querySelector('[data-testid="cpu-clock"]'))throw Error("Handoff executed without consent");
   const fullLimit=document.querySelector('[data-testid="cpu-limit"]');
   Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(fullLimit,"32");fullLimit.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>fullLimit.value==="32"&&!document.querySelector('[data-testid="cpu-run"]').disabled,"Full program CPU budget");
   document.querySelector('[data-testid="cpu-run"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-stop"]')?.textContent==="Halted"&&document.querySelector('[data-testid="cpu-clock"]')?.textContent.startsWith("0 / 21"),"Full program CPU 21-clock halt");
   document.querySelector('[data-testid="cpu-last"]').click();
   await wait(()=>document.querySelector('[data-testid="cpu-panel"] [data-register="AC"] strong')?.textContent==="0001","Full program CPU final accumulator");
   console.info("Installed workbench rebuilt an entire sparse RTL program, preserved data and entry, rejected contradictory declarations, and executed the same native trace.");
   stage=30;
   document.querySelector('[data-testid="nav-lab"]').click();
   await wait(()=>!!document.querySelector('[data-testid="project-export"]')&&!document.querySelector('[data-testid="project-export"]').disabled);
   // Earlier simulator checks deliberately switched the circuit to a decoder.
   // Restore the literal half-adder fixture before exercising .mano export.
   const halfAdderTab=document.querySelector('.tabs .tab');
   if(!(halfAdderTab instanceof HTMLButtonElement))throw Error("Half-adder fixture tab unavailable");
   halfAdderTab.click();
   await wait(()=>document.activeElement===circuitButton("project-replace-keep"));
   if(legacyProbe()!=="10")throw Error("Opening the half-adder example replaced an edited circuit before confirmation");
   circuitButton("project-replace-keep").click();
   await wait(()=>!circuitButton("project-replace-prompt"));
   if(legacyProbe()!=="10")throw Error("Keeping an edited circuit changed its native simulator output");
   halfAdderTab.click();
   await wait(()=>!!circuitButton("project-replace-confirm"));
   circuitButton("project-replace-confirm").click();
   await wait(()=>document.querySelectorAll("[data-node]").length===6
    &&document.querySelector('[data-node="SUM"]')
    &&document.querySelector('[data-node="CARRY"]')
    &&!document.querySelector('[data-node="Y3"]')
    &&document.querySelector('[data-probe="SUM"]')?.textContent==="0"
    &&document.querySelector('[data-probe="CARRY"]')?.textContent==="0"
    &&document.querySelectorAll(".wire").length===6);
   document.querySelector('[data-testid="project-export"]').click();
   await waitExport(initialExport.rtl_first?3:5);
   await waitForSavedOutput("project-export-status","circuit-first.mano");
   await wait(()=>!document.querySelector('[data-testid="project-export"]').disabled);
   document.querySelector('[data-testid="project-export"]').click();
   await waitExport(initialExport.rtl_first?4:6);
   // The disk counter can advance before the WebView receives the save reply.
   // Observe the exact second completion, not the previous success or an enabled next control.
   await waitForSavedOutput("project-export-status","circuit-second.mano");
   // Exercise all three source-save controls through the native atomic writer.
   // Source fixtures are intentionally invalid programs and lack a trailing LF.
   stage=30;
   const sourceNode=id=>document.querySelector('[data-testid="'+id+'"]');
   const typeSource=(id,value)=>{
    const input=sourceNode(id);
    if(!(input instanceof HTMLTextAreaElement))throw Error("Missing source editor "+id);
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(input,value);
    input.dispatchEvent(new Event("input",{bubbles:true}));
   };
   const waitSourceSave=async(expected,statusId)=>{
    for(let i=0;i<100;i++){
     const status=await invoke("export_count");
     if(status.failure)throw Error("Native source save probe failed: "+status.failure);
     if(status.source_count>expected)throw Error("Unexpected duplicate source save");
     if(status.source_count===expected){
      if(status.count!==(initialExport.rtl_first?4:6))throw Error("Source save changed normal export count");
      return;
     }
     await new Promise(r=>setTimeout(r,50));
    }
    throw Error("Native source save did not reach disk verification: "+expected+" ("+statusId+"): "+(sourceNode(statusId)?.textContent??"no UI status"));
   };
   await clickWhenEnabled('[data-testid="nav-rtl"]',30);
   await wait(()=>sourceNode("rtl-panel")?.hidden===false||sourceNode("reverse-panel")?.hidden===false);
   if(sourceNode("rtl-panel")?.hidden!==false){
    await clickWhenEnabled('[data-testid="direction-forward"]',30);
   }
   await wait(()=>sourceNode("rtl-panel")?.hidden===false);
   if(!sourceNode("rtl-source")||sourceNode("rtl-source").getClientRects().length===0){
    await clickWhenEnabled('[data-testid="rtl-editor-toggle"]',30);
   }
   await wait(()=>!!sourceNode("rtl-source")&&sourceNode("rtl-source").getClientRects().length>0);
   typeSource("rtl-source","AC ← ?\n# draft RTL");
   await clickWhenEnabled('[data-testid="rtl-save-source"]',30);
   await waitSourceSave(1,"rtl-status");
   await waitForSavedOutput("rtl-status","draft.rtl");
   if(sourceNode("rtl-source")?.value!=="AC ← ?\n# draft RTL"||sourceNode("rtl-output")?.value!=="")throw Error("Saving RTL draft altered input or produced output");
   await clickWhenEnabled('[data-testid="direction-reverse"]',30);
   await wait(()=>sourceNode("reverse-panel")?.hidden===false);
   typeSource("reverse-source","INVALID\n# draft ASM");
   await clickWhenEnabled('[data-testid="reverse-save-source"]',30);
   await waitSourceSave(2,"reverse-status");
   await waitForSavedOutput("reverse-status","reverse-draft.asm");
   if(sourceNode("reverse-source")?.value!=="INVALID\n# draft ASM"||sourceNode("reverse-output")?.value!=="")throw Error("Saving reverse draft altered input or produced output");
   await clickWhenEnabled('[data-testid="nav-cpu"]',30);
   await wait(()=>sourceNode("cpu-panel")?.hidden===false);
   typeSource("cpu-source","INVALID\n# draft CPU");
   await clickWhenEnabled('[data-testid="cpu-save-source"]',30);
   await waitSourceSave(3,"cpu-save-status");
   await waitForSavedOutput("cpu-save-status","cpu-draft.asm");
   if(sourceNode("cpu-source")?.value!=="INVALID\n# draft CPU"||sourceNode("cpu-clock"))throw Error("Saving CPU draft altered input or ran the program");
   // Exercise the new Academy through the real installed WebView and Rust IPC.
   // Preserve the student's local progress even in an explicitly launched smoke session.
   stage=30;
   const academyProgressKey="mano.learn.addition.v1";
   const previousAcademyProgress=localStorage.getItem(academyProgressKey);
   const academyNode=id=>document.querySelector('[data-testid="'+id+'"]');
   const academySelect=(id,value)=>{
    const control=academyNode(id);
    if(!(control instanceof HTMLSelectElement))throw Error("Missing Academy select "+id);
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(control,value);
    control.dispatchEvent(new Event("change",{bubbles:true}));
   };
   try{
    localStorage.removeItem(academyProgressKey);
    await clickWhenEnabled('[data-testid="nav-learn"]',30);
    await wait(()=>!!academyNode("addition-lesson")&&!!academyNode("capture-lesson"));
    const arithmetic=[["8000",0,1],["0000",1,0],["0000",1,1],["0007",0,0]];
    for(let i=0;i<arithmetic.length;i++){
     const [ac,e,v]=arithmetic[i];
     academySelect("addition-case",String(i));
     await wait(()=>academyNode("addition-ac")?.value===""&&!academyNode("addition-result"));
     const input=academyNode("addition-ac");
     if(!(input instanceof HTMLInputElement))throw Error("Missing ADD answer input");
     Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,ac);
     input.dispatchEvent(new Event("input",{bubbles:true}));
     await clickWhenEnabled('[data-testid="addition-e-'+e+'"]',30);
     await clickWhenEnabled('[data-testid="addition-v-'+v+'"]',30);
     await clickWhenEnabled('[data-testid="addition-reveal"]',30);
     await wait(()=>!!academyNode("addition-result")||!!academyNode("addition-error"));
     const actual=academyNode("addition-result")?.querySelector("strong")?.textContent;
     if(actual!=="AC="+ac+" · E="+e+" · V="+v)throw Error("Native ADD lesson case "+i+" mismatch: "+actual);
     await wait(()=>academyNode("addition-progress")?.textContent===(i+1)+"/4");
    }
    await clickWhenEnabled('[data-testid="capture-add"]',30);
    await clickWhenEnabled('[data-testid="capture-run"]',30);
    await wait(()=>!!academyNode("capture-waveform"));
    const q=()=>[...academyNode("capture-lesson").querySelectorAll("[data-capture-q]")].map(el=>el.textContent).join("");
    if(q()!=="011100")throw Error("Native SUM capture waveform values mismatch: "+q());
    if(academyNode("capture-waveform").querySelectorAll("svg path").length!==3)throw Error("Missing native CLK/D/Q traces");
    academySelect("capture-net","CARRY");
    await wait(()=>!academyNode("capture-waveform"));
    await clickWhenEnabled('[data-testid="capture-run"]',30);
    await wait(()=>!!academyNode("capture-waveform"));
    if(q()!=="000011")throw Error("Native CARRY capture waveform values mismatch: "+q());
    await clickWhenEnabled('[data-testid="capture-remove"]',30);
    await wait(()=>!academyNode("capture-waveform"));
   }finally{
    if(previousAcademyProgress===null)localStorage.removeItem(academyProgressKey);
    else localStorage.setItem(academyProgressKey,previousAcademyProgress);
   }
   // Chapter 10 real native register algorithms, no substitute browser engine.
   stage=55;
   const booth=await invoke("trace_arithmetic",{algorithm:"booth",width:16,left:32768,right:65535});
   if(booth.product!==32768||booth.steps.length!==16||booth.steps[0].trial!==32768||booth.steps[0].a!==16384)throw Error("Native minimum Booth operand mismatch");
   for(const algorithm of ["restoring","nonrestoring"]){
    const division=await invoke("trace_arithmetic",{algorithm,width:8,left:101,right:7});
    if(division.quotient!==14||division.remainder!==3||division.steps.length!==8||division.overflow)throw Error("Native division mismatch");
   }
   const overflow=await invoke("trace_arithmetic",{algorithm:"signed_division",width:8,left:128,right:255});
   if(overflow.quotient!==128||overflow.remainder!==0||!overflow.overflow)throw Error("Native signed division overflow mismatch");
   let divisionRefused=false;try{await invoke("trace_arithmetic",{algorithm:"restoring",width:8,left:1,right:0});}catch(e){divisionRefused=e==="ARITHMETIC_ZERO";}
   if(!divisionRefused)throw Error("Native division by zero accepted");
   await clickWhenEnabled('[data-testid="nav-learn"]',55);
   await clickWhenEnabled('[data-testid="jump-academy-arithmetic"]',55);
   await clickWhenEnabled('[data-testid="arithmetic-case-0"]',55);
   const arithmeticInput=(id,value)=>{const el=sourceNode(id);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,value);el.dispatchEvent(new Event("input",{bubbles:true}));};
   arithmeticInput("arithmetic-prediction","8");
   await clickWhenEnabled('[data-testid="arithmetic-run"]',55);
   await wait(()=>sourceNode("arithmetic-clock")?.textContent==="0 / 4","Arithmetic initial state");
   await clickWhenEnabled('[data-testid="arithmetic-next"]',55);
   await wait(()=>sourceNode("arithmetic-a-bits")?.textContent==="00100"&&sourceNode("arithmetic-q-bits")?.textContent==="0111","Booth register step");
   await clickWhenEnabled('[data-testid="arithmetic-last"]',55);
   await wait(()=>sourceNode("arithmetic-result")?.textContent.includes("P = 8")&&sourceNode("arithmetic-feedback")?.textContent.includes("Prediction correct"),"Booth final prediction");
   await clickWhenEnabled('[data-testid="arithmetic-case-3"]',55);
   arithmeticInput("arithmetic-prediction","128");arithmeticInput("arithmetic-remainder-prediction","0");
   await clickWhenEnabled('[data-testid="arithmetic-run"]',55);
   await wait(()=>sourceNode("arithmetic-clock")?.textContent==="0 / 8","Signed division initial state");
   await clickWhenEnabled('[data-testid="arithmetic-last"]',55);
   await wait(()=>sourceNode("arithmetic-result")?.textContent.includes("Q = 128")&&sourceNode("arithmetic-overflow")?.textContent.includes("Overflow:"),"Signed division overflow");
   console.info("Installed Chapter 10 native arithmetic traces and bilingual teaching controls verified.");
   // Load a synthetic, Qt-shaped project through the installed Home picker.
   // Do not open or write any external document as part of this acceptance check.
   stage=56;
   await clickWhenEnabled('[data-testid="nav-home"]',56);
   await wait(()=>!!document.querySelector('[data-testid="home-project-input"]'));
   const importFile=document.querySelector('[data-testid="home-project-input"]');
   const layoutFiles=new DataTransfer();
   layoutFiles.items.add(new File([JSON.stringify({format:"mano-studio",version:1,kind:"circuit",payload:{
    format:"mano-logic",version:2,inputs:["A","B"],gates:[{output:"X",op:"XOR",inputs:["A","B"]}],
    outputs:[["Y","X"]],positions:[["A",-580.5,558],["X",980.25,850],["@Y",1840.25,1180]]
   }})],"native-wide-layout.mano",{type:"application/json"}));
   importFile.files=layoutFiles.files;
   importFile.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>!!document.querySelector('.circuitViewport')||!!document.querySelector('[data-testid="project-replace-confirm"]'));
   document.querySelector('[data-testid="project-replace-confirm"]')?.click();
   await wait(()=>!!document.querySelector('.circuitViewport[data-camera="overview"]'));
   const area=document.querySelector('.circuitViewport');
   const actualFrame=area.querySelector('svg').getAttribute("viewBox").split(" ").map(Number);
   if(actualFrame[2]!==2545||actualFrame[3]!==702)throw Error("Installed circuit did not preserve the expanded viewBox");
   await clickWhenEnabled('[data-testid="circuit-view-detail"]',56);
   await wait(()=>area.dataset.camera==="detail");
   academySelect("circuit-view-jump","Y");
   await wait(()=>area.scrollLeft>0&&area.scrollTop>0);
   if(area.scrollWidth!==2545)throw Error("Installed detail view cannot reach the entire drawing");
   if(!sourceNode("truth-generate"))await clickWhenEnabled('[data-testid="truth-toggle"]',56);
   await clickWhenEnabled('[data-testid="truth-generate"]',56);
   await wait(()=>document.querySelectorAll("[data-truth-row]").length===4);
   await clickWhenEnabled('[data-testid="truth-apply-1"]',56);
   await wait(()=>document.querySelector('[data-testid="outputs"][data-engine="rust"] [data-probe="Y"]')?.textContent==="1");
   // Inspect only the saved map: the current circuit and Python-era file
   // remain untouched. This native smoke supplies no external document path.
   stage=57;
   await clickWhenEnabled('[data-testid="nav-home"]',57);
   await wait(()=>!!sourceNode("home-project-input"));
   const mapFiles=new DataTransfer();
   mapFiles.items.add(new File([JSON.stringify({format:"mano-studio",version:1,kind:"karnaugh",payload:{
    form:"POS",values:[0,1,null,1,1,0,null,0]
   }})],"native-karnaugh-preview.mano",{type:"application/json"}));
   const mapPicker=sourceNode("home-project-input");
   mapPicker.files=mapFiles.files;
   mapPicker.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>!!sourceNode("karnaugh-map"));
   const mapCells=[...sourceNode("karnaugh-map").querySelectorAll("td")].map(cell=>[Number(cell.dataset.minterm),cell.querySelector("strong").textContent]);
   if(JSON.stringify(mapCells)!==JSON.stringify([[0,"0"],[1,"1"],[3,"1"],[2,"X"],[4,"1"],[5,"0"],[7,"0"],[6,"X"]]))throw Error("Installed Karnaugh preview changed Gray order or saved cell values");
   if(!sourceNode("karnaugh-file").textContent.includes("POS"))throw Error("Installed Karnaugh preview lost the saved normal form");
   if(document.activeElement?.id!=="karnaugh-preview-title")throw Error("Installed Karnaugh preview did not focus the title");
   stage=58;
   await clickWhenEnabled('[data-testid="karnaugh-minimize"]',58);
   await wait(()=>!!sourceNode("karnaugh-expression")||!!sourceNode("karnaugh-proof-error"));
   if(sourceNode("karnaugh-expression")?.textContent!=="(A + C) · (A' + C')")throw Error("Native Rust Karnaugh minimization returned a different POS expression");
   await clickWhenEnabled('[data-testid="karnaugh-group-0"]',58);
   const covered=[...sourceNode("karnaugh-map").querySelectorAll('[data-group-member="true"]')].map(cell=>Number(cell.dataset.minterm));
   if(JSON.stringify(covered)!==JSON.stringify([0,2]))throw Error("The physical installed preview highlighted the wrong Karnaugh group");
   if(document.querySelector('[data-minterm="2"] strong')?.textContent!=="X")throw Error("Karnaugh proof changed the saved don't-care cell");
   sourceNode("karnaugh-group-0").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
   await wait(()=>!sourceNode("karnaugh-preview"));
   if(document.activeElement!==sourceNode("home-project-open"))throw Error("Closing installed Karnaugh preview did not return focus");
   {
   stage=59;
   await clickWhenEnabled('[data-testid="nav-home"]',59);
   const busFiles=new DataTransfer();
   const busRam=Array(16).fill(0);busRam[3]=9;
   busFiles.items.add(new File([JSON.stringify({format:"mano-studio",version:1,kind:"databus",payload:{
    registers:[3,7,0],ram:busRam,events:[
     {sources:["EXT"],destinations:["AR","RAM"],external:6},
     {sources:["ALU"],destinations:["R0","R1"],external:0,operation:"ADC",carry:1},
     {sources:["R0","EXT"],destinations:[],external:11},{sources:[],destinations:[],external:0},
    ],controls:{sources:["RAM","R0"],destinations:["R1"],external:0},
   }})],"native-databus-checkpoint.mano",{type:"application/json"}));
   const nativeBusInput=sourceNode("home-project-input");
   nativeBusInput.files=busFiles.files;
   nativeBusInput.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>!!sourceNode("databus-preview"));
   await clickWhenEnabled('[data-testid="databus-run"]',59);
   await wait(()=>!!sourceNode("databus-trace"));
   const nativeBusRows=[...sourceNode("databus-trace").querySelectorAll('tbody tr')].map(tr=>Array.from(tr.cells,c=>c.textContent));
   if(JSON.stringify(nativeBusRows.map(row=>row[2]))!==JSON.stringify(["0110","1000","10XX","ZZZZ"])||
      nativeBusRows[0][5]!=="0011: 1001 → 0110"||nativeBusRows[1][6]!=="C=0 · V=1 · N=1 · Z=0"||
      sourceNode("databus-staged-bits").textContent!=="X000")throw Error("Native Rust checkpoint replay returned incorrect bus evidence");
   sourceNode("databus-run").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
   await wait(()=>!sourceNode("databus-preview"));
   if(document.activeElement!==sourceNode("home-project-open"))throw Error("Closing installed bus preview did not return focus");
   // Original synthetic fixture bytes from the Qt writer, confined to this smoke profile.
   stage=70;
   await clickWhenEnabled('[data-testid="nav-home"]',70);
   const savedCpuBytes="{\n  \"format\": \"mano-studio\",\n  \"version\": 1,\n  \"kind\": \"cpu-run\",\n  \"payload\": {\n    \"source\": \"ORG 100\\nLDA 200\\nADD 201\\nSTA 202\\nHLT\\nORG 200\\nDEC 5\\nDEC 3\\nDEC 0\\nEND\",\n    \"registers\": {\n      \"PC\": 257,\n      \"AC\": 5,\n      \"E\": 0,\n      \"IR\": 8704,\n      \"AR\": 512,\n      \"DR\": 5,\n      \"TR\": 0,\n      \"INPR\": 158,\n      \"OUTR\": 0,\n      \"FGI\": 1,\n      \"FGO\": 1,\n      \"IEN\": 0,\n      \"SC\": 0,\n      \"R\": 0,\n      \"I\": 0,\n      \"HALTED\": false\n    },\n    \"memory\": [\n      [\n        256,\n        8704\n      ],\n      [\n        257,\n        4609\n      ],\n      [\n        258,\n        12802\n      ],\n      [\n        259,\n        28673\n      ],\n      [\n        512,\n        5\n      ],\n      [\n        513,\n        7\n      ],\n      [\n        4095,\n        28673\n      ]\n    ],\n    \"steps\": 1,\n    \"breakpoints\": [\n      259,\n      4095\n    ]\n  }\n}\n";
   const savedCpuSource="ORG 100\nLDA 200\nADD 201\nSTA 202\nHLT\nORG 200\nDEC 5\nDEC 3\nDEC 0\nEND";
   const savedCpuFiles=new DataTransfer();
   savedCpuFiles.items.add(new File([savedCpuBytes],"native-cpu-checkpoint.mano",{type:"application/json"}));
   const nativeCpuInput=sourceNode("home-project-input");
   nativeCpuInput.files=savedCpuFiles.files;
   nativeCpuInput.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>!!sourceNode("cpu-checkpoint-preview"),"Installed CPU snapshot");
   if(sourceNode("cpu-checkpoint-pc").textContent!=="101"||sourceNode("cpu-checkpoint-ac").textContent!=="0005"||
      sourceNode("cpu-checkpoint-inpr").textContent!=="9E"||
      sourceNode("cpu-checkpoint-preview").querySelector('[data-address="103"]')?.dataset.breakpoint!=="true")
     throw Error("Installed CPU snapshot did not preserve registers or breakpoint");
   const nativeSelection=(address,word)=>{
    const selected=sourceNode("cpu-checkpoint-selected-word");
    return selected?.dataset.address===address&&selected?.dataset.word===word&&
      sourceNode("cpu-checkpoint-preview").querySelector('[data-inspected="true"]')?.dataset.address===address;
   };
   await wait(()=>nativeSelection("101","1201"),"Installed saved PC word");
   await clickWhenEnabled('[data-testid="cpu-checkpoint-next-breakpoint"]',70);
   await wait(()=>nativeSelection("103","7001"),"Installed next saved breakpoint word");
   await clickWhenEnabled('[data-testid="cpu-checkpoint-next-breakpoint"]',70);
   await wait(()=>nativeSelection("FFF","7001")&&sourceNode("cpu-checkpoint-next-breakpoint").getAttribute("aria-disabled")==="true",
              "Installed last saved breakpoint without wrapping");
   await clickWhenEnabled('[data-testid="cpu-checkpoint-prev-breakpoint"]',70);
   await wait(()=>nativeSelection("103","7001"),"Installed previous saved breakpoint word");
   await clickWhenEnabled('[data-testid="cpu-checkpoint-jump-pc"]',70);
   await wait(()=>nativeSelection("101","1201")&&sourceNode("cpu-checkpoint-steps").textContent==="1",
              "Installed PC jump preserves saved instruction count");
   const cpuAddress=sourceNode("cpu-checkpoint-memory-address");
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(cpuAddress,"201");
   cpuAddress.dispatchEvent(new Event("input",{bubbles:true}));
   await wait(()=>cpuAddress.value==="201","Installed memory address entry");
   cpuAddress.form.requestSubmit();
   await wait(()=>nativeSelection("201","0007")&&sourceNode("cpu-checkpoint-preview").querySelector('[data-address="201"] td')?.textContent==="0007",
              "Installed CPU snapshot preserves manually edited memory");
   if(sourceNode("cpu-checkpoint-preview").querySelector('[data-address="202"] td')?.textContent!=="0000")
      throw Error("Installed CPU snapshot did not preserve sparse zero");
   await clickWhenEnabled('[data-testid="cpu-checkpoint-source-toggle"]',70);
   await wait(()=>sourceNode("cpu-checkpoint-source")?.textContent===savedCpuSource,"Stored Assembly preserved");
   sourceNode("cpu-checkpoint-source").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
   await wait(()=>!sourceNode("cpu-checkpoint-preview"));
   if(document.activeElement!==sourceNode("home-project-open"))throw Error("Closing installed CPU snapshot did not return focus");
   }
   await clickWhenEnabled('[data-testid="nav-lab"]',57);
   await wait(()=>document.querySelector('[data-testid="outputs"][data-engine="rust"] [data-probe="Y"]')?.textContent==="1");
   {
   stage=79;
   const cache=await invoke("trace_cache",{ways:1,replacement:"lru",policy:"back",requests:[{kind:"write",address:0,value:4660},{kind:"read",address:32},{kind:"write",address:33,value:43981},{kind:"flush"}]});
   if(cache.frames[1].evicted_block!==0||cache.frames[1].ram_writes!==4||cache.frames[3].ram_writes!==4||cache.ram[0]!==4660||cache.ram[33]!==43981)throw Error("Native cache writeback mismatch");
   await clickWhenEnabled('[data-testid="nav-learn"]',79);
   await clickWhenEnabled('[data-testid="jump-academy-cache"]',79);
   await clickWhenEnabled('[data-testid="cache-case-0"]',79);
   await clickWhenEnabled('[data-testid="cache-compare"]',79);
   await wait(()=>!!sourceNode("cache-comparison"),"Cache compare");
   await clickWhenEnabled('[data-testid="cache-last"]',79);
   await wait(()=>sourceNode("cache-metric-1")?.textContent==="6","Direct mapped conflict misses");
   await clickWhenEnabled('[data-testid="cache-view-2"]',79);
   await wait(()=>sourceNode("cache-metric-0")?.textContent==="4"&&sourceNode("cache-metric-1")?.textContent==="2","Two-way hits");
   }
   {
   stage=80;
   const memory=await invoke("trace_memory",{addressBits:4,chipBits:8,banks:2,lanes:2,interleaved:true,requests:[{kind:"write",address:3,value:43981,enabled:true},{kind:"write",address:3,value:0,enabled:false},{kind:"read",address:3,enabled:false},{kind:"read",address:3,enabled:true}]});
   if(memory.frames[0].bank!==1||memory.frames[0].local!==1||JSON.stringify(memory.frames[0].pieces)!=="[205,171]"||memory.frames[2].value!==null||memory.frames[3].value!==43981)throw Error("Native chip organization mismatch");
   const cam=await invoke("search_cam",{words:[161,177,null,175,null,null,null,null],key:160,mask:240});
   if(JSON.stringify(cam.matches)!=="[0,3]"||cam.first!==0)throw Error("Native CAM mask mismatch");
   await clickWhenEnabled('[data-testid="memory-run"]',80);
   await wait(()=>sourceNode("memory-position")?.textContent==="1 / 4","RAM trace");
   await clickWhenEnabled('[data-testid="memory-next"]',80);
   await clickWhenEnabled('[data-testid="memory-next"]',80);
   await clickWhenEnabled('[data-testid="memory-next"]',80);
   await wait(()=>sourceNode("memory-value")?.textContent.startsWith("ABCD"),"RAM read");
   await clickWhenEnabled('[data-testid="cam-search"]',80);
   await wait(()=>sourceNode("cam-result")?.textContent==="Matches: 0, 3 · First: 0","CAM priority");
   }
   {
   stage=81;
   const vm=await invoke("trace_virtual_memory",{policy:"fifo",tlbSize:4,requests:[{kind:"write",address:0,value:51966},{kind:"read",address:16},{kind:"read",address:32},{kind:"read",address:48},{kind:"read",address:0},{kind:"read",address:64},{kind:"read",address:0}]});
   if(vm.frames[5].evicted!==0||!vm.frames[5].written_back||vm.frames[6].value!==51966||!vm.frames[6].fault)throw Error("Native paging dirty reload mismatch");
   await clickWhenEnabled('[data-testid="vm-compare"]',81);
   await wait(()=>!!sourceNode("vm-comparison"),"Paging comparison");
   await clickWhenEnabled('[data-testid="vm-last"]',81);
   await wait(()=>sourceNode("vm-value")?.textContent==="Value = CAFE"&&sourceNode("vm-event")?.textContent.includes("PAGE FAULT"),"FIFO reload");
   await clickWhenEnabled('[data-testid="vm-view-lru"]',81);
   await wait(()=>sourceNode("vm-value")?.textContent==="Value = CAFE"&&sourceNode("vm-event")?.textContent.includes("RESIDENT"),"LRU resident word");
   }
   {
   stage=82;
   const dma=await invoke("trace_dma",{mode:"cycle_steal",direction:"from_memory",start:15,words:[4660,0,65535]});
   if(dma.frames.length!==14||JSON.stringify(dma.device)!=="[4660,0,65535]"||!dma.frames[13].irq)throw Error("Native DMA mismatch");
   const fifo=await invoke("trace_fifo",{capacity:4,edges:[{read:true,write:9},{read:false,write:8},{read:true,write:7}]});
   if(fifo.frames[0].error!=="underflow"||fifo.frames[2].read_value!==8||JSON.stringify(fifo.frames[2].contents)!=="[7]")throw Error("Native FIFO mismatch");
   await clickWhenEnabled('[data-testid="jump-academy-io"]',82);
   await clickWhenEnabled('[data-testid="dma-compare"]',82);
   await wait(()=>!!sourceNode("dma-comparison"),"DMA compare");
   await clickWhenEnabled('[data-testid="dma-last"]',82);
   await wait(()=>sourceNode("dma-position")?.textContent==="6 / 6"&&sourceNode("dma-result")?.textContent==="RAM: 1234 0000 FFFF","Burst completion");
   await clickWhenEnabled('[data-testid="dma-view-cycle_steal"]',82);
   await clickWhenEnabled('[data-testid="dma-last"]',82);
   await wait(()=>sourceNode("dma-position")?.textContent==="14 / 14"&&sourceNode("dma-event")?.textContent.includes("IRQ 1"),"Cycle stealing completion");
   await clickWhenEnabled('[data-testid="fifo-run"]',82);
   await wait(()=>sourceNode("fifo-event")?.textContent.startsWith("underflow"),"FIFO atomic rejection");
   await clickWhenEnabled('[data-testid="fifo-last"]',82);
   await wait(()=>sourceNode("fifo-result")?.textContent==="0003 0004 0006","FIFO exchange and drain");
   }
   {
   stage=83;
   const h=await invoke("trace_handshake",{mode:"destination",actions:[{kind:"request"},{kind:"provide",value:171},{kind:"receive"},{kind:"release_data"}]});
   if(h.frames[2].captured!==171||h.frames[3].valid)throw Error("Native handshake mismatch");
   const p=await invoke("trace_interrupts",{actions:[{kind:"request",device:3},{kind:"ack"},{kind:"request",device:1},{kind:"ack"},{kind:"eoi"}]});
   if(JSON.stringify(p.frames[3].service)!=="[3,1]"||JSON.stringify(p.frames[4].service)!=="[3]")throw Error("Native nested priority mismatch");
   await clickWhenEnabled('[data-testid="handshake-run"]',83);
   await wait(()=>sourceNode("handshake-position")?.textContent==="1 / 5","Handshake start");
   await clickWhenEnabled('[data-testid="handshake-next"]',83);
   await wait(()=>sourceNode("handshake-event")?.textContent.includes("REJECTED"),"Handshake rejected edge");
   await clickWhenEnabled('[data-testid="handshake-next"]',83);
   await wait(()=>sourceNode("handshake-event")?.textContent.includes("CAPTURE AB"),"Handshake capture");
   await clickWhenEnabled('[data-testid="irq-run"]',83);
   await wait(()=>sourceNode("irq-position")?.textContent==="1 / 13","IRQ start");
   await clickWhenEnabled('[data-testid="irq-last"]',83);
   await wait(()=>sourceNode("irq-service")?.textContent.startsWith("Service: —"),"IRQ completed service");
   }
   {
   stage=84;
   const f=await invoke("trace_fabric",{fabric:"crossbar",policy:"rotating",requests:[{master:0,address:0,write:7},{master:1,address:16,write:9}]});
   if(f.frames.length!==1||f.frames[0].transfers.length!==2||f.ram[0]!==7||f.ram[16]!==9)throw Error("Native crossbar mismatch");
   await clickWhenEnabled('[data-testid="jump-academy-multiprocessor"]',84);
   await clickWhenEnabled('[data-testid="mp-run"]',84);
   await wait(()=>sourceNode("mp-position")?.textContent==="1 / 5","Shared bus trace");
   stage=85;
   await clickWhenEnabled('[data-testid="mp-mode-sync"]',85);
   await clickWhenEnabled('[data-testid="mp-run"]',85);
   await wait(()=>!!sourceNode("mp-position"),"Synchronization trace");
   await clickWhenEnabled('[data-testid="mp-last"]',85);
   await wait(()=>sourceNode("mp-final")?.textContent==="0001 / 0002 · COMPLETE","Lost update");
   stage=86;
   const c=await invoke("trace_coherence",{accesses:[{kind:"write",cpu:0,address:0,value:7},{kind:"read",cpu:1,address:0}]});
   if(c.frames[1].value!==7||c.frames[1].ram[0]!==7||c.frames[1].lines[0].state!=="Shared")throw Error("Native MSI read intervention mismatch");
   await clickWhenEnabled('[data-testid="mp-mode-msi"]',86);
   await clickWhenEnabled('[data-testid="mp-run"]',86);
   await wait(()=>!!sourceNode("mp-position"),"MSI trace");
   await clickWhenEnabled('[data-testid="mp-last"]',86);
   await wait(()=>sourceNode("mp-event")?.textContent.startsWith("Writeback"),"MSI dirty eviction");
   }
   {
   stage=87;
   await clickWhenEnabled('[data-testid="jump-academy-io"]',87);
   await clickWhenEnabled('[data-testid="cpu-dma-run"]',87);
   await wait(()=>sourceNode("cpu-dma-position")?.textContent==="1 / 6","CPU DMA trace");
   await clickWhenEnabled('[data-testid="cpu-dma-last"]',87);
   await wait(()=>sourceNode("cpu-dma-watch")?.textContent==="0007 0009 0010","Burst shared memory");
   const dmaMode=sourceNode("cpu-dma-mode");
   Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(dmaMode,"interleaved");
   dmaMode.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>sourceNode("cpu-dma-position")===null||!sourceNode("cpu-dma-position"),"Previous trace cleared");
   await clickWhenEnabled('[data-testid="cpu-dma-run"]',87);
   await wait(()=>sourceNode("cpu-dma-position")?.textContent==="1 / 6","Interleaved trace");
   await clickWhenEnabled('[data-testid="cpu-dma-last"]',87);
   await wait(()=>sourceNode("cpu-dma-watch")?.textContent==="0007 0009 000A","Interleaved shared memory");
   }
   {
   stage=88;
   await clickWhenEnabled('[data-testid="nav-home"]',88);
   await clickWhenEnabled('[data-testid="nav-learn"]',88);
   await clickWhenEnabled('[data-testid="jump-academy-io"]',88);
   await wait(()=>sourceNode("cpu-dma-schedule")?.value==="D C C D C C","Visual lab recovered schedule");
   await clickWhenEnabled('[data-testid="dma-add-cpu"]',88);
   await wait(()=>sourceNode("cpu-dma-schedule")?.value==="D C C D C C C","Visual CPU block appended");
   await clickWhenEnabled('[data-testid="dma-remove-step"]',88);
   await wait(()=>sourceNode("cpu-dma-schedule")?.value==="D C C D C C","Visual block removed");
   await clickWhenEnabled('[data-testid="cpu-dma-compare"]',88);
   await wait(()=>!!sourceNode("cpu-dma-comparison"),"Native dual-mode comparison");
   const row=[...sourceNode("cpu-dma-comparison").querySelectorAll("tbody tr")].find(r=>r.cells[0].textContent==="M[202]");
   if(!row||row.cells[1].textContent!=="0010"||row.cells[2].textContent!=="000A")throw Error("Native comparison must show burst 16 and interleaved 10");
   await clickWhenEnabled('[data-testid="cpu-dma-view-burst"]',88);
   await wait(()=>sourceNode("dma-bus-event")?.textContent==="WRITE · M[200] = 0007","Recorded first DMA write");
   await clickWhenEnabled('[data-testid="dma-detail-1"]',88);
   await wait(()=>sourceNode("dma-bus-event")?.textContent==="WRITE · M[201] = 0009","Recorded second DMA write");
   await clickWhenEnabled('[data-testid="cpu-dma-next"]',88);
   await wait(()=>sourceNode("dma-bus-event")?.textContent==="NO MEMORY ACCESS","T0 register-only cycle");
   await clickWhenEnabled('[data-testid="dma-detail-1"]',88);
   await wait(()=>sourceNode("dma-bus-event")?.textContent==="READ · M[100] = 2200","T1 actual instruction fetch");
   }
   {
   stage=89;
   const file=new File([JSON.stringify({format:"mano-project",version:1,kind:"cpu-dma",payload:{source:["ORG 100","LDA 200","HLT","ORG 200","DEC 2","END"].join(String.fromCharCode(10)),start:512,mode:"burst",direction:{kind:"to_memory",words:[9]},schedule:["D","C","C"],watch:[512]}})],"cpu-dma.mano",{type:"application/json"});
   const dmaDraftKey="mano.classroom.session-draft.v1.cpu-dma";
   const oldDmaDraft=sessionStorage.getItem(dmaDraftKey);
   if(!oldDmaDraft||JSON.parse(oldDmaDraft).draft.schedule!=="D C C D C C")throw Error("DMA replacement smoke requires the earlier draft");
   const selectDmaProject=async()=>{
    await clickWhenEnabled('[data-testid="nav-home"]',89);
    await wait(()=>!!sourceNode("home-project-input"),"DMA Home picker");
    const transfer=new DataTransfer();transfer.items.add(file);const input=sourceNode("home-project-input");
    input.files=transfer.files;input.dispatchEvent(new Event("change",{bubbles:true}));
   };
   await selectDmaProject();
   await wait(()=>document.activeElement?.dataset.testid==="cpu-dma-keep","DMA draft confirmation focus");
   if(sessionStorage.getItem(dmaDraftKey)!==oldDmaDraft||sourceNode("cpu-dma-position"))throw Error("Opening the prompt changed or ran the prior DMA draft");
   await clickWhenEnabled('[data-testid="cpu-dma-keep"]',89);
   await wait(()=>!sourceNode("cpu-dma-replace")&&sourceNode("cpu-dma-schedule")?.value==="D C C D C C","Keep DMA draft");
   if(sessionStorage.getItem(dmaDraftKey)!==oldDmaDraft)throw Error("Keeping the DMA draft changed its contents");
   await selectDmaProject();
   await clickWhenEnabled('[data-testid="cpu-dma-apply"]',89);
   await wait(()=>sourceNode("cpu-dma-schedule")?.value==="D C C","Combined project opened");
   if(sourceNode("cpu-dma-position"))throw Error("Opening the DMA project ran it automatically");
   if(sourceNode("cpu-dma-source")?.value.split(String.fromCharCode(10)).length!==6)throw Error("Combined project assembly newline transport mismatch");
   await clickWhenEnabled('[data-testid="cpu-dma-run"]',89);
   await wait(()=>sourceNode("cpu-dma-position")?.textContent==="1 / 3","Combined project replay");
   await clickWhenEnabled('[data-testid="cpu-dma-last"]',89);
   await wait(()=>sourceNode("cpu-dma-watch")?.textContent==="0009"&&sourceNode("cpu-dma-event")?.textContent.includes("AC 0009"),"Replayed shared memory");
   await clickWhenEnabled('[data-testid="nav-home"]',89);
   await clickWhenEnabled('[data-testid="nav-learn"]',89);
   await wait(()=>sourceNode("cpu-dma-schedule")?.value==="D C C","Reopen saved DMA inputs without trace");
   if(sourceNode("cpu-dma-position")||sourceNode("cpu-dma-replace"))throw Error("DMA recovery restored a trace or pending confirmation");
   }
   {
   stage=90;
   await clickWhenEnabled('[data-testid="jump-academy-capture"]',90);
   await clickWhenEnabled('[data-testid="arch-counter"]',90);
   await clickWhenEnabled('[data-testid="arch-run"]',90);
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 4","Native word graph");
   if(sourceNode("arch-value-Q")?.textContent!=="OUT E")throw Error("Initial register mismatch");
   await clickWhenEnabled('[data-testid="arch-next"]',90);
   await wait(()=>sourceNode("arch-value-Sum")?.textContent==="SUM 0 · C 1","Word carry");
   await clickWhenEnabled('[data-testid="arch-next"]',90);
   await wait(()=>sourceNode("arch-value-Q")?.textContent==="OUT 0","Counter feedback");
   await clickWhenEnabled('[data-testid="arch-swap"]',90);
   await clickWhenEnabled('[data-testid="arch-run"]',90);
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 4","Swap initial");
   await clickWhenEnabled('[data-testid="arch-next"]',90);
   await wait(()=>sourceNode("arch-value-A")?.textContent==="OUT 34"&&sourceNode("arch-value-B")?.textContent==="OUT 12","Simultaneous register update");
   }
   {
   stage=91;
   const file=new File([JSON.stringify({format:"mano-project",version:1,kind:"architecture",payload:{parts:[{id:"A",kind:"constant",width:4,initial:15},{id:"B",kind:"constant",width:4,initial:1},{id:"S",kind:"add",width:4,initial:null}],links:[{from:"A",output:0,to:"S",input:0},{from:"B",output:0,to:"S",input:1}],layout:{A:{x:55,y:80},B:{x:55,y:260},S:{x:350,y:180}},steps:0}})],"architecture.mano",{type:"application/json"});
   const draftKey="mano.classroom.session-draft.v1.architecture";
   const previousDraft=sessionStorage.getItem(draftKey);
   if(!previousDraft||!JSON.parse(previousDraft).payload.parts.some(part=>part.id==="A"&&part.kind==="register"))throw Error("Architecture replacement smoke requires the saved register-swap draft");
   await clickWhenEnabled('[data-testid="nav-home"]',91);
   const selectArchitectureFile=()=>{
    const transfer=new DataTransfer();transfer.items.add(file);const input=sourceNode("home-project-input");input.files=transfer.files;input.dispatchEvent(new Event("change",{bubbles:true}));
   };
   selectArchitectureFile();
   await wait(()=>document.activeElement?.dataset.testid==="home-architecture-keep","Architecture draft confirmation focus");
   if(sessionStorage.getItem(draftKey)!==previousDraft)throw Error("Opening the confirmation changed the architecture draft");
   await clickWhenEnabled('[data-testid="home-architecture-keep"]',91);
   await wait(()=>!sourceNode("home-architecture-replacement")&&document.activeElement?.dataset.testid==="home-project-open","Keep architecture draft");
   if(sessionStorage.getItem(draftKey)!==previousDraft)throw Error("Keeping the architecture draft changed its contents");
   selectArchitectureFile();
   await clickWhenEnabled('[data-testid="home-architecture-confirm"]',91);
   await wait(()=>sourceNode("arch-node-A")?.dataset.x==="55","Architecture project spatial placement");
   const move=sourceNode("arch-move-A");move.focus();move.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));
   await wait(()=>sourceNode("arch-node-A")?.dataset.x==="75","Keyboard layout edit");
   await clickWhenEnabled('[data-testid="arch-run"]',91);
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 0"&&sourceNode("arch-value-S")?.textContent==="SUM 0 · C 1","Replayed saved native graph");
   if(sourceNode("arch-wire-0")?.dataset.value!=="15")throw Error("Wire value must come from native replay");
   }
   {
   stage=92;
   await clickWhenEnabled('[data-testid="arch-alu"]',92);
   await clickWhenEnabled('[data-testid="arch-run"]',92);
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 0"&&sourceNode("arch-value-ALU")?.textContent==="Y 00 · C 1 · Z 1","Native ALU overflow");
   await clickWhenEnabled('[data-testid="arch-memory"]',92);
   const steps=sourceNode("arch-steps");
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(steps,"16");
   steps.dispatchEvent(new Event("input",{bubbles:true}));
   await wait(()=>sourceNode("arch-steps")?.value==="16","RAM edge count");
   await clickWhenEnabled('[data-testid="arch-run"]',92);
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 16"&&sourceNode("arch-value-Mem")?.textContent==="OUT 00","RAM initial zero");
   await clickWhenEnabled('[data-testid="arch-last"]',92);
   await wait(()=>sourceNode("arch-value-Mem")?.textContent==="OUT A5"&&sourceNode("arch-value-Decode")?.textContent==="Y 0001","RAM wrap and decoder");
   }
   {
   stage=93;
   await wait(()=>!!sourceNode("arch-analyzer"),"Installed logic analyzer");
   const memorySignal=sourceNode("arch-signal-Mem:0");if(!memorySignal.checked)memorySignal.click();
   const signal=sourceNode("arch-change-signal");Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(signal,"Mem:0");signal.dispatchEvent(new Event("change",{bubbles:true}));
   await wait(()=>signal.value==="Mem:0","Memory signal selection");
   const slider=sourceNode("arch-edge-cursor");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(slider,"0");slider.dispatchEvent(new Event("input",{bubbles:true}));
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 16","Logic analyzer shared cursor");
   await clickWhenEnabled('[data-testid="arch-next-change"]',93);
   await wait(()=>sourceNode("arch-position")?.textContent==="16 / 16"&&sourceNode("arch-value-Mem")?.textContent==="OUT A5","Actual RAM signal transition");
   const stats=sourceNode("arch-stat-Mem:0");
   if(!stats||stats.cells[1].textContent!=="A5"||stats.cells[2].textContent!=="1"||stats.cells[3].textContent!=="4")throw Error("Native transition analysis mismatch");
   }
   {
   stage=94;
   // At stage 93 the actual RAM result is visible. Layout undo must retain it.
   const node=sourceNode("arch-node-Count"),before=Number(node.dataset.x);
   const move=sourceNode("arch-move-Count");move.focus();move.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));
   await wait(()=>Number(sourceNode("arch-node-Count")?.dataset.x)===before+20,"Architecture edit transaction");
   await clickWhenEnabled('[data-testid="arch-undo"]',94);
   await wait(()=>Number(sourceNode("arch-node-Count")?.dataset.x)===before&&sourceNode("arch-position")?.textContent==="16 / 16","Undo layout preserves native trace");
   await clickWhenEnabled('[data-testid="arch-redo"]',94);
   await wait(()=>Number(sourceNode("arch-node-Count")?.dataset.x)===before+20,"Redo layout");
   await clickWhenEnabled('[data-testid="nav-home"]',94);
   await clickWhenEnabled('[data-testid="nav-learn"]',94);
   await wait(()=>!!sourceNode("arch-recovered")&&Number(sourceNode("arch-node-Count")?.dataset.x)===before+20,"Session draft recovery");
   if(sourceNode("arch-position")||!sourceNode("arch-undo")?.disabled)throw Error("Recovered draft must not revive trace/history");
   }
   {
   stage=95;
   await clickWhenEnabled('[data-testid="nav-home"]',95);
   await clickWhenEnabled('[data-testid="home-architecture"]',95);
   await wait(()=>!!sourceNode("arch-overview")&&!!sourceNode("arch-node-Count"),"Direct architecture entry with recovered draft");
   await clickWhenEnabled('[data-testid="arch-rename-Count"]',95);
   const name=sourceNode("arch-rename-input");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(name,"Address");
   name.dispatchEvent(new Event("input",{bubbles:true}));
   await clickWhenEnabled('[data-testid="arch-rename-apply"]',95);
   await wait(()=>!!sourceNode("arch-node-Address")&&!sourceNode("arch-node-Count"),"Atomic component rename");
   await clickWhenEnabled('[data-testid="arch-run"]',95);
   await wait(()=>sourceNode("arch-position")?.textContent==="0 / 16","Renamed native graph replay");
   await clickWhenEnabled('[data-testid="arch-last"]',95);
   await wait(()=>sourceNode("arch-value-Mem")?.textContent==="OUT A5","Preserved RAM connection after rename");
   }
   { stage=96; sourceNode("micro-symbolic").closest("details").open=true;
   await clickWhenEnabled('[data-testid="micro-assemble"]',96);
   await wait(()=>sourceNode("micro-assembly-status")?.textContent==="8","Native symbolic microassembly");
   await clickWhenEnabled('[data-testid="micro-run"]',96); await wait(()=>sourceNode("micro-final-ac")?.textContent==="AC 000C"&&sourceNode("micro-stop")?.textContent==="STEP_LIMIT · 14","Native Chapter 7 direct and indirect ADD"); await clickWhenEnabled('[data-testid="micro-last"]',96); }
   { stage=97;
   const content={format:"mano-project",version:1,kind:"microprogram",payload:{symbolic:"INCAC U JMP 0",control:"00:60000",memory:"",registers:{car:"00",sbr:"00",ac:"0007",dr:"0000",ar:"000",pc:"000"},steps:"3",watch:""}};
   const file=new File([JSON.stringify(content)],"microprogram.mano",{type:"application/json"});
   // Make an unmistakable unfinished source edit after the earlier native trace.
   const symbolic=sourceNode("micro-symbolic"),unsaved=symbolic.value+"\n# Unfinished classroom note";
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(symbolic,unsaved);
   symbolic.dispatchEvent(new Event("input",{bubbles:true}));
   const microRecovery="mano.classroom.session-draft.v1.microprogram";
   await wait(()=>JSON.parse(sessionStorage.getItem(microRecovery)||"null")?.payload.symbolic===unsaved,"Checkpoint native microprogram draft");
   const priorMicro=sourceNode("micro-control").value;
   const priorCheckpoint=sessionStorage.getItem(microRecovery);
   async function offerMicroProject(){
    await clickWhenEnabled('[data-testid="nav-home"]',97);
    const transfer=new DataTransfer();transfer.items.add(file);
    const input=sourceNode("home-project-input");input.files=transfer.files;
    input.dispatchEvent(new Event("change",{bubbles:true}));
    await wait(()=>!!sourceNode("micro-keep")&&document.activeElement===sourceNode("micro-keep"),"Focus safe microprogram replacement choice");
    if(sourceNode("micro-control")?.value!==priorMicro||sourceNode("micro-symbolic")?.value!==unsaved||sourceNode("micro-stop"))
     throw Error("Home replaced or ran the existing microprogram before consent");
   }
   await offerMicroProject();
   await clickWhenEnabled('[data-testid="micro-keep"]',97);
   await wait(()=>!sourceNode("micro-replace"),"Keep existing microprogram");
   if(sessionStorage.getItem(microRecovery)!==priorCheckpoint)
    throw Error("Keeping the draft changed its recovery copy");
   await offerMicroProject();
   await clickWhenEnabled('[data-testid="micro-replace"]',97);
   await wait(()=>sourceNode("micro-control")?.value==="00:60000","Microprogram project opened");
   if(sourceNode("micro-stop")||sourceNode("micro-run")?.disabled)throw Error("Opening the microprogram ran the trace without consent");
   await clickWhenEnabled('[data-testid="micro-run"]',97);
   await wait(()=>sourceNode("micro-final-ac")?.textContent==="AC 000A"&&sourceNode("micro-stop")?.textContent==="STEP_LIMIT · 3","Reopened native microprogram increments");
   }
   { stage=98;
   await clickWhenEnabled('[data-testid="jump-academy-capture"]',98);
   sourceNode("arch-composition").open=true;
   await clickWhenEnabled('[data-testid="arch-compose"]',98);
   await clickWhenEnabled('[data-testid="arch-apply"]',98);
   await clickWhenEnabled('[data-testid="arch-run"]',98);
   await wait(()=>sourceNode("arch-position")?.textContent?.replace(/\s/g,"")==="0/16","Composed native trace initial");
   await clickWhenEnabled('[data-testid="arch-last"]',98);
   await wait(()=>sourceNode("arch-value-Acc_Q")?.textContent==="OUT 000E"&&sourceNode("arch-value-Read_P")?.textContent==="IN FFFE","Composed native register/RAM old-edge ordering");
   }
   const auditEvidence=await invoke("export_count");
   if(auditEvidence.audit_count!==2||auditEvidence.failure!==0)throw Error("Native machine-word audit evidence incomplete");
   restoreEditorPreference();
   await invoke("frontend_ready");
 }catch(e){restoreEditorPreference();const detail=String(e?.stack||e);console.error("Native readiness probe failed",stage,detail);try{await invoke("frontend_failed",{stage,message:detail});}catch{}}
}
const observer=new MutationObserver(()=>{void ready()});
// Never navigate or mutate the ordinary installed user session.
if(invoke)void invoke("smoke_enabled").then(enabled=>{if(enabled===true){smoke=true;observer.observe(document.documentElement,{attributes:true,childList:true,subtree:true});void ready();}}).catch(console.error);
