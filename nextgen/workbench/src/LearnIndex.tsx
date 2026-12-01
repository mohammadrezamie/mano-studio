import {LearningPractice} from "./LearningPractice";
import {experiments} from "./circuitExamples";
const chapters=[
 ["Digital logic circuits","مدارهای منطقی دیجیتال"],
 ["Digital components","قطعات دیجیتال"],
 ["Data representation","نمایش داده‌ها"],
 ["RTL and microoperations","RTL و ریزعملیات"],
 ["Basic Computer","کامپیوتر پایه"],
 ["Programming the Basic Computer","برنامه‌نویسی کامپیوتر پایه"],
 ["Microprogrammed control","کنترل ریزبرنامه‌ای"],
 ["Central processing unit","واحد پردازش مرکزی"],
 ["Pipeline and vector processing","خط لوله و پردازش برداری"],
 ["Computer arithmetic","محاسبات کامپیوتری"],
 ["Input-output organization","سازمان ورودی و خروجی"],
 ["Memory organization","سازمان حافظه"],
 ["Multiprocessors","چندپردازنده‌ای‌ها"],
];
const foundations={
 en:[["Data representation","A memory address is 12 bits; an AC value is 16 bits. In RTL shorthand 100 is a hexadecimal address; in guided constant arithmetic 100 is decimal. Negative 16-bit values use two's complement."],["RTL and instruction semantics","RTL describes register transfers. One named instruction may need several clock cycles. For ADD the carry is copied into E; a trace without a concrete address produces X, not zero."],["Basic Computer programming","LDA loads a memory word, ADD updates AC and E, STA stores AC, HLT stops execution. Guided sequences can change extra state and are not single Mano instructions."]],
 fa:[["نمایش داده","آدرس حافظه ۱۲ بیتی و مقدار AC شانزده‌بیتی است. در RTL فشرده ۱۰۰ آدرس هگزادسیمال است؛ در عبارت عددی راهنما ۱۰۰ ده‌دهی است. اعداد منفی ۱۶ بیتی با مکمل دو نمایش داده می‌شوند."],["RTL و معنای دستور","RTL انتقال بین ثبات‌ها را توصیف می‌کند. یک دستور می‌تواند چند چرخه ساعت نیاز داشته باشد. در ADD نقلی به E منتقل می‌شود؛ اگر آدرس مشخص نباشد خروجی X است، نه صفر."],["برنامه‌نویسی کامپیوتر پایه","LDA کلمه حافظه را می‌خواند، ADD مقدار AC و E را تغییر می‌دهد، STA مقدار AC را ذخیره می‌کند و HLT اجرا را متوقف می‌کند. توالی راهنما ممکن است اثر جانبی داشته باشد و یک دستور مستقل مانو نیست."]]
};
export function LearnIndex({lang,onRtl,onCpu,onExperiment,onSequential}:{lang:"en"|"fa";onRtl:()=>void;onCpu:()=>void;onExperiment:(kind:"mux"|"decoder")=>void;onSequential:()=>void}){
 const fa=lang==="fa";
 return <section className="learnIndex" aria-label={fa?"مسیر یادگیری":"Learning path"}>
 <LearningPractice lang={lang}/>
 <h2>{fa?"مسیر یادگیری مانو":"Mano learning path"}</h2><p className="hint">{fa?"سرفصل ۱۳ فصل نسخه سوم؛ نمایه برنامه توسعه است و به معنای تکمیل دوره نیست.":"Third-edition 13-chapter roadmap. This index does not mean the course is complete."}</p>
 <div className="learnChapters">{chapters.map((name,i)=><div key={i}><span dir="ltr">{String(i+1).padStart(2,"0")}</span><strong>{name[fa?1:0]}</strong><small>{i===0?(fa?"آزمایش نیم‌جمع‌کننده":"Half-adder lab"):i===1?(fa?"آزمایش مالتی‌پلکسر و رمزگشا":"Multiplexer and decoder labs"):([2,3,4,5,9].includes(i)?(fa?"نمونه‌های منتخب RTL":"Selected RTL examples"):(fa?"در برنامه توسعه":"Planned"))}</small></div>)}</div>
 <h2>{fa?"آزمایش‌های قطعات دیجیتال":"Digital component experiments"}</h2>
 {experiments.map(e=><article key={e.id}><h3>{e[lang]}</h3><p>{fa?e.exFa:e.exEn}</p><button data-testid={"learn-"+e.id} onClick={()=>onExperiment(e.id)}>{fa?"باز کردن مدار":"Open circuit"}</button></article>)}
 <article><h3>{fa?"آزمایش فلیپ‌فلاپ‌ها":"Flip-flop experiment"}</h3><p>{fa?"در مدار ترتیبی، خروجی به وضعیت قبلی هم وابسته است. ورودی D را هنگام ثابت بودن CLK تغییر دهید و سپس یک لبه بالارونده ایجاد کنید. تغییر خروجی Q را در نمودار زمانی مقایسه کنید.":"Sequential outputs depend on the previous state. Change D while CLK stays high, then create a rising edge. Compare the Q transitions in the calculated waveform."}</p><button data-testid="learn-sequential" onClick={onSequential}>{fa?"باز کردن آزمایشگاه ترتیبی":"Open sequential lab"}</button></article>
 <article><h3>{fa?"آزمایش شمارنده و شیفت‌رجیستر":"Counter and shift-register experiment"}</h3><p>{fa?"در آزمایشگاه ترتیبی، بخش ثبات و شمارنده را انتخاب کنید. شمارنده چهار بیتی با مقدار اولیه ۱۴ پس از سه لبه بالارونده به ترتیب ۱۵، صفر و یک می‌شود. در شیفت‌رجیستر جهت شیفت و بیت ورودی را تغییر دهید و بیت خارج‌شده را بررسی کنید.":"In Sequential lab choose Registers and counters. A four-bit counter initially at 14 reaches 15, zero and one on three rising edges. For a shift register, change direction and serial input, then inspect the shifted-out bit."}</p><button onClick={onSequential}>{fa?"باز کردن آزمایشگاه ترتیبی":"Open sequential lab"}</button></article>
 <h2>{fa?"مفاهیم پایه برای شروع RTL":"RTL foundations"}</h2>
 {foundations[lang].map(([title,body])=><article key={title}><h3>{title}</h3><p>{body}</p></article>)}
 <article><h3>{fa?"آزمایش: جمع، نقلی و ذخیره نتیجه":"Experiment: addition, carry and memory store"}</h3><p>{fa?"در محیط پردازنده، مثال پیش‌فرض FFFF و 0002 را جمع می‌کند. ابتدا رد اجرا را بسازید؛ T1 دستور را از حافظه می‌خواند، T4 عملوند را می‌خواند و T5 دستور ADD مقدار AC و E را به‌روزرسانی می‌کند. پس از STA مقدار خانه 302 باید 0001 باشد. چرخه قبل از ذخیره را انتخاب کنید تا مقدار اولیه 0000 را ببینید.":"In the Computer workspace the default example adds FFFF and 0002. Generate its trace; T1 fetches the instruction, T4 reads the operand, and ADD at T5 updates AC and E. After STA, address 302 should contain 0001. Inspect the preceding clock to see its initial 0000."}</p><button onClick={onCpu}>{fa?"باز کردن محیط پردازنده":"Open Computer workspace"}</button></article>
 <button onClick={onRtl}>{fa?"رفتن به محیط تبدیل و کتابخانه مثال‌ها":"Open RTL workbench and examples"}</button>
 </section>;
}
