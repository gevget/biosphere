import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const arrow = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
const svgTooth = '<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M34 16c-13 3-19 13-16 28l8 36c2 8 8 10 13 3l11-17 11 17c5 7 11 5 13-3l8-36c3-15-3-25-16-28-7-2-11 2-16 2s-9-4-16-2Z" stroke="currentColor" stroke-width="1.2"/></svg>';

function breadcrumb(current, parent = null, parentUrl = "/services/aesthetic-dentistry/") {
  const trail = parent ? `<a href="/services/">Услуги</a><span class="crumb-sep">/</span><a href="${parentUrl}">${parent}</a>` : `<a href="/services/">Услуги</a>`;
  return `<nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/">Главная</a><span class="crumb-sep">/</span>${trail}<span class="crumb-sep">/</span><span aria-current="page">${current}</span></nav>`;
}

function section({ id, surface = "", eyebrow, title, lead = "", content }) {
  return `<section class="ip-section ${surface}"${id ? ` id="${id}"` : ""}><div class="container-xxl"><div class="ip-section-head"><div>${eyebrow ? `<p class="ip-eyebrow">${eyebrow}</p>` : ""}<h2 class="ip-title">${title}</h2></div>${lead ? `<p class="ip-section-head__aside">${lead}</p>` : ""}</div>${content}</div></section>`;
}

function grid(items, { cols = 4, cls = "" } = {}) {
  return `<div class="ip-grid ${cls}">${items.map((item, index) => `<article class="ip-cell ip-cell--span${cols} ip-reveal"${index ? ` data-delay="${Math.min(index, 3)}"` : ""}><span class="ip-cell__top">${item.label}</span><div>${item.visual ? `<div class="ip-service-media" aria-hidden="true"></div>` : ""}<h3>${item.title}</h3><p>${item.text}</p>${item.href ? `<a class="ip-cell__link" href="${item.href}"><span>${item.link || "Подробнее"}</span>${arrow}</a>` : ""}</div></article>`).join("")}</div>`;
}

function faq(items) {
  const columns = items.length === 6 ? [items.slice(0, 3), items.slice(3)] : [items];
  return `<div class="ip-faq${columns.length === 2 ? " ip-faq--two-columns" : ""}">${columns.map((group) => `<div class="ip-faq__column">${group.map(([question, answer]) => `<details><summary>${question}</summary><div class="ip-faq__answer"><p>${answer}</p></div></details>`).join("")}</div>`).join("")}</div>`;
}

function priceTable(rows, note) {
  return `<div class="ip-price-list"><div class="ip-price-list__head"><span>Услуга</span><span>Стоимость для макета</span></div>${rows.map(([name, price]) => `<div class="ip-price-list__row"><span>${name}</span><strong>${price} ₽</strong></div>`).join("")}</div><p class="ip-source-note mt-3">${note}</p>`;
}

function directionPriceCards() {
  const items = [["Виниры", "/services/aesthetic-dentistry/veneers/"], ["Эстетическая реставрация", "/services/aesthetic-dentistry/aesthetic-restoration/"], ["Отбеливание зубов", "/services/aesthetic-dentistry/teeth-whitening/"]];
  return `<div class="ip-price-cards">${items.map(([name, href], i) => `<a class="ip-price-card" href="${href}"><span class="ip-price-card__service">${name}</span><span class="ip-price-card__value">999 <small>₽</small></span><span class="ip-price-card__note">Условная цена · ${i + 1} услуга</span></a>`).join("")}</div><p class="ip-source-note mt-3">999 ₽ — временное значение для макета, не утверждённая цена кабинета.</p>`;
}

function casesBlock(copy) {
  return `<div class="ip-case-study"><div class="ip-case-study__visuals"><figure class="ip-case-study__frame"><div class="ip-case-placeholder__visual" aria-hidden="true"></div><figcaption>До лечения</figcaption></figure><figure class="ip-case-study__frame"><div class="ip-case-placeholder__visual" aria-hidden="true"></div><figcaption>После лечения</figcaption></figure></div><div class="ip-case-study__caption"><span class="ip-callout__tag">Клинический случай · изображение появится позже</span><p>${copy}</p><small>Фотографии и описание публикуются после проверки материалов и получения согласия пациента.</small></div></div>`;
}

