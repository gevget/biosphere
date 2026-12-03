import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const path = resolve(root, "privacy/index.html");
let html = await readFile(path, "utf8");
const main = `<main id="main" class="ip-site-page ip-privacy-page">
  <nav class="ip-breadcrumbs container-xxl" aria-label="Хлебные крошки"><a href="/" aria-label="На главную"><span class="ip-icon" style="--ip-icon:url(/public/icons/house.svg)" aria-hidden="true"></span><span class="visually-hidden">Главная</span></a><span class="crumb-sep">/</span><span aria-current="page">Политика конфиденциальности</span></nav>
  <section class="ip-hero ip-site-hero"><div class="container-xxl"><div class="row g-0 align-items-stretch"><div class="col-12 col-lg-7 ip-hero__copy"><p class="ip-eyebrow">Biosphere Dental · данные и связь</p><h1>Политика <em>конфиденциальности</em></h1><p class="ip-hero__lead">Рассказываем, какие сведения вы вводите при обращении и что происходит после нажатия кнопки отправки.</p><div class="ip-actions"><a class="button button--primary" href="mailto:info@biospheredental.ru">Написать в кабинет <span class="ip-icon" style="--ip-icon:url(/public/icons/arrow-up-right.svg)" aria-hidden="true"></span></a></div></div><div class="col-12 col-lg-5"><div class="ip-visual ip-visual--portrait ip-visual--digital" aria-hidden="true"><span class="ip-visual__atmosphere"></span><span class="ip-visual__object"></span></div></div></div></div></section>
  <section class="ip-section ip-section--surface" id="policy"><div class="container-xxl"><div class="ip-section-head"><div><p class="ip-eyebrow">Ваше обращение</p><h2 class="ip-title">Как работает связь с кабинетом</h2></div></div><div class="ip-privacy-draft">
    <p>В форме можно указать имя, номер телефона и короткий вопрос. Нажатие «Отправить» открывает почтовое приложение с подготовленным письмом на адрес <a href="mailto:info@biospheredental.ru">info@biospheredental.ru</a>. Письмо отправится только после вашего подтверждения в почтовом приложении.</p>
    <p>Форма не отправляет сведения на сервер сайта и не сохраняет их в базе кабинета. Если вы отправите письмо самостоятельно, получатель увидит только данные, которые вы оставили в его тексте.</p>
    <h3>Данные в браузере и внешние сервисы</h3>
    <p>Выбранная цветовая тема хранится в локальном хранилище браузера на вашем устройстве. Встроенная карта загружается из Яндекс Карт, а шрифты — через Google Fonts; при открытии этих компонентов браузер обращается к соответствующим сервисам.</p>
    <p>Если вы переходите в WhatsApp, Telegram или MAX, дальнейшую обработку данных выполняет выбранный сервис по своим правилам.</p>
    <h3>Связаться с кабинетом</h3>
    <p>По вопросам обращения и связи: <a href="tel:+78005553555">8 800 555-35-55</a>, <a href="mailto:info@biospheredental.ru">info@biospheredental.ru</a>. Адрес кабинета: Москва, ул. Красносельская, 12.</p>
  </div></div></section>
</main>`;
if (!/<main id="main"[\s\S]*?<\/main>/u.test(html)) throw new Error("Privacy page main landmark was not found");
html = html.replace(/<main id="main"[\s\S]*?<\/main>/u, main);
html = html.replace(/<title>[\s\S]*?<\/title>/u, "<title>Политика обработки данных — Biosphere Dental</title>");
html = html.replace(/(<meta\s+name=["']description["']\s+content=["'])[^"']*(["'][^>]*>)/iu, "$1Политика Biosphere Dental объясняет работу формы обращения, локальное хранение темы и загрузку внешних сервисов карты и шрифтов.$2");
await writeFile(path, html, "utf8");
console.log("Privacy page refreshed with current form behavior.");
