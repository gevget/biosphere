import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const CONTROL_ICONS = new Set([
  "arrow",
  "arrow-down",
  "arrow-up-right",
  "chevron-down",
  "chevron-left",
  "chevron-right",
  "house",
  "menu",
  "moon",
  "sun",
  "whatsapp",
  "telegram",
  "max",
]);

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

const ICON_RULES = [
  [/детск|реб[её]н|родител/iu, ["health-child-care", "baby", "heart-handshake", "mouth"]],
  [/гигиен|профилактик|чистк|налет|налёт|камн|уход/iu, ["health-dental-hygiene", "toothbrush", "mouth", "shield-check"]],
  [/имплант|абатмент|остеоинтеграц/iu, ["health-implant", "dental-tooth", "bone", "layers"]],
  [/диагност|исследован|обследован|снимок|сканирован/iu, ["health-diagnostics", "scan-search", "microscope", "scan-line"]],
  [/десн|полость рта|слизист|болезненност|жевательн.*мышц/iu, ["health-mouth", "mouth", "heart-pulse", "activity"]],
  [/стоматологическ.*направлен|стоматологическ.*профил|услуги стоматолог/u, ["health-odontology", "health-tooth", "dental-tooth", "mouth"]],
  [/зуб|эмал|моляр|резц|прикус/u, ["health-tooth", "dental-tooth", "bite", "mouth"]],
  [/цен|стоим|прайс|оплат|смет/iu, ["wallet", "file-text", "clipboard-check", "layers", "calendar-check"]],
  [/готовая улыбк|финальн.*результат|результат этап/iu, ["badge-check", "smile", "sparkles"]],
  [/композит|реставрац|пломб|локальн.*скол|поврежден.*участок/iu, ["hammer", "layers", "dental-tooth", "flask-conical", "shield-check"]],
  [/винир|коронк|накладк|протез|мост|ортопедическ|керамик/iu, ["crown", "flask-conical", "layers", "box", "ruler-dimension-line", "dental-tooth", "bite"]],
  [/альтернатив|вариант|сравнен|сопоставлен|выбор тактик/iu, ["align-horizontal-justify-center", "layers", "file-text", "heart-handshake", "ruler-dimension-line"]],
  [/оттен|цвет|пятн|дисколор/iu, ["palette", "paintbrush", "sparkles", "smile", "flask-conical"]],
  [/положение зуб|контакт при смыкан|прикус|окклюз|сплинт|внчс|сустав|челюст/iu, ["bite", "ruler-dimension-line", "bone", "braces", "activity", "mouth"]],
  [/эмал|десн|налет|налёт|гигиен|чистк|уход|профилактик|реминерализ/iu, ["brush-cleaning", "toothbrush", "shield-check", "heart-pulse", "mouth", "dental-tooth", "calendar-check"]],
  [/обсужден|разговор|согласован|личн.*сопров|личный разбор/iu, ["message-circle", "heart-handshake", "clipboard-check", "file-text", "calendar-check"]],
  [/осмотр|диагност|исследован|снимк|скан|измерен|тест/iu, ["scan-search", "scan-eye", "microscope", "scan-line", "ruler-dimension-line", "file-text", "cpu"]],
  [/моделирован|3d-модел|цифров.*модел|регистрац/iu, ["scan-line", "cpu", "layers", "ruler-dimension-line", "microscope"]],
  [/подготовк|изоляц|санац|очищен/iu, ["file-check", "brush-cleaning", "toothbrush", "layers", "clipboard-check", "shield-check"]],
  [/изготовлен|формирован|создан.*конструкц/iu, ["hammer", "box", "layers", "flask-conical", "crown"]],
  [/примерк|фиксац|герметик/iu, ["badge-check", "ruler-dimension-line", "bite", "crown", "file-check"]],
  [/проверка контакт|проверяют контакт|проверяют прикус|контроль.*смыкан/iu, ["ruler-dimension-line", "bite", "scan-search", "badge-check", "clock-3"]],
  [/ip-doctor|врач|специалист|осмотр|консультац|план лечения/iu, ["stethoscope", "graduation-cap", "badge-check", "heart-handshake", "file-text"]],
  [/ip-restriction|contraindicat|ограничен|противопоказ|риск|не допуска|не назначают|активн.*воспален/iu, ["shield-check", "heart-pulse", "file-text", "mouth", "activity", "calendar-check"]],
  [/ip-process|ip-stage|порядок лечения|этап|последователь|как проходит|фиксац|примерк|подготовк|восстановлен|контрол/iu, ["layers", "calendar-check", "clipboard-check", "scan-search", "ruler-dimension-line", "message-circle", "badge-check", "file-check", "clock-3", "box", "stethoscope", "heart-pulse"]],
  [/боль|кариес|пульп|воспален|чувствител|отек|отёк|кровоточ|скол|трещин|разрушен|жалоб|симптом|пародонт/iu, ["heart-pulse", "activity", "mouth", "dental-tooth", "shield-check", "bone"]],
  [/внчс|сустав|челюст|прикус|окклюз|сплинт|жевательн|движен/iu, ["bite", "bone", "ruler-dimension-line", "activity", "mouth", "braces"]],
  [/брекет|элайнер|ортодонт|перемещен.*зуб|выравнивани/iu, ["braces", "ruler-dimension-line", "bite", "layers", "dental-tooth"]],
  [/ребен|ребён|детск|молочн|адаптац|родител/iu, ["baby", "mouth", "heart-handshake", "toothbrush", "calendar-check"]],
  [/гигиен|чистк|налет|налёт|камн|уход|профилактик|реминерализ/iu, ["toothbrush", "mouth", "shield-check", "heart-pulse", "calendar-check", "dental-tooth"]],
  [/материал|композит|сплав|керамик|цемент|биоматериал/iu, ["flask-conical", "layers", "box", "hammer", "dental-tooth"]],
  [/скан|цифров|3d|моделир|изображен|снимк|рентген|диагност|исследован|оценк|провер/iu, ["scan-search", "microscope", "scan-line", "ruler-dimension-line", "file-text", "scan-face", "cpu", "layers"]],
  [/лиц|пропорц|анализ улыб|эстет|оттен|цвет|форма зуб|контур/iu, ["scan-face", "sparkles", "ruler-dimension-line", "smile", "dental-tooth", "flask-conical"]],
  [/образован|диплом|учеб|курс|повышени.*квалификац/iu, ["graduation-cap", "book-open", "file-text", "badge-check"]],
  [/сертификат|аккредитац|лицензи|квалификац|стаж|документ/iu, ["badge-check", "file-check", "graduation-cap", "clipboard-check"]],
  [/отзыв|мнение пациент|цитат|истори[яи] пациента|рассказ пациента/iu, ["message-square-quote", "message-circle", "heart-handshake", "book-open"]],
  [/запис|расписан|визит|прием|приём|контрольн.*осмотр|следующ.*встреч/iu, ["calendar-check", "clock-3", "stethoscope", "file-text"]],
  [/телефон|звонок|связаться/iu, ["phone", "message-circle", "calendar-check"]],
  [/почт|email|электронн/iu, ["mail", "file-text", "message-circle"]],
  [/адрес|маршрут|проезд|расположен|москва|кабинет|пространств|интерьер/iu, ["map-pin", "house", "layout-grid", "stethoscope"]],
  [/инструмент|микроскоп|увеличен|точност|детал|технолог|оборудован/iu, ["microscope", "ruler-dimension-line", "cpu", "scan-line", "flask-conical"]],
  [/врач|специалист|осмотр|консультац|план лечения|личн.*сопров|разговор|согласован|обсужден/iu, ["stethoscope", "heart-handshake", "message-circle", "clipboard-check", "file-text", "calendar-check"]],
  [/эстетик|функциональност|перспектив|результат|улыбк/iu, ["smile", "sparkles", "bite", "layers", "heart-pulse", "ruler-dimension-line"]],
  [/цена|стоим|прайс|оплат|смет/iu, ["wallet", "file-text", "clipboard-check", "layers", "calendar-check"]],
  [/статья|журнал|чтени|памятк|объяснен|информац|разбор|публикац/iu, ["book-open", "file-text", "message-square-quote", "microscope"]],
];

