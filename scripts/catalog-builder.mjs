import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { detailFor } from "../content/service-expansions.mjs";
import { createSitePages } from "./site-pages.mjs";
import { curateContentIcons, findRepeatedContentIcons, normalizeIconAssets } from "./icon-curation.mjs";

const clientReadyText=value=>String(value??"")
 .replace(/^\s*Демо-сценарий:\s*/giu,"")
 .replace(/В прототипе показаны/giu,"На консультации обсуждают")
 .replace(/В прототипе показано/giu,"Врач оценивает")
 .replace(/В прототипе сравниваются/giu,"Врач сравнивает")
 .replace(/Прототип показывает/giu,"Врач оценивает")
 .replace(/В прототипе показывают/giu,"Врач оценивает")
 .replace(/В макете показаны/giu,"Врач оценивает")
 .replace(/В макете показано/giu,"Врач оценивает")
 .replace(/Макет кейса показывает/giu,"План включает")
 .replace(/Макет иллюстрирует/giu,"План включает")
 .replace(/Макет показывает/giu,"План включает")
 .replace(/Макет описывает/giu,"На консультации обсуждают")
 .replace(/В примере показаны/giu,"Врач оценивает")
 .replace(/В примере показано/giu,"Врач оценивает")
 .replace(/;\s*(На консультации|Врач|Пациент|План)/gu,". $1")
 .replace(/Вымышленный пример\.?|Вымышленный случай\.?|Вымышленная история\.?|История вымышленная\.?|История вымышленная и предназначена для замены проверенным материалом\.?|Клиническая история вымышлена\.?|Диагнозы, сроки и исход вымышлены и должны быть заменены врачом\.?|Срок и исход в примере условные;?/giu,"")
 .replace(/Примеры вымышлены и показывают только формат будущих историй пациентов\.?/giu,"")
 .replace(/Демо-клинические ситуации/giu,"Клинические ситуации")
 .replace(/Практический пример\s*·\s*демо/giu,"Клинический пример")
 .replace(/\s{2,}/gu," ")
 .replace(/\s+([,.;])/gu,"$1");
