import {Info} from "lucide-react";
import {dialogKeyboard} from "./dialogKeyboard";
import {BrandMark} from "./BrandMark";
declare const __MANO_DESKTOP_BUILD_IDENTITY__: Readonly<{version:string;channel:"preview"|"beta"|"stable"}>;
const build=__MANO_DESKTOP_BUILD_IDENTITY__;
const channels={en:{preview:"Engineering preview",beta:"Beta",stable:"Stable"},fa:{preview:"پیش‌نمایش مهندسی",beta:"بتا",stable:"پایدار"}};
const team={en:["Seyed Mohammadreza Miremadi","Radin Zamiri","Aref Alipour","Hamidreza Sedaghi"],fa:["سید محمدرضا میرعمادی","رادین ضمیری","عارف علی‌پور","حمیدرضا صداقی"]};
export function AboutPanel({lang,onClose}:{lang:"en"|"fa";onClose:()=>void}){
 const fa=lang==="fa";
 return <div className="overlay"><section className="glass dialog aboutDialog" role="dialog" aria-modal="true" onKeyDown={e=>dialogKeyboard(e,onClose)} aria-label={fa?"درباره مانو استودیو":"About Mano Studio"}>
 <div className="logo big brandLogo"><BrandMark size={58}/></div><h1>{fa?"مانو استودیو":"Mano Studio"}</h1><p className="hint">{fa?"محیط مستقل مهندسی و آموزش معماری کامپیوتر · نسل دوم":"Independent computer architecture engineering and learning workbench · Generation 2"}</p>
 <dl className="aboutBuild">
  <div><dt>{fa?"نسخهٔ ساخت":"Build version"}</dt><dd><bdi dir="ltr" data-testid="about-build-version">{build.version}</bdi></dd></div>
  <div><dt>{fa?"کانال ساخت":"Build channel"}</dt><dd data-testid="about-build-channel" data-channel={build.channel}>{channels[lang][build.channel]}</dd></div>
 </dl>
 <h2>{fa?"تیم دانشجویی":"Student project team"}</h2><div className="aboutTeam">{team[lang].map(n=><div key={n}>{n}</div>)}</div>
 <h2>{fa?"سپاس و قدردانی":"Acknowledgments"}</h2><p>{fa?"به درخواست استاد سیاوش اسحقی، عضو هیئت علمی دانشگاه آزاد اسلامی، واحد علوم و تحقیقات؛ با سپاس از تعریف پروژه درس معماری کامپیوتر و میکروکنترلر و تشویق به یادگیری عملی.":"At the request of Dr. Siavash Eshaghi, Assistant Professor and faculty member at Islamic Azad University, Science & Research Branch. We thank him for defining the Computer Architecture and Microcontroller course project and encouraging practical learning."}</p>
 <p className="hint">{fa?"این پروژه مستقل دانشجویی است و به معنای تأیید رسمی دانشگاه نیست.":"An independent student project; not an institutional endorsement."}</p>
 <div className="aboutLicense"><Info size={16}/><span>{fa?"© ۲۰۲۶ تیم دانشجویی مانو استودیو · مجوز MIT؛ اعلان‌های حقوقی وابستگی‌ها همراه نرم‌افزار ارائه می‌شوند.":"© 2026 Mano Studio student team · MIT license; dependency notices accompany the software."}</span></div>
 <button className="primary" data-testid="about-close" autoFocus onClick={onClose}>{fa?"بستن":"Close"}</button></section></div>;
}