function doctorBlock(copy) {
  return `<div class="ip-doctor-profile"><div class="ip-doctor-placeholder__portrait" aria-hidden="true"></div><div class="ip-doctor-profile__copy"><span class="ip-callout__tag">Врач направления</span><h3>Лечение обсуждается лично с врачом</h3><p>${copy}</p><p class="ip-source-note">Имя, квалификация и ссылка на профиль будут добавлены после подтверждения Biosphere Dental.</p><a class="button button--outline" href="/doctors/">Все врачи</a></div></div>`;
}

function contactMap() {
  return `<section class="ip-section ip-section--surface2"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Контакты</p><h2 class="ip-title">Как добраться<br /><em>до кабинета.</em></h2></div><p class="ip-section-head__aside">Данные ниже — временные. Точный адрес и положение отметки на карте нужно подтвердить перед публикацией.</p></div><div class="ip-contact-map"><div class="ip-contact-map__details"><p><span>Адрес</span>Москва, ул. Красносельская, 12</p><p><span>Телефон</span><a href="tel:88005553555">8 800 555-35-55</a></p><p><span>Почта</span><a href="mailto:info@biospheredental.ru">info@biospheredental.ru</a></p><a class="button button--outline" href="/contacts/">Контакты и маршрут</a></div><div class="ip-map-placeholder" role="img" aria-label="Плейсхолдер интерактивной карты"><span>Место для карты</span><small>Добавить проверенную точку кабинета</small></div></div></div></section>`;
}

function booking(title, description, withImage = false) {
  if (withImage) return `<section class="ip-cta ip-cta--image"><div class="container-xxl"><div class="ip-cta__image-layout"><div class="ip-cta__copy"><p class="ip-eyebrow">Запись на консультацию</p><h2>${title}</h2><p>${description}</p><a class="button button--primary" href="/#contact">Обсудить виниры с врачом ${arrow}</a></div><div class="ip-cta__visual" aria-hidden="true"><span>Изображение консультации</span></div></div><p class="ip-disclaimer">Информация носит общий характер и не заменяет консультацию врача. Показания, план, ограничения и стоимость определяются после осмотра.</p></div></section>`;
  return `<section class="ip-cta"><div class="container-xxl"><div class="ip-cta__inner"><div><p class="ip-eyebrow">Запись на консультацию</p><h2>${title}</h2><p>${description}</p></div><a class="button button--primary" href="/#contact">Начать с разговора ${arrow}</a></div><p class="ip-disclaimer">Информация носит общий характер и не заменяет консультацию врача. Показания, план, ограничения и стоимость определяются после осмотра.</p></div></section>`;
}

function icon(name) {
  return `<span class="ip-icon" style="--ip-icon:url('/public/icons/${name}.svg')" aria-hidden="true"></span>`;
}

function relatedCarousel(items, parent) {
  return `<div class="ip-related-carousel" data-carousel><div class="ip-related-carousel__head"><p>Направление и смежные услуги</p><div class="ip-related-carousel__controls"><button class="ip-slider-button" type="button" data-carousel-prev aria-label="Предыдущие услуги"><span class="ip-icon" style="--ip-icon:url('/public/icons/chevron-left.svg')" aria-hidden="true"></span></button><button class="ip-slider-button" type="button" data-carousel-next aria-label="Следующие услуги"><span class="ip-icon" style="--ip-icon:url('/public/icons/chevron-right.svg')" aria-hidden="true"></span></button></div></div><div class="ip-related-track" data-carousel-track>${items.map(([title,href])=>`<a class="ip-related-card" href="${href}"><span class="ip-related-card__media" aria-hidden="true"></span><span class="ip-related-card__type">${title === parent ? "Направление" : "Услуга"}</span><span class="ip-related-card__title">${title}</span></a>`).join("")}</div></div>`;
}

function methodIcon(name, index) {
  if (name === "Виниры") return ["crown", "scan-search", "align-horizontal-justify-center"][index];
  if (name === "Эстетическая реставрация зубов") return ["hammer", "scan-search", "sun"][index];
  return ["sun", "stethoscope", "activity"][index];
}

