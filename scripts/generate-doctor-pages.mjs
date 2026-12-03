import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const data = JSON.parse(await fs.readFile(path.join(root, 'doctors/research/profiles.json'), 'utf8'));
const shell = await fs.readFile(path.join(root, 'doctors/therapist/index.html'), 'utf8');
const directoryTemplate = await fs.readFile(path.join(root, 'scripts/templates/doctors-index-shell.html'), 'utf8');
const doctors = data.doctors;
const byId = Object.fromEntries(doctors.map((d) => [d.id, d]));
const serviceTitles = new Map();
const serviceImages = new Map();
for (const d of doctors) for (const service of d.service_links) {
  if (serviceTitles.has(service.path)) continue;
  const file = path.join(root, service.path.replace(/^\//, ''), 'index.html');
  try {
    const page = await fs.readFile(file, 'utf8');
    const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
    const h1 = main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const image = main.match(/<img[^>]+src="([^"]+)"/)?.[1];
    if (h1) serviceTitles.set(service.path, h1);
    if (image) serviceImages.set(service.path, image);
  } catch {}
}
const credentialLabels = {
  'ekaterina-romanova': ['Диплом специалиста по стоматологии, 2014', 'Сертификат специалиста по детской стоматологии, 2020'],
  'gleb-bisyaev': [
    'Авторский курс по винирам и Digital Smile Design, 2020', 'Цифровые протоколы в стоматологии, SDiMatriX, 2021',
    'Диплом врача-стоматолога, 2010', 'Приложение к диплому, 2010',
    'Повышение квалификации по диагностике и лечению кариеса и пульпита, 2017',
    'Стоматология общей практики, повышение квалификации, 2016',
    'Сертификат по ортопедической стоматологии, 2018', 'Повышение квалификации по неврологии, 2015',
    'Повышение квалификации по ортопедической стоматологии, 2018',
    'Сертификат по стоматологии, 2011', 'Сертификат по стоматологии, 2011', 'Сертификат специалиста'
  ]
};
const credentialUrls = new Map();
for (const d of doctors) {
  const urls = [];
  for (let i = 0; i < (d.credentials || []).length; i++) {
    const source = path.join(root, 'doctors/research', d.credentials[i]);
    const ext = path.extname(source).toLowerCase();
    const filename = `credential-${String(i + 1).padStart(2, '0')}${ext}`;
    const rel = `/public/images/doctors/${d.id}/${filename}`;
    const destination = path.join(root, rel.replace(/^\//, ''));
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.copyFile(source, destination);
    urls.push(rel);
  }
  credentialUrls.set(d.id, urls);
}
const routes = {
  'ekaterina-romanova': '/doctors/therapist/',
  'gleb-bisyaev': '/doctors/orthopedist/',
  'osman-osmanly': '/doctors/gnathologist/',
};
const portraitUrls = {
  'ekaterina-romanova': '/public/images/doctors/ekaterina-romanova/portrait-final.png',
  'gleb-bisyaev': '/public/images/doctors/gleb-bisyaev/portrait-final.png',
  'osman-osmanly': '/public/images/doctors/osman-osmanly/portrait-final.png',
};
const e = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const a = (url, label) => `<a href="${e(url)}">${e(label)}</a>`;
const commonContact = shell.match(/<section class="contact section-pad ip-shared-contact"[\s\S]*?<\/section>/)?.[0] ?? '';
const footer = shell.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] ?? '';
const scripts = shell.match(/<script src="\/app\.js"[\s\S]*?<\/body>/)?.[0] ?? '<script src="/app.js" defer></script><script src="/inner-pages.js" defer></script></body>';
function seo(html, title, description, route) {
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${e(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${e(description)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${e(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${e(description)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="https://gevget.github.io/biosphere${route}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${e(title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${e(description)}" />`);
  const schema = { '@context':'https://schema.org', '@type':'WebPage', '@id':`https://gevget.github.io/biosphere${route}#webpage`, url:`https://gevget.github.io/biosphere${route}`, name:title.replace(' — Biosphere Dental',''), description, inLanguage:'ru-RU' };
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(schema)}</script>`);
}

function timeline(items) {
  return `<ol class="ip-doctor-timeline">${items.map((x) => `<li><time>${e(x.year)}</time><div><h3>${e(x.item)}</h3><p>${e(({basic:'Основное образование',internship:'Интернатура',retraining:'Профессиональная переподготовка',residency:'Ординатура',continuing_education:'Повышение квалификации'})[x.type] || 'Образование и подготовка')}</p></div></li>`).join('')}</ol>`;
}
function renderProfile(d) {
  const c = d.site_content, fullName = d.name, shortName = fullName.replace(/^Романова |^Бисяев |^Османлы /, '');
  const portraitUrl = portraitUrls[d.id] || '';
  const portraitWidth = d.id === 'osman-osmanly' ? 1156 : 1157;
  const portraitHeight = d.id === 'ekaterina-romanova' ? 1312 : 1360;
  const profilePortrait = portraitUrl ? `<figure class="ip-profile-intro__visual doctor-profile-portrait"><img class="doctor-portrait-image" src="${portraitUrl}" alt="${e(fullName)} в белом халате" width="${portraitWidth}" height="${portraitHeight}" loading="eager" decoding="async" /></figure>` : '';
  const services = d.service_links.map((x) => {
    const slug = x.path.split('/').filter(Boolean).at(-1).replaceAll('-', ' ');
    const title = serviceTitles.get(x.path) || slug.replace(/\b\p{L}/gu, (z) => z.toUpperCase());
    const image = serviceImages.get(x.path);
    const visual = image ? `<figure class="ip-image-slot ip-image-slot--filled ip-image-slot--landscape ip-image-slot--clinical ip-site-card__visual"><img class="ip-image-slot__asset" src="${e(image)}" alt="" loading="lazy" decoding="async" width="1200" height="800" /></figure>` : '';
    return `<article class="ip-site-card"><a href="${e(x.path)}">${visual}<div class="ip-site-card__body"><p class="ip-eyebrow">Услуга</p><h3>${e(title)}</h3><span class="ip-text-link">Подробнее <span class="ip-icon" style="--ip-icon:url(/public/icons/arrow-up-right.svg)" aria-hidden="true"></span></span></div></a></article>`;
  }).join('');
  const reviews = (c.review_summaries || []).filter((r) => r.quote).map((r) => `<blockquote class="ip-review-slide"><p>«${e(r.quote)}»</p><cite><a href="${e(r.url)}" target="_blank" rel="noopener noreferrer">${e(`${r.source} · ${r.date}${r.rating ? ` · ${r.rating}` : ''}`)}</a></cite></blockquote>`).join('');
  const sources = [...new Set(d.experience?.sources || [])].map((url) => `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(new URL(url).hostname.replace(/^www\./, ''))}</a></li>`).join('');
  const courses = c.training_courses?.length ? `<section class="ip-section" id="courses"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Дополнительная подготовка</p><h2 class="ip-title">Курсы и профессиональные темы</h2></div></div><ul>${c.training_courses.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div></section>` : '';
  const docs = credentialUrls.get(d.id) || [];
  const documents = docs.length
    ? `<div class="ip-doctor-documents-grid">${docs.map((url, i) => { const label = credentialLabels[d.id]?.[i] || 'Документ об образовании'; return `<figure class="ip-doctor-document ip-doctor-document--scan"><button class="ip-doctor-document-open" type="button" data-credential-open data-src="${e(url)}" data-caption="${e(label)}" aria-label="Открыть документ: ${e(label)}"><img class="ip-doctor-document-image" src="${e(url)}" alt="${e(label)}" loading="lazy" decoding="async" /></button><figcaption>${e(label)}</figcaption></figure>`; }).join('')}</div>`
    : `<div class="doctor-document-list">${d.education.filter((x) => ['basic','residency'].includes(x.type)).map((x) => `<article class="doctor-document-item"><span class="ip-icon" style="--ip-icon:url(/public/icons/file-check.svg)" aria-hidden="true"></span><div><h3>${e(x.type === 'basic' ? 'Диплом специалиста' : 'Ординатура')}</h3><p>${e(x.item)} · ${e(x.year)}</p></div></article>`).join('')}</div>`;
  const career = (d.career_places || []).length ? `<section class="ip-section" id="career"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Профессиональный путь</p><h2 class="ip-title">Места работы</h2></div></div><ul>${d.career_places.map((x) => `<li><strong>${e(x.name)}</strong>${x.location ? ` — ${e(x.location)}` : ''}</li>`).join('')}</ul></div></section>` : '';
  const iconFor = (text) => /реб[её]н|детск|адаптац/i.test(text) ? 'baby.svg' : /гигиен/i.test(text) ? 'brush-cleaning.svg' : /отбел|эстет|реставрац/i.test(text) ? 'sparkles.svg' : /эндодонт|канал|терапевт|кариес/i.test(text) ? 'health-tooth.svg' : /диагност|скан|цифров/i.test(text) ? 'scan-line.svg' : /ВНЧС|окклюз|гнатолог|прикус/i.test(text) ? 'bite.svg' : /протез|корон|ортопед|имплант/i.test(text) ? 'crown.svg' : 'stethoscope.svg';
  const competency = d.competencies.map((x) => `<li><span class="ip-icon" style="--ip-icon:url(/public/icons/${iconFor(x)})" aria-hidden="true"></span><span>${e(x)}</span></li>`).join('');
  const body = `<main id="main" class="ip-site-page ip-doctor-profile-page"><nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/">Главная</a><span class="crumb-sep">/</span><a href="/doctors/">Врачи</a><span class="crumb-sep">/</span><span aria-current="page">${e(shortName)}</span></nav><section class="ip-hero ip-site-hero"><div class="container-xxl"><div class="row g-0 align-items-stretch"><div class="col-12 ip-hero__copy"><p class="ip-eyebrow">${e(d.roles.join(' · '))} · ${e(c.experience_label)}</p><h1>${e(fullName)}</h1><p class="ip-hero__lead">${e(c.intro_title)}</p><div class="ip-actions"><a class="button button--primary" href="/contacts/#form">Обсудить приём</a></div></div></div></div></section><section class="ip-section ip-section--surface2" id="about"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">О специалисте</p><h2 class="ip-title">${e(c.intro_title)}</h2></div></div><div class="ip-profile-intro"><div><p class="ip-eyebrow">${e(d.roles.join(' · '))}</p><h3>${e(fullName)}</h3><p class="ip-profile-experience">${e(c.experience_label)}</p>${(c.intro || []).map((p) => `<p>${e(p)}</p>`).join('')}</div>${profilePortrait}</div></div></section><section class="ip-section" id="competencies"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Компетенции</p><h2 class="ip-title">Профессиональные направления</h2></div></div><ul class="ip-profile-competence">${competency}</ul></div></section><section class="ip-section ip-section--surface" id="education"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Путь специалиста</p><h2 class="ip-title">Образование</h2></div></div>${timeline(d.education)}</div></section>${career}${courses}<section class="ip-section" id="documents"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Документы</p><h2 class="ip-title">Дипломы и сертификаты</h2></div></div>${documents}</div></section><section class="ip-section ip-section--surface" id="services"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Услуги</p><h2 class="ip-title">Направления, связанные с профилем</h2></div></div><div class="ip-site-card-grid ip-site-card-grid--services">${services}</div></div></section><section class="ip-section ip-section--surface2" id="reviews"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Внешние отзывы</p><h2 class="ip-title">Отзывы на профильных площадках</h2></div></div><div class="ip-review-carousel"><div class="ip-review-track">${reviews || '<p>Отзывы</p>'}</div></div></div></section><dialog class="ip-credential-dialog" data-credential-modal aria-label="Документ врача"><div class="ip-credential-dialog__bar"><p data-credential-caption></p><button type="button" data-credential-close aria-label="Закрыть документ">×</button></div><img data-credential-image alt="" /><div class="ip-credential-dialog__nav"><button type="button" data-credential-prev>Предыдущий</button><span data-credential-position></span><button type="button" data-credential-next>Следующий</button></div></dialog>${commonContact}</main>`;
  const profileColumns = portraitUrl ? 'minmax(0,1fr) minmax(240px,.72fr)' : 'minmax(0,1fr)';
  let completedBody = body.replace('class="ip-profile-intro"', `class="ip-profile-intro" style="grid-template-columns:${profileColumns}"`).replace(`${commonContact}</main>`, `<section class="ip-section" id="sources"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Источники</p><h2 class="ip-title">Публичные профили врача</h2></div></div><ul>${sources}</ul></div></section>${commonContact}</main>`);
  if (portraitUrl) {
    const aboutSection = `<section class="ip-section ip-section--surface2" id="about"><div class="container-xxl"><div class="ip-profile-intro doctor-profile-layout" style="grid-template-columns:${profileColumns}"><div><div class="ip-section-head"><div><p class="ip-eyebrow">О специалисте</p><h2 class="ip-title">${e(c.intro_title)}</h2></div></div><p class="ip-eyebrow">${e(d.roles.join(' · '))}</p><h3>${e(fullName)}</h3><p class="ip-profile-experience">${e(c.experience_label)}</p>${(c.intro || []).map((p) => `<p>${e(p)}</p>`).join('')}</div>${profilePortrait}</div></div></section>`;
    completedBody = completedBody.replace(/<section class="ip-section ip-section--surface2" id="about">[\s\S]*?<\/section>/, aboutSection);
  }
  const repeatedIdentity = `<p class="ip-eyebrow">${e(d.roles.join(' · '))}</p><h3>${e(fullName)}</h3>`;
  completedBody = completedBody.replaceAll(repeatedIdentity, '');
  const title = `${fullName} — Biosphere Dental`;
  let html = shell.replace(/<title>[\s\S]*?<\/title>/, `<title>${e(title)}</title>`).replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${e(`${fullName}. ${d.roles.join(', ')}. Образование, компетенции и направления работы.`)}" />`);
  html = html.replace(/<main id="main"[\s\S]*?<\/main>/, completedBody);
  html = html.replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, footer.replaceAll('/doctors/diagnostics-specialist/', '/doctors/gnathologist/').replace('Специалист по диагностике', 'Гнатолог'));
  html = html.replace(/<script src="\/app\.js"[\s\S]*?<\/body>/, scripts);
  return seo(html, title, `${fullName}. ${d.roles.join(', ')}. Образование, компетенции и направления работы.`, routes[d.id]);
}

function renderDirectory() {
  const cards = ['ekaterina-romanova','gleb-bisyaev','osman-osmanly'].map((id) => {
    const d = byId[id], c = d.site_content, url = routes[id];
    const portraitUrl = portraitUrls[id];
    const portraitWidth = id === 'osman-osmanly' ? 1156 : 1157;
    const portraitHeight = id === 'ekaterina-romanova' ? 1312 : 1360;
    const portrait = portraitUrl ? `<figure class="doctor-portrait-frame doctor-portrait-frame--directory"><img class="doctor-portrait-image" src="${portraitUrl}" alt="${e(d.name)} в белом халате" width="${portraitWidth}" height="${portraitHeight}" loading="lazy" decoding="async" /></figure>` : '';
    return `<article class="ip-site-card"><a href="${url}">${portrait}<div class="ip-site-card__body"><p class="ip-eyebrow">${e(d.roles.join(' · '))}</p><h3>${e(d.name)}</h3><p>${e(c.intro_title)}. ${e(c.experience_label)}.</p><span class="ip-text-link">Открыть профиль <span class="ip-icon" style="--ip-icon:url(/public/icons/arrow-up-right.svg)" aria-hidden="true"></span></span></div></a></article>`;
  }).join('');
  const team = `<section class="ip-section ip-section--surface" id="team"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Команда</p><h2 class="ip-title">Профильные специалисты</h2></div></div><div class="ip-team-grid">${cards}</div></div></section>`;
  const body = directoryTemplate.replace('<!--TEAM-->', team);
  const html = shell.replace(/<main id="main"[\s\S]*?<\/main>/, body).replace(/<script src="\/app\.js"[\s\S]*?<\/body>/, scripts).replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, footer.replaceAll('/doctors/diagnostics-specialist/', '/doctors/gnathologist/').replace('Специалист по диагностике', 'Гнатолог'));
  return seo(html, 'Врачи — Biosphere Dental', 'Профили врачей Biosphere Dental: специализация, образование, компетенции и направления работы.', '/doctors/');
}

async function write(rel, html) { await fs.mkdir(path.dirname(path.join(root, rel)), { recursive: true }); await fs.writeFile(path.join(root, rel), html); }
await write('doctors/index.html', renderDirectory());
await write('doctors/therapist/index.html', renderProfile(byId['ekaterina-romanova']));
await write('doctors/orthopedist/index.html', renderProfile(byId['gleb-bisyaev']));
await write('doctors/gnathologist/index.html', renderProfile(byId['osman-osmanly']));
await write('doctors/diagnostics-specialist/index.html', shell.replace(/<title>[\s\S]*?<\/title>/, '<title>Функциональная диагностика: специалисты — Biosphere Dental</title>').replace(/<main id="main"[\s\S]*?<\/main>/, '<main id="main" class="ip-site-page"><nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/">Главная</a><span class="crumb-sep">/</span><a href="/doctors/">Врачи</a><span class="crumb-sep">/</span><span aria-current="page">Диагностика</span></nav><section class="ip-hero ip-site-hero"><div class="container-xxl"><div class="ip-hero__copy"><p class="ip-eyebrow">Направление</p><h1>Функциональная диагностика</h1><p class="ip-hero__lead">Диагностические услуги стоматологии помогают врачу оценить состояние зубов, прикус и работу височно-нижнечелюстного сустава.</p></div></div></section><section class="ip-section"><div class="container-xxl"><h2>Профили специалистов</h2><p>С компетенциями в области гнатологии и функциональной диагностики можно ознакомиться в профилях <a href="/doctors/orthopedist/">Глеба Бисяева</a> и <a href="/doctors/gnathologist/">Османа Османлы</a>.</p><p><a href="/services/diagnostics/functional-diagnostics/">Функциональная диагностика</a> · <a href="/services/gnathology/tmj-diagnostics/">Диагностика ВНЧС</a> · <a href="/services/diagnostics/digital-scan/">Цифровое сканирование</a></p></div></section></main>').replace(/<script src="\/app\.js"[\s\S]*?<\/body>/, scripts));
const diagnosticPath = path.join(root, 'doctors/diagnostics-specialist/index.html');
let diagnosticHtml = await fs.readFile(diagnosticPath, 'utf8');
diagnosticHtml = diagnosticHtml.replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, footer.replaceAll('/doctors/diagnostics-specialist/', '/doctors/gnathologist/').replace('Специалист по диагностике', 'Гнатолог'));
await fs.writeFile(diagnosticPath, seo(diagnosticHtml, 'Функциональная диагностика: специалисты — Biosphere Dental', 'Информация о функциональной диагностике, услугах и профилях специалистов по гнатологии.', '/doctors/diagnostics-specialist/'));
async function updateDoctorNavigation(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && ['node_modules', '.git', 'doctors'].includes(entry.name)) continue;
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) await updateDoctorNavigation(target);
    else if (entry.isFile() && entry.name.endsWith('.html')) {
      const current = await fs.readFile(target, 'utf8');
      const updated = current.replaceAll('href="/doctors/diagnostics-specialist/">Специалист по диагностике</a>', 'href="/doctors/gnathologist/">Гнатолог</a>');
      if (updated !== current) await fs.writeFile(target, updated);
    }
  }
}
await updateDoctorNavigation(root);
console.log('Generated directory, 3 doctor profiles and diagnostics landing page.');
