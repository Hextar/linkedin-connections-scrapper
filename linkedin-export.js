/*
 * LinkedIn connections -> XML
 * ---------------------------------------------------------------
 * 1. Open https://www.linkedin.com/mynetwork/invite-connect/connections/
 * 2. (Optional) sort by "Recently added".
 * 3. DevTools (F12 / Cmd+Opt+J) -> Console. Chrome may ask you to type
 *    `allow pasting` first.
 * 4. Paste this whole script, press Enter.
 *
 * It scrolls until every connection is loaded, then downloads
 * linkedin-connections-YYYY-MM-DD.xml
 *
 * Card structure targeted (LinkedIn 2026 UI):
 *   [componentkey^="ConnectionCard_"]
 *     a[href*="/in/"] (photo)
 *     a[href*="/in/"] > div > p (name) + div > p > span (headline)
 *     p "Connected on December 1, 2026"
 */
(async () => {
  const CONFIG = {
    autoLoadAll: true,     // scroll / click "Load more" until the list stops growing
    maxIdleRounds: 6,      // stop after N rounds with no new cards
    // Wait between scroll rounds = minDelayMs + random(0..jitterDelayMs),
    // so actions don't happen at a fixed rhythm. Default: 1.0–1.5 s.
    minDelayMs: 1000,
    jitterDelayMs: 500,
    maxProfiles: Infinity, // e.g. 200 to stop early
    formats: ['xml', 'csv'], // files to download; CSV is for Google Sheets / Excel

    // Only export connections made ON or AFTER this date (YYYY-MM-DD).
    // Set to '' to export everything.
    since: '2026-06-01',
    // Stop scrolling as soon as a card older than `since` appears.
    // Only correct when the list is sorted by "Recently added" — set to false otherwise.
    stopAtSince: true,
  };

  const CARD_SEL = '[componentkey^="ConnectionCard_"]';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nextDelay = () =>
    Math.max(0, CONFIG.minDelayMs) + Math.floor(Math.random() * (Math.max(0, CONFIG.jitterDelayMs) + 1));
  const log = (...a) => console.log('%c[LI→XML]', 'color:#0a66c2;font-weight:bold', ...a);
  const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

  // ---------- helpers -------------------------------------------------------
  const slugOf = (href) => {
    try {
      const m = new URL(href, location.origin).pathname.match(/^\/in\/([^/?#]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    } catch { return null; }
  };

  const DATE_LINE = /(connected on|collegat[oi] il|collegamento (?:effettuato |stabilito )?il|connesso il)/i;

  const MONTHS = {
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7,
    august: 8, september: 9, october: 10, november: 11, december: 12,
    jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
    gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6, luglio: 7,
    agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
    gen: 1, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, dic: 12,
  };
  const pad = (n) => String(n).padStart(2, '0');

  // "Connected on December 1, 2026" / "Collegato il 1 dicembre 2026" -> "2026-12-01"
  function parseDate(text) {
    const t = (text || '').toLowerCase().replace(/[,.]/g, ' ').replace(/\s+/g, ' ');
    let m;
    if ((m = t.match(/([a-zà-ù]+) (\d{1,2}) (\d{4})/)) && MONTHS[m[1]])
      return `${m[3]}-${pad(MONTHS[m[1]])}-${pad(m[2])}`;
    if ((m = t.match(/(\d{1,2}) ([a-zà-ù]+) (\d{4})/)) && MONTHS[m[2]])
      return `${m[3]}-${pad(MONTHS[m[2]])}-${pad(m[1])}`;
    if ((m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)))
      return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    return '';
  }

  // "CEO presso NV Group Srl" -> { position: "CEO", company: "NV Group Srl" }
  function splitHeadline(headline) {
    if (!headline) return { position: '', company: '' };
    const m = headline.match(/^(.*?)\s+(?:at|presso|c\/o)\s+(.+)$/i) ||
              headline.match(/^(.*?)\s*@\s*(.+)$/);
    if (m && m[1].trim()) {
      const company = m[2].split(/\s+[|·•–—]\s+|\s+-\s+/)[0].trim();
      return { position: m[1].trim(), company };
    }
    return { position: headline.trim(), company: '' };
  }

  function parseCard(card) {
    const links = [...card.querySelectorAll('a[href*="/in/"]')].filter((a) => slugOf(a.href));
    if (!links.length) return null;
    const slug = slugOf(links[0].href);
    // text link = the profile link that is not the photo
    const textLink = links.find((a) => !a.querySelector('figure, img, svg')) || links[0];

    const ps = [...textLink.querySelectorAll('p')];
    const name = txt(ps[0]) ||
      (textLink.closest(CARD_SEL)?.querySelector('img[alt]')?.alt || '')
        .replace(/[’']s profile picture$|^foto del profilo di /i, '').trim();
    const headline = txt(textLink.querySelector('span')) || txt(ps[1]);

    const dateRaw = txt([...card.querySelectorAll('p, span, time')]
      .find((el) => DATE_LINE.test(el.textContent || '')));

    const { position, company } = splitHeadline(headline);
    return {
      url: `https://www.linkedin.com/in/${encodeURIComponent(slug)}/`,
      name, headline, position, company,
      doa: parseDate(dateRaw),
      doaRaw: dateRaw.replace(DATE_LINE, '').trim(),
    };
  }

  // ---------- 1. load everything -------------------------------------------
  const countCards = () => document.querySelectorAll(CARD_SEL).length;

  if (CONFIG.autoLoadAll) {
    log('Loading all connections… keep this tab in the foreground.');
    let idle = 0, last = countCards();
    while (idle < CONFIG.maxIdleRounds && last < CONFIG.maxProfiles) {
      const cards = document.querySelectorAll(CARD_SEL);
      cards[cards.length - 1]?.scrollIntoView({ block: 'end' });
      window.scrollTo(0, document.body.scrollHeight);
      document.querySelectorAll('main, [role="main"]')
        .forEach((el) => { el.scrollTop = el.scrollHeight; });

      const more = [...document.querySelectorAll('button')].find((b) =>
        /^(show more results|load more|show more|mostra altri risultati|carica altri|mostra altro|visualizza altri risultati)$/i
          .test(txt(b)) && !b.disabled
      );
      if (more) more.click();

      await sleep(nextDelay());
      const now = countCards();
      if (now > last) { idle = 0; last = now; log(`${now} connections loaded`); }
      else idle++;

      if (CONFIG.since && CONFIG.stopAtSince) {
        const all = document.querySelectorAll(CARD_SEL);
        const lastDoa = all.length ? parseCard(all[all.length - 1])?.doa : '';
        if (lastDoa && lastDoa < CONFIG.since) {
          log(`Reached ${lastDoa}, older than ${CONFIG.since}: stopping scroll.`);
          break;
        }
      }
    }
  }

  // ---------- 2. extract ----------------------------------------------------
  const seen = new Map();
  for (const card of document.querySelectorAll(CARD_SEL)) {
    const row = parseCard(card);
    if (row && !seen.has(row.url)) seen.set(row.url, row);
    if (seen.size >= CONFIG.maxProfiles) break;
  }
  const all = [...seen.values()];
  if (!all.length) {
    console.warn('[LI→XML] No connection cards found (selector ' + CARD_SEL + '). ' +
      'Are you on the Connections page? LinkedIn may have changed its layout.');
    return;
  }
  // keep cards on/after `since`; keep undated ones too (better than losing them silently)
  const rows = CONFIG.since ? all.filter((r) => !r.doa || r.doa >= CONFIG.since) : all;
  const undated = rows.filter((r) => !r.doa).length;
  if (CONFIG.since) log(`${rows.length} of ${all.length} connections are on/after ${CONFIG.since}.`);
  if (undated) console.warn(`[LI→XML] ${undated} connection(s) had no readable date and were kept.`);
  if (!rows.length) { console.warn('[LI→XML] Nothing to export after the date filter.'); return; }

  // ---------- 3. build XML --------------------------------------------------
  const esc = (s = '') => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  const today = new Date().toISOString().slice(0, 10);
  const xml =
`<?xml version="1.0" encoding="UTF-8"?>
<connections exported="${today}"${CONFIG.since ? ` since="${CONFIG.since}"` : ""} count="${rows.length}">
${rows.map((r) => `  <connection>
    <linkedinUrl>${esc(r.url)}</linkedinUrl>
    <name>${esc(r.name)}</name>
    <position>${esc(r.position)}</position>
    <company>${esc(r.company)}</company>
    <headline>${esc(r.headline)}</headline>
    <doa raw="${esc(r.doaRaw)}">${esc(r.doa)}</doa>
  </connection>`).join('\n')}
</connections>
`;

  // ---------- 4. CSV --------------------------------------------------------
  const csvCell = (s = '') => /[",\n\r]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s);
  const csv = '﻿' + [
    ['LinkedIn URL', 'Name', 'Position', 'Company', 'Headline', 'DoA', 'DoA (raw)'],
    ...rows.map((r) => [r.url, r.name, r.position, r.company, r.headline, r.doa, r.doaRaw]),
  ].map((row) => row.map(csvCell).join(',')).join('\r\n');

  // ---------- 5. download ---------------------------------------------------
  const download = (content, type, ext) => {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([content], { type })),
      download: `linkedin-connections-${today}.${ext}`,
    });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  // Manual re-download helpers, in case the browser blocks one of the files
  window.liDownloadCsv = () => download(csv, 'text/csv;charset=utf-8', 'csv');
  window.liDownloadXml = () => download(xml, 'application/xml', 'xml');

  // CSV first: Chrome may block the 2nd automatic download ("multiple files")
  if (CONFIG.formats.includes('csv')) window.liDownloadCsv();
  if (CONFIG.formats.includes('xml')) {
    await sleep(800);
    window.liDownloadXml();
  }

  console.table(rows.slice(0, 20));
  log(`Done: ${rows.length} connections exported.`);
  log('File missing? Allow multiple downloads for linkedin.com, or run ' +
      'liDownloadCsv() / liDownloadXml() in this console.');
})();