const FALLBACK_ICONS = [
  "dental-tooth", "mouth", "activity", "heart-pulse", "shield-check", "toothbrush", "braces", "bite", "bone",
  "crown", "hammer", "flask-conical", "box", "layers", "ruler-dimension-line", "scan-face", "scan-line", "scan-search",
  "microscope", "cpu", "clipboard-check", "file-check", "file-text", "book-open", "calendar-check", "clock-3", "stethoscope",
  "heart-handshake", "message-circle", "message-square-quote", "badge-check", "graduation-cap", "baby", "sparkles", "smile",
  "layout-grid", "align-horizontal-justify-center", "palette", "clipboard-list", "list-checks", "wallet", "shield-alert",
  "scan-eye", "hand-heart", "file-clock", "paintbrush", "circle-alert", "route", "brush-cleaning",
];

function parseAttributes(source) {
  const attributes = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gu;
  for (const match of source.matchAll(pattern)) attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  return attributes;
}

function parseHtml(html) {
  const root = { tag: "#document", attrs: {}, children: [], parent: null, start: 0, openEnd: 0, endStart: html.length, end: html.length, rawOpen: "" };
  const stack = [root];
  const tokenPattern = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-zA-Z][^>]*>|[^<]+/gu;
  for (const match of html.matchAll(tokenPattern)) {
    const raw = match[0];
    const start = match.index;
    if (raw.startsWith("<!--") || raw.startsWith("<!")) continue;
    const close = raw.match(/^<\s*\/\s*([\w:-]+)/u);
    if (close) {
      const tag = close[1].toLowerCase();
      for (let index = stack.length - 1; index > 0; index--) {
        if (stack[index].tag === tag) {
          stack[index].endStart = start;
          stack[index].end = start + raw.length;
          stack.length = index;
          break;
        }
      }
      continue;
    }
    if (raw.startsWith("<")) {
      const open = raw.match(/^<\s*([\w:-]+)([\s\S]*?)>$/u);
      if (!open) continue;
      const tag = open[1].toLowerCase();
      const node = {
        tag,
        attrs: parseAttributes(open[2]),
        children: [],
        parent: stack.at(-1),
        start,
        openEnd: start + raw.length,
        endStart: start + raw.length,
        end: start + raw.length,
        rawOpen: raw,
      };
      stack.at(-1).children.push(node);
      if (!VOID_TAGS.has(tag) && !/\/\s*>$/u.test(raw)) stack.push(node);
      continue;
    }
    stack.at(-1).children.push({ tag: "#text", text: raw, children: [], parent: stack.at(-1), start, openEnd: start, endStart: start, end: start + raw.length, rawOpen: "" });
  }
  return root;
}

