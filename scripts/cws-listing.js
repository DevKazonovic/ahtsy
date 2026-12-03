const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

const STORE = path.resolve(__dirname, '..', 'store');
const DASHBOARD = 'https://chrome.google.com/webstore/devconsole';
const TIMEOUT_MS = 60000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stamp = () => new Date().toTimeString().slice(0, 8);
const log = (message) => console.log(`[${stamp()}] ${message}`);

function itemUrl() {
  const publisher = process.env.CWS_PUBLISHER_ID;
  const item = process.env.CWS_EXTENSION_ID;
  if (!publisher || !item) {
    throw new Error('CWS_PUBLISHER_ID and CWS_EXTENSION_ID are missing. Copy .env.example to .env and fill them in.');
  }
  return `${DASHBOARD}/${publisher}/${item}`;
}

function chromeDataDir() {
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Google', 'Chrome');
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Google', 'Chrome', 'User Data');
  }
  return path.join(os.homedir(), '.config', 'google-chrome');
}

function debuggerEndpoint() {
  try {
    const [port, wsPath] = fs.readFileSync(path.join(chromeDataDir(), 'DevToolsActivePort'), 'utf8').trim().split('\n');
    if (port && wsPath) return `ws://127.0.0.1:${port}${wsPath}`;
  } catch {}
  throw new Error('Remote debugging is off in Chrome. Open chrome://inspect/#remote-debugging, turn it on, then run this again.');
}

function readListing() {
  const data = JSON.parse(fs.readFileSync(path.join(STORE, 'listing.json'), 'utf8'));
  const file = (name) => {
    const full = path.join(STORE, name);
    if (!fs.existsSync(full)) throw new Error(`store/${name} is missing.`);
    return full;
  };
  const { listing } = data;
  return {
    ...data,
    listing: {
      ...listing,
      storeIcon: file(listing.storeIcon),
      screenshots: listing.screenshots.map(file),
      smallPromoTile: file(listing.smallPromoTile),
      marqueePromoTile: file(listing.marqueePromoTile),
    },
  };
}

async function waitFor(check, what) {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await check()) return;
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${what}.`);
}

async function control(page, selector, label) {
  const handle = await page
    .waitForFunction(
      (selector, label) => {
        const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
        return (
          [...document.querySelectorAll(selector)].find((el) => {
            if (el.getAttribute('aria-label') === label) return true;
            const ids = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
            const named = ids.map((id) => text(document.getElementById(id))).join('');
            return named !== '' && named.split(label).join('') === '';
          }) || null
        );
      },
      { timeout: TIMEOUT_MS, polling: 500 },
      selector,
      label
    )
    .catch(() => null);
  const element = handle && handle.asElement();
  if (!element) throw new Error(`The dashboard has no field called "${label}".`);
  return element;
}

async function setText(page, label, value, selector = 'textarea, input[type=text]') {
  const field = await control(page, selector, label);
  const { current, max } = await field.evaluate((el) => ({ current: el.value, max: el.maxLength }));
  if (current === value) return 'unchanged';
  if (max > 0 && value.length > max) throw new Error(`"${label}" takes ${max} characters and the new text has ${value.length}.`);
  await field.evaluate((el) => {
    el.focus();
    el.select();
  });
  if (value) await page.keyboard.sendCharacter(value);
  else await page.keyboard.press('Backspace');
  const after = await field.evaluate((el) => {
    el.blur();
    return el.value;
  });
  if (after !== value) throw new Error(`"${label}" did not take the new text.`);
  return 'updated';
}

async function clickButton(page, name) {
  const handle = await page
    .waitForFunction(
      (name) =>
        [...document.querySelectorAll('button, [role=button]')].find(
          (el) => el.textContent.replace(/\s+/g, ' ').trim() === name && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
        ) || null,
      { timeout: TIMEOUT_MS, polling: 500 },
      name
    )
    .catch(() => null);
  const button = handle && handle.asElement();
  if (!button) throw new Error(`The dashboard's "${name}" button never became clickable.`);
  await button.evaluate((el) => el.click());
}

async function save(page, name) {
  await clickButton(page, name);
  await page.waitForNetworkIdle({ idleTime: 1500, timeout: 30000 }).catch(() => {});
}

async function open(page, url, field) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS });
  await control(page, 'textarea, input[type=text]', field);
}

function images(page) {
  return page.evaluate(() => {
    const leaf = (label) =>
      [...document.querySelectorAll('body *')].find((el) => {
        if (el.children.length) return false;
        const text = el.textContent.trim();
        return text === label || text === `${label} (optional)`;
      });
    const start = leaf('Global screenshots');
    const end = leaf('Small promo tile');
    const between = (el) =>
      start && end && start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && end.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING;
    const shown = (pattern, scoped) =>
      [...document.querySelectorAll('img')]
        .filter((img) => pattern.test(img.alt) && /=s\d+|=w\d+-h\d+/.test(img.src) && (!scoped || between(img)))
        .map((img) => img.src);
    return {
      storeIcon: shown(/^Store icon$/),
      screenshots: shown(/^Screenshot \d+$/, true),
      smallPromoTile: shown(/^Small promo tile$/),
      marqueePromoTile: shown(/^Marquee promo tile$/),
    };
  });
}

