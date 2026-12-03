const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { stripAlpha, describe } = require('./png');
const { iconSvg } = require('./icon-svg');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'store', 'assets');
const LOCALES = ['en'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dataUri = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
const ICON = `data:image/svg+xml;base64,${Buffer.from(iconSvg()).toString('base64')}`;
const PAGE_CSS = ['content.css', 'listing-export.css'].map((file) => fs.readFileSync(path.join(SRC, file), 'utf8')).join('\n');
const VERSION = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8')).version;

const messagesFor = (locale) => {
  const raw = JSON.parse(fs.readFileSync(path.join(SRC, '_locales', locale, 'messages.json'), 'utf8'));
  return (key, value = '') => raw[key].message.replace(/\$[A-Z_]+\$/g, value);
};

const COPY = {
  en: {
    tagline: 'Tools for Etsy sellers',
    overviewSub: 'They work right on Etsy, in your browser.',
    tools: [
      ['Etsy search', 'Search filters', 'Your filters on every search.'],
      ['Search results', 'Hide promoted listings', 'Results without the ads.'],
      ['Listing editor', 'Export listing', 'Title, tags and description as JSON.'],
    ],
    filtersTitle: 'Your filters on every Etsy search',
    filtersSub: 'Bestseller, instant download, explicit results and newest first.',
    adsTitle: 'Hide promoted listings',
    adsSub: 'See the results without ads. One click shows them again.',
    exportTitle: 'Export your listing as JSON',
    exportSub: 'Title, tags and description in one file.',
    privacyTitle: 'Nothing leaves your browser',
    privacyPoints: ['No account to create', 'No tracking, no data collected', 'Runs only on etsy.com'],
    query: 'wall art',
    editorTitle: 'Edit listing',
    viewListing: 'View listing',
    fieldTitle: 'Title',
    fieldTags: 'Tags',
    fieldDescription: 'Description',
    listingTitle: 'Boho sun print, digital download',
    listingTags: ['boho wall art', 'sun print', 'digital download', 'printable art', 'minimalist'],
    listingDescription: 'A warm, minimal sun print for living rooms and nurseries. Download it and print at home or at a print shop.',
    products: [
      ['Boho sun print, digital download', '$4.80'],
      ['Rainbow arch wall art set', '$6.20'],
      ['Sage mountain poster, printable', '$5.40'],
      ['Abstract shapes, set of 3', '$9.90'],
      ['Botanical leaf print', '$3.60'],
      ['Moon phases wall art', '$4.20'],
      ['Terracotta color block print', '$5.10'],
      ['Mid-century stripes poster', '$6.80'],
    ],
  },
};

const ART = [
  'radial-gradient(circle at 50% 60%, #d9825b 0 24%, transparent 24.5%), linear-gradient(#f4e6d8 0 70%, #ead2bd 70%)',
  'radial-gradient(circle at 50% 100%, #f6ece1 0 18%, #c97b5a 18.5% 30%, #f6ece1 30.5% 38%, #e3b48f 38.5% 50%, #f6ece1 50.5% 58%, #9c5b45 58.5% 70%, #f6ece1 70.5%)',
  'linear-gradient(155deg, transparent 58%, #6f8f7a 58.5%), linear-gradient(210deg, transparent 52%, #a9bfa9 52.5%), #eef1ea',
  'radial-gradient(circle at 34% 38%, #e2a66f 0 20%, transparent 20.5%), radial-gradient(circle at 64% 62%, #7f9cb0 0 24%, transparent 24.5%), #f5efe6',
  'radial-gradient(ellipse 13% 32% at 44% 56%, #7d9a6a 0 97%, transparent 100%), radial-gradient(ellipse 13% 32% at 58% 46%, #a5bb8f 0 97%, transparent 100%), #f2efe6',
  'radial-gradient(circle at 26% 50%, #34343f 0 10%, transparent 10.5%), radial-gradient(circle at 50% 50%, #34343f 0 10%, transparent 10.5%), radial-gradient(circle at 74% 50%, #34343f 0 10%, transparent 10.5%), #e9e4dc',
  'linear-gradient(#d98f6b 0 48%, #f0d2bd 48% 52%, #b9674a 52%)',
  'repeating-linear-gradient(90deg, #efe2d2 0 16%, #c88e6d 16% 21%, #efe2d2 21% 30%, #6f8f7a 30% 33%)',
];

const BASE_CSS = `
  :root {
    --sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    --serif: ui-serif, Georgia, Cambria, "Times New Roman", serif;
    --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { position: relative; font-family: var(--sans); overflow: hidden; }
  body.cream { background: #faf9f5; color: #1f1e1d; }
  body.clay {
    color: #fffdf8;
    background:
      radial-gradient(70% 90% at 28% 0%, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0) 60%),
      linear-gradient(180deg, #df8160 0%, #ad4b29 100%);
  }
  .scene { display: flex; flex-direction: column; align-items: center; padding-top: 62px; text-align: center; }
  .center { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  h1 { font-family: var(--serif); font-size: 64px; line-height: 1.08; letter-spacing: -0.02em; font-weight: 500; }
  .sub { margin-top: 14px; font-size: 26px; line-height: 1.35; color: #6b6a64; }
  .mark { width: 112px; height: 112px; filter: drop-shadow(0 14px 26px rgba(92, 41, 20, 0.28)); }
  .lift { box-shadow: 0 0 0 1px rgba(31, 30, 29, 0.11), 0 24px 70px rgba(31, 30, 29, 0.16); }
  .browser { position: absolute; left: 50%; top: 236px; height: 600px; transform: translateX(-50%); background: #ffffff; color: #1f1e1d; border-radius: 18px 18px 0 0; overflow: hidden; text-align: start; }
  .bar { display: flex; align-items: center; gap: 18px; height: 54px; padding: 0 22px; background: #f0eee6; border-bottom: 1px solid rgba(31, 30, 29, 0.11); }
  .dots { display: flex; gap: 8px; }
  .dots i { width: 13px; height: 13px; border-radius: 50%; background: rgba(31, 30, 29, 0.18); }
  .address { flex: 1; min-width: 0; height: 34px; display: flex; align-items: center; padding: 0 18px; border-radius: 17px; background: #faf9f5; border: 1px solid rgba(31, 30, 29, 0.11); font-size: 16px; color: #3d3d3a; white-space: nowrap; overflow: hidden; }
  .address em { font-style: normal; color: #8d8b83; }
  .zoom { position: relative; zoom: 1.6; }
  ${PAGE_CSS}
  .zoom #filter-boost-strip { position: absolute !important; outline: 2px solid #c6613f; outline-offset: 3px; }
`;

function page(width, height, theme, body, extraCss = '') {
  return `<!doctype html><meta charset="utf-8"><style>
    html, body { width: ${width}px; height: ${height}px; }
    ${BASE_CSS}${extraCss}
  </style><body class="${theme}">${body}</body>`;
}

const bar = (address) =>
  `<div class="bar"><span class="dots"><i></i><i></i><i></i></span><span class="address">${address}</span></div>`;

const overview = (copy) =>
  page(
    1280,
    800,
    'cream',
    `<div class="center">
      <img class="mark" src="${ICON}" />
      <h1>${copy.tagline}</h1>
      <p class="sub">${copy.overviewSub}</p>
      <div class="tools">${copy.tools
        .map(([where, name, text]) => `<div class="tool"><em>${where}</em><strong>${name}</strong><span>${text}</span></div>`)
        .join('')}</div>
    </div>`,
    `
    .mark { margin-bottom: 28px; }
    .tools { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; width: 1080px; margin-top: 54px; text-align: start; }
    .tool { padding: 28px 30px 32px; border-radius: 18px; background: #ffffff; border: 1px solid rgba(31, 30, 29, 0.11); }
    .tool em { display: block; font-style: normal; font-size: 15px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #c6613f; }
    .tool strong { display: block; margin-top: 12px; font-size: 28px; font-weight: 600; letter-spacing: -0.01em; }
    .tool span { display: block; margin-top: 10px; font-size: 21px; line-height: 1.4; color: #6b6a64; }
  `
  );

const filters = (copy, popup) =>
  page(
    1280,
    800,
    'cream',
    `<div class="scene">
      <h1>${copy.filtersTitle}</h1>
      <p class="sub">${copy.filtersSub}</p>
    </div>
    <div class="popup lift"><img src="${popup}" /></div>`,
    `
    .popup { position: absolute; left: 50%; top: 226px; width: 448px; transform: translateX(-50%); border-radius: 20px 20px 0 0; overflow: hidden; background: #faf9f5; }
    .popup img { display: block; width: 448px; }
  `
  );

const promoted = (copy, t) => {
  const cards = copy.products
    .map(
      ([name, price], i) => `<div class="card">
        <div class="frame"><div class="art" style="background: ${ART[i]}"></div></div>
        <div class="name">${name}</div>
        <div class="price">${price}${i % 3 === 0 ? '<span class="badge">Bestseller</span>' : ''}</div>
      </div>`
    )
    .join('');
  return page(
    1280,
    800,
    'cream',
    `<div class="scene">
      <h1>${copy.adsTitle}</h1>
      <p class="sub">${copy.adsSub}</p>
    </div>
    <div class="browser lift">
      ${bar(`etsy.com/search?q=${copy.query.replace(/ /g, '+')}<em>&amp;is_best_seller=true&amp;instant_download=true</em>`)}
      <div class="zoom">
        <div class="results">
          <div class="search">${copy.query}</div>
          <div class="grid">${cards}</div>
        </div>
        <div id="filter-boost-strip"><span class="filter-boost-strip__label">${t('adsHidden', '4')}</span><span class="filter-boost-strip__version">v${VERSION}</span><button class="filter-boost-strip__button" type="button">${t('adsShow')}</button></div>
      </div>
    </div>`,
    `
    .browser { width: 1040px; }
    .zoom { width: 650px; height: 300px; }
    .results { padding: 14px 18px; }
    .search { width: 300px; height: 30px; display: flex; align-items: center; padding: 0 14px; border: 1.5px solid #1f1e1d; border-radius: 15px; font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px 12px; margin-top: 14px; }
    .frame { aspect-ratio: 1 / 1; display: flex; align-items: center; justify-content: center; border-radius: 8px; background: #ece8e2; }
    .art { width: 64%; height: 78%; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12); outline: 3px solid #ffffff; }
    .name { margin-top: 6px; font-size: 11px; color: #3d3d3a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .price { display: flex; align-items: center; gap: 6px; margin-top: 2px; font-size: 12px; font-weight: 700; }
    .badge { padding: 1px 6px; border-radius: 9px; background: #f0eee6; font-size: 9px; font-weight: 600; color: #3d3d3a; }
  `
  );
};

const exported = (copy, t) => {
  const json = [
    '{',
    `  <b>"link"</b>: <i>"https://www.etsy.com/listing/1234567890"</i>,`,
    `  <b>"title"</b>: <i>"${copy.listingTitle}"</i>,`,
    `  <b>"description"</b>: <i>"A warm, minimal sun print…"</i>,`,
    `  <b>"tags"</b>: [`,
    ...copy.listingTags.slice(0, 3).map((tag, i) => `    <i>"${tag}"</i>${i < 2 ? ',' : ''}`),
    '  ]',
    '}',
  ].join('\n');
  return page(
    1280,
    800,
    'cream',
    `<div class="scene">
      <h1>${copy.exportTitle}</h1>
      <p class="sub">${copy.exportSub}</p>
    </div>
    <div class="browser lift">
      ${bar('etsy.com/your/shops/me/listing-editor/edit/1234567890')}
      <div class="zoom">
        <div class="editor">
          <div class="head"><h2>${copy.editorTitle}</h2><span class="actions"><a class="view">${copy.viewListing}</a><button id="filter-boost-export" type="button">${t('exportLabel')}</button></span></div>
          <div class="label">${copy.fieldTitle}</div>
          <div class="field">${copy.listingTitle}</div>
          <div class="label">${copy.fieldTags}</div>
          <div class="tags">${copy.listingTags.map((tag) => `<span>${tag}</span>`).join('')}</div>
          <div class="label">${copy.fieldDescription}</div>
          <div class="field area">${copy.listingDescription}</div>
        </div>
      </div>
    </div>
    <div class="file">
      <div class="file-name">etsy-listing-1234567890.json</div>
      <pre>${json}</pre>
    </div>`,
    `
    .browser { left: 80px; width: 760px; transform: none; }
    .zoom { width: 475px; height: 343px; }
    .editor { padding: 16px 20px; }
    .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .head h2 { font-size: 17px; font-weight: 700; }
    .actions { display: flex; align-items: center; }
    .view { font-size: 12px; text-decoration: underline; color: #1f1e1d; }
    #filter-boost-export { outline: 2px solid #c6613f; outline-offset: 3px; }
    .label { margin-top: 10px; font-size: 11px; font-weight: 600; color: #3d3d3a; }
    .field { margin-top: 4px; padding: 7px 10px; border: 1px solid rgba(31, 30, 29, 0.2); border-radius: 6px; font-size: 12px; }
    .area { line-height: 1.45; }
    .tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; }
    .tags span { padding: 3px 9px; border-radius: 11px; background: #f0eee6; font-size: 11px; }
    .file { position: absolute; right: 60px; top: 420px; width: 560px; border-radius: 18px; overflow: hidden; background: #1f1e1d; text-align: start; box-shadow: 0 24px 70px rgba(31, 30, 29, 0.28); }
    .file-name { padding: 14px 24px; background: #30302e; color: #a8a59c; font: 600 15px var(--mono); }
    .file pre { padding: 18px 24px 22px; color: #f5f4ef; font: 16px/1.55 var(--mono); white-space: pre; }
    .file pre b { font-weight: 400; color: #e8906f; }
    .file pre i { font-style: normal; color: #dedcd2; }
  `
  );
};

const privacy = (copy) =>
  page(
    1280,
    800,
    'cream',
    `<div class="center">
      <img class="mark" src="${ICON}" />
      <h1>${copy.privacyTitle}</h1>
      <ul>${copy.privacyPoints.map((point) => `<li>${point}</li>`).join('')}</ul>
    </div>`,
    `
    .mark { margin-bottom: 30px; }
    ul { list-style: none; display: flex; flex-direction: column; gap: 16px; width: 680px; margin-top: 52px; }
    li { padding: 24px 32px; border-radius: 18px; background: #ffffff; border: 1px solid rgba(31, 30, 29, 0.11); font-size: 30px; font-weight: 600; letter-spacing: -0.01em; }
  `
  );

const tileSmall = (copy) =>
  page(
    440,
    280,
    'clay',
    `<div class="tile"><img class="mark" src="${ICON}" /><div><strong>Ahtsy</strong><span>${copy.tagline}</span></div></div>`,
    `
    .tile { height: 100%; display: flex; align-items: center; justify-content: center; gap: 22px; }
    .mark { width: 116px; height: 116px; filter: drop-shadow(0 12px 24px rgba(92, 41, 20, 0.45)); }
    strong { display: block; font-family: var(--serif); font-size: 60px; line-height: 1; font-weight: 500; letter-spacing: -0.02em; }
    span { display: block; margin-top: 10px; font-size: 20px; color: rgba(255, 253, 248, 0.86); }
  `
  );

const tileMarquee = (copy, popup) =>
  page(
    1400,
    560,
    'clay',
    `<div class="brand"><img class="mark" src="${ICON}" /><strong>Ahtsy</strong><span>${copy.tagline}</span></div>
    <div class="popup"><img src="${popup}" /></div>`,
    `
    .brand { position: absolute; left: 120px; top: 50%; transform: translateY(-50%); }
    .mark { display: block; width: 150px; height: 150px; filter: drop-shadow(0 16px 30px rgba(92, 41, 20, 0.45)); }
    strong { display: block; margin-top: 30px; font-family: var(--serif); font-size: 108px; line-height: 1; font-weight: 500; letter-spacing: -0.02em; }
    span { display: block; margin-top: 16px; font-size: 36px; color: rgba(255, 253, 248, 0.86); }
    .popup { position: absolute; right: 150px; top: 72px; width: 448px; border-radius: 20px 20px 0 0; overflow: hidden; background: #faf9f5; box-shadow: 0 30px 80px rgba(92, 41, 20, 0.45); }
    .popup img { display: block; width: 448px; }
  `
  );

const written = [];

async function shoot(browser, html, width, height, file) {
  const view = await browser.newPage();
  await view.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await view.setViewport({ width, height, deviceScaleFactor: 1 });
  await view.setContent(html, { waitUntil: 'load' });
  await sleep(150);
  const buffer = await view.screenshot();
  await view.close();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, stripAlpha(buffer));
  written.push(file);
}

