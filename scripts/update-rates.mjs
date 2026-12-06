// Weekly home loan rate collector.
//
// Opens each lender's public rates page in a hidden browser, reads the advertised
// owner-occupied rates for people with at least 20% equity (the "special" rate where the
// lender has one), runs safety checks, and writes src/data/rates.json.
//
// Safety checks: a lender is only updated if its rates look sensible (between 2% and 15%,
// enough terms found, and no term moving more than 1% since last time). Anything that fails
// keeps last week's figures and is listed in the summary so a person can look at it.
//
// Run by .github/workflows/update-rates.yml every week, which then opens a pull request for
// review. To run it yourself: npm i --no-save playwright && npx playwright install chromium
// then: node scripts/update-rates.mjs

import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright';

const FILE = new URL('../src/data/rates.json', import.meta.url);
const TERMS = ['Floating', '6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'];
const MIN_RATE = 2;
const MAX_RATE = 15;
const MAX_WEEKLY_MOVE = 1; // percentage points
const MIN_TERMS_FOUND = 5;

const n = String.raw`(\d{1,2}\.\d{1,2})`; // a rate like 4.79

// For each lender: the public page, where the home loan table starts, and how to find each
// term's rate in the page text (whitespace is collapsed to single spaces before matching).
// Order of `find` matches TERMS. null = the lender doesn't offer that term.
const LENDERS = [
  {
    name: 'ANZ',
    url: 'https://www.anz.co.nz/rates-fees-agreements/home-loans/',
    start: /Fixed rates/,
    find: [
      new RegExp(String.raw`Floating rate Term N/A Interest rate ${n}%`),
      ...['6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'].map(
        (t) => new RegExp(String.raw`${t} Special interest rate\* ${n}%`),
      ),
    ],
  },
  {
    name: 'ASB',
    url: 'https://www.asb.co.nz/home-loans-mortgages/interest-rates-fees.html',
    start: /Home loan interest rates/,
    find: ['Housing Variable', '6 month', '12 month', '18 month', '24 month', '36 month', '48 month', '60 month'].map(
      (t) => new RegExp(String.raw`\b${t} ${n}% p\.a\.`),
    ),
  },
  {
    name: 'BNZ',
    url: 'https://www.bnz.co.nz/personal-banking/home-loans/compare-bnz-home-loan-rates',
    start: /Home loan rates/,
    find: ['Floating', '6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'].map(
      (t) => new RegExp(String.raw`\b${t} ${n}%`),
    ),
  },
  {
    name: 'Westpac',
    url: 'https://www.westpac.co.nz/home-loans-mortgages/interest-rates/',
    start: null,
    find: [
      new RegExp(String.raw`Choices Floating \(Residential Base Rate\) ${n}% p\.a\.`),
      ...['6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'].map(
        // Since 3 Dec 2026 Westpac shows one fixed table (it used to label these "- special")
        (t) => new RegExp(String.raw`${n}% p\.a\. ${t}(?: - special)?\b`),
      ),
    ],
  },
  {
    name: 'Kiwibank',
    url: 'https://www.kiwibank.co.nz/personal-banking/home-loans/rates-and-fees/',
    start: /Fixed rates/,
    find: [
      new RegExp(String.raw`Floating rate type Interest rate Variable\d? ${n} ?%`),
      new RegExp(String.raw`6 month fixed ${n} ?%`),
      new RegExp(String.raw`1 year fixed ${n} ?%`),
      null,
      ...['2', '3', '4', '5'].map((y) => new RegExp(String.raw`${y} year fixed ${n} ?%`)),
    ],
  },
  {
    name: 'Co-operative Bank',
    url: 'https://www.co-operativebank.co.nz/rates',
    start: /Type - Owner Occupied/,
    find: [
      new RegExp(String.raw`Floating ${n}\b`),
      ...['6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'].map(
        (t) => new RegExp(String.raw`Fixed - ${t} ${n}\b`),
      ),
    ],
  },
  {
    name: 'SBS Bank',
    url: 'https://www.sbsbank.co.nz/rates',
    start: /Home loan rates Floating rate effective/,
    find: [
      new RegExp(String.raw`First Home Loan Floating Rate \*\* (?:Standard Rates P\.A\. )?${n}%`),
      ...['6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'].map(
        (t) => new RegExp(String.raw`\b${t} (?:Special Rates P\.A\.\* )?${n}%`),
      ),
    ],
  },
  {
    name: 'TSB',
    url: 'https://www.tsb.co.nz/rates-fees-agreements/home-loan',
    start: /Current home loan rates/,
    find: ['Variable', '6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'].map(
      (t) => new RegExp(String.raw`Term ${t} Special Rate \([^)]*\) ${n}% p\.a\.`),
    ),
  },
];

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

