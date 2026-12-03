const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { iconSvg } = require('./icon-svg');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'src', 'icons');
const STORE_OUT = path.join(ROOT, 'store', 'assets');

const SIZES = [
  { size: 16, art: 16, small: true },
  { size: 32, art: 32, small: true },
  { size: 48, art: 48, small: false },
  { size: 128, art: 96, small: false },
];

async function render(browser, { size, art, small }) {
  const view = await browser.newPage();
  await view.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  const svg = Buffer.from(iconSvg({ small })).toString('base64');
  const offset = (size - art) / 2;
  await view.setContent(
    `<!doctype html><style>
      html, body { margin: 0; width: ${size}px; height: ${size}px; }
      img { position: absolute; left: ${offset}px; top: ${offset}px; width: ${art}px; height: ${art}px; }
    </style><img src="data:image/svg+xml;base64,${svg}" />`,
    { waitUntil: 'load' }
  );
  const buffer = await view.screenshot({ omitBackground: true });
  await view.close();
  return buffer;
}

(async () => {
  const browser = await puppeteer.launch({ headless: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const spec of SIZES) {
    const file = path.join(OUT, `icon-${spec.size}.png`);
    fs.writeFileSync(file, await render(browser, spec));
    console.log(`${path.relative(process.cwd(), file)}  ${fs.statSync(file).size} bytes`);
  }
  await browser.close();

  fs.mkdirSync(STORE_OUT, { recursive: true });
  const storeIcon = path.join(STORE_OUT, 'store-icon-128.png');
  fs.copyFileSync(path.join(OUT, 'icon-128.png'), storeIcon);
  console.log(`${path.relative(process.cwd(), storeIcon)}  ${fs.statSync(storeIcon).size} bytes  96x96 artwork, 16px transparent padding`);
})();