async function popupShot(browser, popupUrl, file) {
  const view = await browser.newPage();
  await view.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await view.setViewport({ width: 320, height: 420, deviceScaleFactor: 2 });
  await view.goto(popupUrl, { waitUntil: 'domcontentloaded' });
  await sleep(400);

  const height = await view.evaluate(() => {
    const notice = document.getElementById('notice');
    if (notice) notice.hidden = true;
    document.getElementById('status').dataset.tone = 'ok';
    document.getElementById('statusText').textContent = chrome.i18n.getMessage('statusActive');
    document.getElementById('shortcut').textContent = chrome.i18n.getMessage('shortcutHint', ['⌥⇧F']);
    return document.body.scrollHeight;
  });

  const buffer = await view.screenshot({ clip: { x: 0, y: 0, width: 320, height } });
  await view.close();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, stripAlpha(buffer));
  written.push(file);
  return dataUri(file);
}

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: [`--disable-extensions-except=${SRC}`, `--load-extension=${SRC}`, '--no-sandbox'],
  });
  const target = await browser.waitForTarget((t) => t.type() === 'service_worker', { timeout: 20000 });
  const popupUrl = target.url().replace('background.js', 'popup.html');

  for (const locale of LOCALES) {
    const copy = COPY[locale];
    const t = messagesFor(locale);
    const dir = LOCALES.length === 1 ? OUT : path.join(OUT, locale);

    const popup = await popupShot(browser, popupUrl, path.join(dir, 'popup-light.png'));

    await shoot(browser, overview(copy), 1280, 800, path.join(dir, 'screenshot-1-overview.png'));
    await shoot(browser, filters(copy, popup), 1280, 800, path.join(dir, 'screenshot-2-filters.png'));
    await shoot(browser, promoted(copy, t), 1280, 800, path.join(dir, 'screenshot-3-promoted.png'));
    await shoot(browser, exported(copy, t), 1280, 800, path.join(dir, 'screenshot-4-export.png'));
    await shoot(browser, privacy(copy), 1280, 800, path.join(dir, 'screenshot-5-privacy.png'));
    await shoot(browser, tileSmall(copy), 440, 280, path.join(dir, 'promo-small-440x280.png'));
    await shoot(browser, tileMarquee(copy, popup), 1400, 560, path.join(dir, 'promo-marquee-1400x560.png'));

    console.log(`${locale}: 7 upload assets + 1 popup capture`);
  }

  await browser.close();

  const problems = [];
  for (const file of written) {
    const info = describe(fs.readFileSync(file));
    if (info.hasAlpha) problems.push(`${path.relative(ROOT, file)} still has an alpha channel`);
  }
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }

  console.log(`\n${written.length} files, all 24-bit PNG with no alpha channel`);
})();
