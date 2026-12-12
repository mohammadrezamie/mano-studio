 // Original guided units. The lab route opens existing workspace state, never installs a fixture.
export const units=[
  {
    "chapter": 1,
    "en": "Boolean equivalence and half adders",
    "fa": "هم‌ارزی بولی و نیم‌جمع‌کننده",
    "prereqEn": "Binary 0 and 1; truth tables.",
    "prereqFa": "صفر و یک دودویی و جدول درستی.",
    "conceptEn": "XOR detects different inputs; AND gives the carry of a half adder. Equivalent expressions agree on every input, not just one row.",
    "conceptFa": "یا انحصاری تفاوت ورودی‌ها را تشخیص می‌دهد؛ و منطقی نقلی نیم‌جمع‌کننده را می‌دهد. دو عبارت هم‌ارز در همه سطرهای جدول درستی برابرند.",
    "questions": [
      {
        "id": "logic-xor",
        "en": "For A=0, B=1, what is A XOR B?",
        "fa": "برای A=0 و B=1، حاصل A XOR B چیست؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 1,
        "enWhy": "Exactly one input is high, so XOR is 1.",
        "faWhy": "فقط یکی از ورودی‌ها یک است، پس XOR برابر یک است."
      },
      {
        "id": "logic-carry",
        "en": "For A=1, B=1, what is the half-adder carry?",
        "fa": "برای A=1 و B=1، نقلی نیم‌جمع‌کننده چیست؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 1,
        "enWhy": "The carry is A AND B, not the XOR sum.",
        "faWhy": "نقلی از A AND B به دست می‌آید، نه از مجموع XOR."
      }
    ],
    "taskEn": "Open the half-adder lesson. Enumerate the four input pairs and verify SUM and CARRY; compare the two high-input case.",
    "taskFa": "درس نیم‌جمع‌کننده را باز کنید. چهار ترکیب ورودی را امتحان و مجموع و نقلی را بررسی کنید؛ حالت دو ورودی یک را مقایسه کنید.",
    "route": "academy-logic",
    "topics": "Gates; truth tables; Boolean equivalence; K-map; combinational circuits",
    "gaps": "Multi-variable simplification and independent circuit design exercises need deeper evidence."
  },
  {
    "chapter": 2,
    "en": "Selection and clocked storage",
    "fa": "انتخاب و ذخیره‌سازی ساعت‌دار",
    "prereqEn": "Truth tables and clock levels.",
    "prereqFa": "جدول درستی و سطح ساعت.",
    "conceptEn": "A multiplexer chooses one input. An edge-triggered register samples D at the active edge and otherwise holds state; a high level alone is not a new edge.",
    "conceptFa": "مالتی‌پلکسر یکی از ورودی‌ها را انتخاب می‌کند. ثبات لبه‌فعال در لبه فعال از D نمونه می‌گیرد و در سایر زمان‌ها وضعیت را حفظ می‌کند؛ سطح یک به‌تنهایی لبه جدید نیست.",
    "questions": [
      {
        "id": "components-mux",
        "en": "For a 2:1 MUX with I0=1, I1=0, S=1, what is Y?",
        "fa": "در مالتی‌پلکسر ۲ به ۱ با I0=1، I1=0 و S=1، خروجی Y چیست؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 0,
        "enWhy": "Select 1 chooses I1, whose value is 0.",
        "faWhy": "انتخاب ۱، ورودی I1 را برمی‌گزیند که صفر است."
      },
      {
        "id": "components-edge",
        "en": "Q=0; D becomes 1 while CLK remains high. What is Q before a new rising edge?",
        "fa": "اگر Q=0 باشد و D یک شود، در حالی که CLK یک باقی بماند، Q پیش از لبه بالارونده جدید چیست؟",
        "options": [
          "0",
          "1",
          "? "
        ],
        "answer": 0,
        "enWhy": "No active edge occurred, so the register retains zero.",
        "faWhy": "لبه فعال جدید رخ نداده است؛ ثبات صفر را حفظ می‌کند."
      }
    ],
    "taskEn": "In the sequential lab set D=1 while CLK is high, then create a fresh rising edge. Observe the waveform and compare the hold interval.",
    "taskFa": "در آزمایشگاه ترتیبی، D را هنگامی که CLK یک است تغییر دهید؛ سپس لبه بالارونده جدید بسازید و فاصله حفظ وضعیت را در نمودار ببینید.",
    "route": "sequential",
    "topics": "Decoders; encoders; MUX; adders; flip-flops; registers; counters; shifts; memory",
    "gaps": "Encoder and memory-component guided design, and independent timing exercises remain."
  },
  {
    "chapter": 3,
    "en": "Signed words and overflow boundaries",
    "fa": "کلمات علامت‌دار و مرز نمایش",
    "prereqEn": "Binary place value; powers of two.",
    "prereqFa": "ارزش مکانی بیت و توان‌های دو.",
    "conceptEn": "An 8-bit pattern can represent unsigned or two's-complement values. The bits do not change; their interpretation changes. The signed range is −128 through +127.",
    "conceptFa": "یک الگوی ۸ بیتی می‌تواند بدون علامت یا مکمل دو تفسیر شود. بیت‌ها ثابت‌اند و تفسیر تغییر می‌کند. بازه علامت‌دار از منفی ۱۲۸ تا مثبت ۱۲۷ است.",
    "questions": [
      {
        "id": "repr-80",
        "en": "What signed two's-complement value does 80 hex represent in 8 bits?",
        "fa": "عدد هگز 80 در مکمل دوی ۸ بیتی چه مقدار علامت‌داری دارد؟",
        "options": [
          "128",
          "-128",
          "-1"
        ],
        "answer": 1,
        "enWhy": "The high bit has weight −128; all lower bits are zero.",
        "faWhy": "بیت پرارزش وزن منفی ۱۲۸ دارد و بقیه بیت‌ها صفرند."
      },
      {
        "id": "repr-ff",
        "en": "What is FF hex interpreted as unsigned 8-bit data?",
        "fa": "عدد هگز FF در تفسیر بدون علامت ۸ بیتی چیست؟",
        "options": [
          "-1",
          "127",
          "255"
        ],
        "answer": 2,
        "enWhy": "All eight positive bit weights sum to 255.",
        "faWhy": "مجموع وزن مثبت هر هشت بیت برابر ۲۵۵ است."
      }
    ],
    "taskEn": "In the representation lesson compare 80, FF and 7F in both signed and unsigned interpretation.",
    "taskFa": "در درس نمایش داده، 80 و FF و 7F را در تفسیر علامت‌دار و بدون علامت مقایسه کنید.",
    "route": "academy-representation",
    "topics": "Radix; signed encodings; complements; fixed/floating point; error detection",
    "gaps": "Dedicated fixed-point, parity/error detection and other encodings need guided lessons."
  },
  {
    "chapter": 4,
    "en": "Parallel RTL and carry",
    "fa": "RTL موازی و نقلی",
    "prereqEn": "Registers; binary addition.",
    "prereqFa": "ثبات‌ها و جمع دودویی.",
    "conceptEn": "Simultaneous microoperations read old state. For a 16-bit ADD, AC receives the low word and E the unsigned carry. Sequential assembly is not automatically equivalent to a parallel clock edge.",
    "conceptFa": "ریزعملیات هم‌زمان وضعیت قبلی را می‌خوانند. در ADD شانزده‌بیتی، AC کلمه پایین و E نقلی بدون علامت را می‌گیرد. توالی اسمبلی الزاماً معادل یک لبه موازی نیست.",
    "questions": [
      {
        "id": "rtl-swap",
        "en": "A=2, B=9. After simultaneous A←B, B←A, what are A,B?",
        "fa": "با A=2 و B=9، پس از A←B و B←A هم‌زمان، مقادیر A,B چیست؟",
        "options": [
          "9,9",
          "9,2",
          "2,9"
        ],
        "answer": 1,
        "enWhy": "Both right-hand sides read old values, so the words swap.",
        "faWhy": "هر دو سمت راست مقدار قبلی را می‌خوانند؛ بنابراین مقادیر جابه‌جا می‌شوند."
      },
      {
        "id": "rtl-carry",
        "en": "AC=FFFF, DR=0002. What are AC,E after ADD (hex AC)?",
        "fa": "با AC=FFFF و DR=0002، مقدار AC,E پس از ADD چیست؟ (AC در مبنای شانزده)",
        "options": [
          "0001,0",
          "0002,1",
          "0001,1"
        ],
        "answer": 2,
        "enWhy": "FFFF+0002=10001 hex: low word 0001 and carry 1.",
        "faWhy": "جمع برابر 10001 شانزدهی است؛ کلمه پایین 0001 و نقلی یک است."
      }
    ],
    "taskEn": "Open the RTL workbench; enter AC ← AC + M[101] and inspect its instruction and timing assumptions. Do not treat arbitrary register swaps as a valid Basic Computer instruction.",
    "taskFa": "مترجم RTL را باز کنید؛ AC ← AC + M[101] را وارد و دستور و فرض‌های زمانی آن را بررسی کنید. جابه‌جایی دلخواه ثبات‌ها را دستور معتبر کامپیوتر پایه فرض نکنید.",
    "route": "rtl",
    "topics": "Register transfer; bus; arithmetic/logic/shift; simultaneous transfers; control; bidirectional translation",
    "gaps": "Dedicated composable ALU/bus lessons and broader parallel-equivalence cases remain."
  },
  {
    "chapter": 5,
    "en": "Fetch and indirect addressing",
    "fa": "واکشی و آدرس‌دهی غیرمستقیم",
    "prereqEn": "Register transfer; hexadecimal addresses.",
    "prereqFa": "انتقال ثبات و آدرس شانزدهی.",
    "conceptEn": "In the normal fetch cycle AR gets PC at T0. For a memory-reference instruction with I=1, the memory word at the address field supplies the effective address (low 12 bits).",
    "conceptFa": "در چرخه واکشی عادی AR در T0 مقدار PC را می‌گیرد. در دستور مرجع حافظه با I=1، دوازده بیت پایین کلمه حافظه در آدرس اولیه، آدرس مؤثر را تعیین می‌کند.",
    "questions": [
      {
        "id": "basic-fetch",
        "en": "PC=100 hex before normal T0. What is AR after T0?",
        "fa": "اگر PC پیش از T0 عادی برابر 100 شانزدهی باشد، AR پس از T0 چیست؟",
        "options": [
          "000",
          "100",
          "101"
        ],
        "answer": 1,
        "enWhy": "T0 copies the current PC into AR; PC increments later.",
        "faWhy": "در T0 مقدار فعلی PC به AR منتقل می‌شود؛ افزایش PC بعداً رخ می‌دهد."
      },
      {
        "id": "basic-indirect",
        "en": "For LDA I 120, M[120]=A345 and M[345]=BEEF. What enters AC?",
        "fa": "در LDA I 120، اگر M[120]=A345 و M[345]=BEEF باشد، چه مقداری وارد AC می‌شود؟",
        "options": [
          "A345",
          "0345",
          "BEEF"
        ],
        "answer": 2,
        "enWhy": "AR is 12 bits, so effective address is 345 and AC receives M[345].",
        "faWhy": "AR دوازده‌بیتی است؛ آدرس مؤثر 345 و مقدار AC برابر M[345] است."
      }
    ],
    "taskEn": "Use the Computer workspace to compare direct and indirect LDA traces. Inspect T0, fetch, decode, and the extra indirect-address cycle.",
    "taskFa": "در محیط کامپیوتر، رد LDA مستقیم و غیرمستقیم را مقایسه کنید. T0، واکشی، رمزگشایی و چرخه آدرس غیرمستقیم را بررسی کنید.",
    "route": "cpu",
    "topics": "Fetch/decode/execute; 25 instructions; direct/indirect; interrupt; registers/memory; timing",
    "gaps": "Full per-instruction guided coverage and interrupt exercises remain."
  },
  {
    "chapter": 6,
    "en": "Labels and subroutine return",
    "fa": "برچسب‌ها و بازگشت از زیرروال",
    "prereqEn": "Basic Computer instructions and memory.",
    "prereqFa": "دستورها و حافظه کامپیوتر پایه.",
    "conceptEn": "ORG sets the assembly location counter; DEC and HEX occupy words. BSA saves the return address at the target, then starts execution at target+1. BUN I can return through the saved word.",
    "conceptFa": "ORG شمارنده مکان اسمبلی را تعیین می‌کند و DEC و HEX هر کدام یک کلمه می‌سازند. BSA آدرس بازگشت را در مقصد ذخیره و اجرا را از مقصد به‌علاوه یک شروع می‌کند. BUN I می‌تواند از طریق کلمه ذخیره‌شده بازگردد.",
    "questions": [
      {
        "id": "prog-org",
        "en": "ORG 100, followed by two one-word instructions. What address contains the next word (hex)?",
        "fa": "پس از ORG 100 و دو دستور تک‌کلمه‌ای، آدرس کلمه بعدی چیست؟ (شانزدهی)",
        "options": [
          "101",
          "102",
          "103"
        ],
        "answer": 1,
        "enWhy": "Instructions occupy 100 and 101; the next location is 102.",
        "faWhy": "دستورها در 100 و 101 قرار می‌گیرند؛ مکان بعدی 102 است."
      },
      {
        "id": "prog-bsa",
        "en": "BSA 200 executes with post-fetch PC=101. What PC and M[200] result (hex)?",
        "fa": "BSA 200 با PC=101 پس از واکشی اجرا می‌شود. مقادیر PC و M[200] چیست؟ (شانزدهی)",
        "options": [
          "200,101",
          "201,101",
          "201,200"
        ],
        "answer": 1,
        "enWhy": "BSA stores the post-fetch PC at 200, then sets PC=201.",
        "faWhy": "BSA مقدار PC پس از واکشی را در 200 ذخیره و PC را برابر 201 می‌کند."
      }
    ],
    "taskEn": "In Computer, use a small BSA/BUN I subroutine with a reserved return word. Single-step and inspect the saved return address before returning.",
    "taskFa": "در محیط کامپیوتر، زیرروال کوتاه BSA/BUN I با کلمه رزروشده بازگشت بسازید؛ تک‌گام اجرا و آدرس ذخیره‌شده را پیش از بازگشت بررسی کنید.",
    "route": "cpu",
    "topics": "Assembler; labels/directives; subroutines; loops; trace/debug",
    "gaps": "Progressive program construction and independent debugging assignments remain."
  },
  {
    "chapter": 7,
    "en": "Control store and sequencing",
    "fa": "حافظه کنترل و ترتیب‌دهی",
    "prereqEn": "Clocked register transfers.",
    "prereqFa": "انتقال ساعت‌دار ثبات‌ها.",
    "conceptEn": "The teaching microprogram uses a 20-bit word: F1,F2,F3 each 3 bits, CD and BR each 2, AD 7. A conditional jump uses AD when the selected condition is true, otherwise CAR advances.",
    "conceptFa": "ریزبرنامه آموزشی از کلمه ۲۰ بیتی استفاده می‌کند: F1 و F2 و F3 هرکدام ۳ بیت، CD و BR هرکدام ۲ بیت و AD هفت بیت. پرش شرطی در صورت برقرار بودن شرط AD را انتخاب می‌کند و در غیر این صورت CAR پیش می‌رود.",
    "questions": [
      {
        "id": "micro-width",
        "en": "How many bits are in the three operation fields together?",
        "fa": "مجموع عرض سه میدان ریزعملیات چند بیت است؟",
        "options": [
          "6",
          "9",
          "12"
        ],
        "answer": 1,
        "enWhy": "F1, F2 and F3 are 3 bits each: 3+3+3=9.",
        "faWhy": "هر یک از F1 و F2 و F3 سه‌بیتی است؛ مجموع ۹ بیت."
      },
      {
        "id": "micro-jump",
        "en": "CAR=12 decimal, AD=40 decimal. A conditional JMP is false. Next CAR?",
        "fa": "با CAR=12 و AD=40 ده‌دهی، شرط JMP برقرار نیست. CAR بعدی چیست؟",
        "options": [
          "12",
          "13",
          "40"
        ],
        "answer": 1,
        "enWhy": "A false conditional jump selects sequential CAR+1.",
        "faWhy": "پرش شرطی ناموفق مسیر ترتیبی CAR+1 را انتخاب می‌کند."
      }
    ],
    "taskEn": "In the native microprogram lab compare a conditional jump with an unconditional jump using the control-word builder and trace. Inspect the selected next CAR.",
    "taskFa": "در آزمایشگاه بومی ریزبرنامه، پرش شرطی و بدون شرط را با سازنده کلمه کنترل و رد اجرا مقایسه کنید؛ CAR بعدی انتخاب‌شده را ببینید.",
    "route": "academy-micro",
    "topics": "Control store; fields; sequencing; branching; MAP/CALL/RET; symbolic assembly",
    "gaps": "Additional independent microprogram design exercises and integration adapters remain."
  },
  {
    "chapter": 8,
    "en": "Effective addresses and stacks",
    "fa": "آدرس مؤثر و پشته",
    "prereqEn": "Registers; word-addressed memory.",
    "prereqFa": "ثبات‌ها و حافظه با آدرس‌دهی کلمه‌ای.",
    "conceptEn": "The CPU organization model is separate from Basic Computer. Auto-increment uses the old register as EA before updating it. A descending full memory stack decrements SP before PUSH.",
    "conceptFa": "مدل سازمان پردازنده از کامپیوتر پایه جداست. افزایش خودکار ابتدا مقدار قبلی ثبات را به‌عنوان EA استفاده می‌کند. پشته حافظه‌ای نزولی پر، پیش از PUSH مقدار SP را کاهش می‌دهد.",
    "questions": [
      {
        "id": "org-auto",
        "en": "R=FFFF hex; auto-increment uses 16-bit word addresses. What are EA,R after the access?",
        "fa": "با R=FFFF شانزدهی و افزایش خودکار در آدرس‌دهی ۱۶ بیتی، مقادیر EA,R پس از دسترسی چیست؟",
        "options": [
          "0000,0000",
          "FFFF,0000",
          "FFFF,FFFF"
        ],
        "answer": 1,
        "enWhy": "EA is the old R; increment wraps from FFFF to 0000.",
        "faWhy": "EA مقدار قبلی R است؛ افزایش از FFFF به 0000 دور می‌زند."
      },
      {
        "id": "org-stack",
        "en": "A descending full stack has empty SP=0440 hex. Where does its first PUSH write?",
        "fa": "اگر SP پشته نزولی پر در حالت خالی 0440 شانزدهی باشد، نخستین PUSH در کدام آدرس می‌نویسد؟",
        "options": [
          "043F",
          "0440",
          "0441"
        ],
        "answer": 0,
        "enWhy": "Pre-decrement sets SP to 043F before storing.",
        "faWhy": "کاهش پیش از ذخیره، SP را برابر 043F می‌کند."
      }
    ],
    "taskEn": "In CPU organization choose auto-increment and enter R=FFFF; compare the preview with the explicit Apply action. Then push and pop a word in memory-stack mode.",
    "taskFa": "در سازمان پردازنده، افزایش خودکار با R=FFFF را انتخاب کنید و پیش‌نمایش را با اعمال تغییر مقایسه کنید. سپس در حالت پشته حافظه‌ای PUSH و POP انجام دهید.",
    "route": "academy-cpu-organization",
    "topics": "Register datapath; control word; ALU; stack; addressing; instruction formats",
    "gaps": "Instruction format design and connected CPU/module projects remain."
  },
  {
    "chapter": 9,
    "en": "Latency, forwarding and vector throughput",
    "fa": "تأخیر، ارسال مستقیم و توان عملیاتی بردار",
    "prereqEn": "Instruction stages; data dependencies.",
    "prereqFa": "مراحل دستور و وابستگی داده.",
    "conceptEn": "In an ideal k-stage unit-latency pipeline, n independent jobs finish in n+k−1 cycles. The teaching instruction pipeline may need bubbles; forwarding reduces some RAW stalls, not all load-use stalls.",
    "conceptFa": "در خط لوله ایده‌آل k مرحله‌ای با تأخیر یک چرخه برای هر مرحله، n کار مستقل در n+k−1 چرخه تمام می‌شوند. در خط لوله دستور آموزشی حباب ممکن است لازم باشد؛ ارسال مستقیم برخی توقف‌های RAW را کم می‌کند، نه همه توقف‌های بارگذاری و استفاده.",
    "questions": [
      {
        "id": "pipe-ideal",
        "en": "Four independent jobs enter a five-stage ideal pipeline. How many cycles until the last completes?",
        "fa": "چهار کار مستقل وارد خط لوله ایده‌آل پنج‌مرحله‌ای می‌شوند. تکمیل کار آخر چند چرخه طول می‌کشد؟",
        "options": [
          "4",
          "8",
          "20"
        ],
        "answer": 1,
        "enWhy": "Fill and drain cost k−1=4; total 4+4=8 cycles.",
        "faWhy": "پر و خالی شدن k−1=4 چرخه هزینه دارد؛ مجموع ۸ چرخه."
      },
      {
        "id": "pipe-load",
        "en": "In the teaching pipeline with forwarding, LD R1,R0,4 is immediately followed by ADD R2,R1,R1. How many RAW stalls?",
        "fa": "در خط لوله آموزشی با Forwarding، بلافاصله بعد از LD R1,R0,4 دستور ADD R2,R1,R1 می‌آید. چند توقف RAW داریم؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 1,
        "enWhy": "The loaded word is only ready after MEM; one bubble delays the consumer.",
        "faWhy": "کلمه بارگذاری‌شده پس از MEM آماده است؛ یک حباب مصرف‌کننده را به تأخیر می‌اندازد."
      }
    ],
    "taskEn": "Run the instruction pipeline with these two lines and forwarding on/off; compare stalls. Then run the vector matrix example and inspect the three-stage timeline.",
    "taskFa": "دو دستور نمونه را در خط لوله دستور با Forwarding روشن و خاموش اجرا و توقف‌ها را مقایسه کنید؛ سپس مثال ماتریسی را اجرا و زمان‌بندی سه‌مرحله‌ای را ببینید.",
    "route": "academy-pipeline",
    "topics": "Timing; RAW/structural/control hazards; forwarding; prediction; vector/matrix; binary16 pipeline",
    "gaps": "Non-ideal latencies, independent scheduling design and shared pipeline adapters remain."
  },
  {
    "chapter": 10,
    "en": "Signed arithmetic and division",
    "fa": "حساب علامت‌دار و تقسیم",
    "prereqEn": "Two's complement; unsigned addition.",
    "prereqFa": "مکمل دو و جمع بدون علامت.",
    "conceptEn": "Carry indicates unsigned range overflow; signed overflow checks representability in the signed range. Restoring division subtracts a trial divisor and restores if the trial is negative.",
    "conceptFa": "نقلی خروج از بازه بدون علامت را نشان می‌دهد؛ سرریز علامت‌دار قابلیت نمایش در بازه علامت‌دار را می‌سنجد. تقسیم بازگرداننده ابتدا مقسوم‌علیه را آزمایشی کم می‌کند و اگر نتیجه منفی شد آن را بازمی‌گرداند.",
    "questions": [
      {
        "id": "arith-overflow",
        "en": "For 16-bit 7FFF+0001, what are unsigned carry,signed overflow?",
        "fa": "برای جمع ۱۶ بیتی 7FFF+0001، مقادیر نقلی بدون علامت و سرریز علامت‌دار چیست؟",
        "options": [
          "0,0",
          "0,1",
          "1,0"
        ],
        "answer": 1,
        "enWhy": "32767+1 is not signed-representable but does not exceed unsigned 65535.",
        "faWhy": "۳۲۷۶۷ به‌علاوه یک قابل نمایش علامت‌دار نیست، اما از ۶۵۵۳۵ بدون علامت بیشتر نمی‌شود."
      },
      {
        "id": "arith-division",
        "en": "Unsigned 13 divided by 3: what are quotient,remainder (decimal)?",
        "fa": "در تقسیم بدون علامت ۱۳ بر ۳، خارج‌قسمت و باقی‌مانده چیست؟ (ده‌دهی)",
        "options": [
          "3,4",
          "4,1",
          "4,0"
        ],
        "answer": 1,
        "enWhy": "13=3×4+1, with remainder smaller than divisor.",
        "faWhy": "۱۳ برابر ۳ ضربدر ۴ به‌علاوه ۱ است و باقی‌مانده از مقسوم‌علیه کمتر است."
      }
    ],
    "taskEn": "Run 8-bit restoring and non-restoring division with hex inputs 0D and 03; verify quotient 04 and remainder 01 and compare the intermediate stages.",
    "taskFa": "تقسیم بازگرداننده و نابازگرداننده ۸ بیتی را با ورودی‌های 0D و 03 اجرا کنید؛ خارج‌قسمت 04 و باقی‌مانده 01 و مراحل میانی را مقایسه کنید.",
    "route": "academy-arithmetic",
    "topics": "Carry/overflow; signed arithmetic; Booth; division; floating-point operations",
    "gaps": "Complete floating-point arithmetic (including MUL/DIV) and more algorithm exercises remain."
  },
  {
    "chapter": 11,
    "en": "Bus ownership and DMA",
    "fa": "مالکیت گذرگاه و DMA",
    "prereqEn": "Memory and I/O requests.",
    "prereqFa": "حافظه و درخواست‌های ورودی/خروجی.",
    "conceptEn": "A DMA controller transfers data without a CPU instruction for each word. Burst mode may hold the bus; cycle stealing yields bus opportunities between transfers. Interrupt delivery and bus arbitration are distinct mechanisms.",
    "conceptFa": "کنترلر DMA داده را بدون دستور CPU برای هر کلمه منتقل می‌کند. حالت انفجاری می‌تواند گذرگاه را نگه دارد؛ سرقت چرخه بین انتقال‌ها فرصت دسترسی می‌دهد. وقفه و داوری گذرگاه دو سازوکار متفاوت‌اند.",
    "questions": [
      {
        "id": "io-count",
        "en": "A successful DMA request transfers three words to consecutive addresses starting at 10 hex. Last address?",
        "fa": "DMA سه کلمه را با موفقیت از آدرس 10 شانزدهی در آدرس‌های متوالی می‌نویسد. آخرین آدرس چیست؟",
        "options": [
          "11",
          "12",
          "13"
        ],
        "answer": 1,
        "enWhy": "The addresses are 10,11,12 hex.",
        "faWhy": "آدرس‌ها به‌ترتیب 10 و 11 و 12 شانزدهی‌اند."
      },
      {
        "id": "io-owner",
        "en": "During an exclusive DMA bus grant, how many masters may drive that bus simultaneously?",
        "fa": "هنگام اعطای انحصاری گذرگاه به DMA، چند مالک می‌توانند هم‌زمان گذرگاه را برانند؟",
        "options": [
          "1",
          "2",
          "3"
        ],
        "answer": 0,
        "enWhy": "Exclusive ownership permits one driver; multiple drivers would contend.",
        "faWhy": "مالکیت انحصاری فقط یک راننده گذرگاه را مجاز می‌داند؛ چند راننده موجب تداخل می‌شوند."
      }
    ],
    "taskEn": "In the DMA lab compare burst and cycle stealing for three device words from address 10 hex; examine grant and remaining-count events.",
    "taskFa": "در آزمایشگاه DMA، حالت انفجاری و سرقت چرخه را برای سه کلمه دستگاه از آدرس 10 شانزدهی مقایسه کنید؛ رویدادهای اعطا و تعداد باقی‌مانده را ببینید.",
    "route": "academy-io",
    "topics": "Programmed I/O; flags; interrupts; priority; asynchronous transfer; FIFO; DMA",
    "gaps": "Expanded asynchronous handshake and connected peripheral scenarios remain."
  },
  {
    "chapter": 12,
    "en": "Cache blocks and address translation",
    "fa": "بلوک کش و ترجمه آدرس",
    "prereqEn": "Word addresses; memory hierarchy.",
    "prereqFa": "آدرس کلمه و سلسله‌مراتب حافظه.",
    "conceptEn": "A cache block contains neighboring words. With four-word blocks, address division by four gives the block number and the remainder is its offset. Page translation uses a distinct address mapping.",
    "conceptFa": "بلوک کش چند کلمه مجاور را دارد. برای بلوک چهارکلمه‌ای، تقسیم صحیح آدرس بر چهار شماره بلوک و باقی‌مانده جابه‌جایی داخل بلوک است. ترجمه صفحه نگاشت آدرس جداگانه‌ای دارد.",
    "questions": [
      {
        "id": "mem-block",
        "en": "With four-word cache blocks, what are block number,offset for word address 19 decimal?",
        "fa": "با بلوک‌های چهارکلمه‌ای کش، شماره بلوک و جابه‌جایی آدرس کلمه ۱۹ ده‌دهی چیست؟",
        "options": [
          "4,3",
          "3,4",
          "5,0"
        ],
        "answer": 0,
        "enWhy": "19=4×4+3; integer quotient is 4 and offset is 3.",
        "faWhy": "۱۹ برابر ۴ ضربدر ۴ به‌علاوه ۳ است؛ شماره بلوک ۴ و جابه‌جایی ۳."
      },
      {
        "id": "mem-local",
        "en": "An initially empty cache reads address 0 then address 1 of the same four-word block with no intervening eviction. How many misses?",
        "fa": "کش ابتدا خالی است؛ آدرس ۰ و سپس ۱ از یک بلوک چهارکلمه‌ای بدون حذف میانی خوانده می‌شوند. چند عدم اصابت داریم؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 1,
        "enWhy": "The first miss loads the block; the second word is already present.",
        "faWhy": "عدم اصابت نخست بلوک را بار می‌کند؛ کلمه دوم از قبل در کش است."
      }
    ],
    "taskEn": "Run a cache access sequence with reads at 000 and 001; inspect hit/miss counts and block placement. Then explore page translation in the memory lab.",
    "taskFa": "دنباله خواندن 000 و 001 را در کش اجرا کنید؛ شمارنده اصابت و عدم اصابت و محل بلوک را ببینید. سپس ترجمه صفحه را در آزمایشگاه حافظه بررسی کنید.",
    "route": "academy-cache",
    "topics": "Hierarchy; associative memory; mapping/replacement/write policy; virtual memory",
    "gaps": "Integrated CPU/cache timing adapters and more page-fault/replacement exercises remain."
  },
  {
    "chapter": 13,
    "en": "Lost updates and coherence",
    "fa": "از دست رفتن به‌روزرسانی و انسجام",
    "prereqEn": "Shared memory; interleaved operations.",
    "prereqFa": "حافظه مشترک و درهم‌تنیدگی عملیات.",
    "conceptEn": "A read-modify-write sequence is not automatically atomic. Two processors can both read the same old value and overwrite each other's update. Mutual exclusion and cache coherence address different problems.",
    "conceptFa": "دنباله خواندن-تغییر-نوشتن خودبه‌خود اتمی نیست. دو پردازنده می‌توانند مقدار قدیمی یکسان را بخوانند و به‌روزرسانی همدیگر را بازنویسی کنند. انحصار متقابل و انسجام کش دو مسئله متفاوت را حل می‌کنند.",
    "questions": [
      {
        "id": "mp-race",
        "en": "Shared=0. Two processors both read 0, each increments locally and both write 1. Final shared value?",
        "fa": "حافظه مشترک صفر است. دو پردازنده هر دو صفر را می‌خوانند، محلی یک واحد اضافه می‌کنند و هر دو یک می‌نویسند. مقدار نهایی چیست؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 1,
        "enWhy": "One increment is lost; serialized atomic increments would give 2.",
        "faWhy": "یک افزایش از دست می‌رود؛ افزایش‌های اتمی ترتیبی نتیجه ۲ می‌دهند."
      },
      {
        "id": "mp-lock",
        "en": "Two increments of shared=0 finish under mutual exclusion. Final value?",
        "fa": "دو افزایش حافظه مشترک صفر با انحصار متقابل کامل می‌شوند. مقدار نهایی چیست؟",
        "options": [
          "0",
          "1",
          "2"
        ],
        "answer": 2,
        "enWhy": "Each operation observes the preceding committed value; 0→1→2.",
        "faWhy": "هر عملیات مقدار ثبت‌شده قبلی را می‌بیند؛ صفر به یک و سپس دو."
      }
    ],
    "taskEn": "In Multiprocessor synchronization compare the same interleaving with and without the atomic lock. Inspect completion status before interpreting the final counter; then explore MSI separately.",
    "taskFa": "در همگام‌سازی چندپردازنده‌ای، ترتیب یکسان را با قفل اتمی و بدون آن مقایسه کنید. پیش از تفسیر شمارنده نهایی وضعیت تکمیل را بررسی کنید و سپس MSI را جداگانه آزمایش کنید.",
    "route": "academy-multiprocessor",
    "topics": "Interconnect; arbitration; shared memory; synchronization; MSI coherence",
    "gaps": "Mixed-model system projects and advanced coherence/memory-consistency exercises remain."
  }
];
const ids=new Set(units.flatMap(u=>u.questions.map(q=>q.id)));
export function readProgress(raw){
 try{const x=JSON.parse(raw??"[]");return Array.isArray(x)?[...new Set(x.filter(id=>typeof id==="string"&&ids.has(id)))]:[];}catch{return [];}
}
export function recordPrediction(progress,id,option){
 const question=units.flatMap(u=>u.questions).find(q=>q.id===id);
 if(!question||!Number.isInteger(option)||option<0||option>=question.options.length)throw Error("GUIDED_ANSWER");
 const known=readProgress(JSON.stringify(progress));
 return {correct:option===question.answer,progress:option===question.answer?[...new Set([...known,id])]:known};
}
export function filterUnits(query,progress,unfinished=false){
 const term=query.trim().toLocaleLowerCase();const done=new Set(progress);
 return units.filter(u=>(!unfinished||u.questions.some(q=>!done.has(q.id)))&&(!term||[u.chapter,u.en,u.fa,u.conceptEn,u.conceptFa,u.topics].join(" ").toLocaleLowerCase().includes(term)));
}