async function uploadInput(page, section) {
  const handle = await page.evaluateHandle((section) => {
    const anchor = [...document.querySelectorAll('body *')].find((el) => {
      if (el.children.length) return false;
      const text = el.textContent.trim();
      return text === section || text === `${section} (optional)`;
    });
    if (!anchor) return null;
    return [...document.querySelectorAll('input[type=file]')].find((input) => anchor.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING) || null;
  }, section);
  const input = handle.asElement();
  if (!input) throw new Error(`The dashboard has no upload field under "${section}".`);
  return input;
}

async function replaceImage(page, section, key, file) {
  const before = (await images(page))[key][0] || '';
  await (await uploadInput(page, section)).uploadFile(file);
  await waitFor(async () => {
    const now = (await images(page))[key];
    return now.length === 1 && now[0] !== before;
  }, `the new ${section}`);
}

async function removeScreenshot(page) {
  await page.evaluate(() => {
    const start = [...document.querySelectorAll('body *')].find((el) => !el.children.length && el.textContent.trim() === 'Global screenshots');
    const button = [...document.querySelectorAll('[role=button][aria-label^="Remove image Screenshot"]')].find(
      (el) => start && start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    button.click();
  });
  await waitFor(
    () =>
      page.evaluate(() => {
        const dialog = [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].find(
          (el) => el.getBoundingClientRect().height > 0 && /remove this image/i.test(el.textContent)
        );
        const confirm = dialog && [...dialog.querySelectorAll('button, [role=button]')].find((el) => el.textContent.replace(/\s+/g, ' ').trim() === 'Remove');
        if (!confirm) return false;
        confirm.click();
        return true;
      }),
    'the remove confirmation'
  );
}

async function replaceScreenshots(page, files) {
  let count = (await images(page)).screenshots.length;
  while (count > 0) {
    await removeScreenshot(page);
    const expected = count - 1;
    await waitFor(async () => (await images(page)).screenshots.length === expected, 'an old screenshot to go');
    count = expected;
  }
  for (const [index, file] of files.entries()) {
    await (await uploadInput(page, 'Global screenshots')).uploadFile(file);
    await waitFor(async () => (await images(page)).screenshots.length === index + 1, `screenshot ${index + 1}`);
  }
}

async function setCategory(page, category) {
  const box = await control(page, '[role=combobox]', 'Category');
  const current = await box.evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
  if (current.includes(category)) return 'unchanged';
  await box.evaluate((el) => el.click());
  await waitFor(
    () =>
      page.evaluate((category) => {
        const option = [...document.querySelectorAll('[role=option]')].find(
          (el) => el.getBoundingClientRect().height > 0 && el.textContent.replace(/\s+/g, ' ').trim() === category
        );
        if (!option) return false;
        option.click();
        return true;
      }, category),
    `the ${category} category`
  );
  return 'updated';
}

async function fillListing(page, listing) {
  const done = [];
  done.push(['Description', await setText(page, 'Description', listing.description, 'textarea')]);
  done.push(['Category', await setCategory(page, listing.category)]);
  await replaceImage(page, 'Store icon', 'storeIcon', listing.storeIcon);
  done.push(['Store icon', 'updated']);
  await replaceScreenshots(page, listing.screenshots);
  done.push(['Screenshots', `${listing.screenshots.length} uploaded`]);
  await replaceImage(page, 'Small promo tile', 'smallPromoTile', listing.smallPromoTile);
  done.push(['Small promo tile', 'updated']);
  await replaceImage(page, 'Marquee promo tile', 'marqueePromoTile', listing.marqueePromoTile);
  done.push(['Marquee promo tile', 'updated']);
  return done;
}

async function setDataUsage(page, wanted, apply = true) {
  const result = await page.evaluate((wanted, apply) => {
    const leaf = (label) => [...document.querySelectorAll('body *')].find((el) => !el.children.length && el.textContent.trim() === label);
    const start = leaf('Data usage');
    const end = leaf('Privacy policy');
    const boxes = [...document.querySelectorAll('input[type=checkbox][aria-label]')].filter(
      (box) => start && end && start.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING && end.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_PRECEDING
    );
    const labels = boxes.map((box) => box.getAttribute('aria-label'));
    const unknown = wanted.filter((label) => !labels.includes(label));
    if (unknown.length) return { unknown };
    let changed = 0;
    for (const box of boxes) {
      const label = box.getAttribute('aria-label');
      const want = label.startsWith('I do not ') || wanted.includes(label);
      if (box.checked !== want) {
        if (apply) box.click();
        changed += 1;
      }
    }
    return { changed, total: boxes.length };
  }, wanted, apply);
  if (result.unknown) throw new Error(`The data usage list has no "${result.unknown.join('", "')}".`);
  return result.changed ? 'updated' : 'unchanged';
}

async function fillPrivacy(page, privacy) {
  const done = [];
  done.push(['Single purpose', await setText(page, 'Single purpose description', privacy.singlePurpose, 'textarea')]);
  for (const [permission, text] of Object.entries(privacy.justifications)) {
    done.push([`${permission} justification`, await setText(page, `${permission} justification`, text, 'textarea')]);
  }
  done.push(['Data usage', await setDataUsage(page, privacy.dataUsage)]);
  done.push(['Privacy policy URL', await setText(page, 'Privacy policy URL', privacy.privacyPolicyUrl, 'input[type=text]')]);
  return done;
}

async function fillTestInstructions(page, text) {
  return [['Test instructions', await setText(page, 'Additional instructions', text, 'textarea')]];
}

async function value(page, selector, label) {
  return (await control(page, selector, label)).evaluate((el) => el.value);
}

async function verify(page, base, data, uploaded) {
  const problems = [];
  const expect = (name, ok) => {
    if (!ok) problems.push(name);
  };
  await open(page, `${base}/edit/listing`, 'Description');
  expect('Description', (await value(page, 'textarea', 'Description')) === data.listing.description);
  const now = await images(page);
  for (const key of ['storeIcon', 'smallPromoTile', 'marqueePromoTile', 'screenshots']) {
    expect(key, JSON.stringify(now[key]) === JSON.stringify(uploaded[key]));
  }
  await open(page, `${base}/edit/privacy`, 'Single purpose description');
  expect('Single purpose', (await value(page, 'textarea', 'Single purpose description')) === data.privacy.singlePurpose);
  for (const [permission, text] of Object.entries(data.privacy.justifications)) {
    expect(`${permission} justification`, (await value(page, 'textarea', `${permission} justification`)) === text);
  }
  expect('Data usage', (await setDataUsage(page, data.privacy.dataUsage, false)) === 'unchanged');
  expect('Privacy policy URL', (await value(page, 'input[type=text]', 'Privacy policy URL')) === data.privacy.privacyPolicyUrl);
  await open(page, `${base}/testcredentials`, 'Additional instructions');
  expect('Test instructions', (await value(page, 'textarea', 'Additional instructions')) === data.testInstructions);
  return problems;
}

async function fillAll(page, base, data) {
  const done = [];
  page.on('dialog', (dialog) => {
    done.push(['Dashboard asked', dialog.message()]);
    dialog.accept().catch(() => {});
  });
  await page.bringToFront();
  await open(page, `${base}/edit/listing`, 'Description');
  done.push(...(await fillListing(page, data.listing)));
  const uploaded = await images(page);
  await save(page, 'Save draft');
  await open(page, `${base}/edit/privacy`, 'Single purpose description');
  const privacy = await fillPrivacy(page, data.privacy);
  done.push(...privacy);
  if (privacy.some(([, state]) => state !== 'unchanged')) await save(page, 'Save draft');
  await open(page, `${base}/testcredentials`, 'Additional instructions');
  const test = await fillTestInstructions(page, data.testInstructions);
  done.push(...test);
  if (test[0][1] !== 'unchanged') await save(page, 'Save changes');
  const problems = await verify(page, base, data, uploaded);
  return { done, problems };
}

async function openTab(browser, url) {
  const known = new Set(browser.targets());
  const session = await browser.target().createCDPSession();
  await session.send('Target.createTarget', { url });
  await session.detach();
  const target = await browser.waitForTarget((t) => t.type() === 'page' && !known.has(t), { timeout: TIMEOUT_MS });
  return target.page();
}

async function main() {
  const data = readListing();
  const base = itemUrl();
  log('Connecting to your Chrome. Click Allow if Chrome asks.');
  const ours = (url) => !url || url === 'about:blank' || url.startsWith(DASHBOARD) || url.startsWith('https://accounts.google.com/');
  const browser = await puppeteer.connect({
    browserWSEndpoint: debuggerEndpoint(),
    defaultViewport: null,
    protocolTimeout: 180000,
    targetFilter: (target) => target.type() === 'browser' || ((target.type() === 'page' || target.type() === 'tab') && ours(target.url())),
  });
  try {
    const page = await openTab(browser, `${base}/edit/listing`);
    const { done, problems } = await fillAll(page, base, data);
    for (const [field, state] of done) log(`${field}: ${state}`);
    if (problems.length) {
      log(`Not saved: ${problems.join(', ')}. The dashboard tab stays open.`);
      process.exitCode = 1;
      return;
    }
    await page.close();
    log('Store listing, privacy and test instructions are saved as a draft. The release workflow submits them with the next version.');
  } finally {
    await browser.disconnect();
  }
}

module.exports = { readListing, fillAll };

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