const esc=s=>clientReadyText(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const upsertHeadMeta=(html,attribute,name,value)=>{
 const tag='<meta '+attribute+'="'+name+'" content="'+String(value).replaceAll('&','&amp;').replaceAll('"','&quot;')+'" />';
 const pattern=new RegExp(`<meta\\s+${attribute}=["']${name}["'][^>]*>`,'iu');
 return pattern.test(html)?html.replace(pattern,tag):html.replace('</head>',tag+'\n  </head>');
};
let activeImageAssets={services:[],directions:[],files:new Set()};
function assetForLabel(label,role="card"){
 const value=String(label||"").toLocaleLowerCase("ru");
 const image=(file)=>activeImageAssets.files.has(file)?"/public/images/renders/"+file:"";
 if(value.startsWith("иллюстрация диагностического этапа · ")){
  const file=/первый визит реб[её]н/u.test(value)?"bd-svc-child-cleaning-1x1-v01.png":/герметизац.*фиссур/u.test(value)?"bd-svc-primary-teeth-1x1-v01.png":/домашний уход между визитами/u.test(value)?"bd-svc-professional-cleaning-1x1-v01.png":/профессиональн.*(чистк|гигиен)/u.test(value)?"bd-svc-tartar-removal-1x1-v01.png":"";
  const path=file?image(file):"";if(path)return path;
 }
 if(role==="hero"&&/детск|реб[её]н/u.test(value)){const path=image("bd-patient-parent-child-1x1-v01.png");if(path)return path;}
 if(/первый визит реб[её]н/u.test(value)){const path=image("bd-patient-parent-child-1x1-v01.png");if(path)return path;}
 const serviceCta=(slug)=>image("bd-cta-service-"+slug+(slug==="digital-scan"?"-2x1":"-3x2")+"-v01.png");
 const directionImageSlug=(slug)=>({"aesthetic-dentistry":"aesthetic","dental-treatment":"treatment","diagnostics":"diagnostics"}[slug]||slug);
 const serviceForLabel=()=>activeImageAssets.services.find(item=>value.includes(item.slug)||value.includes(item.name.toLocaleLowerCase("ru")));
 const service=serviceForLabel();
 const caseFamily=service?({"aesthetic-dentistry":"aesthetic","prosthodontics":"total-reconstruction","gnathology":"gnathology","dental-treatment":"treatment","hygiene":"hygiene","children":"children","diagnostics":"diagnostics"}[service.direction]):"";
 const caseStage=/^(исходная ситуация|запрос пациента)/u.test(value)?"start":/^(этап плана|обсуждение плана|план лечения)/u.test(value)?"plan":"";
 if(value.startsWith("сцена консультации · ")&&service){const path=serviceCta(service.slug);if(path)return path;}
 if(value.startsWith("сцена консультации направления · ")&&service){const path=serviceCta(service.slug);if(path)return path;}
 if(value.startsWith("сцена консультации кабинета")||value.startsWith("визуал личной консультации кабинета")){const path=image("bd-cta-service-initial-consult-3x2-v01.png");if(path)return path;}
 if(value.startsWith("сцена консультации технологий")){const path=image("bd-tech-scanner-3x2-v01.png");if(path)return path;}
 if(value.startsWith("сцена консультации контакты")||value.startsWith("визуал контактов")||value.startsWith("вход и пространство кабинета")){const path=image("bd-contact-wayfinding-4x5-v01.png")||image("bd-contact-wayfinding-16x9-v01.png");if(path)return path;}
 if(value.startsWith("рендер цифрового сканера")){const path=image("bd-tech-scanner-4x5-v01.png");if(path)return path;}
 if(value.startsWith("сцена консультации журнала")||value.startsWith("сцена консультации статьи · ")){const file=/дет|children/u.test(value)?"bd-svc-child-consult-1x1-v01.png":/внчс|сустав|bite/u.test(value)?"bd-svc-tmj-diagnostics-1x1-v01.png":/профилакти|prevention/u.test(value)?"bd-svc-professional-cleaning-1x1-v01.png":"bd-journal-editorial-16x9-v01.png";const path=image(file)||serviceCta(service?.slug);if(path)return path;}
 if(value.startsWith("клинический материал · ")||value.startsWith("кадры клинического случая · ")){
  if(service){const path=image("bd-svc-"+service.slug+"-1x1-v01.png");if(path)return path;}
 }
 if(value.startsWith("запрос пациента · ")&&service){const path=image("bd-cta-service-"+service.slug+"-3x2-v01.png");if(path)return path;}
 if(caseFamily&&caseStage){
  const file="bd-case-"+caseFamily+"-"+caseStage+"-1x1-v01.png";
  const versioned=caseStage==="start"&&caseFamily==="treatment"?image("bd-case-treatment-start-1x1-v02.png"):caseStage==="plan"&&caseFamily==="diagnostics"?image("bd-case-diagnostics-plan-1x1-v02.png"):image(file);
  if(versioned)return versioned;
 }
 if(/^(сцена разговора с врачом|разговор пациента с врачом|подготовка к разговору с врачом|обсуждение вопроса с врачом|врач и пациент на консультации|сцена консультации)/u.test(value)){
  const path=image("bd-about-consultation-4x5-v01.png")||image("bd-home-cabinet-background-1x1-v01.png");if(path)return path;
 }
 if(value.startsWith("визуал контактов ·")||value.startsWith("вход и пространство кабинета")){const path=image("bd-contact-wayfinding-16x9-v01.png");if(path)return path;}
 if(value==="структура стоматологического прайса"){
  const path=image("bd-direction-overview-16x9-v01.png");if(path)return path;
 }
 if(value.startsWith("образ рубрики · ")){
  const file=/лечение детей/u.test(value)?"bd-dir-children-1x1-v01.png":/прикус и внчс/u.test(value)?"bd-dir-gnathology-1x1-v01.png":/профилактика и уход/u.test(value)?"bd-dir-hygiene-1x1-v01.png":"bd-dir-aesthetic-1x1-v01.png";
  const path=image(file);if(path)return path;
 }
 if(value.startsWith("место для иллюстрации рубрики · ")){
  const file=/лечение детей/u.test(value)?"bd-case-children-plan-1x1-v01.png":/прикус и внчс/u.test(value)?"bd-case-gnathology-plan-1x1-v01.png":/профилактика и уход/u.test(value)?"bd-case-hygiene-plan-1x1-v01.png":"bd-case-aesthetic-plan-1x1-v01.png";
  const path=image(file);if(path)return path;
 }
 if(value==="образ стоматологических направлений"){
  const path=image("bd-direction-overview-16x9-v01.png");if(path)return path;
 }
 if(value.startsWith("образ направления · ")||value.startsWith("визуал направления · ")){
  const direction=activeImageAssets.directions.find(item=>value.includes(item.name.toLocaleLowerCase("ru")));
  if(direction){const assetSlug=directionImageSlug(direction.slug);const file=assetSlug==="diagnostics"?"bd-dir-diagnostics-1x1-v02.png":"bd-dir-"+assetSlug+"-1x1-v01.png";const path=image(file);if(path)return path;}
 }
 if(value.startsWith("анатомический визуал направления · ")){
  const direction=activeImageAssets.directions.find(item=>value.includes(item.name.toLocaleLowerCase("ru")));
  const file=direction?({"aesthetic-dentistry":"bd-journey-face-analysis-v01.png","prosthodontics":"bd-tech-implant-cross-section-16x9-v02.png","gnathology":"bd-journey-tmj-movement-v01.png","dental-treatment":"bd-journey-jaw-anatomy-v01.png","hygiene":"bd-journey-digital-scan-v01.png","children":"bd-case-children-plan-1x1-v01.png","diagnostics":"bd-journey-digital-scan-v01.png"}[direction.slug]):"";
  const path=file?image(file):"";if(path)return path;
 }
 if(/кабинет|интерьер|команда врачей|пространство кабинета/u.test(value)){
  const path=image("bd-home-cabinet-background-1x1-v01.png");if(path)return path;
 }
 if(value.startsWith("пространство biosphere dental")){const path=image("bd-about-chair-4x5-v01.png");if(path)return path;}
 if(value.startsWith("врач и пациент на консультации")){const path=image("bd-about-consultation-4x5-v01.png");if(path)return path;}
 if(value.startsWith("интерьер кабинета")){const path=image("bd-home-cabinet-background-1x1-v01.png");if(path)return path;}
 if(value.startsWith("деталь оборудования")){const path=image("bd-tech-scanner-4x5-v01.png");if(path)return path;}
 if(/редакцион|иллюстрац|обложк|рубрика|статьи журнала/u.test(value)){
  let file="";
  if(value.startsWith("редакционная иллюстрация · ")&&/герметизац.*фиссур/u.test(value))file="bd-svc-child-cleaning-1x1-v01.png";
  else if(value.startsWith("редакционная иллюстрация · ")&&/домашний уход между визитами|профессиональн.*(чистк|гигиен)/u.test(value))file="bd-journal-editorial-16x9-v01.png";
  else if(value.startsWith("редакционный образ · ")&&/прикус|внчс/u.test(value))file="bd-dir-gnathology-1x1-v01.png";
  else if(/первый визит ребёнка|первый визит ребенка/u.test(value))file="bd-svc-child-consult-1x1-v01.png";
  else if(/молочные зубы|смена зубного ряда/u.test(value))file="bd-svc-primary-teeth-1x1-v01.png";
  else if(/профилактика кариеса у детей/u.test(value))file="bd-svc-child-cleaning-1x1-v01.png";
  else if(/герметизац.*фиссур/u.test(value))file="bd-svc-fissure-sealants-1x1-v01.png";
  else if(/кровоточив.*д[её]сен|воспалени.*д[её]сен/u.test(value))file="bd-svc-periodontitis-1x1-v01.png";
  else if(/щелчок в суставе/u.test(value))file="bd-svc-tmj-diagnostics-1x1-v01.png";
  else if(/стираемость и нагрузка/u.test(value))file="bd-svc-bite-height-1x1-v01.png";
  else if(/боль при жевании/u.test(value))file="bd-svc-gnathologist-consult-1x1-v01.png";
  else if(/профессиональн.*(чистк|гигиен)|гигиена зубов/u.test(value))file="bd-svc-professional-cleaning-1x1-v01.png";
  else if(/зубной камень/u.test(value))file="bd-svc-tartar-removal-1x1-v01.png";
  else if(/уход между визитами/u.test(value))file="bd-svc-remineralization-1x1-v01.png";
  else if(/диагностическ|первичный приём|первичный прием/u.test(value))file="bd-journey-digital-model-v01.png";
  else if(/не устраивает эстетика улыбки|эстетика улыбки/u.test(value))file="bd-journal-aesthetic-16x9-v01.png";
  else if(/неправильный прикус|прикус и внчс|щелчок в сустав/u.test(value))file="bd-journal-bite-16x9-v01.png";
  else if(/стираемость зубов|стёртые поверхности|стертые поверхности/u.test(value))file="bd-journal-wear-16x9-v01.png";
  else if(/разрушенные зубы|скол|поврежд/u.test(value))file="bd-journal-restoration-16x9-v01.png";
  else if(/отсутствие зубов|восстановление функции/u.test(value))file="bd-journal-missing-teeth-16x9-v01.png";
  else if(/лечение детей|детская стоматология/u.test(value))file="bd-dir-children-1x1-v01.png";
  else if(/профилактика и уход/u.test(value))file="bd-dir-hygiene-1x1-v01.png";
  else if(/прикус|внчс|сустав/u.test(value))file="bd-journal-bite-16x9-v01.png";
  else if(/стираем/u.test(value))file="bd-journal-wear-16x9-v01.png";
  else if(/отсутствие зуб|протезир/u.test(value))file="bd-journal-missing-teeth-16x9-v01.png";
  else if(/разрушен|кариес|скол/u.test(value))file="bd-journal-restoration-16x9-v01.png";
  else file="bd-journal-editorial-16x9-v01.png";
  const path=image(file);if(path)return path;
 }
 if(value.startsWith("визуальная модель услуги · ")){
  if(service){const path=serviceCta(service.slug);if(path)return path;}
 }
 if(value.startsWith("составление плана лечения · ")){const file=service&&["total-reconstruction","digital-scan","comprehensive-diagnostics","functional-diagnostics"].includes(service.slug)?"bd-journey-milling-v01.png":"bd-journey-digital-scan-v01.png",path=image(file);if(path)return path;}
 if(value.startsWith("визуал персонального плана · ")||value.startsWith("персональный план · ")){const path=image("bd-journey-digital-model-v01.png");if(path)return path;}
 if(value.startsWith("визуал расчёта стоимости направления · ")){const path=image("bd-journey-milling-v01.png");if(path)return path;}
 if(value==="схема методов и материалов направления"){const path=image("bd-journey-bite-contact-v01.png");if(path)return path;}
 if(value==="цифровая модель данных"||value==="технологическая схема диагностики"){const path=image("bd-journey-digital-scan-v01.png");if(path)return path;}
 if(/схема диагностики и визуализации|диагностический этап|деталь оборудования/u.test(value)){const path=image("bd-journey-digital-scan-v01.png");if(path)return path;}
 if(value.startsWith("схема результата · ")){const path=image("bd-journey-finished-smile-v02.png")||image("bd-journey-finished-smile-v01.png");if(path)return path;}
 if(value.startsWith("визуальная модель вариантов · ")&&/total-reconstruction/u.test(value)){
  const path=image("bd-journey-bite-contact-v01.png");if(path)return path;
 }
 if(value.startsWith("визуальная модель вариантов · ")){
  if(service){const path=image("bd-journey-bite-contact-v01.png");if(path)return path;}
 }
 if(value.startsWith("визуал · ")&&service){const path=image("bd-svc-"+service.slug+"-1x1-v01.png");if(path)return path;}
 if(value.startsWith("визуализация технологии · ")||value.startsWith("визуал · ")){
  const path=/сустав|внчс|функциональн/u.test(value)?image("bd-journey-tmj-movement-v01.png"):/скан|диагност|изображ/u.test(value)?image("bd-journey-digital-scan-v01.png"):/моделир|улыбк/u.test(value)?image("bd-journey-face-analysis-v01.png"):/материал|конструкц|фрезер/u.test(value)?image("bd-tech-implant-cross-section-16x9-v02.png"):image("bd-journal-editorial-16x9-v01.png");
  if(path)return path;
 }
 const fallbackService=activeImageAssets.services.find(item=>role==="hero"?value.startsWith("образ услуги · ")&&value.includes(item.name.toLocaleLowerCase("ru")):value===item.name.toLocaleLowerCase("ru")||value.startsWith("визуал услуги · ")&&value.includes(item.name.toLocaleLowerCase("ru")));
 const path=fallbackService?"/public/images/renders/bd-svc-"+fallbackService.slug+"-1x1-v01.png":"";
 return path&&activeImageAssets.files.has(path.split("/").at(-1))?path:"";
}
const cleanHeading=s=>String(s).trim().replace(/[.!?…]+$/u,"");
const editorialHeading=s=>{
 const words=cleanHeading(s).split(/\s+/u).filter(Boolean);
 if(!words.length)return "";
 const accentCount=words.length>=4?2:1;
 return words.length===1?esc(words[0]):esc(words.slice(0,-accentCount).join(" "))+' <em>'+esc(words.slice(-accentCount).join(" "))+'</em>';
};
const codeByDirection={"dental-treatment":"K02 · K04","gnathology":"K07","hygiene":"K05","prosthodontics":"K08","children":"K02","aesthetic-dentistry":"не является диагнозом","diagnostics":"определяется после обследования"};
const sources=[
 ["Mendeleev Dental","https://me-dent.ru/lechenie-zubov"],["Demokrat","https://ecodent-vdnh.ru/services/"],["MS Dental","https://ms-dental.ru/"],["Dr. Friedman (service directory)","https://dentahub.ru/clinic/doktor-fridman/services/"],["Doctor Keller","https://sochi.denta-keller.ru/services_new/ortopediya-protezirovanie/"],["EMC: veneers","https://www.emcmos.ru/directions/viniry-na-zuby/"],["MEDSI dentistry","https://medsi.ru/lands/stomatologiya.php"],["GUTA Clinic: TMJ","https://www.gutaclinic.ru/stomatology/gnatologiya/lechenie-disfunktsii-vnchs/"],["Estedental: gnathology","https://msk.estedental.ru/services/gnathology/diagnosis-and-treatment/"],["ArbaDent: clinical cases","https://arbadent.ru/klinicheskie-keysy"],["K31: total rehabilitation","https://www.k31.ru/service/stomatologiya/total-dental-rehabilitation.html"],["WeekSmile: total rehabilitation","https://weeksmile.ru/services/protezirovanie-na-svoikh-zubakh/po-klinicheskomu-sлучаю/totalnaya-reabilitaciya/"],["MS Dental Group: orthopedics","https://msdentalgroup.ru/services/orthopedics/"],["Demidov Dental","https://demidov-st.ru/price"]
];
const researchDoc=`# Бенчмарк стоматологических страниц для Biosphere Dental\n\nДата просмотра: 2 декабря 2026. Сайты изучались как примеры структуры и пациентской подачи, не как доказательные медицинские источники. Коммерческие обещания, цены, оборудование и протоколы этих организаций не переносятся на Biosphere Dental. Страница Доктора Фридмана доступна в данном наборе через каталог услуг, а не как авторская клиническая статья.\n\n## Что полезно перенести в редакционную систему\n\n- **Сначала конкретная жалоба и услуга.** Каталоги и страницы Mendeleev, Demokrat, MEDSI и Dr. Friedman связывают названия услуг с понятными запросами пациента; у Mendeleev видны отдельные группы проблем, у Dr. Friedman — карта направлений и подуслуг.\n- **Разложение лечения на этапы.** Страница виниров EMC раскрывает показания, ограничения, изготовление/примерку/фиксацию и уход. Для Biosphere это полезная полнота разделов, но противопоказания и сроки требуют отдельной врачебной проверки.\n- **Сложное восстановление раскрывается глубже.** K31 и WeekSmile описывают тотальную реабилитацию как диагностику, приоритеты, последовательность, временный этап, постоянные конструкции и контроль. Этот путь нельзя свести к краткой карточке «комплексное лечение».\n- **Показывать состав стоимости.** Прайсы и каталоги отделяют диагностику, подготовку, конструкцию и дополнительные этапы. В прототипе 999 ₽ остаётся явно демонстрационной цифрой, пока она не заменена утверждённой сметой.\n- **Кейсы строить вокруг задачи.** ArbaDent показывает заголовок клинического случая, жалобу, направление и этапы. Для макета Biosphere включён вымышленный сценарий с обязательной заметной маркировкой.\n- **Функциональные жалобы требуют дифференцированного маршрута.** GUTA и Estedental связывают консультацию, симптомы, клиническую оценку и дополнительные исследования. Не утверждаем, что конкретные приборы есть в кабинете.\n- **Детскую стоматологию объяснять родителю и ребёнку раздельно:** возраст, смена зубов, адаптация, участие родителя, профилактика и срочные признаки; источники MEDSI дополняют эту карту.\n- **Удерживать границы между маркетингом и медицинской информацией.** Для клинических формулировок использовать актуальные рекомендации Минздрава, классификацию МКБ‑10 ВОЗ и профессиональные источники; SEO-ключи не должны подменять диагноз или обещать исход.\n\n## Просмотренные сайты\n\n${sources.map(([n,u])=>`- [${n}](${u})`).join("\n")}\n\n## Ограничения исследования\n\nКонтент на сайтах клиник написан для их услуг и может включать коммерческие заявления, локальные цены, оборудование и протоколы. Используем его для анализа глубины, таксономии, этапов, FAQ и структуры, не копируем тексты и не подтверждаем ими безопасность/эффективность метода. Диагнозы и медицинские утверждения в прототипе должны пройти врачебную редактуру.\n`;

function itemGrid(items, className="") { return '<div class="ip-editorial-grid '+className+'">'+items.map(([h,p])=>'<article class="ip-editorial-item"><h3>'+esc(cleanHeading(h))+'</h3><p>'+esc(p)+'</p></article>').join("")+'</div>'; }
function section(eyebrow,title,body,id="",surface="",lead="") {return '<section class="ip-section '+surface+'" '+(id?'id="'+id+'"':'')+'><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">'+eyebrow+'</p><h2 class="ip-title">'+cleanHeading(title)+'</h2></div>'+(lead?'<p class="ip-section-head__aside">'+esc(lead)+'</p>':'')+'</div>'+body+'</div></section>';}
function proseParts(text){
 const parts=String(text).split(/(?<=[.!?])\s+|;\s+|,\s+(?=(?:при|если|после|затем|одновременно|дополнительно|важно|врач|также|отдельно|до|при этом|поскольку|когда|перед|для этого)\b)/iu).map(v=>v.trim()).filter(Boolean);
 const out=[]; for(const part of parts){const words=part.split(/\s+/); if(words.length<=24){out.push(part);continue;} for(let i=0;i<words.length;i+=20)out.push(words.slice(i,i+20).join(" "));} return out;
}
function copyPoints(text,cls="") { return '<ul class="ip-copy-points '+cls+'">'+proseParts(text).map(v=>'<li>'+esc(v.replace(/[.!?;]+$/u,""))+'</li>').join("")+'</ul>'; }
function iconMarkup(name,cls="") { return name?'<span class="ip-icon '+cls+'" style="--ip-icon:url(/public/icons/'+name+'.svg)" aria-hidden="true"></span>':''; }
function iconForText(text){
 const value=String(text).toLowerCase();
 const map=[
  ["message-square-quote",/отзыв|мнение пациент|цитат|комментарий/u],
  ["clipboard-check",/образован|диплом|повышени[ея] квалификац|учебн/u],
  ["clipboard-check",/аккредитац|сертификат|лицензи|подтвержденн/u],
  ["stethoscope",/награ|профессиональн.*достижен/u],
  ["clipboard-check",/документ|снимк|выписк|анамнез/u],
  ["clock-3",/запис|расписан|визит/u],
  ["house",/кабинет|пространств|интерьер/u],
  ["message-square-quote",/отзыв|мнение|цитат/u],
  ["hammer",/скол|дефект|поврежд|реставрац|пломб|композит/u],
  ["sparkles",/пятн|оттен|цвет|дисколор/u],
  ["smile",/форм[аыу]|контур|улыб|эстет/u],
  ["bone",/удален|удалён|отсутств|утрат|корень|кость|опор/u],
  ["phone",/телефон|звонок|связаться/u],
  ["mail",/почт|email|электронн/u],
  ["map-pin",/адрес|маршрут|проезд|расположен/u],
  ["baby",/ребен|ребён|детск|молочн|адаптац|родител/u],
  ["bite",/внчс|сустав|прикус|движен|окклюз|гнатол|смыкан/u],
  ["scan-face",/анализ лиц|пропорц|лица/u],
  ["scan-line",/скан|цифров|моделир|3d/u],
  ["scan-search",/диагност|исслед|сним|оценк|провер/u],
  ["activity",/боль|кариес|пульп|канал|воспал|пародонт|отек|отёк/u],
  ["dental-tooth",/зуб|эмал|моляр|резц/u],
  ["toothbrush",/гигиен|чистк|налет|налёт|камн|уход|профилактик|реминерализ/u],
  ["crown",/коронк|накладк|винир|протез|мост|керамик|конструкц/u],
  ["bone",/удален|удалён|корень|кость|опор/u],
  ["hammer",/реставрац|пломб|композит/u],
  ["heart-handshake",/чувств|комфорт|забот|спокой|поддерж/u],
  ["clock-3",/этап|контрол|срок|восстанов|наблюден/u],
  ["cpu",/технолог|оборудован|дигитал|данн/u],
  ["align-horizontal-justify-center",/альтернатив|вариант|сравнен|выбор|сопостав/u],
  ["box",/материал|конструкц|временн|протез|этап изготов/u],
  ["layout-grid",/структур|пункт|последователь/u],
  ["smile",/ожидан|результат|улыб|эстет/u],
  ["message-circle",/истори[яи]|вопрос|жалоб|сообщен|обсужден|разговор/u],
  ["clipboard-check",/документ|снимк|выписк|анамнез|план|показан|огранич|рекоменд|решен|стоим|цен/u],
  ["stethoscope",/врач|осмотр|консультац|специалист|анамнез/u],
  ["sparkles",/эстет|улыб|цвет|форма/u],
 ];
 return map.find(([,pattern])=>pattern.test(value))?.[0]||"";
}
function methodIconForText(text){
 const value=String(text).toLowerCase();
 const map=[
  ["align-horizontal-justify-center",/альтернатив|сохран|выбор|сравнен/u],
  ["crown",/винир|коронк|протез|керамик|накладк|ортопед/u],
  ["bite",/внчс|сустав|прикус|окклюз|сплинт|жевательн/u],
  ["toothbrush",/гигиен|профилактик|чистк|уход/u],
  ["bone",/имплант|кост|удален|хирург/u],
  ["hammer",/реставрац|пломб|композит|восстанов/u],
  ["activity",/лечени|эндодонт|канал|кариес|пульп|терап/u],
  ["dental-tooth",/зуб|эмал|моляр|резц/u],
  ["scan-line",/скан|цифров|модел|3d|планирован/u],
  ["scan-search",/осмотр|диагност|исслед|тест|сним|консульта|оценк/u],
  ["sparkles",/эстет|оттен|цвет|улыб|отбел/u],
  ["clock-3",/контрол|наблюден|динамик|срок/u],
  ["box",/материал|конструкц|изготов/u],
 ];
 return map.find(([,pattern])=>pattern.test(value))?.[0]||iconForText(text)||"scan-search";
}
function technologyIconForText(text){
 const value=String(text).toLowerCase();
 const map=[
  ["hammer",/реставрац|композит|пломб/u],
  ["sparkles",/форма|оттен|цвет|визуал/u],
  ["bite",/положен|прикус|контакт|нагруз|смыкан/u],
  ["dental-tooth",/зуб|эмал|моляр|резц/u],
  ["hammer",/изготов/u],
  ["scan-line",/скан|цифров|модел|3d|регистрац/u],
  ["scan-search",/оцен|диагност|данн|сним|исслед/u],
  ["box",/материал|конструкц/u],
  ["clock-3",/контрол|динамик|срок/u],
  ["toothbrush",/уход|гигиен/u],
  ["activity",/симптом|боль|воспален/u],
  ["heart-handshake",/пациент|комфорт|обсужден/u]
 ];
 return map.find(([,pattern])=>pattern.test(value))?.[0]||iconForText(text)||"cpu";
}
function stageIconForText(text){
 const value=String(text).toLowerCase();
 const stageMap=[
  ["badge-check",/примерк|фиксац|герметик/u],
  ["message-circle",/объяснен|разговор|согласован/u],
  ["clipboard-check",/подготов|изоляц/u],
  ["scan-search",/интерпретац|гипотез|обследован|клинические тесты|уточнен.*диагноз|определение задачи/u],
  ["bite",/контакт|смыкан|прикус/u],
  ["scan-line",/модел|получение модели|регистрац/u],
  ["toothbrush",/очищен|отложен/u],
  ["align-horizontal-justify-center",/тактик|подходящ.*метод|согласованная мера/u],
  ["hammer",/изготовлен/u],
  ["activity",/лечени|устранение источника|обработк|нанесение/u],
 ];
 return stageMap.find(([,pattern])=>pattern.test(value))?.[0]||iconForText(text)||"layout-grid";
}
function visualTheme(text){
 const icon=iconForText(text);
 if(icon==="baby"||icon==="heart-handshake")return "care";
 if(icon==="bite"||icon==="bone")return "anatomy";
 if(icon==="scan-face"||icon==="scan-line"||icon==="scan-search"||icon==="cpu")return "digital";
 if(icon==="toothbrush"||icon==="activity")return "clinical";
 if(icon==="crown"||icon==="hammer")return "material";
 if(icon==="stethoscope")return "portrait";
 return "glass";
}
function imageSlot(label,cls="",ratio="landscape",theme="") {
 const visual=theme||visualTheme(label);
 const seed=[...String(label)].reduce((hash,char)=>(hash*31+char.charCodeAt(0))>>>0,7);
 const variation=seed%4+1;
 const asset=assetForLabel(label,"card");
 const displayRatio=asset?.includes("-2x1-")&&ratio==="landscape"?"wide":ratio;
 const media=asset?'<img class="ip-image-slot__asset" src="'+asset+'" alt="" loading="lazy" decoding="async">':'<span class="ip-image-slot__scene" aria-hidden="true"><span class="ip-image-slot__object"></span><span class="ip-image-slot__plane"></span><span class="ip-image-slot__halo"></span></span>';
 return '<figure class="ip-image-slot ip-image-slot--'+displayRatio+' ip-image-slot--'+visual+' ip-image-slot--scene-v'+variation+(asset?' ip-image-slot--filled':'')+' '+cls+'" aria-hidden="true">'+media+'</figure>';
}
function shortCopy(text){const first=String(text).split(/(?<=[.!?])\s+/)[0]||text;return first.length>150?first.slice(0,147).replace(/\s+\S*$/u,"")+"…":first;}
const signalContent={
 "tmj-dysfunction":[["Боль","Где ощущается, как долго длится и связана ли с жеванием или пробуждением."],["Движение челюсти","Есть ли ограничение, отклонение траектории или трудность широко открыть рот."],["Щелчок и блокировка","Звук важен вместе с болью, эпизодами заклинивания и ограничением функции."],["Мышечная нагрузка","Напряжение, утренняя усталость, привычка сжимать зубы и недавние изменения нагрузки."]],
 "tmj-diagnostics":[["Симптомы","Постоянная или эпизодическая боль, её локализация и провоцирующие движения."],["Диапазон движения","Открывание рта, боковые движения и возможная асимметрия траектории."],["Работа сустава","Щелчок, болезненность, ограничение или эпизоды блокировки."],["История и нагрузка","Травмы, привычка сжимать зубы, старые исследования и изменения симптомов."]],
 "gnathologist-consult":[["Боль и усталость","Область симптомов, длительность и связь с жеванием, речью или сном."],["Движение","Открывание, боковое смещение и ощущение ограничения."],["Звуки сустава","Щелчки оценивают вместе с болью и функцией, а не отдельно."],["Привычки","Сжатие зубов, стираемость, недавние реставрации и другие факторы нагрузки."]],
 "caries":[["Пятно или изменение цвета","Начальное поражение может выглядеть как белое, коричневое или тёмное пятно."],["Полость и шероховатость","Сформированный дефект может задерживать пищу и налёт."],["Чувствительность","Реакция на сладкое, холодное или горячее требует оценки глубины поражения."],["Боль","Отсутствие боли не исключает кариес; самопроизвольная боль требует скорого осмотра."]],
 "pulpitis":[["Самопроизвольные приступы","Боль возникает без явного раздражителя или мешает повседневным делам."],["Реакция на температуру","Важно, как быстро проходит боль после холодного или горячего."],["Ночная боль","Ночные приступы и усиление в покое помогают описать картину врачу."],["Источник боли","Боль может отдавать, поэтому врач проверяет несколько зубов и сопоставляет тесты."]],
 "periodontitis":[["Боль при накусывании","Зуб может ощущаться болезненным или «выросшим» при контакте."],["Отёк или свищ","Изменения десны возле корня требуют оценки источника инфекции."],["Старое лечение каналов","Предыдущая эндодонтия влияет на выбор повторного лечения и прогноз."],["Изменения у корня","Снимок сопоставляют с осмотром и клиническими симптомами."]],
 "root-canals":[["Продолжительная боль","Уточняют самопроизвольную боль, реакцию на температуру и болезненность при накусывании."],["Воспаление у корня","Отёк, свищ или чувствительность могут указывать на периапикальную проблему."],["Анатомия каналов","Число каналов, изгибы и прежнее заполнение влияют на сложность этапов."],["Восстановимость зуба","До лечения оценивают, можно ли надёжно восстановить коронковую часть."]],
 "professional-cleaning":[["Налёт и отложения","Определяют участки накопления и труднодоступные зоны."],["Состояние дёсен","Кровоточивость и глубину борозды оценивают отдельно от объёма камня."],["Конструкции и имплантаты","Для них могут потребоваться отдельные инструменты и инструкции по уходу."],["Домашняя техника","Подбирают щётку и способы очистки межзубных промежутков."]],
 "tartar-removal":[["Расположение отложений","Наддесневой камень и отложения под десной требуют разного объёма обработки."],["Кровоточивость","Нужно понять, связана ли она с воспалением и есть ли пародонтальные карманы."],["Подвижность зубов","Оценивают уровень опоры; удаление камня само по себе не объясняет подвижность."],["Зоны повторного накопления","Учитывают скученность, ортопедические конструкции и трудность домашней чистки."]],
 "child-consult":[["Возраст и смена зубов","Учитывают молочные и постоянные зубы, стадию прорезывания."],["Боль и срочность","Сообщают, если есть отёк, ночная боль, травма или температура."],["Опыт визитов","Страх, адаптация и возможность сотрудничества влияют на темп лечения."],["Привычки ухода","Питание, паста, помощь родителя и режим чистки дают план профилактики."]],
 "child-cleaning":[["Возраст и навыки","Самостоятельность ребёнка в чистке зависит от моторных навыков, а не только возраста."],["Налёт у линии десны","Показывают зоны, которые ребёнок чаще пропускает."],["Первые постоянные моляры","Новые жевательные зубы требуют отдельного внимания к фиссурам."],["Участие родителя","Родитель помогает закрепить домашнюю технику без стыда и давления."]],
 "fissure-sealants":[["Глубина фиссур","Учитывают анатомию борозд и возможность очистить их дома."],["Срок прорезывания","Оценивают, доступна ли поверхность для надёжной изоляции."],["Состояние эмали","Исключают сформированную полость, которую герметик не лечит."],["Индивидуальный риск","История кариеса и гигиена влияют на выбор профилактики."]],
 "primary-teeth":[["Боль и ночные пробуждения","Даже краткая боль важна, если она повторяется или мешает сну."],["Состояние молочного зуба","Оценивают глубину дефекта, корень и срок ожидаемой смены."],["Отёк и температура","Эти признаки меняют срочность обращения."],["Сохранение места","При раннем удалении обсуждают влияние на последующее развитие зубного ряда."]],
 "permanent-teeth-child":[["Травма и скол","Время травмы, найденный фрагмент и подвижность зуба важны для тактики."],["Формирование корня","Незрелый корень меняет варианты лечения пульпы."],["Кариозная полость","Глубину поражения сопоставляют с чувствительностью и состоянием пульпы."],["Контроль в динамике","После травмы отдельные изменения могут появиться позже."]],
 "total-reconstruction":[["Разрушение зубов","Для каждой единицы фиксируют сохранённые ткани и прогноз опоры."],["Стираемость и сколы","Ищут причину нагрузки и признаки прогрессирования."],["Отсутствующие зубы","Оценивают, какие опоры утрачены и как изменились контакты."],["Высота и движения","Проверяют смыкание, речь, жевание и движения челюсти."]],
 "crowns":[["Оставшиеся стенки","Определяют, достаточно ли тканей для пломбы или частичной накладки."],["Состояние корня и пульпы","До протезирования исключают активное воспаление и оценивают прогноз."],["Нагрузка","Проверяют жевательные контакты, бруксизм и риск скола."],["Край у десны","Важны доступность края для гигиены и состояние окружающих тканей."]],
 "inlays-onlays":[["Размер дефекта","Сравнивают объём полости с возможностями прямой реставрации."],["Ослабленные бугры","Проверяют, нужно ли покрыть часть жевательной поверхности."],["Трещины","Их направление и глубина могут изменить прогноз сохранения зуба."],["Контакт с соседним зубом","Планируют форму, чтобы восстановить межзубной контакт и жевание."]],
 "veneers":[["Изменение оттенка","Выясняют причину дисколорита и сравнивают накладки с отбеливанием."],["Форма и сколы","Оценивают размер дефекта и возможность более консервативной реставрации."],["Положение зубов","Проверяют место для будущей формы и влияние прикуса."],["Состояние эмали и дёсен","Активные заболевания нужно оценить до эстетического этапа."]],
 "aesthetic-restoration":[["Скол или утраченный край","Проверяют глубину, направление трещины и сохранность опоры."],["Дефект формы","Сопоставляют локальное моделирование с ортодонтической или ортопедической коррекцией."],["Старая реставрация","Оценивают прилегание, оттенок и состояние тканей вокруг неё."],["Жевательная нагрузка","Проверяют контакты, чтобы снизить риск повторного скола."]],
 "teeth-whitening":[["Внешнее окрашивание","Пигмент от еды, напитков или табака отличают от изменения внутри зуба."],["Один потемневший зуб","После травмы или лечения может требоваться отдельная диагностика."],["Чувствительность и эмаль","Трещины и исходная чувствительность важны для выбора протокола."],["Пломбы и конструкции","Их цвет не меняется вместе с естественными тканями."]],
 "chewing-function":[["Отсутствие зубов","Уточняют, где нарушена опора и как пациент пережёвывает пищу."],["Разрушенные зубы","Оценивают возможность сохранить собственные ткани и восстановить контакт."],["Сторона жевания","Привычное избегание одной стороны может указывать на дискомфорт или перегрузку."],["Конструкции и смыкание","Проверяют стабильность опор и взаимодействие зубных рядов."]],
 "bite-height":[["Стираемость","Оценивают, активна ли потеря тканей и что её поддерживает."],["Контакты зубов","Сравнивают участки перегрузки и опорные контакты."],["Речь и жевание","Фиксируют функциональные изменения, а не только внешний вид зубов."],["Переносимость изменения","Планируют способ проверить новую высоту до постоянного этапа."]],
 "occlusal-therapy":[["Ранний контакт","Проверяют, где и когда возникает неудобное смыкание."],["Боль и нагрузка","Оценивают жалобы при жевании вместе с мышцами и суставом."],["Реставрации","Ищут завышенный контакт или повреждение конструкции."],["Необратимая коррекция","До неё должны быть ясны диагноз, цель и альтернативы."]],
 "splint-therapy":[["Сжатие зубов","Уточняют ночные и дневные привычки и связанные жалобы."],["Боль мышц или сустава","Определяют, какую задачу должна решать шина."],["Состояние зубов","Проверяют реставрации, стираемость и контакты."],["Режим ношения","Заранее определяют контроль и признаки, при которых нужен повторный осмотр."]],
 "tooth-restoration":[["Кариозная полость","Оценивают глубину, края дефекта и близость к пульпе."],["Скол или трещина","Проверяют, ограничен ли дефект коронковой частью."],["Старая пломба","Ищут нарушение края, вторичный кариес или перегрузку."],["Ослабленный зуб","Сравнивают прямое восстановление и покрытие бугров."]],
 "remineralization":[["Начальное пятно эмали","Определяют, есть ли сформированная полость или поверхность ещё интактна."],["История кариеса","Учитывают частоту новых поражений и ранее проведённое лечение."],["Домашний уход","Проверяют технику чистки, фторсодержащие средства и межзубной уход."],["Факторы риска","Питание, сухость во рту и лекарства могут влиять на профилактический план."]],
 "comprehensive-diagnostics":[["План лечения","Определяют, какие решения ещё нельзя принять без дополнительных данных."],["Зубы и дёсны","Картируют активные проблемы и прогноз опор."],["Прикус и функция","Дополняют обследование, если жалоба или масштаб лечения связаны с движением челюсти."],["Уже имеющиеся данные","Снимки и заключения оценивают до назначения повторных исследований."]],
 "digital-scan":[["Цель модели","Для какой реставрации, конструкции или сравнения нужна цифровая запись."],["Полнота сканирования","Проверяют, попали ли нужные зубы и края в модель."],["Контакты зубных рядов","При необходимости отдельно фиксируют смыкание."],["Диагностические ограничения","Скан не показывает скрытые ткани, корни и внутреннюю структуру зуба."]],
 "functional-diagnostics":[["Движения челюсти","Фиксируют диапазон, траекторию и возможное ограничение."],["Мышечные симптомы","Уточняют болезненность, напряжение и связь с нагрузкой."],["Зубные контакты","Оценивают смыкание в покое и движениях."],["Цель исследования","Каждый дополнительный тест связывают с вопросом, который он должен прояснить."]],
 "initial-consult":[["Основная жалоба","Когда появилась, где ощущается и что помогает или усиливает её."],["Предыдущая история","Лечение, снимки и рекомендации других специалистов."],["Общее здоровье","Лекарства, аллергии, хронические заболевания и важные обстоятельства."],["Следующий шаг","Осмотр, дополнительная диагностика, лечение или направление к специалисту."]],
 "smile-design":[["Запрос к улыбке","Что именно пациент хочет изменить: оттенок, форму, пропорции или положение."],["Линия улыбки","Оценивают видимость зубов и дёсен в покое и при улыбке."],["Здоровье и функция","Проверяют, допускают ли зубы, прикус и дёсны планируемый способ."],["Границы визуализации","Отделяют наглядную модель от клинически достижимого результата."]]
};
function serviceSignals(id,ind,x){
 if(signalContent[id]) return signalContent[id];
 const words=ind.split(/;\s*/).flatMap(s=>s.split(/(?<=[.!?])\s+/)).map(s=>s.replace(/^[\s-]+/,"").trim()).filter(Boolean);
 const selected=words.length>1?words:ind.split(/,\s*(?=[^,]+(?:,|$))/).map(s=>s.trim());
 return selected.slice(0,5).map((text,i)=>[text.replace(/[.;]+$/,""),i===0?x.assessment:`Учитывают клинический контекст, длительность и изменения этого признака.`]);
}
function signalList(items,id){return '<ul class="ip-signal-list">'+items.map(([label,detail])=>'<li>'+iconMarkup(iconForText(label+' '+detail),'ip-signal-icon')+'<div><h3>'+esc(label)+'</h3><p>'+esc(detail)+'</p></div></li>').join("")+'</ul>';}
function diagnosticMarkup(assessment){ return '<div class="ip-diagnostic-layout">'+copyPoints(assessment,'ip-diagnostic-copy')+imageSlot('Схема диагностики и визуализации','ip-diagnostic-visual','landscape','digital')+'</div>'; }
function methodDescription(method,id,x){
 const s=method.toLowerCase();
 if(s.includes("консервативн")||s.includes("обратим"))return "Сначала используют обратимые меры и наблюдают за динамикой; необходимость и длительность контроля зависят от установленной причины.";
 if(s.includes("смежн"))return "Направление помогает оценить причины за пределами стоматологической тактики или согласовать совместное ведение.";
 if(s.includes("альтернатив")||s.includes("другие решения"))return "Сравнивают с основным вариантом по объёму вмешательства, сохранению тканей, функции, уходу и долгосрочному плану.";
 if(s.includes("вкладк")&&s.includes("накладк")&&s.includes("коронк"))return "Тип конструкции выбирают по объёму сохранённых тканей и нагрузке; для каждого зуба обосновывают отдельное решение.";
 if(s.includes("керамич")&&s.includes("винир"))return "Лабораторная накладка на видимую поверхность; обсуждают сохранение эмали, форму, оттенок и контакты.";
 if(s.includes("композит")&&(/реставрац|винир/.test(s)))return "Прямое моделирование материала во рту; рассматривают для локального дефекта и ограниченного объёма восстановления.";
 if(s.includes("отбелив"))return "Меняет оттенок естественных тканей и требует оценки причины дисколорита; существующие конструкции не осветляются.";
 if(s.includes("коронк"))return "Покрывает коронковую часть, когда оставшиеся ткани требуют большего объёма защиты; опору и корень оценивают заранее.";
 if(s.includes("вкладк")||s.includes("накладк"))return "Восстанавливает часть коронки, сохраняя неповреждённые стенки, если зуб выдерживает нагрузку.";
 if(s.includes("временн"))return "Промежуточный этап помогает проверить форму, контакты и удобство до постоянного восстановления.";
 if(s.includes("имплант"))return "Отдельный вариант замещения утраченной опоры; требует оценки кости, общего здоровья и хирургических факторов.";
 if(s.includes("съёмн"))return "Съёмная конструкция может быть альтернативой при определённых дефектах; учитывают опору, адаптацию и уход.";
 if(s.includes("мост"))return "Опирается на соседние зубы или другие опоры; до выбора оценивают их состояние и объём необходимой подготовки.";
 if(s.includes("канал"))return "Эндодонтический этап направлен на обработку корневой системы при соответствующем диагнозе.";
 if(s.includes("шина")||s.includes("капп"))return "Обратимая съёмная конструкция с заданным режимом; показания и контроль определяет врач.";
 if(s.includes("фтор")||s.includes("реминерализ"))return "Профилактическое воздействие для подходящих начальных поражений; не восстанавливает сформированную полость.";
 if(s.includes("гермет"))return "Закрывает глубокие фиссуры зуба, если состояние поверхности и возможность изоляции подходят.";
 if(s.includes("скан"))return "Оптическая запись поверхностей для цифровой модели; не заменяет рентгенологическую и функциональную диагностику.";
 if(s.includes("осмотр")||s.includes("консультац"))return "Помогает сформулировать диагностическую задачу и определить следующий шаг; сам по себе не заменяет лечение.";
 if(s.includes("санац"))return "До протезирования лечат активные заболевания, чтобы планировать конструкцию на подготовленных тканях.";
 if(s.includes("диагност")||s.includes("обследован"))return "Обследование отвечает на конкретный клинический вопрос; его состав зависит от жалобы и масштаба лечения.";
 if(s.includes("профилактик")||s.includes("гигиен"))return "Мера снижает факторы риска, но не заменяет лечение уже сформированного дефекта.";
 if(s.includes("реставрац")||s.includes("пломб"))return "Восстанавливает утраченные ткани прямым материалом, если объём дефекта и нагрузка это допускают.";
 if(s.includes("лечение")||s.includes("терап"))return "Направлено на устранение установленного заболевания; объём зависит от глубины и прогноза тканей.";
 if(s.includes("удален"))return "Рассматривается при неблагоприятном прогнозе сохранения; решение сопоставляют с альтернативой замещения.";
 if(s.includes("функцион")||s.includes("регистрац"))return "Дополнительная оценка движений и контактов, если результат нужен для выбора лечебной тактики.";
 return "Вариант сравнивают по объёму вмешательства, сохранению тканей, последующему уходу и прогнозу.";
}
function sentenceParts(text){return String(text).split(/(?<=[.!?])\s+(?=[А-ЯЁ])/u).map(v=>v.trim()).filter(Boolean);}
function initialCap(text){return String(text).replace(/^([а-яё])/u,letter=>letter.toLocaleUpperCase("ru-RU"));}
function methodEntries(methods,id,x){
 return methods.map(raw=>{
  const parts=sentenceParts(raw),title=initialCap(cleanHeading(parts.shift()||raw).replace(/[.;]+$/u,""));
  const supplied=parts.filter(part=>!/^выбор зависит|^метод выбирают|^тактика зависит/iu.test(part)).join(" ").replace(/[.!?]+$/u,"");
  return {title,detail:supplied||methodDescription(title,id,x)};
 });
}
function methodOptions(id,methods,x){
 const entries=methodEntries(methods,id,x),variant=entries.length<=2?"pair":entries.length===3?"trio":"rows";
 const options='<div class="ip-method-options ip-method-options--'+variant+'">'+entries.map(({title,detail})=>'<article class="ip-method-option"><div class="ip-method-option__head">'+iconMarkup(methodIconForText(title))+'<h3>'+esc(title)+'</h3></div><p>'+esc(detail)+'</p><span class="ip-method-option__fit">'+esc(methodFit(title))+'</span></article>').join("")+'</div>';
 const comparison=entries.length===2?'<p class="ip-method-comparison-note">Сравниваемые варианты отвечают на разные задачи. Врач объясняет, что сохранится, какой объём подготовки потребуется и как будет устроен уход.</p>':'';
 return '<div class="ip-method-layout ip-method-layout--'+variant+'"><div class="ip-method-block">'+comparison+options+'</div>'+imageSlot('Визуальная модель вариантов · '+id,'ip-method-visual',entries.length===2?'square':'landscape',visualTheme(id+' '+methods))+'</div>';
}
function methodFit(title){
 const value=title.toLowerCase();
 if(/наблюден|контрол/u.test(value))return 'Когда нужно оценить динамику';
 if(/композит|реставрац|пломб/u.test(value))return 'Для локального восстановления';
 if(/коронк|накладк|вкладк|винир|керамик/u.test(value))return 'Когда важны форма и опора';
 if(/отбел/u.test(value))return 'Для изменения оттенка эмали';
 if(/скан|моделир|визуал/u.test(value))return 'Для сбора или обсуждения данных';
 if(/консультац|осмотр|диагност/u.test(value))return 'Чтобы уточнить причину жалобы';
 if(/шина|капп/u.test(value))return 'При подходящих функциональных показаниях';
 return 'Рассматривается после диагностики';
}
function stageDescription(step,id){
 const value=step.toLowerCase();
 if(/запрос|анамнез|жалоб|истори/u.test(value))return 'Врач уточняет, что беспокоит, как менялись симптомы и какое лечение проводилось раньше.';
 if(/осмотр|диагност|исслед|сбор данных/u.test(value))return 'Осмотр и дополнительные исследования отвечают на конкретные клинические вопросы.';
 if(/план|вариант|альтернатив|смет/u.test(value))return 'Обсуждают возможные решения, последовательность, ограничения и состав стоимости.';
 if(/подготов|санац|лечение/u.test(value))return 'Сначала выполняют необходимые подготовительные и лечебные действия по согласованному плану.';
 if(/моделир|скан|изготов|лаборатор/u.test(value))return 'Данные и форма конструкции проверяются перед следующим этапом работы.';
 if(/пример|времен/u.test(value))return 'Проверяют форму, контакты, речь и удобство до постоянного решения.';
 if(/фиксац|заверш|установ/u.test(value))return 'Врач оценивает прилегание, смыкание и рекомендации по уходу.';
 if(/контрол|наблюден/u.test(value))return 'Срок следующего осмотра и признаки для внепланового обращения объясняют отдельно.';
 if(/результат/u.test(value))return 'Результат сверяют с целью лечения и индивидуальными особенностями пациента.';
 return 'Врач объясняет цель этого этапа и согласует следующий шаг с пациентом.';
}
function stagesMarkup(steps,id=""){
 const items=steps.split(" → ").map(v=>initialCap(cleanHeading(v)));
 const layout=items.length<=3?'flow ip-process-list--count-'+items.length:'rows';
 return '<ol class="ip-process-list ip-process-list--'+layout+'">'+items.map(step=>'<li>'+iconMarkup(stageIconForText(step),'ip-process-marker')+'<div class="ip-process-copy"><h3>'+esc(step)+'</h3><p>'+esc(stageDescription(step,id))+'</p></div></li>').join("")+'</ol>';
}
function restrictionLabel(text){
 if(/сначала|активн|воспален|кариес|инфекц|санац/iu.test(text))return "Сначала лечат";
 if(/аллерг|лекарств|хроническ|беремен|возраст|анамнез/iu.test(text))return "Учитывают анамнез";
 if(/не назначают только|не является автомат|не означает|не заменяет/iu.test(text))return "Не самостоятельное показание";
 if(/огранич|недостат|может|риск|не допуска|прогноз|перегруз|бруксизм|прикус/iu.test(text))return "Влияет на выбор метода";
 return "Проверяют до начала";
}
function boundaryList(text){
 const parts=sentenceParts(text).flatMap(sentence=>{
  const clauses=sentence.split(/;\s*/u),grouped=[];
  for(const clause of clauses){
   const value=clause.trim();
   if(grouped.length&&/^(это|такой|такая|такое|однако|но|при этом|поэтому|поскольку|а не)(?:\s|$)/iu.test(value))grouped[grouped.length-1]+="; "+value;
   else grouped.push(value);
  }
  return grouped;
 }).map(v=>v.trim().replace(/[.!?;]+$/u,"")).filter(Boolean);
 return '<div class="ip-restriction-list">'+parts.map(v=>'<article class="ip-restriction-row">'+iconMarkup(iconForText(v),'ip-restriction-icon')+'<div class="ip-restriction-copy"><span>'+restrictionLabel(v)+'</span><p>'+esc(v)+'</p></div></article>').join("")+'</div>';
}
function heroVisual(label,theme){
 const asset=assetForLabel(label,"hero");
 const media=asset?'<img class="ip-visual__asset" src="'+asset+'" alt="" loading="eager" decoding="async">':'<span class="ip-visual__atmosphere" aria-hidden="true"></span><span class="ip-visual__object" aria-hidden="true"></span>';
 const ratio=asset?(asset.match(/-(13x17|4x5|16x9|3x2|1x1)-/u)?.[1]?.replace("x",":")||"1:1"):String(label).toLocaleLowerCase("ru").includes("портрет")?"4:5":"1:1";
 return '<figure class="ip-visual ip-visual--portrait ip-visual--'+theme+(asset?' ip-visual--filled':'')+'" aria-hidden="true">'+media+'</figure>';
}
function iconList(items,cls=""){
 const chooseIcon=cls.includes("technology")?technologyIconForText:cls.includes("approach")?methodIconForText:iconForText;
 return '<ul class="ip-icon-list '+cls+'">'+items.map(item=>'<li>'+iconMarkup(chooseIcon(item)||"activity")+'<span>'+esc(item.replace(/[.!?;]+$/u,""))+'</span></li>').join("")+'</ul>';
}
function approachMarkup(copy,label){
 const points=sentenceParts(copy),lead=points.shift()||copy;
 return '<div class="ip-approach-layout"><blockquote class="ip-approach-quote"><p>'+esc(lead)+'</p><cite>Подход Biosphere Dental</cite></blockquote><div class="ip-approach-details">'+iconList(points,'ip-approach-list')+'</div>'+imageSlot(label,'ip-approach-visual','square',visualTheme(label))+'</div>';
}
const technologyDetails={
 "veneers":["Форма и оттенок обсуждаются до изготовления конструкции.","Положение зубов и прикус влияют на объём подготовки.","Существующие реставрации не меняют цвет при отбеливании."],
 "aesthetic-restoration":["Оттенок подбирают с учётом соседних зубов.","Форму моделируют по краям и контактам.","Объём композита и срок службы зависят от нагрузки и ухода."],
 "teeth-whitening":["Оценивают причину изменения оттенка.","До начала фиксируют исходный цвет естественных тканей.","Пломбы и конструкции не осветляются вместе с эмалью."],
 "total-reconstruction":["Собирают данные по всей зубочелюстной системе.","Промежуточные конструкции используют, если они помогают проверить форму и функцию.","Постоянные решения согласуют по этапам, а не по одному снимку."],
 "crowns":["Оценивают объём оставшихся тканей и состояние опоры.","Планируют края конструкции, контакты и доступ для гигиены.","Материал выбирают под задачу и нагрузку после осмотра."],
 "inlays-onlays":["Внутреннюю часть и бугры восстанавливают разными типами накладок.","Важны прилегание, межзубной контакт и доступ к краю.","Скан или оттиск выбирают под клиническую и лабораторную задачу."],
 "comprehensive-diagnostics":["Каждое исследование отвечает на конкретный вопрос.","Снимки и сканы сопоставляют с осмотром и жалобами.","Не назначают исследования только ради полноты набора."],
 "digital-scan":["Оптический скан фиксирует видимую поверхность зубов.","Полноту модели проверяют до передачи данных в дальнейшую работу.","Скан не заменяет рентгенологическую диагностику скрытых тканей."],
 "functional-diagnostics":["Измерения рассматривают вместе с симптомами.","Движения, контакты и мышечные признаки оценивают по задаче.","Необратимое изменение прикуса не следует выводить из одного показателя."],
 "smile-design":["Модель помогает сравнить форму и пропорции.","Визуализация не является обещанием точного клинического результата.","Предложение сверяют с состоянием зубов, дёсен и прикуса."],
 "professional-cleaning":["Способ очистки зависит от вида и расположения отложений.","После обработки врач проверяет поверхности и состояние дёсен.","Домашний уход помогает поддерживать результат между визитами."],
 "fissure-sealants":["Сначала оценивают глубину фиссур и целостность поверхности.","Изоляция нужна для надёжной работы материала.","Герметизация не заменяет чистку и осмотры."],
 "root-canals":["Количество и форма каналов отличаются у разных зубов.","Объём обработки определяют после диагностики.","После эндодонтического этапа оценивают, как восстановить коронковую часть."],
 "tmj-diagnostics":["Симптомы и движения рассматривают в одной клинической картине.","Визуализацию выбирают по предполагаемой причине.","Один щелчок или снимок сам по себе не подтверждает план лечения."]
};
function technologyMarkup(id,name){
 const points=technologyDetails[id];
 if(!points)return "";
 return '<div class="ip-technology-layout"><div>'+iconList(points,'ip-technology-points')+'</div>'+imageSlot('Визуализация технологии · '+name,'ip-technology-visual','landscape',visualTheme(name+' диагностика'))+'</div>';
}
function outcomeMarkup(d,x,name){
 const profiles={
  "aesthetic-dentistry":[["Согласованный вид","Форму и оттенок сопоставляют с запросом до необратимого этапа."],["Сохранение тканей","Объём вмешательства оценивают по состоянию эмали и зуба."],["Стабильность","Контакты и уход влияют на долгосрочный результат."]],
  "prosthodontics":[["Опора","Оценивают состояние зубов, тканей и возможность распределить нагрузку."],["Адаптация","Проверяют речь, жевание, контакты и удобство конструкции."],["Этапность","Срок складывается из диагностики, подготовки, изготовления и примерки."]],
  "gnathology":[["Симптомы","Фиксируют исходную частоту и выраженность жалоб."],["Функция","Отслеживают движения, жевание и мышечную нагрузку."],["Динамика","План корректируют по повторной оценке, а не по одному эпизоду."]],
  "dental-treatment":[["Состояние тканей","Проверяют, устранена ли причина обращения и сохранены ли опорные ткани."],["Восстановление","Выбранную реставрацию оценивают по форме, контакту и функции."],["Контроль","Повторный осмотр определяют по диагнозу и объёму лечения."]],
  "hygiene":[["Чистота поверхностей","Оценивают, удалены ли отложения в доступной зоне."],["Состояние дёсен","После процедуры проверяют реакцию тканей и чувствительность."],["Поддержание","Интервал ухода зависит от гигиены и индивидуальных факторов риска."]],
  "children":[["Самочувствие ребёнка","Врач учитывает возраст, жалобы и переносимость процедуры."],["Задача лечения","Результат сверяют с диагнозом и состоянием молочного или постоянного зуба."],["Наблюдение","Дальнейшие визиты согласуют с родителем по динамике."]],
  "diagnostics":[["Ответ на вопрос","Исследования должны прояснить конкретную жалобу или этап плана."],["Связная картина","Результаты сопоставляют с осмотром и историей лечения."],["Следующее действие","Пациенту объясняют, что делать дальше и каких данных не хватает."]]
 };
 const items=profiles[d.slug]||profiles["dental-treatment"];
 const rows=items.map(([h,p])=>'<article><h3>'+esc(h)+'</h3><p>'+esc(p)+'</p></article>').join("");
 const note=d.slug==="gnathology"?"Для функциональных состояний важна динамика; заранее обещать срок стабилизации нельзя.":d.slug==="hygiene"?"Периодичность поддерживающих визитов определяется после оценки факторов риска.":"Сроки и прогноз обсуждают после диагностики; одинакового календаря для всех случаев нет.";
 return '<div class="ip-outcome-layout"><div class="ip-outcome-layout__main"><div class="ip-outcome-grid">'+rows+'</div><aside class="ip-outcome-note">'+iconMarkup("clock-3")+'<p>'+esc(note)+'</p></aside></div>'+imageSlot('Схема результата · '+name,'ip-outcome-visual','landscape',visualTheme(name))+'</div>';
}
function careMarkup(x){
 const emergency="При нарастающей боли, отёке, температуре или ухудшении самочувствия свяжитесь с врачом. Затруднение дыхания или глотания требует неотложной помощи.";
 const items=sentenceParts(x.care).map(line=>'<li>'+iconMarkup(iconForText(line))+'<p>'+esc(line)+'</p></li>').join("");
 return '<div class="ip-care-layout"><ul class="ip-care-points">'+items+'</ul><aside class="ip-care-alert">'+iconMarkup("heart-handshake")+'<div><span>Когда обратиться раньше</span><p>'+emergency+'</p></div></aside></div>';
}
const serviceDoctorIds={
 'caries':'ekaterina-romanova','pulpitis':'ekaterina-romanova','root-canals':'ekaterina-romanova','tooth-restoration':'ekaterina-romanova','periodontitis':'ekaterina-romanova',
 'aesthetic-restoration':'ekaterina-romanova','teeth-whitening':'ekaterina-romanova','veneers':'ekaterina-romanova',
 'professional-cleaning':'ekaterina-romanova','remineralization':'ekaterina-romanova','tartar-removal':'ekaterina-romanova',
 'child-consult':'ekaterina-romanova','primary-teeth':'ekaterina-romanova','permanent-teeth-child':'ekaterina-romanova','child-cleaning':'ekaterina-romanova','fissure-sealants':'ekaterina-romanova',
 'initial-consult':'gleb-bisyaev','comprehensive-diagnostics':'gleb-bisyaev','functional-diagnostics':'osman-osmanly','digital-scan':'osman-osmanly','smile-design':'gleb-bisyaev',
 'gnathologist-consult':'osman-osmanly','tmj-diagnostics':'osman-osmanly','tmj-dysfunction':'osman-osmanly','splint-therapy':'osman-osmanly','occlusal-therapy':'gleb-bisyaev','bite-height':'gleb-bisyaev',
 'crowns':'gleb-bisyaev','total-reconstruction':'gleb-bisyaev','chewing-function':'gleb-bisyaev','inlays-onlays':'gleb-bisyaev'
};
const serviceDoctorData={
 'ekaterina-romanova':{name:'Екатерина Александровна Романова',role:'Стоматолог-терапевт · детский стоматолог',slug:'therapist',image:'/public/images/doctors/ekaterina-romanova/portrait-final.png',width:1157,height:1312},
 'gleb-bisyaev':{name:'Глеб Константинович Бисяев',role:'Стоматолог-ортопед · гнатолог',slug:'orthopedist',image:'/public/images/doctors/gleb-bisyaev/portrait-final.png',width:1157,height:1360},
 'osman-osmanly':{name:'Осман Османлы',role:'Стоматолог-ортопед · гнатолог',slug:'gnathologist',image:'/public/images/doctors/osman-osmanly/portrait-final.png',width:1156,height:1360}
};
function doctorMarkup(d,name,serviceId=''){
 const id=serviceDoctorIds[serviceId]||({'children':'ekaterina-romanova','hygiene':'ekaterina-romanova','dental-treatment':'ekaterina-romanova','aesthetic-dentistry':'ekaterina-romanova','diagnostics':'gleb-bisyaev','gnathology':'osman-osmanly','prosthodontics':'gleb-bisyaev'}[d.slug]||'gleb-bisyaev');
 const doctor=serviceDoctorData[id];
 const copy='Специалист поможет разобраться в запросе, объяснит возможные варианты и согласует последовательность работы после осмотра.';
 const portrait='<figure class="doctor-portrait-frame ip-doctor-callout__visual"><img class="doctor-portrait-image" src="'+doctor.image+'" alt="'+esc(doctor.name)+'" width="'+doctor.width+'" height="'+doctor.height+'" loading="lazy" decoding="async" /></figure>';
 return '<div class="ip-doctor-callout">'+portrait+'<div class="ip-doctor-callout__copy"><p class="ip-doctor-role">'+esc(doctor.role)+'</p><h3>'+esc(doctor.name)+'</h3><p>'+copy+'</p>'+iconList(["Разбор жалобы и истории лечения","Объяснение вариантов","Согласование этапов лечения"],'ip-doctor-points')+'<a class="ip-text-link" href="/doctors/'+doctor.slug+'/">Профиль врача '+iconMarkup("arrow-up-right")+'</a></div></div>';
}
function messengerLinksMarkup(){
 const items=[["whatsapp","WhatsApp","https://wa.me/78005553555"],["telegram","Telegram","https://t.me/+78005553555"],["max","MAX","https://max.ru/"]];
 return '<nav class="contact-messengers" aria-label="Написать в мессенджере">'+items.map(([icon,label,url])=>'<a class="contact-messenger" href="'+url+'" target="_blank" rel="noreferrer">'+iconMarkup(icon)+'<span>'+label+'</span></a>').join('')+'</nav>';
}
function contactsMarkup(){
 return '<section class="contact section-pad ip-shared-contact" id="form"><div class="container-xxl"><div class="row g-4 g-lg-5 contact-layout"><div class="col-12 col-lg-5 contact-copy"><p class="eyebrow">Первый шаг</p><h2>Начните с<br /><em>разговора.</em></h2><p class="section-lead">Расскажите, что хотите изменить или что вас беспокоит. Врач лично разберёт запрос и объяснит следующий шаг.</p><a class="contact-phone" href="tel:+78005553555">8 800 555-35-55</a>'+messengerLinksMarkup()+'</div><div class="col-12 col-lg-6 offset-lg-1"><form class="contact-form" data-contact-form><label for="shared-name">Ваше имя</label><input id="shared-name" name="name" autocomplete="name" placeholder="Имя" required /><label for="shared-phone">Телефон</label><input id="shared-phone" name="tel" type="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" required /><label for="shared-question">Коротко о вопросе</label><textarea id="shared-question" name="message" rows="3" placeholder="Что хотели бы обсудить?"></textarea><button class="button button--primary" type="submit">Отправить заявку '+iconMarkup('arrow-up-right')+'</button><p class="contact-consent" data-form-status aria-live="polite">Отправка откроет почтовое приложение с подготовленным письмом. <a href="/privacy/">Порядок обработки данных</a>.</p></form></div></div></div></section>';
}
function serviceMarkdown(d,s,markdownSources){
 const [id,name,about,ind,limits,methods,steps]=s,x=detailFor(id,name,about,ind,limits,methods,steps),path=`/services/${d.slug}/${id}/`;
 const faq=x.faq.map(([q,a])=>`**${q}**\n\n${a}`).join("\n\n"),related=d.services.filter(t=>t[0]!==id).slice(0,4).map(t=>`- [${t[1]}](/services/${d.slug}/${t[0]}/)`).join("\n");
 const stages=steps.split(" → ").map(a=>`- **${initialCap(cleanHeading(a))}.**`).join("\n");
 const methodsMarkdown=methodEntries(methods.split(/;\s*/u),id,x).map(({title,detail})=>`- **${title}.** ${detail}`).join("\n");
 return `---\ntype: service\ntitle: ${name}\nseo_title: "${name} — услуги и цены | Biosphere Dental"\nseo_description: "${about}"\nseo_terms: "${name}, ${d.name}"\nslug: ${id}\npath: ${path}\ndirection: ${d.name}\nstatus: prototype-medical-review-required\n---\n\n# ${name}\n\n> Развёрнутый информационный прототип. Медицинский редактор должен проверить диагнозы, тактику, противопоказания и сроки перед публикацией. Не является персональной рекомендацией.\n\n## Первый экран\n\n${about}\n\n**Запись:** обсудить задачу со стоматологом. **Цена:** 999 ₽ — демонстрационное значение, не действующий прайс.\n\n## Об услуге\n\n${x.focus}\n\n${x.assessment}\n\n## Какие задачи решает метод\n\n${ind}\n\n${x.choice}\n\n## Диагностика и выбор тактики\n\nПеред лечением уточняют, подтверждается ли задача «${ind.split(/[.;]/)[0]}» и достаточно ли данных для выбора между вариантами: ${methods.split(/;\s*/).join(", ")}. Исследования назначают по показаниям; пациенту объясняют, какой вопрос решает каждый снимок, скан или функциональный тест. Код МКБ‑10 классифицирует установленный диагноз, но не назначает услугу.\n\n## Стоимость и состав плана\n\n- **${name}:** 999 ₽ — временное значение макета.\n- В смете отдельно показывают консультацию, исследования, подготовительные этапы, материалы и последующие конструкции, если они назначены.\n- Итоговая стоимость зависит от числа зубов, сложности, необходимости лечения сопутствующих состояний и выбранной альтернативы.\n\n## Показания и жалобы\n\n${serviceSignals(id,ind,x).map(([label,detail])=>`- **${label}** — ${detail}`).join("\n")}\n\n## Ограничения и противопоказания\n\n${limits}\n\n## Виды и альтернативы\n\n${methodsMarkdown}\n\n## Этапы лечения\n\n${stages}\n\n## Восстановление и контроль\n\n${x.care}\n\n### Когда обратиться раньше планового визита\n\nПри нарастающей боли, отёке, температуре, гнойном отделяемом, травме или ухудшении общего состояния нужно связаться с медицинским специалистом. Затруднение дыхания или глотания, быстро распространяющийся отёк — повод для неотложной помощи.\n\n## Практический пример · демо\n\n${x.case}\n\n**Это вымышленная иллюстрация структуры кейса.** Её нужно заменить на проверенную историю пациента, подтверждённые этапы, сроки, клинические фотографии и согласие на публикацию.\n\n## Профильный специалист\n\nПрофиль страницы — стоматолог соответствующей специализации. Имя, образование, опыт и доступные методы кабинета будут добавлены после проверки документов и согласования с врачом; фиктивные регалии не используются.\n\n## Частые вопросы\n\n${faq}\n\n## Связанные услуги\n\n${related}\n\n- [Все услуги направления «${d.name}»](/services/${d.slug}/)\n\n## Запись\n\nНа консультации можно обсудить жалобы, ожидаемый результат, альтернативы, этапы, риски, последующий уход и смету. Фото помогает сформулировать запрос, но не заменяет осмотр.\n\n## Источники и редакционная проверка\n\n- [МКБ‑10 ВОЗ — классификация диагнозов, не руководство по лечению](${markdownSources.icd})\n- [Клинические рекомендации Минздрава России](${markdownSources.md}) — сверить актуальную версию по конкретному диагнозу.\n- [ADA Oral Health Topics](${markdownSources.ada}) · [NHS: стоматологические процедуры](${markdownSources.nhs}).\n- Пациентская структура сверена с подборкой российских стоматологических сайтов: [исследование и ссылки](../../research/DENTAL_CONTENT_BENCHMARKS.md).\n\n**Код МКБ‑10:** ${codeByDirection[d.slug]||"определяется по диагнозу после осмотра"}. Код не присваивается услуге автоматически; финальную формулировку проверяет врач.\n`;
}
function directionMarkdown(d,markdownSources){
 const serviceBlocks=d.services.map(s=>{const x=detailFor(...s);return `### [${s[1]}](/services/${d.slug}/${s[0]}/)\n\n${x.focus}\n\n**Когда рассматривают:** ${s[3]}\n\n**Как выбирают тактику:** ${x.choice}`;}).join("\n\n");
 const problemCopy=d.problems.split(";").map((item,i)=>`### ${item}\n\n${d.services[i%d.services.length][2]} На консультации важно описать, когда появилась жалоба, что её усиливает и какие обследования или процедуры уже проводились.`).join("\n\n");
 return `---\ntype: direction\ntitle: ${d.name}\nseo_title: "${d.name} в Москве | Biosphere Dental"\nseo_description: "${d.lead}"\nseo_terms: "${d.name}, ${d.services.map(s=>s[1]).join(", ")}"\nslug: ${d.slug}\npath: /services/${d.slug}/\nstatus: prototype-medical-review-required\n---\n\n# ${d.name}\n\n> Информационный прототип для последующей проверки врачом. Описание методов не означает, что каждая процедура выполняется в кабинете.\n\n## Первый экран\n\n${d.lead}\n\n## Направление и его задачи\n\n${d.approach} Задача первичного этапа — отделить активное заболевание от эстетического запроса, определить срочность и выбрать достаточную диагностику. План зависит от состояния зубов, дёсен, прикуса и общего здоровья.\n\n## Услуги направления\n\n${serviceBlocks}\n\n## С какими жалобами обращаются\n\n${problemCopy}\n\n## Как строится маршрут пациента\n\n1. **Запрос и история.** Фиксируют жалобы, прошлое лечение, аллергии, лекарства и важные заболевания.\n2. **Осмотр и диагностика.** Используют только исследования, которые помогают установить диагноз и повлиять на тактику.\n3. **Приоритеты.** Сначала решают острые воспалительные и инфекционные проблемы, затем планируют восстановление функции и эстетики.\n4. **Альтернативы и смета.** Сравнивают сохранение зуба, реставрацию, протезирование или наблюдение; отдельно описывают этапы и стоимость.\n5. **Контроль.** После лечения оценивают заживление, функцию и необходимость поддерживающей профилактики.\n\n## Стоимость\n\n999 ₽ в макетном прайсе — демонстрационная цифра, не действующая цена. Итог зависит от диагноза, количества зубов, сложности и состава плана. В финальном прайсе отдельными строками показывают диагностику, лечение, материалы, временные и постоянные конструкции, если они нужны.\n\n${d.services.map(s=>`- **${s[1]}:** 999 ₽ — демонстрационное значение; уточнить состав позиции.`).join("\n")}\n\n## Профильный врач\n\nДобавить имя, специализацию, образование и компетенции конкретного врача после документальной проверки. Для сложных случаев указать, какие специалисты участвуют и кто координирует план.\n\n## Демо-клинические ситуации\n\nДля прототипа подготовить кейсы с исходной жалобой, диагностическим вопросом, альтернативами и последовательностью этапов. Любые имена, изображения, диагнозы, сроки и результаты должны быть явно обозначены как вымышленные до замены реальными материалами с согласиями.\n\n## Частые вопросы\n\n**Как понять, какая услуга нужна?** Начать с жалобы и осмотра: название услуги не заменяет диагноз.\n\n**Можно ли составить план только по снимку?** Нет, снимок интерпретируют вместе с жалобами и клиническим осмотром.\n\n**Можно ли лечить несколько проблем одновременно?** Очерёдность зависит от срочности и совместимости этапов; врач объясняет приоритеты.\n\n**Почему цена может измениться после диагностики?** Предварительная оценка уточняется после определения объёма и необходимости дополнительных этапов.\n\n## Источники\n\n- [МКБ‑10 ВОЗ](${markdownSources.icd}) — классификация диагнозов, а не схема лечения.\n- [Рубрикатор рекомендаций Минздрава России](${markdownSources.md}) — проверять актуальные документы по диагнозу.\n- [ADA Oral Health Topics](${markdownSources.ada}) · [NHS: стоматологические процедуры](${markdownSources.nhs}).\n- [Исследование российских стоматологических страниц](../../research/DENTAL_CONTENT_BENCHMARKS.md).\n`;
}
function serviceMarkup(d,s){
 const [id,name,about,ind,limits,methods,steps]=s,x=detailFor(id,name,about,ind,limits,methods,steps);
 const methodItems=methods.split(/;\s*/u);
 const layout=id==="total-reconstruction"?"complex":d.slug==="gnathology"?"functional":d.slug==="children"?"pediatric":d.slug==="diagnostics"?"diagnostic":d.slug==="hygiene"?"preventive":d.slug==="dental-treatment"?"therapeutic":"aesthetic";
 const technology=technologyMarkup(id,name);
 const faq=x.faq.concat([["Что может изменить тактику?",limits],["Можно ли выбрать лечение по фотографии?","Фото помогает сформулировать запрос, но диагноз и метод определяют по осмотру и исследованиям по показаниям."],["Сколько стоит услуга?","Ориентир по стоимости — 999 ₽. Точный состав сметы зависит от плана лечения."]]);
 const qHtml='<div class="ip-faq ip-faq--two-columns">'+faq.map(([q,a])=>'<details><summary>'+esc(q)+iconMarkup("chevron-down")+'</summary><div class="ip-faq__answer"><p>'+esc(a)+'</p></div></details>').join("")+'</div>';
 const caseSlides=[["Исходная ситуация",x.case,"Исходная ситуация · "+id],["Как формируют план",x.choice,"Этап плана · "+id]];
 const caseHtml='<div class="ip-case-carousel" data-carousel><div class="ip-related-carousel__head"><p>От жалобы к следующему шагу</p><div class="ip-related-carousel__controls"><button class="ip-slider-button" type="button" data-carousel-prev aria-label="Предыдущая ситуация">'+iconMarkup('chevron-left')+'</button><button class="ip-slider-button" type="button" data-carousel-next aria-label="Следующая ситуация">'+iconMarkup('chevron-right')+'</button></div></div><div class="ip-case-carousel__track" data-carousel-track>'+caseSlides.map(([title,copy,visual])=>'<article class="ip-case-slide">'+imageSlot(visual,'ip-case-slide__visual','wide',visualTheme(name))+'<div class="ip-case-slide__copy"><p class="ip-eyebrow">'+esc(name)+'</p><h3>'+esc(title)+'</h3><p>'+esc(copy)+'</p></div></article>').join('')+'</div></div>';
 const relatedItems=d.services.filter(a=>a[0]!==id).slice(0,5).map(a=>'<a class="ip-related-card" href="/services/'+d.slug+'/'+a[0]+'/">'+imageSlot(a[1],'ip-related-card__visual','landscape',visualTheme(a[1]))+'<span class="ip-related-card__title">'+esc(cleanHeading(a[1]))+'</span><span class="ip-related-card__copy">'+esc(shortCopy(a[2]))+'</span>'+iconMarkup("arrow-up-right")+'</a>').join("");
 const related='<div class="ip-related-carousel" data-carousel><div class="ip-related-carousel__head"><p>По теме этой услуги</p><div class="ip-related-carousel__controls"><button class="ip-slider-button" type="button" data-carousel-prev aria-label="Предыдущие услуги">'+iconMarkup("chevron-left")+'</button><button class="ip-slider-button" type="button" data-carousel-next aria-label="Следующие услуги">'+iconMarkup("chevron-right")+'</button></div></div><div class="ip-related-track" data-carousel-track>'+relatedItems+'</div></div>';
 const hero='<nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/" aria-label="На главную">'+iconMarkup("house")+'<span class="visually-hidden">Главная</span></a><span class="crumb-sep">/</span><a href="/services/">Услуги</a><span class="crumb-sep">/</span><a href="/services/'+d.slug+'/">'+esc(d.name)+'</a><span class="crumb-sep">/</span><span aria-current="page">'+esc(name)+'</span></nav><section class="ip-hero ip-service-hero"><div class="container-xxl"><div class="row g-0 align-items-stretch"><div class="col-12 col-lg-6 ip-hero__copy"><p class="ip-eyebrow"><a href="/services/'+d.slug+'/">'+esc(d.name)+'</a></p><h1>'+editorialHeading(name)+'</h1><p class="ip-hero__lead">'+esc(about)+'</p><div class="ip-actions"><a class="button button--primary" href="#form">Обсудить услугу с врачом '+iconMarkup("arrow-up-right")+'</a><span class="ip-price">Стоимость от <strong>999 ₽</strong></span></div><div class="ip-hero__assurance">'+iconList(["Личный разговор с врачом","План по результатам диагностики","Стоимость согласуется до лечения"],"ip-hero__assurance-list")+'</div></div><div class="col-12 col-lg-6">'+heroVisual("Образ услуги · "+name,layout)+'</div></div></div></section>';
 const navItems=[["about","Об услуге"],["price","Стоимость"],["cases","Клинический случай"],["doctor","Врач"],["indications","Показания"],["limits","Ограничения"],["methods","Методы"],["process","Этапы"],["approach","Подход"],...(technology?[["technology","Технологии"]]:[]),["result","Результат"],["care","Рекомендации"],["faq","Вопросы"]];
 const nav='<nav class="ip-sticky-nav" aria-label="Навигация по странице" data-anchor-nav><div class="container-xxl">'+navItems.map(([href,label])=>'<a href="#'+href+'">'+label+'</a>').join("")+'</div></nav>';
 const aboutMarkup='<div class="ip-overview"><div class="ip-overview__main"><p class="ip-overview__lead">'+esc(x.focus)+'</p><div class="ip-diagnostic-summary"><p class="ip-eyebrow">Что выясняют до выбора</p>'+iconList(proseParts(x.assessment),'ip-diagnostic-points')+'</div></div>'+imageSlot("Визуальная модель услуги · "+name,"ip-overview__visual","landscape",visualTheme(name))+'</div>';
 const priceMarkup='<div class="ip-price-layout"><div class="ip-price-list"><div class="ip-price-list__head"><span>Позиция</span><span>Стоимость</span></div><div class="ip-price-list__row"><span>'+esc(name)+'</span><strong>от 999 ₽</strong></div><div class="ip-price-list__row"><span>Консультация и диагностика</span><strong>Уточняется</strong></div><div class="ip-price-list__row"><span>Подготовительные этапы и конструкции по плану</span><strong>По смете</strong></div></div><aside class="ip-price-aside">'+imageSlot('Составление плана лечения · '+name,'ip-price-aside__visual','landscape','material')+'</aside></div>';
 const doctor=doctorMarkup(d,name,id);
 const navSurface="";
 return '<main id="main" class="ip-service-page ip-service-page--'+layout+' ip-service-page--'+id+'">'+hero+nav
 +section("Об услуге","Задача и клинический контекст",aboutMarkup,"about",navSurface)
 +section("Стоимость","Из чего складывается смета",priceMarkup,"price","ip-section--surface2")
 +section("Клинические случаи","От запроса к плану",caseHtml,"cases","ip-section--surface")
 +section("Кто проводит лечение","Профильный специалист",doctor,"doctor")
 +section("Показания","С какими задачами обращаются",signalList(serviceSignals(id,ind,x),id),"indications","ip-section--surface2")
 +section("Ограничения","Что может повлиять на тактику",boundaryList(limits),"limits")
 +section("Виды и методы","Сравнение вариантов",methodOptions(id,methodItems,x),"methods","ip-section--surface","У каждого метода есть свои задачи и ограничения; выбор опирается на осмотр и диагностику.")
 +section("Как проходит лечение","Последовательность и контроль",stagesMarkup(steps,id),"process","ip-section--surface2")
 +section("Наш подход","Решение объясняется по шагам",approachMarkup(x.choice,"Визуал персонального плана · "+name),"approach")
 +(technology?section("Технологии и материалы","Инструменты под клиническую задачу",technology,"technology","ip-section--surface"):"")
 +section("Результат и сроки","Что оценивают после лечения",outcomeMarkup(d,x,name),"result","ip-section--surface2","Ожидаемый результат и сроки зависят от диагноза, подготовки тканей и согласованного плана.")
 +section("Рекомендации","Уход и наблюдение",careMarkup(x),"care")
 +section("Частые вопросы","Перед консультацией",qHtml,"faq","ip-section--surface2")
 +section("Связанные услуги","Продолжить знакомство",related,"related")
 +contactsMarkup()+'</main>';
}function directionMarkup(d){
 const services=d.services.map((s)=>{const x=detailFor(...s);return '<article class="ip-service-entry"><a class="ip-service-entry__link" href="/services/'+d.slug+'/'+s[0]+'/">'+imageSlot(s[1],'ip-service-entry__visual','landscape',visualTheme(s[1]))+'<div class="ip-service-entry__copy"><p class="ip-eyebrow">'+esc(d.name)+'</p><span class="ip-service-entry__title">'+esc(cleanHeading(s[1]))+' '+iconMarkup('arrow-up-right')+'</span><p>'+esc(shortCopy(x.focus))+'</p><span class="ip-service-entry__price">Стоимость от 999 ₽</span></div></a></article>';}).join('');
 const problemItems=d.problems.split(';').map((v,i)=>[v,d.services[i%d.services.length][2]]);
 const problems=signalList(problemItems,d.slug);
 const hero='<nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/" aria-label="На главную">'+iconMarkup("house")+'<span class="visually-hidden">Главная</span></a><span class="crumb-sep">/</span><a href="/services/">Услуги</a><span class="crumb-sep">/</span><span aria-current="page">'+esc(d.name)+'</span></nav><section class="ip-hero ip-direction-hero"><div class="container-xxl"><div class="row g-0 align-items-stretch"><div class="col-12 col-lg-7 ip-hero__copy"><p class="ip-eyebrow">Направление · Biosphere Dental</p><h1>'+editorialHeading(d.name)+'</h1><p class="ip-hero__lead">'+esc(d.lead)+'</p><div class="ip-actions"><a class="button button--primary" href="/contacts/#form">Обсудить задачу с врачом '+iconMarkup('arrow-up-right')+'</a></div><p class="ip-hero__note">Частный стоматологический кабинет · Москва</p></div><div class="col-12 col-lg-5">'+heroVisual('Образ направления · '+d.name,d.slug)+'</div></div></div></section>';
 const directionIntro='<div class="ip-direction-intro"><div class="ip-direction-intro__copy"><p class="ip-direction-intro__lead">'+esc(d.approach)+'</p><p>Маршрут начинается с конкретной жалобы и истории лечения. Врач объясняет, какие данные помогут поставить диагноз и почему один метод подходит лучше другого.</p><a class="ip-text-link" href="#services">Посмотреть услуги '+iconMarkup('arrow-down')+'</a></div>'+imageSlot('Анатомический визуал направления · '+d.name,'ip-direction-intro__visual','landscape',visualTheme(d.name))+'</div>';
 const priceIntro='<div class="ip-direction-price-layout"><div><div class="ip-price-intro"><p>Состав сметы зависит от диагностики, объёма подготовки, материалов и выбранного решения.</p></div><div class="ip-price-list"><div class="ip-price-list__head"><span>Услуга</span><span>Стоимость</span></div>'+d.services.map(s=>'<a class="ip-price-list__row" href="/services/'+d.slug+'/'+s[0]+'/" aria-label="Подробнее: '+esc(s[1])+'"><span>'+esc(s[1])+' '+iconMarkup('arrow-up-right')+'</span><strong>от 999 ₽</strong></a>').join('')+'</div></div>'+imageSlot('Визуал расчёта стоимости направления · '+d.name,'ip-direction-price__visual','portrait','material')+'</div>';
 const methodTitles=[...new Set(d.services.flatMap(s=>methodEntries(s[5].split(/;\s*/u),s[0],detailFor(...s)).map(x=>x.title)))].slice(0,6);
 const methods='<div class="ip-direction-methods"><div class="ip-direction-methods__list">'+methodTitles.map(title=>'<article>'+iconMarkup(methodIconForText(title))+'<h3>'+esc(title)+'</h3><p>'+esc(methodDescription(title,d.slug,{}))+'</p></article>').join('')+'</div>'+imageSlot('Схема методов и материалов направления','ip-direction-methods__visual','landscape',visualTheme(d.name+' диагностика'))+'</div>';
 const doctor='<div class="ip-direction-doctor-group">'+doctorMarkup(d,d.name)+'<div class="ip-direction-doctor-link"><a class="ip-text-link" href="/doctors/">Познакомиться с командой врачей '+iconMarkup('arrow-up-right')+'</a></div></div>';
 const cases='<div class="ip-direction-cases">'+d.services.slice(0,2).map(s=>{const x=detailFor(...s);return '<article><div class="ip-direction-case__visuals">'+imageSlot('Запрос пациента · '+s[1],'','landscape',visualTheme(s[1]))+'</div><p class="ip-eyebrow">'+esc(s[1])+'</p><h3>'+esc(cleanHeading(shortCopy(x.case)))+'</h3><p>'+esc(x.case)+'</p><a class="ip-text-link" href="/services/'+d.slug+'/'+s[0]+'/">О методе лечения '+iconMarkup('arrow-up-right')+'</a></article>';}).join('')+'</div>';
 const faq=[['С чего начать, если пока непонятно, какая услуга нужна?','Начать можно с описания жалоб и консультации. Врач уточнит историю, проведёт осмотр и объяснит, какие исследования нужны именно для этой задачи.'],['Можно ли узнать точную стоимость до диагностики?','Стоимость зависит от диагноза, объёма и выбранного плана. На консультации врач объяснит состав сметы и необходимые этапы.'],['Нужно ли выполнять все перечисленные исследования?','Нет. Состав обследования зависит от жалобы; каждое исследование должно отвечать на клинический вопрос.'],['Как выбирают последовательность лечения?','Учитывают срочность, активные заболевания, сохранность тканей, функцию и совместимость этапов. План обсуждают вместе с пациентом.']].map(([q,a])=>'<details><summary>'+esc(q)+iconMarkup('chevron-down')+'</summary><div class="ip-faq__answer"><p>'+esc(a)+'</p></div></details>').join('');
 const faqMarkup='<div class="ip-faq ip-faq--two-columns">'+faq+'</div>';
 const ctaServiceSlug=d.services[2]?.[0]||d.services[0]?.[0];
 return '<main id="main" class="ip-direction-page ip-direction-page--'+d.slug+'">'+hero
 +section('О направлении','Сначала — задача пациента',directionIntro,'about','ip-section--surface2','Подход зависит от причины обращения, состояния тканей и ожидаемого результата.')
 +section('Услуги направления','Выберите тему для знакомства','<div class="ip-service-entry-grid">'+services+'</div>','services','ip-section--surface')
 +section('Показания и жалобы','Что приводит на консультацию',problems,'problems','','Каждая жалоба требует контекста: когда появилась, что меняет её выраженность и как она влияет на повседневную жизнь.')
 +section('Стоимость','Позиции и состав сметы',priceIntro,'price','ip-section--surface2')
 +section('Подход к лечению','От диагностики к понятному плану',approachMarkup(d.approach+' Сначала врач уточняет жалобы и цель обращения. Затем сопоставляет возможные варианты, объясняет ограничения и согласует последовательность этапов.','Персональный план · '+d.name),'approach')
 +section('Методы и технологии','Способ выбирают под задачу',methods,'methods','ip-section--surface')
 +section('Врач направления','Личное сопровождение',doctor,'doctor','ip-section--surface2')
 +section('Клинические ситуации','Задачи, с которых начинается диагностика',cases,'cases','','Каждый план зависит от диагноза, состояния тканей и цели лечения; врач сначала определяет, какие данные нужны для выбора тактики.')
 +section('Частые вопросы','Перед первой консультацией',faqMarkup,'faq','ip-section--surface')
 +contactsMarkup()+'</main>';
}

export async function buildCatalog({base,root,markdownSources}){
 const renderFiles=await readdir(resolve(root,'public/images/renders')).catch(()=>[]);
 activeImageAssets={services:base.flatMap(d=>d.services.map(s=>({slug:s[0],name:s[1],direction:d.slug}))).sort((a,b)=>b.name.length-a.name.length),directions:base.map(d=>({slug:d.slug,name:d.name})).sort((a,b)=>b.name.length-a.name.length),files:new Set(renderFiles)};
 await normalizeIconAssets(root);
 const flat=base.flatMap(d=>d.services.map(s=>({d,s})));
 for(const d of base){const dirFile=resolve(root,'content/directions/'+d.slug+'.md');await mkdir(dirname(dirFile),{recursive:true});await writeFile(dirFile,directionMarkdown(d,markdownSources),'utf8');for(const s of d.services){const file=resolve(root,'content/services/'+d.slug+'/'+s[0]+'.md');await mkdir(dirname(file),{recursive:true});await writeFile(file,serviceMarkdown(d,s,markdownSources),'utf8');}}
 await mkdir(resolve(root,'research'),{recursive:true});await writeFile(resolve(root,'research/DENTAL_CONTENT_BENCHMARKS.md'),researchDoc,'utf8');
 const indexPath=resolve(root,'index.html');
 const old=await readFile(indexPath,'utf8');
 const curatedIndex=await curateContentIcons(old,root,'inline');
 const homeRepeats=await findRepeatedContentIcons(curatedIndex,root,'inline');
 if(homeRepeats.length)throw new Error('Repeated semantic icons on homepage: '+JSON.stringify(homeRepeats));
 let homeHtml=curatedIndex;
 const homeTitle=homeHtml.match(/<title>([\s\S]*?)<\/title>/iu)?.[1]||'Biosphere Dental';
 const homeDescription=homeHtml.match(/<meta\s+name=["']description["'][^>]*content=["']([^"']+)["']/iu)?.[1]||'Частный стоматологический кабинет Biosphere Dental в Москве.';
 const homeUrl='https://gevget.github.io/biosphere/';
 const homeImage='https://gevget.github.io/biosphere/public/images/renders/bd-home-hero-woman-2x3-v02.png';
 for(const [attribute,name,value] of [['property','og:type','website'],['property','og:site_name','Biosphere Dental'],['property','og:locale','ru_RU'],['property','og:title',homeTitle],['property','og:description',homeDescription],['property','og:url',homeUrl],['property','og:image',homeImage],['name','twitter:card','summary_large_image'],['name','twitter:title',homeTitle],['name','twitter:description',homeDescription],['name','twitter:image',homeImage]])homeHtml=upsertHeadMeta(homeHtml,attribute,name,value);
 const homeSchema={'@context':'https://schema.org','@graph':[{'@type':'Dentist','@id':homeUrl+'#organization','name':'Biosphere Dental','url':homeUrl,'telephone':'+78005553555','email':'info@biospheredental.ru','address':{'@type':'PostalAddress','streetAddress':'ул. Красносельская, 12','addressLocality':'Москва','addressCountry':'RU'},'areaServed':{'@type':'City','name':'Москва'}},{'@type':'WebSite','@id':homeUrl+'#website','url':homeUrl,'name':'Biosphere Dental','inLanguage':'ru-RU','publisher':{'@id':homeUrl+'#organization'}},{'@type':'WebPage','@id':homeUrl+'#home','url':homeUrl,'name':homeTitle,'description':homeDescription,'inLanguage':'ru-RU','isPartOf':{'@id':homeUrl+'#website'}}]};
 const homeJsonLd='<script type="application/ld+json">'+JSON.stringify(homeSchema)+'</script>';
 homeHtml=/<script type="application\/ld\+json">[\s\S]*?<\/script>/iu.test(homeHtml)?homeHtml.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/iu,homeJsonLd):homeHtml.replace('</head>',homeJsonLd+'\n  </head>');
 if(homeHtml!==old)await writeFile(indexPath,homeHtml,'utf8');
 const shell=homeHtml.replace(/<main id="main"[^>]*>[\s\S]*?<\/main>/,'@@MAIN@@');
const helpers={esc,cleanHeading,editorialHeading,section,iconMarkup,iconForText,imageSlot,heroVisual,visualTheme,iconList,signalList,stagesMarkup,shortCopy,copyPoints,contactsMarkup,messengerLinksMarkup,approachMarkup,serviceSignals,proseParts};
 const pages=[];
 for(const d of base){pages.push({path:'services/'+d.slug+'/index.html',main:directionMarkup(d),title:d.name,description:d.lead});for(const s of d.services)pages.push({path:'services/'+d.slug+'/'+s[0]+'/index.html',main:serviceMarkup(d,s),title:s[1],description:detailFor(...s).focus});}
 pages.push(...createSitePages({base,h:helpers}));
 for(const p of pages){
  const out=resolve(root,p.path);await mkdir(dirname(out),{recursive:true});
  let main=await curateContentIcons(p.main,root,'mask');
  const repeatedIcons=await findRepeatedContentIcons(main,root,'mask');
  if(repeatedIcons.length)throw new Error('Repeated semantic icons on '+p.path+': '+JSON.stringify(repeatedIcons));
  const pageTitle=String(p.title||'').replace(/\s*Biosphere Dental\b/giu,'').replace(/\s{2,}/gu,' ').replace(/\s*[—–-]\s*$/u,'').trim();
  const rawDescription=String(p.description||'').replace(/\s+/gu,' ').trim();
  const description=rawDescription.toLocaleLowerCase('ru-RU').startsWith(pageTitle.toLocaleLowerCase('ru-RU'))?rawDescription:`${pageTitle}. ${rawDescription}`;
  let html=shell.replace('@@MAIN@@',main).replace(/<title>[\s\S]*?<\/title>/,'<title>'+esc(pageTitle)+' — Biosphere Dental</title>').replace(/<meta\s+name=["']description["'][^>]*>/iu,'<meta name="description" content="'+esc(description)+'" />');
  html=html.replace('<a class="brand" href="#top"','<a class="brand" href="/"').replace('<a class="brand brand--footer" href="#top"','<a class="brand brand--footer" href="/"').replace('class="button button--small button--outline header-cta" href="#contact"','class="button button--small button--outline header-cta" href="/contacts/#form"');
  html=html.replace(/<body([^>]*)>/i,(_m,attrs)=>attrs.includes('class=')?'<body'+attrs.replace(/class="([^"]*)"/i,(_m2,cls)=>'class="'+(cls.includes('inner-page')?cls:cls+' inner-page')+'"')+'>':'<body class="inner-page"'+attrs+'>');
  html=html.replace(/(href|src)="(?![a-z][a-z0-9+.-]*:|\/|#)([^"]+)"/gi,'$1="/$2"');
  if(!html.includes('href="/inner-pages.css"'))html=html.replace('</head>','  <link rel="stylesheet" href="/inner-pages.css" />\n  </head>');
  if(!html.includes('href="/inner-page-patterns.css"'))html=html.replace('</head>','  <link rel="stylesheet" href="/inner-page-patterns.css" />\n  </head>');
  if(!html.includes('href="/inner-page-system.css"'))html=html.replace('</head>','  <link rel="stylesheet" href="/inner-page-system.css" />\n  </head>');
  html=html.replace('<link rel="stylesheet" href="/client-ready.css" />','').replace('</head>','  <link rel="stylesheet" href="/client-ready.css" />\n  </head>');
  if(!html.includes('src="/inner-pages.js"'))html=html.replace('</body>','  <script src="/inner-pages.js" defer></script>\n  </body>');
  const title=pageTitle.replaceAll('"','&quot;');
  const route=p.path.replace(/index\.html$/u,'');
  const canonicalUrl='https://gevget.github.io/biosphere/'+route;
  const articleSegments=route.split('/').filter(Boolean);
  const isArticle=articleSegments[0]==='journal'&&articleSegments.length===3;
  const articleImage=main.match(/\bsrc=["'](\/public\/images\/renders\/[^"']+\.(?:png|webp))["']/iu)?.[1]||'/public/images/renders/bd-journal-editorial-16x9-v01.png';
  const absoluteImage='https://gevget.github.io/biosphere'+articleImage;
  const basePage={'@type':'WebPage','@id':canonicalUrl+'#webpage',url:canonicalUrl,name:title,description,inLanguage:'ru-RU'};
  let schema;
  if(isArticle){
   const categorySlug=articleSegments[1],categoryNames={problems:'Проблемы и решения',children:'Лечение детей','bite-and-tmj':'Прикус и ВНЧС',prevention:'Профилактика и уход'};
   const journalUrl='https://gevget.github.io/biosphere/journal/';
   const categoryUrl='https://gevget.github.io/biosphere/journal/'+categorySlug+'/';
   const articleDate=main.match(/<time\s+datetime=["']([^"']+)["']/iu)?.[1]||'2026-12-03';
   const bread={'@type':'BreadcrumbList','@id':canonicalUrl+'#breadcrumb','itemListElement':[{'@type':'ListItem',position:1,name:'Главная',item:homeUrl},{'@type':'ListItem',position:2,name:'Журнал',item:journalUrl},{'@type':'ListItem',position:3,name:categoryNames[categorySlug]||'Статьи',item:categoryUrl},{'@type':'ListItem',position:4,name:title,item:canonicalUrl}]};
   const article={'@type':'Article','@id':canonicalUrl+'#article','mainEntityOfPage':{'@id':canonicalUrl+'#webpage'},headline:title,description,image:[absoluteImage],datePublished:articleDate,dateModified:articleDate,author:{'@type':'Organization','name':'Редакция Biosphere Dental'},publisher:{'@id':homeUrl+'#organization'},articleSection:categoryNames[categorySlug]||'Журнал',inLanguage:'ru-RU'};
   basePage.mainEntity={'@id':canonicalUrl+'#article'};basePage.breadcrumb={'@id':canonicalUrl+'#breadcrumb'};
   schema={'@context':'https://schema.org','@graph':[basePage,article,bread]};
  } else schema={'@context':'https://schema.org',...basePage};
  const jsonLd='<script type="application/ld+json">'+JSON.stringify(schema)+'</script>';
  html=/<script type="application\/ld\+json">[\s\S]*?<\/script>/iu.test(html)?html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/iu,jsonLd):html.replace('</head>',jsonLd+'\n  </head>');
  const articleType=isArticle?'article':'website';
 for(const [attribute,name,value] of [['property','og:type',articleType],['property','og:site_name','Biosphere Dental'],['property','og:locale','ru_RU'],['property','og:title',title+' — Biosphere Dental'],['property','og:description',description],['property','og:url',canonicalUrl],['property','og:image',absoluteImage],['name','twitter:card','summary_large_image'],['name','twitter:title',title+' — Biosphere Dental'],['name','twitter:description',description],['name','twitter:image',absoluteImage]])html=upsertHeadMeta(html,attribute,name,value);
  if(isArticle)html=upsertHeadMeta(html,'property','article:published_time',main.match(/<time\s+datetime=["']([^"']+)["']/iu)?.[1]||'2026-12-03');
  html=html.replace(/[ \t]+(?=\r?\n)/gu,'');
  await writeFile(out,html,'utf8');
 }
 console.log('Catalog generated: '+pages.length+' internal HTML pages (7 directions, '+flat.length+' services, '+(pages.length-flat.length-7)+' additional pages)');
}