function textContent(node) {
  if (node.tag === "#text") return node.text;
  return node.children.map(textContent).join(" ");
}

function iconName(node, kind) {
  if (kind === "mask") {
    const match = node.attrs.style?.match(/--ip-icon\s*:\s*url\((?:["']?)([^)'"\s]+)/u);
    const file = match?.[1]?.split("/").at(-1) || "";
    return file.replace(/\.svg$/u, "");
  }
  const iconClass = node.attrs.class?.split(/\s+/u).find((name) => name.startsWith("icon--"));
  return iconClass?.slice("icon--".length) || "";
}

function isIconNode(node, kind) {
  if (kind === "mask") return node.tag === "span" && /(?:^|\s)ip-icon(?:\s|$)/u.test(node.attrs.class || "") && Boolean(iconName(node, kind));
  return node.tag === "svg" && /(?:^|\s)icon(?:\s|$)/u.test(node.attrs.class || "") && Boolean(iconName(node, kind));
}

function iconContext(node) {
  let selected = null;
  for (let parent = node.parent; parent && parent.tag !== "#document"; parent = parent.parent) {
    const classes = parent.attrs?.class || "";
    const meaningfulClass = /(?:ip-(?:signal|restriction|process|icon-list|approach|technology|doctor|credential|review|clinical|outcome|case|price|article|faq)|hero-note|doctor-credentials|journey-step)/iu.test(classes);
    const meaningfulTag = ["li", "article", "blockquote", "button", "a"].includes(parent.tag);
    if (meaningfulTag || meaningfulClass) {
      selected = parent;
      break;
    }
    if (parent.tag === "span" && !/(?:^|\s)(?:ip-icon|icon)(?:\s|$)/u.test(classes) && textContent(parent).trim()) {
      selected = parent;
      break;
    }
  }
  selected ||= node.parent;
  const classes = [];
  for (let parent = selected; parent && parent.tag !== "#document"; parent = parent.parent) {
    if (parent.attrs?.class) classes.push(parent.attrs.class);
    if (classes.length >= 5) break;
  }
  return (classes.join(" ") + " " + textContent(selected)).replace(/\s+/gu, " ").trim().toLowerCase();
}

function candidatesFor(context) {
  if (/ip-hero__assurance-list/iu.test(context)) {
    if (/стоим|цен|смет/iu.test(context)) return ["wallet", "file-text", "clipboard-check", "layers", "calendar-check"];
    if (/диагност|результат обследован/iu.test(context)) return ["scan-search", "scan-eye", "microscope", "ruler-dimension-line", "file-text"];
    if (/разговор|врач|личн/iu.test(context)) return ["message-circle", "heart-handshake", "stethoscope", "clipboard-check"];
  }
  if (/ip-diagnostic-points/iu.test(context)) {
    if (/пожелан|жалоб|анамнез|консультац/iu.test(context)) return ["clipboard-list", "message-circle", "file-text", "scan-eye"];
    if (/кариес|десн|дёсен|воспален|прикус/iu.test(context)) return ["heart-pulse", "mouth", "bite", "shield-check"];
    if (/моделирован|форма|совпаден/iu.test(context)) return ["scan-line", "scan-eye", "ruler-dimension-line", "palette"];
  }
  if (/ip-process-list/iu.test(context)) {
    if (/подготовк|изоляц|санац|очищен/iu.test(context)) return ["file-check", "brush-cleaning", "toothbrush", "layers", "shield-check"];
    if (/изготовлен|формирован|моделирован/iu.test(context)) return ["hammer", "box", "layers", "flask-conical"];
    if (/проверка контакт|проверяют контакт|проверяют прикус|контроль.*смыкан/iu.test(context)) return ["ruler-dimension-line", "bite", "scan-search", "activity", "clock-3", "file-clock"];
    if (/примерк|фиксац|герметик/iu.test(context)) return ["badge-check", "ruler-dimension-line", "bite", "file-check"];
    if (/обсуждени|разговор|согласован формы|согласован следующ|согласование этап/iu.test(context)) return ["message-circle", "heart-handshake", "clipboard-list", "book-open"];
    if (/осмотр|диагност|исследован|снимк|скан/iu.test(context)) return ["scan-search", "microscope", "ruler-dimension-line", "file-text"];
    if (/контакт|смыкан|прикус/iu.test(context)) return ["ruler-dimension-line", "bite", "scan-search", "activity", "file-clock"];
    return ["layers", "calendar-check", "clipboard-check", "file-check", "clock-3", "box", "heart-pulse"];
  }
  if (/ip-method-option/iu.test(context)) {
    if (/альтернатив|вариант|сравнен|сопоставлен/iu.test(context)) return ["align-horizontal-justify-center", "layers", "file-text", "heart-handshake"];
    if (/композит|реставрац|пломб|скол/iu.test(context)) return ["hammer", "dental-tooth", "flask-conical", "layers"];
    if (/винир|коронк|накладк|протез|мост|керамик/iu.test(context)) return ["crown", "flask-conical", "layers", "box", "ruler-dimension-line"];
    if (/гигиен|уход|профилактик/iu.test(context)) return ["toothbrush", "shield-check", "mouth"];
    return ["layers", "align-horizontal-justify-center", "file-text", "flask-conical"];
  }
  if (/ip-restriction-list/iu.test(context)) {
    if (/кариес|воспален|воспалён|инфекц|сначала лечат/iu.test(context)) return ["heart-pulse", "activity", "mouth", "circle-alert", "shield-alert"];
    if (/бруксизм|прикус|перегруз|недостат|риск|огранич/iu.test(context)) return ["shield-alert", "bite", "circle-alert", "shield-check", "ruler-dimension-line", "file-text"];
    return ["shield-check", "shield-alert", "file-text", "circle-alert", "calendar-check"];
  }
  if (/ip-signal-list/iu.test(context)) {
    if (/оттен|цвет|пятн|дисколор/iu.test(context)) return ["palette", "paintbrush", "sparkles", "smile", "dental-tooth"];
    if (/скол|дефект|поврежден|повреждён|форма/iu.test(context)) return ["hammer", "dental-tooth", "layers", "ruler-dimension-line"];
    if (/положение|прикус|контакт|сустав|челюст/iu.test(context)) return ["bite", "ruler-dimension-line", "bone", "braces"];
    if (/десн|эмал|налет|налёт|гигиен|чувствител/iu.test(context)) return ["mouth", "heart-pulse", "toothbrush", "shield-check"];
    if (/боль|кариес|пульп|воспален|воспалён|отек|отёк/iu.test(context)) return ["heart-pulse", "activity", "mouth", "dental-tooth"];
    if (/ребен|ребён|молочн|детск/iu.test(context)) return ["baby", "dental-tooth", "mouth", "toothbrush"];
  }
  if (/ip-technology-points/iu.test(context)) {
    if (/оттен|цвет|форма|эстет/iu.test(context)) return ["palette", "paintbrush", "sparkles", "ruler-dimension-line", "smile", "flask-conical"];
    if (/прикус|положен|контакт|смыкан|нагруз/iu.test(context)) return ["bite", "ruler-dimension-line", "layers", "scan-search"];
    if (/скан|цифров|3d|моделир|изображен|данн/iu.test(context)) return ["scan-line", "cpu", "microscope", "ruler-dimension-line"];
    if (/материал|конструкц|керамик|композит/iu.test(context)) return ["flask-conical", "layers", "box", "crown"];
    if (/гигиен|уход|профилактик/iu.test(context)) return ["toothbrush", "shield-check", "calendar-check"];
  }
  if (/ip-care-points/iu.test(context)) {
    if (/боль|отек|отёк|температур|ухудшен|обратиться|срочн/iu.test(context)) return ["heart-pulse", "circle-alert", "phone", "activity"];
    if (/после фиксац|контакт|рекомендац/iu.test(context)) return ["list-checks", "file-check", "ruler-dimension-line", "bite", "calendar-check"];
    if (/гигиен|чистк|уход|щетк|налет|налёт/iu.test(context)) return ["brush-cleaning", "toothbrush", "mouth", "shield-check"];
    if (/срок|контрол|осмотр|наблюден|встреч/iu.test(context)) return ["file-clock", "calendar-check", "clock-3", "stethoscope"];
  }
  if (/ip-outcome-note/iu.test(context)) return ["file-clock", "clock-3", "calendar-check", "route", "layers"];
  if (/ip-doctor-points/iu.test(context)) {
    if (/жалоб|вопрос|сообщен/iu.test(context)) return ["message-square-quote", "message-circle", "file-text", "activity"];
    if (/вариант|объяснен|информац/iu.test(context)) return ["book-open", "align-horizontal-justify-center", "file-text"];
    if (/этап|контрол|согласован|план/iu.test(context)) return ["calendar-check", "clipboard-check", "layers", "clock-3"];
  }
  if (/journey-step-nav/iu.test(context)) {
    if (/анализ лиц/iu.test(context)) return ["scan-face", "ruler-dimension-line"];
    if (/анатомия челюст/iu.test(context)) return ["bone", "mouth"];
    if (/сустав|движен/iu.test(context)) return ["activity", "bite"];
    if (/прикус/iu.test(context)) return ["bite", "braces"];
    if (/сканирован/iu.test(context)) return ["scan-line", "scan-search"];
    if (/3d|моделирован/iu.test(context)) return ["box", "layers", "cpu"];
    if (/изготовлен/iu.test(context)) return ["hammer", "flask-conical"];
    if (/готовая улыбк/iu.test(context)) return ["badge-check", "smile", "sparkles"];
  }
  if (/doctor-credentials/iu.test(context)) {
    if (/личн.*сопров|персональн.*сопров|забот|поддерж/iu.test(context)) return ["hand-heart", "heart-handshake", "message-circle", "stethoscope"];
    if (/диагност|исследован/iu.test(context)) return ["scan-search", "scan-eye", "microscope", "ruler-dimension-line"];
    if (/планирован|цифров|моделир/iu.test(context)) return ["ruler-dimension-line", "scan-line", "cpu", "clipboard-list"];
    if (/объяснен|этап|контрол|внимание к детал/iu.test(context)) return ["list-checks", "badge-check", "book-open", "calendar-check"];
    if (/реставрац|реконструкц|эстет|улыб/iu.test(context)) return ["sparkles", "hammer", "layers", "smile"];
    if (/лечен|терапевт|стоматолог/iu.test(context)) return ["stethoscope", "heart-pulse", "dental-tooth", "activity"];
  }
  const match = ICON_RULES.find(([pattern]) => pattern.test(context));
  return match?.[1] || [];
}

function nextUniqueIcon(context, original, used, available) {
  const semanticCandidates = candidatesFor(context);
  const candidates = semanticCandidates.length ? [...semanticCandidates] : [original];
  if (!candidates.includes(original) && semanticCandidates.length) candidates.push(original);
  candidates.push(...FALLBACK_ICONS);
  return candidates.find((candidate) => available.has(candidate) && !used.has(candidate)) || "";
}

function replaceMaskTag(rawOpen, icon) {
  return rawOpen.replace(/--ip-icon\s*:\s*url\((?:["']?)(?:\/public\/icons\/)?[^)'"\s]+\.svg\)?/u, `--ip-icon:url(/public/icons/${icon}.svg)`);
}

async function replaceInlineSvg(node, icon, root) {
  const source = await readFile(resolve(root, "public/icons", `${icon}.svg`), "utf8");
  const open = source.match(/<svg\b([^>]*)>/u)?.[0];
  const sourceInner = source.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/u)?.[1];
  if (!open || sourceInner === undefined) return "";
  const sourceAttrs = parseAttributes(open.slice(4, -1));
  const attrs = { ...node.attrs };
  attrs.class = (attrs.class || "").replace(/\bicon--[\w-]+/u, `icon--${icon}`);
  attrs.xmlns = sourceAttrs.xmlns || "http://www.w3.org/2000/svg";
  attrs.width ||= "20";
  attrs.height ||= "20";
  attrs.viewBox = sourceAttrs.viewbox || "0 0 24 24";
  delete attrs.viewbox;
  attrs.fill = sourceAttrs.fill || "none";
  if (sourceAttrs.stroke) {
    attrs.stroke = sourceAttrs.stroke;
    attrs["stroke-width"] = "1";
    attrs["stroke-linecap"] = sourceAttrs["stroke-linecap"] || "round";
    attrs["stroke-linejoin"] = sourceAttrs["stroke-linejoin"] || "round";
  } else {
    delete attrs.stroke;
    delete attrs["stroke-width"];
    delete attrs["stroke-linecap"];
    delete attrs["stroke-linejoin"];
  }
  const attrHtml = Object.entries(attrs).map(([name, value]) => ` ${name}="${String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`).join("");
  return `<svg${attrHtml}>${sourceInner}</svg>`;
}

export async function curateContentIcons(html, root, kind = "mask") {
  const tree = parseHtml(html);
  const icons = [];
  const visit = (node) => {
    if (isIconNode(node, kind)) icons.push(node);
    for (const child of node.children) visit(child);
  };
  visit(tree);
  const available = new Set(await readdir(resolve(root, "public/icons")));
  const availableNames = new Set([...available].filter((name) => name.endsWith(".svg")).map((name) => name.slice(0, -4)));
  const used = new Set();
  const replacements = [];

  for (const node of icons) {
    const original = iconName(node, kind);
    if (CONTROL_ICONS.has(original)) continue;
    const context = iconContext(node);
    let selected = "";
    if (!used.has(original)) {
      const semanticCandidates = candidatesFor(context);
      selected = semanticCandidates.length
        ? semanticCandidates.find((candidate) => availableNames.has(candidate) && !used.has(candidate)) || nextUniqueIcon(context, original, used, availableNames)
        : original;
    } else {
      selected = nextUniqueIcon(context, original, used, availableNames);
    }

    if (selected) {
      used.add(selected);
      if (selected !== original) {
        const replacement = kind === "mask"
          ? replaceMaskTag(node.rawOpen, selected)
          : await replaceInlineSvg(node, selected, root);
        replacements.push({ start: node.start, end: kind === "mask" ? node.openEnd : node.end, value: replacement });
      }
    } else if (kind === "mask") {
      replacements.push({ start: node.start, end: node.end, value: "" });
    } else {
      replacements.push({ start: node.start, end: node.end, value: "" });
    }
  }

  let result = html;
  for (const replacement of replacements.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, replacement.start) + replacement.value + result.slice(replacement.end);
  }
  if (kind === "inline") result = result.replace(/\sviewbox=/gu, " viewBox=");
  return result;
}

