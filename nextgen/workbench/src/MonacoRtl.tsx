import {useEffect,useRef} from "react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import type {Diagnostic,RtlSelectionBridge} from "./rtl";
import {rtlDiagnosticSpan} from "./rtl";

const scope=globalThis as typeof globalThis & {MonacoEnvironment?: {getWorker:(id:string,label:string)=>Worker}};
scope.MonacoEnvironment={getWorker:()=>new EditorWorker()};
const language="mano-rtl";
const codeFont='"JetBrains Mono Variable","Cascadia Mono",Consolas,monospace';
monaco.editor.defineTheme("mano-dark",{
 base:"vs-dark",inherit:true,
 rules:[{token:"variable",foreground:"B5C3FF"},{token:"keyword",foreground:"D6AAEF"},{token:"operator",foreground:"84DEC5"},{token:"number",foreground:"E9BD80"},{token:"comment",foreground:"8492A9"}],
 colors:{"editor.background":"#111722","editor.foreground":"#edf0f7","editorLineNumber.foreground":"#718198","editorLineNumber.activeForeground":"#B5C3FF","editor.selectionBackground":"#40517D","editor.lineHighlightBackground":"#1c2330","editorCursor.foreground":"#b5c3ff","editorIndentGuide.background1":"#283447"}
});
monaco.editor.defineTheme("mano-light",{
 base:"vs",inherit:true,
 rules:[{token:"variable",foreground:"4359AC"},{token:"keyword",foreground:"7645A4"},{token:"operator",foreground:"067B59"},{token:"number",foreground:"92590A"},{token:"comment",foreground:"68768A"}],
 colors:{"editor.background":"#FBFCFE","editor.foreground":"#202938","editorLineNumber.foreground":"#78869C","editorLineNumber.activeForeground":"#4359AC","editor.selectionBackground":"#DCE5FB","editor.lineHighlightBackground":"#F1F4F9","editorCursor.foreground":"#4359AC","editorIndentGuide.background1":"#DBE3EE"}
});
monaco.languages.register({id:language});
monaco.languages.setMonarchTokensProvider(language,{
 ignoreCase:true,
 tokenizer:{root:[
  [/#.*$|\/\/.*$/,"comment"],
  [/\b(?:D[0-7](?:I'?)?|T\d{1,2}|SC|AC|DR|AR|PC|IR|TR|INPR|OUTR|FGI|FGO|IEN|E|S|I)\b/,"variable"],
  [/\b(?:IF|THEN|AND|SHR|SHL|DECODE|COUT|CIR|CIL)\b/,"keyword"],
  [/←|<-|<=|:=|∧|[+&=~¬]/,"operator"],
  [/\b[0-9][0-9a-f]*\b/,"number"],
  [/[()[\],:']/,"delimiter"]
 ]}
});
monaco.languages.setLanguageConfiguration(language,{comments:{lineComment:"#"},brackets:[["(",")"],["[","]"]],autoClosingPairs:[{open:"(",close:")"},{open:"[",close:"]"}]});
monaco.languages.registerCompletionItemProvider(language,{
 provideCompletionItems(model,position){
  const word=model.getWordUntilPosition(position);
  const range={startLineNumber:position.lineNumber,endLineNumber:position.lineNumber,startColumn:word.startColumn,endColumn:word.endColumn};
  return {suggestions:["AC","DR","AR","PC","IR","SC","E","INPR","OUTR","FGI","FGO","IEN","IF","THEN","SHR","SHL","COUT"].map(label=>({label,kind:monaco.languages.CompletionItemKind.Keyword,insertText:label,range}))};
 }
});
// Native diagnostics count Unicode scalars, while Monaco columns count UTF-16 code units.
function diagnosticRange(model:monaco.editor.ITextModel,diagnostic:Diagnostic):monaco.Range{
 const line=Math.max(1,Math.min(model.getLineCount(),diagnostic.line));
 const {start,end}=rtlDiagnosticSpan(model.getLineContent(line),diagnostic.line,diagnostic.column,diagnostic.code);
 return new monaco.Range(line,start+1,line,end+1);
}
type Props={selectionBridge:{current:RtlSelectionBridge|null};onReady:()=>void;focusEditorRef:{current:(()=>void)|null};insertRef:{current:((text:string,focusEditor:boolean)=>void)|null};value:string;onChange:(text:string)=>void;onConvert:()=>void;error:Diagnostic|null;focusRequest:number;label:string;theme:"light"|"dark";onFailure:()=>void};
export default function MonacoRtl(props:Props){
 const host=useRef<HTMLDivElement>(null),editor=useRef<monaco.editor.IStandaloneCodeEditor|null>(null),model=useRef<monaco.editor.ITextModel|null>(null),sync=useRef(false),latest=useRef(props);
 latest.current=props;
 function syncSource(m:monaco.editor.ITextModel,source:string){
  if(m.getValue()===source)return;
  sync.current=true;
  try{
   // Keep document markers editable. setValue would hide the initial BOM
   // outside Ctrl+A, so replacing the whole draft could duplicate it.
   const markers=source.match(/^\uFEFF+/)?.[0]??"";
   m.setValue(source.slice(markers.length));
   if(markers)m.applyEdits([{range:new monaco.Range(1,1,1,1),text:markers}]);
  }finally{sync.current=false;}
 }
 useEffect(()=>{
  let listener:monaco.IDisposable|undefined;
  try{
   if(!host.current)return;
   const m=monaco.editor.createModel("",language);model.current=m;syncSource(m,latest.current.value);
   const e=monaco.editor.create(host.current,{model:m,theme:latest.current.theme==="light"?"mano-light":"mano-dark",ariaLabel:latest.current.label,automaticLayout:true,editContext:false,tabFocusMode:true,scrollBeyondLastLine:false,minimap:{enabled:false},fontFamily:codeFont,fontLigatures:false,fontSize:14,lineHeight:25,padding:{top:12,bottom:12},tabSize:4,wordWrap:"on",renderWhitespace:"selection",accessibilitySupport:"auto",unicodeHighlight:{ambiguousCharacters:false,invisibleCharacters:true}});
   editor.current=e;
   latest.current.focusEditorRef.current=()=>e.focus();
   latest.current.insertRef.current=(text,focusEditor)=>{const selection=e.getSelection();if(!selection)return;e.pushUndoStop();e.executeEdits("symbol-pad",[{range:selection,text,forceMoveMarkers:true}]);e.pushUndoStop();if(focusEditor)e.focus();};
   void document.fonts.load('400 14px "JetBrains Mono Variable"',"AC ← M[100]").then(()=>{if(editor.current===e)monaco.editor.remeasureFonts();}).catch(()=>{});
   listener=m.onDidChangeContent(()=>{if(!sync.current)latest.current.onChange(m.getValue());});
   e.addCommand(monaco.KeyMod.CtrlCmd|monaco.KeyCode.Enter,()=>latest.current.onConvert());
   latest.current.selectionBridge.current={
    read:()=>{
     const selection=e.getSelection();
     return selection?{anchor:m.getOffsetAt(selection.getSelectionStart()),
      head:m.getOffsetAt(selection.getPosition())}:null;
    },
    selectRows:(first,last)=>{
     if(first<1||last<first||last>m.getLineCount())return false;
     e.setSelection(new monaco.Selection(first,1,last,m.getLineMaxColumn(last)));
     e.revealLineInCenterIfOutsideViewport(first);e.focus();return true;
    },
    restore:(selection,source,focus)=>{
     syncSource(m,source);
     const anchor=m.getPositionAt(selection.anchor);
     const head=m.getPositionAt(selection.head);
     e.setSelection(new monaco.Selection(anchor.lineNumber,anchor.column,head.lineNumber,head.column));
     if(focus){e.revealPositionInCenterIfOutsideViewport(head);e.focus();}
    }
   };
   host.current.dataset.ready="true";
   latest.current.onReady();
  }catch{latest.current.onFailure();}
  return ()=>{latest.current.selectionBridge.current=null;latest.current.focusEditorRef.current=null;latest.current.insertRef.current=null;listener?.dispose();editor.current?.dispose();model.current?.dispose();editor.current=null;model.current=null;};
 },[]);
 useEffect(()=>{const m=model.current;if(m)syncSource(m,props.value);},[props.value]);
 useEffect(()=>{monaco.editor.setTheme(props.theme==="light"?"mano-light":"mano-dark");editor.current?.updateOptions({ariaLabel:props.label});},[props.theme,props.label]);
 useEffect(()=>{
  const m=model.current;if(!m)return;
  const d=props.error;
  if(!d){monaco.editor.setModelMarkers(m,"mano-native",[]);return;}
  const range=diagnosticRange(m,d);
  monaco.editor.setModelMarkers(m,"mano-native",[{...range,severity:monaco.MarkerSeverity.Error,message:d.code+": "+d.message}]);
  editor.current?.revealLineInCenter(range.startLineNumber);
 },[props.error]);
 useEffect(()=>{
  if(!props.focusRequest||!props.error||!editor.current||!model.current)return;
  const range=diagnosticRange(model.current,props.error);
  editor.current.setSelection(range);editor.current.revealLineInCenter(range.startLineNumber);editor.current.focus();
 },[props.focusRequest]);
 return <div ref={host} className="monacoHost" data-testid="rtl-monaco" dir="ltr"/>;
}