const direction = `<main id="main">
  ${breadcrumb("Эстетическая стоматология")}
  <section class="ip-hero"><div class="container-xxl"><div class="row g-0 align-items-stretch"><div class="col-12 col-lg-7 ip-hero__copy"><p class="ip-eyebrow">Эстетическая стоматология · Москва</p><h1>Эстетика улыбки начинается с <em>понимания.</em></h1><p class="ip-hero__lead">Виниры, реставрация и отбеливание — разные способы решать эстетические задачи. Сначала врач оценивает состояние зубов и дёсен, затем вместе с вами обсуждает возможные варианты.</p><div class="ip-actions"><a class="button button--primary" href="/#contact">Записаться на приём ${arrow}</a></div></div><div class="col-12 col-lg-5"><div class="ip-visual ip-visual--portrait" role="img" aria-label="Плейсхолдер визуала направления"><div class="ip-visual__core">${svgTooth}</div><div class="ip-visual__label"><span>Визуал направления</span><span>Плейсхолдер</span></div></div></div></div></div></section>
  ${section({ id: "direction-services", surface: "ip-section--surface", eyebrow: "Услуги направления", title: "Три способа работать\nс вашей задачей.", lead: "Подходящий вариант выбирают после осмотра. Для каждой услуги предусмотрено место под отдельное изображение.", content: grid([
    {label:"Изменение формы",title:"Виниры",text:"Накладки на видимую поверхность зубов. Врач оценивает показания, прикус и возможные альтернативы.",href:"/services/aesthetic-dentistry/veneers/",link:"Подробнее о винирах",visual:true},
    {label:"Локальное восстановление",title:"Эстетическая реставрация зубов",text:"Восстановление формы или отдельных участков зуба композитным материалом, если это подходит клинически.",href:"/services/aesthetic-dentistry/aesthetic-restoration/",link:"Подробнее о реставрации",visual:true},
    {label:"Изменение оттенка",title:"Отбеливание зубов",text:"Осветление естественных тканей зуба под контролем стоматолога после оценки здоровья зубов и дёсен.",href:"/services/aesthetic-dentistry/teeth-whitening/",link:"Подробнее об отбеливании",visual:true}
  ],{cols:4})})}
  ${section({id:"problems",eyebrow:"Какие проблемы решаем",title:"Сначала определяем\nсам запрос.",lead:"Эстетические изменения могут быть связаны с разными причинами. Формулировка задачи помогает врачу выбрать, что оценивать и обсуждать.",content:`<div class="ip-question-list"><article><span>Оттенок</span><h3>Зубы кажутся темнее</h3><p>Причина изменения цвета и состояние реставраций оцениваются до обсуждения отбеливания или других решений.</p></article><article><span>Форма</span><h3>Сколы и особенности контура</h3><p>Размер дефекта, состояние тканей и нагрузка влияют на выбор способа восстановления.</p></article><article><span>Общий вид</span><h3>Хочется изменить пропорции улыбки</h3><p>Врач оценивает не только отдельный зуб, но и прикус, соседние ткани и желаемый результат.</p></article></div>`})}
  ${section({id:"direction-cost",surface:"ip-section--surface2",eyebrow:"Стоимость услуг направления",title:"Стоимость по направлениям.",lead:"Короткий ориентир по каждой услуге. Цифры временные.",content:directionPriceCards()})}
  ${section({id:"direction-approach",eyebrow:"Подход к лечению",title:"План начинается\nс личного разговора.",content:`<div class="ip-split"><div class="ip-split__main ip-copy"><p>Врач уточняет, что именно вы хотите изменить, собирает необходимую информацию и оценивает состояние зубов и дёсен.</p><p>Затем объясняет возможные варианты, их ограничения и последовательность. Вы принимаете решение после обсуждения плана и стоимости.</p></div><div class="ip-split__aside ip-rule-list"><div class="ip-rule-item"><span class="ip-rule-item__mark">—</span><div><h3>Запрос</h3><p>Фиксируем, что важно именно вам.</p></div></div><div class="ip-rule-item"><span class="ip-rule-item__mark">—</span><div><h3>Оценка</h3><p>Врач проводит осмотр и определяет, какая информация нужна для плана.</p></div></div><div class="ip-rule-item"><span class="ip-rule-item__mark">—</span><div><h3>Обсуждение</h3><p>Сравниваем уместные варианты и согласуем дальнейшие действия.</p></div></div></div></div>`})}
  ${section({id:"methods-tech",surface:"ip-section--surface",eyebrow:"Методы и технологии",title:"Метод выбирается\nпо показаниям.",lead:"Конкретные методы и оборудование кабинета будут описаны после подтверждения фактического оснащения и протоколов.",content:`<div class="ip-method-tiles"><article><span>Оценка</span><h3>Осмотр и диагностика</h3><p>Объём обследования определяется врачом по запросу и клинической ситуации.</p></article><article><span>Планирование</span><h3>Сопоставление вариантов</h3><p>Перед выбором метода врач объясняет его назначение, ограничения и альтернативы.</p></article><article><span>Материалы</span><h3>Подбор под задачу</h3><p>Тип материала и его свойства уточняются в плане конкретной услуги.</p></article></div>`})}
  ${section({id:"direction-doctor",eyebrow:"Профильный врач",title:"Личное участие\nна каждом этапе.",content:doctorBlock("Врач, который ведёт ваш случай, будет представлен здесь с подтверждёнными сведениями о специализации и компетенциях.")})}
  ${section({id:"direction-cases",surface:"ip-section--surface2",eyebrow:"Кейсы пациентов с фото",title:"Примеры работ.",content:casesBlock("Здесь разместим клинические случаи по эстетической стоматологии после подтверждения материалов.")})}
  ${section({id:"direction-faq",eyebrow:"Часто задаваемые вопросы",title:"Перед консультацией.",content:faq([
    ["Как выбрать услугу?","Начните с консультации. Врач оценит состояние зубов и дёсен и объяснит, какие варианты можно рассмотреть."],
    ["Можно ли определить метод по фотографии?","Фотография помогает описать запрос, но не заменяет осмотр и диагностику."],
    ["Как узнать точную стоимость?","Суммы 999 ₽ сейчас используются только как заглушки. Фактическую стоимость нужно уточнить по утверждённому прайсу."]
  ])})}
  ${booking("Начать можно<br /><em>с разговора.</em>","Обсудите свой запрос с врачом и узнайте, какие варианты можно рассмотреть после осмотра.")}
  ${contactMap()}
</main>`;

