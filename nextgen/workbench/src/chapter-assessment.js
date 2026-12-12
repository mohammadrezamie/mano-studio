// Original bilingual introductory assessment bank, not copied textbook exercises.
export const questions = [
  {
    "chapter": 1,
    "id": "xor",
    "en": "A=1, B=1. What is XOR?",
    "fa": "اگر A و B هر دو یک باشند، خروجی XOR چیست؟",
    "options": [
      "0",
      "1",
      "2",
      "Z"
    ],
    "answer": 0,
    "enWhy": "Equal binary inputs give XOR=0.",
    "faWhy": "ورودی‌های یکسان در یا انحصاری خروجی صفر می‌دهند.",
    "faOptions": [
      "0",
      "1",
      "2",
      "Z"
    ]
  },
  {
    "chapter": 1,
    "id": "demorgan",
    "en": "Which expression equals NOT(A AND B)?",
    "fa": "معادل نقیض AND دو ورودی چیست؟",
    "options": [
      "A OR B",
      "NOT A OR NOT B",
      "NOT A AND NOT B",
      "A XOR B"
    ],
    "answer": 1,
    "enWhy": "De Morgan complements both operands and changes AND to OR.",
    "faWhy": "طبق دمورگان هر دو ورودی نقیض شده و AND به OR تبدیل می‌شود.",
    "faOptions": [
      "A OR B",
      "NOT A OR NOT B",
      "NOT A AND NOT B",
      "A XOR B"
    ]
  },
  {
    "chapter": 1,
    "id": "kmap",
    "en": "Which of these cell counts can form a valid rectangular Karnaugh map group?",
    "fa": "کدام‌یک از تعداد خانه‌های زیر می‌تواند یک گروه مستطیلی معتبر در نقشه کارنو تشکیل دهد؟",
    "options": [
      "3",
      "6",
      "8",
      "10"
    ],
    "answer": 2,
    "enWhy": "Karnaugh groups contain powers of two; adjacency must also hold.",
    "faWhy": "گروه کارنو باید توانی از دو خانه مجاور داشته باشد.",
    "faOptions": [
      "3",
      "6",
      "8",
      "10"
    ]
  },
  {
    "chapter": 2,
    "id": "mux",
    "en": "For Y = S ? B : A, A=0, B=1, S=1, find Y.",
    "fa": "در مالتی‌پلکسر Y = S ? B : A با A=0، B=1 و S=1، خروجی Y چیست؟",
    "options": [
      "0",
      "1",
      "2",
      "X"
    ],
    "answer": 1,
    "enWhy": "S=1 selects B.",
    "faWhy": "انتخاب‌گر یک، ورودی B را انتخاب می‌کند.",
    "faOptions": [
      "0",
      "1",
      "2",
      "X"
    ]
  },
  {
    "chapter": 2,
    "id": "decoder",
    "en": "How many output lines does an ideal 3-to-8 decoder have?",
    "fa": "یک دیکودر ایده‌آل ۳ به ۸ چند خط خروجی دارد؟",
    "options": [
      "3",
      "4",
      "6",
      "8"
    ],
    "answer": 3,
    "enWhy": "Three input bits select one of 2³=8 lines.",
    "faWhy": "سه بیت ورودی یکی از هشت خط را انتخاب می‌کند.",
    "faOptions": [
      "3",
      "4",
      "6",
      "8"
    ]
  },
  {
    "chapter": 2,
    "id": "counter",
    "en": "A 4-bit up-counter is at 15. What follows one enabled edge?",
    "fa": "شمارنده افزایشی چهار بیتی در ۱۵ است. پس از یک لبه فعال چه می‌شود؟",
    "options": [
      "0",
      "15",
      "16",
      "1"
    ],
    "answer": 0,
    "enWhy": "The count wraps modulo 16.",
    "faWhy": "شمارنده به پیمانه ۱۶ عمل می‌کند.",
    "faOptions": [
      "0",
      "15",
      "16",
      "1"
    ]
  },
  {
    "chapter": 3,
    "id": "twos",
    "en": "Interpret hexadecimal F8 as signed 8-bit two's complement.",
    "fa": "F8 شانزدهی را در مکمل دوی هشت بیتی تفسیر کنید.",
    "options": [
      "248",
      "−7",
      "−8",
      "8"
    ],
    "answer": 2,
    "enWhy": "248−256=−8.",
    "faWhy": "مقدار بدون علامت ۲۴۸ است؛ با کسر ۲۵۶ مقدار منفی ۸ به دست می‌آید.",
    "faOptions": [
      "248",
      "−7",
      "−8",
      "8"
    ]
  },
  {
    "chapter": 3,
    "id": "radix",
    "en": "What is hexadecimal 2A in decimal?",
    "fa": "عدد 2A در مبنای شانزده معادل چه عدد ده‌دهی است؟",
    "options": [
      "32",
      "42",
      "26",
      "52"
    ],
    "answer": 1,
    "enWhy": "2×16+10=42.",
    "faWhy": "دو ضربدر شانزده به‌علاوه ده برابر ۴۲ است.",
    "faOptions": [
      "32",
      "42",
      "26",
      "52"
    ]
  },
  {
    "chapter": 3,
    "id": "parity",
    "en": "For data 1011, what even parity bit is required?",
    "fa": "برای داده 1011 بیت توازن زوج چیست؟",
    "options": [
      "0",
      "1",
      "10",
      "X"
    ],
    "answer": 1,
    "enWhy": "Three ones require one additional one to make four.",
    "faWhy": "سه بیت یک داریم؛ با افزودن یک، تعداد زوج می‌شود.",
    "faOptions": [
      "0",
      "1",
      "10",
      "X"
    ]
  },
  {
    "chapter": 4,
    "id": "swap",
    "en": "Initially A=2, B=7. Simultaneous A←B, B←A gives?",
    "fa": "ابتدا A=2 و B=7 است. انتقال هم‌زمان A←B و B←A چه نتیجه‌ای دارد؟",
    "options": [
      "A=7, B=7",
      "A=2, B=2",
      "A=7, B=2",
      "A=2, B=7"
    ],
    "answer": 2,
    "enWhy": "Both assignments read the old state.",
    "faWhy": "هر دو انتقال از وضعیت پیش از لبه ساعت می‌خوانند.",
    "faOptions": [
      "A=7, B=7",
      "A=2, B=2",
      "A=7, B=2",
      "A=2, B=7"
    ]
  },
  {
    "chapter": 4,
    "id": "carry",
    "en": "For 16-bit AC=FFFF, DR=0001, ADD gives?",
    "fa": "در جمع AC=FFFF و DR=0001 شانزده بیتی، نتیجه چیست؟",
    "options": [
      "AC=0000, E=1",
      "AC=0001, E=0",
      "AC=FFFF, E=0",
      "AC=0000, E=0"
    ],
    "answer": 0,
    "enWhy": "The 17th bit is carry and the low 16 bits are zero.",
    "faWhy": "بیت هفدهم نقلی است و شانزده بیت پایین صفرند.",
    "faOptions": [
      "AC=0000, E=1",
      "AC=0001, E=0",
      "AC=FFFF, E=0",
      "AC=0000, E=0"
    ]
  },
  {
    "chapter": 4,
    "id": "shift",
    "en": "For logical right shift of 1001, what are the 4 output bits?",
    "fa": "شیفت منطقی راست 1001 در چهار بیت چه نتیجه‌ای دارد؟",
    "options": [
      "1100",
      "0010",
      "1001",
      "0100"
    ],
    "answer": 3,
    "enWhy": "Zero enters the most significant bit; the low bit is discarded.",
    "faWhy": "صفر وارد بیت پرارزش شده و بیت کم‌ارزش حذف می‌شود.",
    "faOptions": [
      "1100",
      "0010",
      "1001",
      "0100"
    ]
  },
  {
    "chapter": 5,
    "id": "fetch",
    "en": "In the normal instruction fetch cycle (not an interrupt cycle) of Mano Basic Computer, which transfer occurs at T0?",
    "fa": "در چرخه عادی واکشی دستور (نه چرخه وقفه) کامپیوتر پایه مانو، در T0 کدام انتقال انجام می‌شود؟",
    "options": [
      "IR←M[AR]",
      "AR←PC",
      "AC←DR",
      "PC←AR"
    ],
    "answer": 1,
    "enWhy": "T0 copies the program counter to the address register.",
    "faWhy": "در T0 شمارنده برنامه به ثبات آدرس منتقل می‌شود.",
    "faOptions": [
      "IR←M[AR]",
      "AR←PC",
      "AC←DR",
      "PC←AR"
    ]
  },
  {
    "chapter": 5,
    "id": "indirect",
    "en": "A Mano Basic Computer indirect operand refers to hexadecimal address 200, with M[200]=0300 hex. What effective address is used?",
    "fa": "عملوند غیرمستقیم کامپیوتر پایه مانو به آدرس شانزدهی 200 اشاره دارد و M[200]=0300 شانزدهی است. آدرس مؤثر چیست؟",
    "options": [
      "200",
      "0300",
      "0000",
      "0301"
    ],
    "answer": 1,
    "enWhy": "The indirect cycle loads the address from the referenced memory word.",
    "faWhy": "چرخه غیرمستقیم آدرس را از کلمه حافظه مورد اشاره می‌خواند.",
    "faOptions": [
      "200",
      "0300",
      "0000",
      "0301"
    ]
  },
  {
    "chapter": 5,
    "id": "memory",
    "en": "How many word addresses are available with 12 address bits?",
    "fa": "با ۱۲ بیت آدرس چند خانه کلمه قابل آدرس‌دهی است؟",
    "options": [
      "256",
      "1024",
      "4096",
      "65536"
    ],
    "answer": 2,
    "enWhy": "2¹²=4096 word addresses.",
    "faWhy": "دو به توان دوازده برابر ۴۰۹۶ است.",
    "faOptions": [
      "256",
      "1024",
      "4096",
      "65536"
    ]
  },
  {
    "chapter": 6,
    "id": "org",
    "en": "With ORG 100 (hex), what address holds the second one-word instruction?",
    "fa": "با ORG 100 شانزدهی، دومین دستور تک‌کلمه‌ای در چه آدرسی قرار دارد؟",
    "options": [
      "100",
      "101",
      "102",
      "200"
    ],
    "answer": 1,
    "enWhy": "The location counter increments by one word.",
    "faWhy": "شمارنده مکان به ازای هر کلمه یک واحد افزایش می‌یابد.",
    "faOptions": [
      "100",
      "101",
      "102",
      "200"
    ]
  },
  {
    "chapter": 6,
    "id": "sta",
    "en": "After direct LDA X followed by direct STA Y, with M[X]=5 initially and no intervening changes, what is M[Y]?",
    "fa": "پس از LDA X مستقیم و سپس STA Y مستقیم، با مقدار اولیه M[X]=5 و بدون تغییر میانی، مقدار M[Y] چیست؟",
    "options": [
      "0",
      "X",
      "Y",
      "5"
    ],
    "answer": 3,
    "enWhy": "LDA loads AC and STA stores that AC.",
    "faWhy": "LDA انباره را بار کرده و STA همان مقدار را در مقصد می‌نویسد.",
    "faOptions": [
      "0",
      "X",
      "Y",
      "5"
    ]
  },
  {
    "chapter": 6,
    "id": "bsa",
    "en": "After direct BSA 200 (hex), assuming no interrupt, where does the next instruction come from?",
    "fa": "پس از اجرای BSA 200 مستقیم (شانزدهی)، با فرض نبود وقفه، دستور بعدی از کدام آدرس واکشی می‌شود؟",
    "options": [
      "200",
      "201",
      "000",
      "202"
    ],
    "answer": 1,
    "enWhy": "BSA stores the return address at 200 and branches to 201.",
    "faWhy": "BSA آدرس بازگشت را در 200 ذخیره و به 201 پرش می‌کند.",
    "faOptions": [
      "200",
      "201",
      "000",
      "202"
    ]
  },
  {
    "chapter": 7,
    "id": "store",
    "en": "What is stored in a microprogrammed control memory?",
    "fa": "در حافظه کنترل ریزبرنامه‌ای چه چیزی ذخیره می‌شود؟",
    "options": [
      "PC",
      "AC",
      "Microinstructions",
      "User data"
    ],
    "answer": 2,
    "enWhy": "Microinstructions specify control actions and sequencing.",
    "faWhy": "ریز‌دستورها اعمال کنترل و ترتیب اجرا را تعیین می‌کنند.",
    "faOptions": [
      "PC",
      "AC",
      "ریزدستورها",
      "داده کاربر"
    ]
  },
  {
    "chapter": 7,
    "id": "car",
    "en": "A control address register is 7, and next microaddress is sequential. Next value?",
    "fa": "ثبات آدرس کنترل ۷ است و ریزآدرس بعدی ترتیبی است. مقدار بعدی چیست؟",
    "options": [
      "0",
      "7",
      "8",
      "14"
    ],
    "answer": 2,
    "enWhy": "Sequential selection increments the microaddress.",
    "faWhy": "در حالت ترتیبی ریزآدرس یک واحد زیاد می‌شود.",
    "faOptions": [
      "0",
      "7",
      "8",
      "14"
    ]
  },
  {
    "chapter": 7,
    "id": "branch",
    "en": "A microbranch selects target 12 when Z=1, else next address 5. Z=0 gives?",
    "fa": "ریزپرش با Z=1 به ۱۲ و در غیر این صورت به ۵ می‌رود. برای Z=0 چه آدرسی انتخاب می‌شود؟",
    "options": [
      "12",
      "5",
      "0",
      "17"
    ],
    "answer": 1,
    "enWhy": "The condition is false, so select the fall-through.",
    "faWhy": "شرط برقرار نیست؛ آدرس مسیر عادی انتخاب می‌شود.",
    "faOptions": [
      "12",
      "5",
      "0",
      "17"
    ]
  },
  {
    "chapter": 8,
    "id": "stack",
    "en": "A stack contains A then B (B on top). Which item is popped first?",
    "fa": "در پشته A و سپس B قرار گرفته است؛ اولین برداشت کدام است؟",
    "options": [
      "A",
      "B",
      "A+B",
      "None"
    ],
    "answer": 1,
    "enWhy": "A stack is last-in first-out.",
    "faWhy": "پشته ساختار آخرین ورودی، اولین خروجی دارد.",
    "faOptions": [
      "A",
      "B",
      "A+B",
      "هیچ‌کدام"
    ]
  },
  {
    "chapter": 8,
    "id": "indexed",
    "en": "Base address 100 and index 6 (decimal). Effective address?",
    "fa": "آدرس پایه ۱۰۰ و اندیس ۶ در مبنای ده است. آدرس مؤثر چیست؟",
    "options": [
      "94",
      "100",
      "106",
      "600"
    ],
    "answer": 2,
    "enWhy": "Indexed addressing adds the index to the base.",
    "faWhy": "آدرس‌دهی اندیسی مقدار اندیس را به پایه می‌افزاید.",
    "faOptions": [
      "94",
      "100",
      "106",
      "600"
    ]
  },
  {
    "chapter": 8,
    "id": "alu",
    "en": "Which hexadecimal AND mask clears the high nibble of an 8-bit word while preserving its low nibble?",
    "fa": "کدام ماسک شانزدهی با AND نیم‌بایت بالای کلمه هشت‌بیتی را صفر می‌کند و نیم‌بایت پایین را بدون تغییر نگه می‌دارد؟",
    "options": [
      "F0",
      "FF",
      "00",
      "0F"
    ],
    "answer": 3,
    "enWhy": "0F preserves low four bits and clears high four.",
    "faWhy": "ماسک 0F چهار بیت پایین را حفظ و چهار بیت بالا را صفر می‌کند.",
    "faOptions": [
      "F0",
      "FF",
      "00",
      "0F"
    ]
  },
  {
    "chapter": 9,
    "id": "ideal",
    "en": "An ideal 5-stage pipeline completes 4 instructions in how many cycles (no stalls)?",
    "fa": "خط لوله ایده‌آل پنج‌مرحله‌ای چهار دستور را بدون توقف در چند چرخه کامل می‌کند؟",
    "options": [
      "4",
      "5",
      "8",
      "20"
    ],
    "answer": 2,
    "enWhy": "k+n−1=5+4−1=8.",
    "faWhy": "زمان پر شدن و خروج چهار دستور برابر ۵+۴−۱ است.",
    "faOptions": [
      "4",
      "5",
      "8",
      "20"
    ]
  },
  {
    "chapter": 9,
    "id": "raw",
    "en": "I2 reads R1 written by preceding I1. Which dependency is this?",
    "fa": "دستور I2 ثبات R1 نوشته‌شده توسط I1 را می‌خواند. نوع وابستگی چیست؟",
    "options": [
      "WAR",
      "RAW",
      "WAW",
      "None"
    ],
    "answer": 1,
    "enWhy": "Read after write is a true data dependency.",
    "faWhy": "خواندن پس از نوشتن وابستگی واقعی داده است.",
    "faOptions": [
      "WAR",
      "RAW",
      "WAW",
      "هیچ‌کدام"
    ]
  },
  {
    "chapter": 9,
    "id": "vector",
    "en": "Elementwise [1,2]+[3,4] gives?",
    "fa": "جمع عضو‌به‌عضو [1,2] و [3,4] چیست؟",
    "options": [
      "[4,6]",
      "[3,8]",
      "[1,2,3,4]",
      "[10]"
    ],
    "answer": 0,
    "enWhy": "Add corresponding vector elements.",
    "faWhy": "مؤلفه‌های متناظر بردارها با هم جمع می‌شوند.",
    "faOptions": [
      "[4,6]",
      "[3,8]",
      "[1,2,3,4]",
      "[10]"
    ]
  },
  {
    "chapter": 10,
    "id": "overflow",
    "en": "8-bit signed 127+1 wraps to −128. What is the signed overflow flag (0 or 1)?",
    "fa": "در جمع علامت‌دار هشت‌بیتی ۱۲۷+۱ نتیجه منفی ۱۲۸ است. پرچم سرریز علامت‌دار صفر است یا یک؟",
    "options": [
      "0",
      "1",
      "127",
      "−128"
    ],
    "answer": 1,
    "enWhy": "Two positive operands yielded a negative signed result.",
    "faWhy": "دو ورودی مثبت نتیجه علامت‌دار منفی ایجاد کرده‌اند.",
    "faOptions": [
      "0",
      "1",
      "127",
      "−128"
    ]
  },
  {
    "chapter": 10,
    "id": "booth",
    "en": "In radix-2 Booth, pair Q0,Q−1=10 calls for which action before shift?",
    "fa": "در بوث پایه دو، زوج Q0,Q−1=10 قبل از شیفت چه عملی دارد؟",
    "options": [
      "A←A+M",
      "A←A−M",
      "A←0",
      "No operation"
    ],
    "answer": 1,
    "enWhy": "For the standard Booth pair ordering, 10 subtracts the multiplicand.",
    "faWhy": "در ترتیب استاندارد زوج بیت بوث، 10 یعنی تفریق مضروب.",
    "faOptions": [
      "A←A+M",
      "A←A−M",
      "A←0",
      "بدون عمل"
    ]
  },
  {
    "chapter": 10,
    "id": "division",
    "en": "Unsigned integer division 13÷4 gives quotient and remainder?",
    "fa": "در تقسیم صحیح بدون علامت ۱۳ بر ۴ خارج قسمت و باقیمانده چیست؟",
    "options": [
      "Q=3,R=1",
      "Q=4,R=1",
      "Q=3,R=0",
      "Q=1,R=3"
    ],
    "answer": 0,
    "enWhy": "13=3×4+1, with remainder below 4.",
    "faWhy": "۱۳ برابر سه ضربدر چهار به‌علاوه یک است و باقیمانده از چهار کوچک‌تر است.",
    "faOptions": [
      "Q=3,R=1",
      "Q=4,R=1",
      "Q=3,R=0",
      "Q=1,R=3"
    ]
  },
  {
    "chapter": 11,
    "id": "fifo",
    "en": "FIFO enqueue 3, enqueue 8, dequeue. Returned value?",
    "fa": "در صف FIFO ابتدا ۳، سپس ۸ وارد می‌شود. اولین خروجی چیست؟",
    "options": [
      "8",
      "11",
      "3",
      "0"
    ],
    "answer": 2,
    "enWhy": "First in, first out returns 3.",
    "faWhy": "در صف نخستین ورودی نخستین خروجی است.",
    "faOptions": [
      "8",
      "11",
      "3",
      "0"
    ]
  },
  {
    "chapter": 11,
    "id": "dma",
    "en": "A DMA descriptor has 4 words remaining. One word completes. Remaining?",
    "fa": "توصیفگر DMA چهار کلمه باقی‌مانده دارد. با انتقال یک کلمه چه تعدادی می‌ماند؟",
    "options": [
      "4",
      "3",
      "1",
      "0"
    ],
    "answer": 1,
    "enWhy": "One successful transfer decrements remaining count by one.",
    "faWhy": "هر انتقال موفق شمارنده باقی‌مانده را یک واحد کم می‌کند.",
    "faOptions": [
      "4",
      "3",
      "1",
      "0"
    ]
  },
  {
    "chapter": 11,
    "id": "flag",
    "en": "In Mano Basic Computer, INP clears which input-ready flag?",
    "fa": "در کامپیوتر پایه مانو دستور INP کدام پرچم آمادگی ورودی را صفر می‌کند؟",
    "options": [
      "FGO",
      "IEN",
      "E",
      "FGI"
    ],
    "answer": 3,
    "enWhy": "INP consumes the input and clears FGI.",
    "faWhy": "INP داده ورودی را مصرف کرده و FGI را صفر می‌کند.",
    "faOptions": [
      "FGO",
      "IEN",
      "E",
      "FGI"
    ]
  },
  {
    "chapter": 12,
    "id": "cache",
    "en": "An initially empty direct-mapped cache has 4 lines, one word per block. Read word addresses 0 then 4, allocating on misses. What happens to block 0?",
    "fa": "کش مستقیم چهارخطی ابتدا خالی است؛ هر بلوک یک کلمه دارد. آدرس‌های کلمه ۰ و سپس ۴ خوانده می‌شوند و در هر خطا بلوک بارگذاری می‌شود. چه اتفاقی برای بلوک ۰ می‌افتد؟",
    "options": [
      "Retained",
      "Evicted",
      "Duplicated",
      "Written twice"
    ],
    "answer": 1,
    "enWhy": "Both block numbers map to index 0; the second replaces the first.",
    "faWhy": "هر دو شماره بلوک به اندیس صفر نگاشت می‌شوند؛ دومی جایگزین اولی است.",
    "faOptions": [
      "حفظ می‌شود",
      "حذف می‌شود",
      "دو نسخه می‌شود",
      "دو بار نوشته می‌شود"
    ]
  },
  {
    "chapter": 12,
    "id": "page",
    "en": "Page size is 16 words. Virtual address 35 (decimal) has which offset?",
    "fa": "اندازه صفحه ۱۶ کلمه است. آدرس مجازی ۳۵ ده‌دهی چه جابه‌جایی دارد؟",
    "options": [
      "2",
      "3",
      "16",
      "35"
    ],
    "answer": 1,
    "enWhy": "35=2×16+3; offset is 3.",
    "faWhy": "۳۵ برابر دو صفحه شانزده‌کلمه‌ای و جابه‌جایی سه است.",
    "faOptions": [
      "2",
      "3",
      "16",
      "35"
    ]
  },
  {
    "chapter": 12,
    "id": "cam",
    "en": "What does content-addressable memory search by?",
    "fa": "حافظه انجمنی بر چه اساسی جست‌وجو می‌کند؟",
    "options": [
      "Address only",
      "Clock count",
      "Content / key",
      "Stack top"
    ],
    "answer": 2,
    "enWhy": "CAM compares supplied content against stored keys.",
    "faWhy": "CAM محتوای ورودی را با کلیدهای ذخیره‌شده مقایسه می‌کند.",
    "faOptions": [
      "فقط آدرس",
      "شمارنده ساعت",
      "محتوا / کلید",
      "رأس پشته"
    ]
  },
  {
    "chapter": 13,
    "id": "race",
    "en": "Two CPUs both read X=0, both increment their local copy, then both write 1. Final X?",
    "fa": "دو پردازنده X=0 را می‌خوانند، هر دو نسخه محلی را افزایش می‌دهند و ۱ می‌نویسند. X نهایی؟",
    "options": [
      "0",
      "1",
      "2",
      "3"
    ],
    "answer": 1,
    "enWhy": "One increment is lost because read-modify-write was not atomic.",
    "faWhy": "یکی از افزایش‌ها به دلیل اتمی نبودن خواندن-تغییر-نوشتن از دست می‌رود.",
    "faOptions": [
      "0",
      "1",
      "2",
      "3"
    ]
  },
  {
    "chapter": 13,
    "id": "bus",
    "en": "An ideal single shared bus grants one transaction per cycle. Two simultaneous requests: maximum grants?",
    "fa": "گذرگاه مشترک ایده‌آل در هر چرخه یک تراکنش می‌پذیرد. حداکثر چند درخواست از دو درخواست هم‌زمان پذیرفته می‌شود؟",
    "options": [
      "0",
      "1",
      "2",
      "4"
    ],
    "answer": 1,
    "enWhy": "A single bus serializes competing transactions.",
    "faWhy": "گذرگاه واحد تراکنش‌های رقیب را به ترتیب انجام می‌دهد.",
    "faOptions": [
      "0",
      "1",
      "2",
      "4"
    ]
  },
  {
    "chapter": 13,
    "id": "msi",
    "en": "In ideal MSI coherence, CPU0 has a Modified copy. CPU1 reads that block. After intervention, CPU0 is typically?",
    "fa": "در MSI ایده‌آل، CPU0 نسخه Modified دارد و CPU1 همان بلوک را می‌خواند. پس از مداخله، حالت CPU0 معمولاً چیست؟",
    "options": [
      "M",
      "S",
      "I",
      "Z"
    ],
    "answer": 1,
    "enWhy": "A read intervention supplies the latest value and downgrades M to S in MSI.",
    "faWhy": "در MSI مداخله خواندن جدیدترین داده را تأمین کرده و حالت M به S تبدیل می‌شود.",
    "faOptions": [
      "M",
      "S",
      "I",
      "Z"
    ]
  }
];
export const selectQuestions = chapter => questions.filter(q => chapter === 0 || q.chapter === chapter);
export function grade(items, answers) {
 if (!Array.isArray(answers) || answers.length !== items.length || Array.from(answers).some(a => !Number.isInteger(a) || a < 0 || a > 3)) throw new Error("Complete valid answers required");
 return items.reduce((sum,q,i)=>sum+Number(answers[i]===q.answer),0);
}
export function readBest(raw) {
 const best={};
 try { const value=JSON.parse(raw??"{}"); if(!value||typeof value!=="object"||Array.isArray(value))return best;
 for(let chapter=0;chapter<=13;chapter++){const n=value[String(chapter)],max=selectQuestions(chapter).length;if(Number.isInteger(n)&&n>=0&&n<=max)best[chapter]=n;} }catch{}
 return best;
}