// ANZ publishes the same rates as data, which is more reliable than reading its page.
// Codes ending in LE (or LE cut short) are the "special" 20%-equity rates shown on the page.
async function anzFromData() {
  const res = await fetch('https://www.anz.co.nz/bin/anzconz/rates/?format=JSON', { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`ANZ data returned ${res.status}`);
  const rows = await res.json();
  const code = (c) => {
    const r = rows.find((x) => x.code === c);
    return r ? Number(r.ratevalue) : null;
  };
  return ['HVRNZI', 'HFRNZ6MILE', 'HFRNZ1ILE', 'HFRNZ18MIL', 'HFRNZ2ILE', 'HFRNZ3ILE', 'HFRNZ4ILE', 'HFRNZ5ILE'].map(code);
}

// Plain page download (no browser), turned into text. Some banks block hidden browsers but
// still serve the page normally; their rates are already in the page so this is enough.
async function pageTextPlain(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-NZ' } });
  if (!res.ok) throw new Error(`page returned ${res.status}`);
  return (await res.text())
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, '’');
}

async function pageTextBrowser(context, url) {
  const page = await context.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (res && res.status() >= 400) throw new Error(`page returned ${res.status()}`);
    // Rates on several sites are filled in after the page loads: wait until some appear
    await page.waitForFunction(() => /\d\.\d\d ?%/.test(document.body?.innerText ?? ''), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    return await page.evaluate(() => document.body.innerText);
  } finally {
    await page.close();
  }
}

function parse(lender, raw) {
  let text = raw.replace(/\s+/g, ' ');
  if (lender.start) {
    const i = text.search(lender.start);
    if (i < 0) throw new Error('could not find the rates table on the page');
    text = text.slice(i);
  }
  return lender.find.map((re) => {
    if (!re) return null;
    const m = text.match(re);
    return m ? Number(m[1]) : null;
  });
}

async function readLender(context, lender) {
  // Try the page as a visitor sees it, then a plain download if the bank blocks that.
  let firstError;
  for (const get of [() => pageTextBrowser(context, lender.url), () => pageTextPlain(lender.url)]) {
    try {
      const rates = parse(lender, await get());
      if (rates.some((r) => r !== null)) return rates;
      firstError ??= new Error('no rates found on the page');
    } catch (err) {
      firstError ??= err;
    }
  }
  throw firstError;
}

function check(lender, found, previous) {
  const problems = [];
  const expected = lender.find.filter(Boolean).length;
  const got = found.filter((r) => r !== null).length;
  if (got < Math.min(MIN_TERMS_FOUND, expected)) problems.push(`only found ${got} of ${expected} rates`);
  found.forEach((r, i) => {
    if (r === null) return;
    if (r < MIN_RATE || r > MAX_RATE) problems.push(`${TERMS[i]} rate ${r}% looks wrong`);
    const before = previous?.rates?.[i];
    if (typeof before === 'number' && Math.abs(r - before) > MAX_WEEKLY_MOVE) {
      problems.push(`${TERMS[i]} moved from ${before}% to ${r}% (more than ${MAX_WEEKLY_MOVE}%)`);
    }
  });
  return problems;
}

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(new Date()); // YYYY-MM-DD
const old = JSON.parse(readFileSync(FILE, 'utf8'));
const browser = await chromium.launch();
const context = await browser.newContext({
  userAgent: UA,
  locale: 'en-NZ',
  timezoneId: 'Pacific/Auckland',
});

const summary = [];
const lenders = [];
for (const lender of LENDERS) {
  const previous = old.lenders.find((l) => l.name === lender.name);
  let found = null;
  let problems = [];
  try {
    if (lender.name === 'ANZ') {
      try {
        found = await anzFromData();
        problems = check(lender, found, previous);
      } catch {
        found = null;
      }
    }
    if (!found || problems.length) {
      found = await readLender(context, lender);
      problems = check(lender, found, previous);
    }
  } catch (err) {
    problems = [`couldn't read the page (${err.message.split('\n')[0]})`];
  }

  if (problems.length) {
    lenders.push(previous ?? { name: lender.name, url: lender.url, rates: TERMS.map(() => null), checked: null });
    summary.push(`- ⚠️ **${lender.name}**: kept previous rates. ${problems.join('; ')}. Check ${lender.url}`);
  } else {
    const changed = previous ? found.filter((r, i) => r !== previous.rates[i]).length : found.length;
    lenders.push({ name: lender.name, url: lender.url, rates: found, checked: today });
    summary.push(`- ✅ **${lender.name}**: ${changed ? `${changed} rate${changed > 1 ? 's' : ''} changed` : 'no change'}. ${found.map((r, i) => `${TERMS[i]} ${r ?? 'n/a'}`).join(', ')}`);
  }
  console.log(summary.at(-1));
}
await browser.close();

writeFileSync(FILE, JSON.stringify({ collected: today, lenders }, null, 2) + '\n');

// Summary for the pull request description
if (process.env.GITHUB_OUTPUT) {
  const flagged = summary.some((s) => s.includes('⚠️'));
  appendFileSync(process.env.GITHUB_OUTPUT, `flagged=${flagged}\nsummary<<EOF\n${summary.join('\n')}\nEOF\n`);
}
