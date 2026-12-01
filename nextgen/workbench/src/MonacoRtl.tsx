import {useEffect,useRef} from "react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import type {Diagnostic} from "./rtl";

const scope=globalThis as typeof globalThis & {MonacoEnvironment?: {getWorker:(id:string,label:string)=>Worker}};
scope.MonacoEnvironment={getWorker:()=>new EditorWorker()};
const language="mano-rtl";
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
type Props={value:string;onChange:(text:string)=>void;onConvert:()=>void;error:Diagnostic|null;focusRequest:number;label:string;theme:"light"|"dark";onFailure:()=>void};
export default function MonacoRtl(props:Props){
 const host=useRef<HTMLDivElement>(null),editor=useRef<monaco.editor.IStandaloneCodeEditor|null>(null),model=useRef<monaco.editor.ITextModel|null>(null),sync=useRef(false),latest=useRef(props);
 latest.current=props;
 useEffect(()=>{
  let listener:monaco.IDisposable|undefined;
  try{
   if(!host.current)return;
   const m=monaco.editor.createModel(latest.current.value,language);model.current=m;
   const e=monaco.editor.create(host.current,{model:m,theme:latest.current.theme==="light"?"vs":"vs-dark",ariaLabel:latest.current.label,automaticLayout:true,editContext:false,scrollBeyondLastLine:false,minimap:{enabled:false},fontSize:15,lineHeight:24,tabSize:4,wordWrap:"on",renderWhitespace:"selection",accessibilitySupport:"auto",unicodeHighlight:{ambiguousCharacters:false,invisibleCharacters:true}});
   editor.current=e;
   listener=m.onDidChangeContent(()=>{if(!sync.current)latest.current.onChange(m.getValue());});
   e.addCommand(monaco.KeyMod.CtrlCmd|monaco.KeyCode.Enter,()=>latest.current.onConvert());
   host.current.dataset.ready="true";
  }catch{latest.current.onFailure();}
  return ()=>{listener?.dispose();editor.current?.dispose();model.current?.dispose();editor.current=null;model.current=null;};
 },[]);
 useEffect(()=>{const m=model.current;if(m&&m.getValue()!==props.value){sync.current=true;try{m.setValue(props.value);}finally{sync.current=false;}}},[props.value]);
 useEffect(()=>{monaco.editor.setTheme(props.theme==="light"?"vs":"vs-dark");editor.current?.updateOptions({ariaLabel:props.label});},[props.theme,props.label]);
 useEffect(()=>{
  const m=model.current;if(!m)return;
  const d=props.error;
  if(!d){monaco.editor.setModelMarkers(m,"mano-native",[]);return;}
  const line=Math.max(1,Math.min(m.getLineCount(),d.line));
  const col=Math.min(m.getLineMaxColumn(line),Array.from(m.getLineContent(line)).slice(0,Math.max(0,d.column-1)).join("").length+1);
  monaco.editor.setModelMarkers(m,"mano-native",[{startLineNumber:line,endLineNumber:line,startColumn:col,endColumn:Math.min(col+1,m.getLineMaxColumn(line)),severity:monaco.MarkerSeverity.Error,message:d.code+": "+d.message}]);
  editor.current?.revealLineInCenter(line);
 },[props.error]);
 useEffect(()=>{
  if(!props.focusRequest||!props.error||!editor.current||!model.current)return;
  const m=model.current,d=props.error,line=Math.max(1,Math.min(m.getLineCount(),d.line));
  const column=Math.min(m.getLineMaxColumn(line),Array.from(m.getLineContent(line)).slice(0,Math.max(0,d.column-1)).join("").length+1);
  editor.current.setPosition({lineNumber:line,column});editor.current.revealLineInCenter(line);editor.current.focus();
 },[props.focusRequest]);
 return <div ref={host} className="monacoHost" data-testid="rtl-monaco" dir="ltr"/>;
}