const services = [
  {
    path: "services/aesthetic-dentistry/veneers/index.html",
    name: "Виниры",
    parent: "Эстетическая стоматология",
    url: "/services/aesthetic-dentistry/",
    title: "Виниры — форма и пропорции улыбки.",
    description: "Винир — накладка на видимую поверхность зуба. Врач оценивает состояние зубов, дёсен, прикус и возможные альтернативы до выбора метода.",
    about: "Виниры рассматривают для изменения формы или оттенка видимой поверхности зубов. Конкретный вариант и объём подготовки определяются после осмотра и обсуждения ожиданий.",
    outcome: "Возможный результат зависит от исходного состояния зубов, конструкции и согласованного плана. Универсальный оттенок или одинаковый результат для всех не обещается.",
    costs: [["Консультация по винирам",999],["Винир",999]],
    indication: "Врач может обсуждать виниры при запросе на изменение формы или оттенка видимых поверхностей, если состояние зубов и прикус позволяют рассматривать этот вариант.",
    limits: "Кариес, заболевания дёсен, значительная нагрузка, бруксизм и другие особенности требуют отдельной оценки. Необходимость и объём подготовки зуба обсуждаются до лечения.",
    methods: [["Вариант конструкции","Вид и материал конструкции определяются по состоянию зуба и планируемой задаче."],["Объём подготовки","Подготовка зависит от клинической ситуации; возможное удаление эмали необратимо."],["Альтернативы","Врач объяснит, можно ли решить задачу реставрацией или иным способом."]],
    steps: [["Осмотр и диагностика","Врач оценивает здоровье зубов и дёсен, прикус и особенности улыбки."],["Планирование","Обсуждаются ожидаемые изменения, конструкция, подготовка, риски и стоимость."],["Лечение","Этапы и их последовательность зависят от выбранного плана и конструкции."]],
    approach: "Решение принимается после разговора о задаче, осмотра и обсуждения альтернатив. Подготовка зубов и ожидаемый результат согласуются до начала лечения.",
    technology: "Материал, способ изготовления и применяемые диагностические методы указываются после подтверждения протокола кабинета. Здесь предусмотрено место для их описания.",
    timing: "Сроки зависят от выбранной конструкции и этапов лечения. Они определяются врачом после диагностики; заранее универсальный срок не указываем.",
    before: "До консультации можно записать вопросы и сообщить врачу о чувствительности, привычке сжимать зубы или ранее выполненном лечении. После установки следуйте индивидуальным рекомендациям врача.",
    case: "Кейс по винирам добавим после подтверждения клинических данных и согласия на публикацию.",
    doctor: "Здесь будет профиль специалиста, который ведёт лечение винирами, после подтверждения имени и компетенций.",
    limitItems: [["scan-search","Состояние зубов","Кариес и другие изменения оцениваются до выбора лечения."],["activity","Здоровье дёсен","Состояние тканей оценивается до планирования конструкции."],["bite","Нагрузка и прикус","Особенности смыкания и бруксизм требуют отдельной оценки."],["clipboard-check","Другие особенности","План учитывает медицинскую историю и состояние полости рта."]],
    faqs: [["Что такое виниры?","Это накладки на видимую поверхность зубов. Врач обсуждает их, если задача и состояние зубов позволяют рассматривать такой вариант."],["Нужно ли обтачивать зубы?","Объём подготовки зависит от выбранного решения. Если планируется удаление эмали, врач заранее объясняет последствия и альтернативы."],["Можно ли установить виниры при особенностях прикуса?","Это можно определить только после оценки прикуса и нагрузки врачом."],["Какие есть альтернативы винирам?","В зависимости от задачи врач может обсудить реставрацию или другой способ. Подходящий вариант определяют после осмотра."],["Сколько стоят виниры?","999 ₽ — временное значение для макета. Оно не является действующим прайсом."],["Как проходит лечение и сколько оно занимает?","Этапы и сроки зависят от выбранной конструкции и плана. Врач объясняет последовательность после диагностики."]],
    related: [["Эстетическая стоматология","/services/aesthetic-dentistry/"],["Эстетическая реставрация зубов","/services/aesthetic-dentistry/aesthetic-restoration/"],["Отбеливание зубов","/services/aesthetic-dentistry/teeth-whitening/"]]
  },
  {
    path: "services/aesthetic-dentistry/aesthetic-restoration/index.html",
    name: "Эстетическая реставрация зубов",
    parent: "Эстетическая стоматология",
    url: "/services/aesthetic-dentistry/",
    title: "Эстетическая реставрация зубов.",
    description: "Реставрация композитным материалом может восстановить отдельные участки зуба. Подходящий способ врач выбирает после оценки дефекта и нагрузки.",
    about: "При прямой реставрации композитный материал моделируется непосредственно на зубе. Метод может применяться для восстановления формы или тканей, если подходит клинически.",
    outcome: "Форма и оттенок подбираются с учётом соседних зубов. На внешний вид и долговечность влияют исходный дефект, материал, нагрузка и уход.",
    costs: [["Консультация по реставрации",999],["Эстетическая реставрация зуба",999]],
    indication: "Реставрацию могут обсуждать при локальном сколе, дефекте формы или восстановлении тканей. Показания зависят от размера дефекта и состояния зуба.",
    limits: "При большом объёме разрушения, активном заболевании или высокой нагрузке прямой композит может быть неуместен. Необходимость сначала устранить причину повреждения определяет врач.",
    methods: [["Прямой метод","Композит формируется на зубе; врач подбирает материал и моделирует поверхность."],["Другие способы восстановления","При более крупном дефекте могут обсуждаться альтернативные конструкции с учётом оставшихся тканей."],["Подбор цвета","Оттенок оценивается относительно соседних зубов и условий осмотра."]],
    steps: [["Оценка дефекта","Врач осматривает зуб, окружающие ткани и контакты при смыкании."],["Восстановление","Материал наносят и формируют в соответствии с задачей и выбранной техникой."],["Проверка","Проверяются форма и контакты; рекомендации по уходу даются индивидуально."]],
    approach: "Врач оценивает не только внешний вид дефекта, но и возможную причину его появления. Если на зуб действует повышенная нагрузка, её также учитывают при составлении плана.",
    technology: "Композит и способ работы с ним будут уточнены после подтверждения применяемых материалов и протокола кабинета. В материалах ADA прямые композиты описаны как материалы для реставраций, в том числе передних зубов.",
    timing: "Число посещений и время работы зависят от размера дефекта и клинического плана. Срок службы и необходимость обслуживания индивидуальны.",
    before: "До процедуры сообщите врачу о боли, чувствительности и предыдущих реставрациях. После работы соблюдайте рекомендации врача и приходите на контроль, если он назначен.",
    case: "Кейс реставрации добавим после проверки фотографий, описания исходной задачи и согласия пациента.",
    doctor: "Здесь будет профиль врача, выполняющего реставрацию, с подтверждённой специализацией и ссылкой на страницу.",
    faqs: [["Будет ли реставрация незаметна?","Врач подбирает оттенок и моделирует форму, но точное совпадение зависит от исходных условий и материала."],["Может ли композит изменить цвет?","Композит может со временем менять оттенок и блеск; врач объяснит уход и возможное обслуживание."],["Нужно ли восстанавливать каждый скол?","Не всегда. Решение зависит от размера дефекта, симптомов и состояния зуба."],["Сколько стоит реставрация?","999 ₽ — временная заглушка, не действующая цена лечения."]],
    related: [["Эстетическая стоматология","/services/aesthetic-dentistry/"],["Виниры","/services/aesthetic-dentistry/veneers/"],["Отбеливание зубов","/services/aesthetic-dentistry/teeth-whitening/"]]
  },
  {
    path: "services/aesthetic-dentistry/teeth-whitening/index.html",
    name: "Отбеливание зубов",
    parent: "Эстетическая стоматология",
    url: "/services/aesthetic-dentistry/",
    title: "Отбеливание зубов.",
    description: "Профессиональное отбеливание изменяет оттенок естественных тканей зуба. До процедуры врач оценивает состояние зубов и дёсен, чувствительность и реставрации.",
    about: "Отбеливание воздействует на естественные ткани зуба и не меняет цвет пломб, коронок и виниров. Возможный эффект зависит от исходного оттенка и причины его изменения.",
    outcome: "Степень изменения оттенка индивидуальна. Нельзя заранее гарантировать конкретный тон; существующие реставрации могут отличаться по цвету после процедуры.",
    costs: [["Консультация по отбеливанию",999],["Профессиональное отбеливание",999]],
    indication: "Процедуру могут обсуждать при желании изменить оттенок естественных зубов после оценки причины потемнения и здоровья полости рта.",
    limits: "Кариес, заболевания дёсен, выраженная чувствительность и другие особенности необходимо обсудить до процедуры. Отбеливание не осветляет реставрации; применимость процедуры определяет врач.",
    methods: [["Формат процедуры","Метод, состав и режим применения определяет специалист после осмотра."],["Контроль и защита","Перед процедурой обсуждаются защита мягких тканей и возможные ощущения."],["Реставрации","Пломбы, коронки и виниры сохраняют свой исходный оттенок."]],
    steps: [["Осмотр","Врач проверяет состояние зубов и дёсен и уточняет причину изменения оттенка."],["Обсуждение","Согласуются ожидания, подходящий формат и ограничения."],["Процедура и рекомендации","Состав, время воздействия и последующий уход задаются индивидуально."]],
    approach: "Отбеливание рассматривается после оценки здоровья зубов и дёсен. Врач заранее объясняет ожидаемый диапазон изменений, возможную чувствительность и влияние на реставрации.",
    technology: "Состав отбеливающего средства и конкретный протокол кабинета будут указаны после подтверждения. Не заявляем наличие конкретного оборудования или формата до проверки.",
    timing: "Длительность и возможная повторяемость зависят от выбранного протокола и реакции зубов. Эффект может меняться со временем; точный прогноз индивидуален.",
    before: "До отбеливания сообщите врачу о чувствительности и существующих реставрациях. После процедуры следуйте рекомендациям специалиста; при беспокоящих ощущениях обратитесь к нему.",
    case: "Фотоотчёт об отбеливании добавим только после проверки условий съёмки, данных и согласия пациента.",
    doctor: "Здесь будет профиль специалиста, который проводит процедуру, после подтверждения данных кабинета.",
    faqs: [["Изменится ли цвет пломб и коронок?","Нет, отбеливание не меняет оттенок существующих реставраций."],["Возможна ли чувствительность?","У некоторых людей возникает временная чувствительность или раздражение дёсен. Обсудите симптомы с врачом."],["Можно ли использовать домашние средства?","Перед применением отбеливающих средств стоит проконсультироваться со стоматологом."],["Сколько стоит процедура?","999 ₽ — временное значение для макета, не утверждённая стоимость."]],
    related: [["Эстетическая стоматология","/services/aesthetic-dentistry/"],["Виниры","/services/aesthetic-dentistry/veneers/"],["Эстетическая реставрация зубов","/services/aesthetic-dentistry/aesthetic-restoration/"]]
  }
];

