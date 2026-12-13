import {useState} from "react";
import {pollingQuestion,pollingQuestions,predictionReview,type PollingQuestion} from "./polling-predictions.js";
const display=(q:PollingQuestion,value:number)=>q.field==="fgo"||q.field==="running"?String(value):value.toString(16).toUpperCase().padStart(q.field==="pc"?3:q.field==="output"?2:4,"0");
export function PollingPredictions({lang,status,completed,canAct}:{lang:"en"|"fa";status:string;completed:number;canAct:boolean}){
 const fa=lang==="fa",i=fa?1:0,t=(en:string,persian:string)=>fa?persian:en;
 const [answers,setAnswers]=useState<Record<number,number>>({});
 const question=status==="ready"?pollingQuestion(completed):undefined;
 const review=predictionReview(status,completed,answers),correct=review.filter(row=>row.correct).length;
 if(status!=="ready"&&status!=="complete")return null;
 return <section className="moduleInstance" data-testid="cpu-polling-predictions">
  <h3>{t("Predict before execution","پیش‌بینی پیش از اجرا")}</h3>
  <p className="hint">{t("Optional practice. Select a value before the next action; feedback appears only after the native trace matches that checkpoint. Skipping is allowed.","تمرین اختیاری است. پیش از عمل بعدی مقدار را انتخاب کنید؛ بازخورد فقط پس از تطبیق اجرای بومی با نقطه کنترل ظاهر می‌شود. رد کردن سؤال مجاز است.")}</p>
  <p role="status" data-testid="cpu-polling-prediction-score" data-answered={review.length} data-correct={correct}><bdi>{correct} / {review.length}</bdi> · {t("Correct among verified answers","پاسخ درست از پاسخ‌های تأییدشده")} · <bdi>{pollingQuestions.length}</bdi> {t("opportunities","فرصت تمرین")}</p>
  {question&&<div role="group" aria-label={question.prompt[i]} data-testid="cpu-polling-question"><p>{question.prompt[i]}</p><div className="cpuDebugControls">{question.options.map((value,choice)=><button key={choice} data-testid={"cpu-polling-answer-"+choice} dir="ltr" aria-pressed={answers[completed]===choice} disabled={!canAct} onClick={()=>setAnswers(prev=>({...prev,[completed]:choice}))}>{display(question,value)}</button>)}</div></div>}
  {review.length>0&&<details data-testid="cpu-polling-answer-review" open={true}><summary>{t("Verified prediction feedback","بازخورد پیش‌بینی‌های تأییدشده")}</summary>{review.map(({question:q,answer,correct:ok})=><p key={q.stage} data-testid={"cpu-polling-feedback-"+q.stage} data-correct={String(ok)}><strong>{ok?t("Correct","درست"):t("Try again next session","در نشست بعد دوباره تلاش کنید")}</strong> · {q.prompt[i]} <bdi>{display(q,q.options[answer])} → {display(q,q.options[q.correct])}</bdi>. {q.why[i]}</p>)}</details>}
 </section>;
}
