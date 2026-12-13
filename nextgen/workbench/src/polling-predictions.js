// Original bilingual prediction prompts for selected native checkpoints.
export const pollingQuestions=Object.freeze([
  {
    "stage": 1,
    "field": "pc",
    "options": [
      258,
      259
    ],
    "correct": 0,
    "prompt": [
      "After SKI with FGI=0, what is PC?",
      "پس از SKI با FGI=0، مقدار PC چیست؟"
    ],
    "why": [
      "An empty input flag prevents the extra increment; the wait branch is next.",
      "پرچم ورودی صفر مانع افزایش اضافه می‌شود؛ دستور انتظار بعدی است."
    ]
  },
  {
    "stage": 4,
    "field": "pc",
    "options": [
      258,
      259
    ],
    "correct": 1,
    "prompt": [
      "After SKI with FGI=1, what is PC?",
      "پس از SKI با FGI=1، مقدار PC چیست؟"
    ],
    "why": [
      "SKI skips the wait branch when input is ready.",
      "با آماده بودن ورودی، SKI از دستور انتظار عبور می‌کند."
    ]
  },
  {
    "stage": 5,
    "field": "ac",
    "options": [
      66,
      42306
    ],
    "correct": 1,
    "prompt": [
      "What is AC after INP reads 42?",
      "پس از خواندن 42 با INP، مقدار AC چیست؟"
    ],
    "why": [
      "INP replaces only AC's low byte and clears FGI.",
      "دستور INP فقط بایت پایین AC را جایگزین و FGI را صفر می‌کند."
    ]
  },
  {
    "stage": 8,
    "field": "fgo",
    "options": [
      1,
      0
    ],
    "correct": 0,
    "prompt": [
      "What is FGO after acknowledging the initial output?",
      "پس از تأیید خروجی اولیه، مقدار FGO چیست؟"
    ],
    "why": [
      "The device acknowledgment makes the output ready without advancing the clock.",
      "تأیید دستگاه خروجی را بدون پیشروی ساعت آماده می‌کند."
    ]
  },
  {
    "stage": 10,
    "field": "output",
    "options": [
      0,
      66
    ],
    "correct": 1,
    "prompt": [
      "What byte does OUT write to OUTR?",
      "دستور OUT چه بایتی در OUTR می‌نویسد؟"
    ],
    "why": [
      "OUT copies AC's low byte to OUTR and clears FGO.",
      "دستور OUT بایت پایین AC را به OUTR منتقل و FGO را صفر می‌کند."
    ]
  },
  {
    "stage": 11,
    "field": "write",
    "options": [
      65535,
      0
    ],
    "correct": 0,
    "prompt": [
      "What value is written to the counter by the first ISZ?",
      "اولین ISZ چه مقداری در شمارنده می‌نویسد؟"
    ],
    "why": [
      "FFFE increments to FFFF, so the next instruction is not skipped.",
      "مقدار FFFE به FFFF افزایش می‌یابد؛ بنابراین پرشی انجام نمی‌شود."
    ]
  },
  {
    "stage": 24,
    "field": "write",
    "options": [
      65535,
      0
    ],
    "correct": 1,
    "prompt": [
      "What value is written by the second ISZ?",
      "دومین ISZ چه مقداری می‌نویسد؟"
    ],
    "why": [
      "The 16-bit count wraps to zero; ISZ skips the loop branch.",
      "شمارنده ۱۶ بیتی صفر می‌شود و ISZ از دستور بازگشت حلقه عبور می‌کند."
    ]
  },
  {
    "stage": 25,
    "field": "running",
    "options": [
      0,
      1
    ],
    "correct": 0,
    "prompt": [
      "What is the running flag after HLT?",
      "پس از HLT، مقدار پرچم اجرا چیست؟"
    ],
    "why": [
      "HLT clears the running flag and stops the processor.",
      "دستور HLT پرچم اجرا را صفر و پردازنده را متوقف می‌کند."
    ]
  }
].map(q=>Object.freeze({...q,options:Object.freeze(q.options),prompt:Object.freeze(q.prompt),why:Object.freeze(q.why)})));
export function pollingQuestion(stage){return pollingQuestions.find(q=>q.stage===stage);}
// Only observed, matching checkpoints can reveal or score a prediction.
export function predictionReview(status,completed,answers){
 if(!["ready","complete"].includes(status)||!Number.isSafeInteger(completed)||completed<0||completed>26)return [];
 return pollingQuestions.filter(q=>q.stage<completed&&Object.hasOwn(answers,q.stage)&&Number.isSafeInteger(answers[q.stage])&&answers[q.stage]>=0&&answers[q.stage]<q.options.length).map(q=>({question:q,answer:answers[q.stage],correct:answers[q.stage]===q.correct}));
}