function renderDirection() { return direction; }

function renderService(page) {
  const crumbs = `<nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/">Главная</a><span class="crumb-sep">/</span><a href="/services/">Услуги</a><span class="crumb-sep">/</span><a href="${page.url}">${page.parent}</a><span class="crumb-sep">/</span><span aria-current="page">${page.name}</span></nav>`;
  const hero = `<section class="ip-hero"><div class="container-xxl"><div class="row g-0 align-items-stretch"><div class="col-12 col-lg-7 ip-hero__copy"><p class="ip-eyebrow">${page.parent}</p><h1>${page.title}</h1><p class="ip-hero__lead">${page.description}</p><div class="ip-actions"><a class="button button--primary" href="/#contact">Записаться на приём ${arrow}</a><span class="ip-price">Стоимость от <strong>999 ₽</strong></span></div></div><div class="col-12 col-lg-5"><div class="ip-visual" role="img" aria-label="Плейсхолдер изображения услуги"><div class="ip-visual__core">${svgTooth}</div><div class="ip-visual__label"><span>Визуал услуги</span><span>Плейсхолдер</span></div></div></div></div></div></section>`;
  const anchors = `<nav class="ip-sticky-nav" aria-label="На этой странице"><div class="container-xxl"><a href="#about">Об услуге</a><a href="#cost">Стоимость</a><a href="#cases">Кейсы</a><a href="#doctor">Врач</a><a href="#indications">Показания</a><a href="#limits">Ограничения</a><a href="#methods">Методы</a><a href="#procedure">Как проходит</a><a href="#approach">Подход</a><a href="#technology">Материалы</a><a href="#result">Результат</a><a href="#recommendations">Рекомендации</a><a href="#faq">FAQ</a></div></nav>`;
  return `<main id="main">${crumbs}${hero}${anchors}
    ${section({id:"about",eyebrow:"Об услуге",title:"Что важно знать.",content:`<div class="ip-overview"><div class="ip-overview__main"><p>${page.about}</p></div><aside class="ip-overview__outcome"><span>Ожидаемый результат</span><p>${page.outcome}</p></aside></div>`})}
    ${section({id:"cost",surface:"ip-section--surface",eyebrow:"Стоимость",title:"Состав и расчёт.",lead:"999 ₽ — временная цена для макета, не утверждённый прайс кабинета.",content:priceTable(page.costs,"Итоговая стоимость зависит от объёма лечения и подтверждённого состава услуги. Значения заменить реальными данными или скрыть перед публикацией.")})}
    ${section({id:"cases",surface:"ip-section--surface2",eyebrow:"Клинические случаи до/после",title:"Примеры лечения.",content:casesBlock(page.case)})}
    ${section({id:"doctor",eyebrow:"Кто проводит лечение",title:"Профильный специалист.",content:doctorBlock(page.doctor)})}
    ${section({id:"indications",surface:"ip-section--surface",eyebrow:"Показания",title:"Когда услугу рассматривают.",content:`<div class="ip-suitability"><p>${page.indication}</p><div class="ip-suitability__visual" aria-hidden="true"><span>Изображение к показаниям</span></div></div>`})}
    ${section({id:"limits",eyebrow:"Противопоказания и ограничения",title:"Что нужно оценить.",content:page.limitItems?`<div class="ip-clinical-items">${page.limitItems.map(([iconName,title,text])=>`<article>${icon(iconName)}<h3>${title}</h3><p>${text}</p></article>`).join("")}</div><p class="ip-source-note mt-3">Перечень показаний и ограничений требует медицинской проверки специалистом кабинета.</p>`:`<aside class="ip-clinical-note"><span>До принятия решения</span><p>${page.limits}</p><small>Показания и ограничения уточняются врачом после оценки ситуации.</small></aside>`})}
    ${section({id:"methods",surface:"ip-section--surface2",eyebrow:"Виды и методы",title:"Варианты определяются\nпо ситуации.",content:`<div class="ip-method-cards">${page.methods.map(([title,text],i)=>`<article class="ip-method-card"><div class="ip-method-card__media">${icon(methodIcon(page.name,i)||"sparkles")}</div><h3>${title}</h3><p>${text}</p></article>`).join("")}</div>`})}
    ${section({id:"procedure",eyebrow:"Как проходит процедура / лечение",title:"Этапы лечения.",content:`<div class="ip-steps">${page.steps.map(([title,text],i)=>`<article class="ip-step ip-reveal"${i?` data-delay="${i}"`:""}><span class="ip-step__index">Этап ${i+1}</span><h3>${title}</h3><p>${text}</p></article>`).join("")}</div>`})}
    ${section({id:"approach",surface:"ip-section--surface",eyebrow:"Наш подход к услуге",title:"Решение обсуждается\nс врачом.",content:`<div class="ip-approach-media"><div><p>${page.approach}</p><span>Без решения до осмотра и разговора</span></div><div class="ip-approach-media__visual" aria-hidden="true"><span>Врач и пациент</span></div></div>`})}
    ${section({id:"technology",eyebrow:"Технологии и материалы",title:"Только подтверждённые\nметоды кабинета.",content:`<div class="ip-technology"><div class="ip-technology__visual" aria-hidden="true"><span>Место для изображения</span><small>Материал / технология</small></div><p>${page.technology}</p></div>`})}
    ${section({id:"result",surface:"ip-section--surface2",eyebrow:"Результат и сроки",title:"Индивидуальный прогноз.",content:`<div class="ip-result-note"><p>${page.timing}</p><span>Сроки уточняются после диагностики</span></div>`})}
    <section class="ip-section" id="recommendations"><div class="container-xxl"><div class="ip-recommendation-layout"><div class="ip-recommendation-layout__visual" aria-hidden="true"><span>Иллюстрация к рекомендациям</span></div><div><p class="ip-eyebrow">Рекомендации до и после лечения</p><h2 class="ip-title">Подготовка и уход.</h2><p class="ip-recommendation-layout__copy">${page.before}</p></div></div></div></section>
    ${section({id:"faq",surface:"ip-section--surface",eyebrow:"Часто задаваемые вопросы",title:"Вопросы об услуге.",content:faq(page.faqs)})}
    ${section({id:"related",eyebrow:"Связанные услуги и направления",title:"Продолжить знакомство.",content:relatedCarousel(page.related,page.parent)})}
    ${booking(page.name === "Виниры" ? "Начать с<br /><em>разговора.</em>" : `Обсудить ${page.name.toLowerCase()}<br /><em>с врачом.</em>`,"План, показания и стоимость обсуждаются после оценки конкретной ситуации.",page.name === "Виниры")}
    ${contactMap()}
  </main>`;
}

const updates = [
  ["services/aesthetic-dentistry/index.html", renderDirection()],
  ...services.map((page) => [page.path, renderService(page)])
];

for (const [file, main] of updates) {
  const path = resolve(root, file);
  const html = await readFile(path, "utf8");
  const updated = html.replace(/<main id="main">[\s\S]*?<\/main>/, main);
  if (!html.includes('<main id="main">')) throw new Error(`Could not find <main id="main"> in ${file}`);
  if (updated === html) {
    console.log(`Already current: ${file}`);
    continue;
  }
  await writeFile(path, updated, "utf8");
  console.log(`Updated ${file}`);
}