export async function normalizeIconAssets(root) {
  const files = await readdir(resolve(root, "public/icons"));
  for (const file of files.filter((name) => name.endsWith(".svg"))) {
    const path = resolve(root, "public/icons", file);
    const source = await readFile(path, "utf8");
    const normalized = source
      .replace(/(\swidth=")\d+("\s*)/u, (_match, prefix, suffix) => `${prefix}20${suffix}`)
      .replace(/(\sheight=")\d+("\s*)/u, (_match, prefix, suffix) => `${prefix}20${suffix}`)
      .replace(/(\bstroke-width=")\d+("\s*)/gu, (_match, prefix, suffix) => `${prefix}1${suffix}`);
    if (normalized !== source) await writeFile(path, normalized, "utf8");
  }
}

export async function findRepeatedContentIcons(html, root, kind = "mask") {
  const tree = parseHtml(html);
  const counts = new Map();
  const visit = (node) => {
    if (isIconNode(node, kind)) {
      const name = iconName(node, kind);
      if (!CONTROL_ICONS.has(name)) counts.set(name, (counts.get(name) || 0) + 1);
    }
    for (const child of node.children) visit(child);
  };
  visit(tree);
  return [...counts].filter(([, count]) => count > 1).map(([name, count]) => ({ name, count }));
}

export function inspectContentIcons(html, kind = "mask") {
  const tree = parseHtml(html);
  const icons = [];
  const visit = (node) => {
    if (isIconNode(node, kind) && !CONTROL_ICONS.has(iconName(node, kind))) {
      const context = iconContext(node);
      icons.push({ name: iconName(node, kind), context, candidates: candidatesFor(context) });
    }
    for (const child of node.children) visit(child);
  };
  visit(tree);
  return icons;
}
