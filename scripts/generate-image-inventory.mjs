import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const renderDir = resolve(root, "public/images/renders");
const output = resolve(root, "3d/IMAGE_ASSET_INVENTORY.md");

async function htmlFiles(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if ([".git", "dist", "node_modules", ".playwright-mcp", "3d", "artifacts"].includes(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) found.push(...await htmlFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".html")) found.push(path);
  }
  return found;
}

function familyFor(name) {
  if (name.startsWith("bd-dir-")) return "Направление";
  if (name.startsWith("bd-svc-")) return "Услуга";
  if (name.startsWith("bd-cta-service-")) return "Сцена консультации / записи";
  if (name.startsWith("bd-case-")) return "Предметная иллюстрация клинической истории, не фото";
  if (name.startsWith("bd-journey-")) return "Этап пути пациента";
  if (name.startsWith("bd-journal-")) return "Журнал / статья";
  if (name.startsWith("bd-tech-")) return "Технология и оборудование";
  if (name.startsWith("bd-contact-")) return "Контакты и маршрут";
  if (name.startsWith("bd-home-")) return "Главная и кабинет";
  if (name.startsWith("bd-direction-")) return "Каталог направлений";
  return "Дополнительный визуал";
}

function ratio(w, h) {
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const factor = gcd(w, h);
  return `${w / factor}:${h / factor}`;
}

export async function generateImageInventory() {
  const pages = await htmlFiles(root);
  const usage = new Map();
  for (const page of pages) {
    const html = await readFile(page, "utf8");
    for (const match of html.matchAll(/\bsrc=["']([^"']*\/public\/images\/renders\/[^"']+\.png)(?:[?#][^"']*)?["']/giu)) {
      const file = decodeURIComponent(match[1].split("/").at(-1));
      if (!usage.has(file)) usage.set(file, new Set());
      usage.get(file).add(relative(root, page).split(sep).join("/"));
    }
  }

  const files = (await readdir(renderDir)).filter((name) => name.toLowerCase().endsWith(".png")).sort((a, b) => a.localeCompare(b, "en"));
  const records = [];
  for (const name of files) {
    const path = resolve(renderDir, name);
    const [bytes, fileStats] = await Promise.all([readFile(path), stat(path)]);
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const alpha = bytes[25] === 6 ? "RGBA, прозрачность" : bytes[25] === 2 ? "RGB, фон" : `PNG color type ${bytes[25]}`;
    const routes = [...(usage.get(name) || [])].map((route) => route === "index.html" ? "/" : `/${route.replace(/(?:^|\/)index\.html$/u, "")}`);
    records.push({ name, width, height, nativeRatio: ratio(width, height), alpha, bytes: fileStats.size, routes });
  }

  const used = records.filter((asset) => asset.routes.length).length;
  const mismatches = records.filter((asset) => {
    const match = asset.name.match(/-(\d+)x(\d+)-v\d+/u);
    if (!match) return false;
    const expected = Number(match[1]) / Number(match[2]);
    return Math.abs((asset.width / asset.height) / expected - 1) > 0.04;
  });
  const lines = [
    "# Реестр PNG-изображений Biosphere Dental",
    "",
    `Сформировано: ${new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date())}. Источник данных — PNG в \`public/images/renders/\` и ссылки на них в HTML сайта. Обновить командой \`npm run inventory:images\`.`,
    "",
    `Всего PNG: **${records.length}**; подключено к страницам: **${used}**; пока не используется: **${records.length - used}**; маршрутов проверено: **${pages.length}**. Реестр фиксирует исходные размеры, нативное соотношение сторон, альфа-канал и реальные ссылки на страницы.`,
    "",
    `Сверка суффиксов пропорций в имени с пиксельными размерами: ${mismatches.length} файлов с отклонением больше 4%.`,
    "",
    "| PNG | Назначение | Пиксели | Нативная пропорция | Фон | Вес | Где используется |",
    "|---|---|---:|---:|---|---:|---|",
  ];
  for (const asset of records) {
    const routes = asset.routes.length ? asset.routes.join(", ") : "Пока не используется";
    lines.push(`| \`${asset.name}\` | ${familyFor(asset.name)} | ${asset.width}×${asset.height} | ${asset.nativeRatio} | ${asset.alpha} | ${(asset.bytes / 1024 / 1024).toFixed(2)} MB | ${routes} |`);
  }
  lines.push("", "## Правила размещения", "", "- Нативное соотношение в этой таблице описывает файл. Соотношение UI-рамки описано в `IMAGE_ASSET_CATALOG.md`; CSS может менять рамку, но прозрачный объект не растягивается.", "- PNG с альфа-каналом используются поверх обеих тем; RGB-сцены с фоном применяются только в тех блоках, где предусмотрена подложка.", "- Визуалы врача, дипломы и клинические фотографии берутся только из материалов кабинета. Их пустые слоты отмечены отдельно и не заменяются сгенерированными людьми или документами.", "");
  await writeFile(output, lines.join("\n"), "utf8");
  return { renderPNGs: records.length, usedPNGs: used, unusedPNGs: records.length - used, ratioMismatches: mismatches.length, routes: pages.length, output: relative(root, output).split(sep).join("/") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await generateImageInventory(), null, 2));
}
