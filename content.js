/* =====================================================================
 * Som++ — v2 (content script)
 *
 * Built against the *real* SOMtoday weekly schedule DOM:
 *
 *   sl-rooster
 *     └ .container  (--uur-height: 84px, --aantal-uur-blokken: 13)
 *         ├ sl-rooster-week-header
 *         │    └ .dagen > .dag > p[aria-label="maandag 26-oktober"]
 *         └ sl-rooster-weken
 *              ├ sl-rooster-tijden   (gutter)
 *              └ sl-rooster-week[data-position]
 *                   └ sl-rooster-dag × 5
 *                        └ sl-rooster-item  (absolute, inline top/left/width/height)
 *
 * A lesson is parsed from the card's aria-label (ground truth), e.g.
 *   "wiskunde, 1e uur, 08:30 tot 09:20, Locatie: 184,
 *    De les is verplaatst (komt van ma 9:20u)."
 * with the visible .titel / hmy-pill / .locatie as fallback.
 *
 * Everything the extension draws re-uses SOMtoday's own design tokens
 * (see inject.css), so it follows the school colour scheme and dark mode.
 * ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_LOADED__) return;
  window.__SCE_LOADED__ = true;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';
  const DAY_KEYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
  const DAY_NAMES = {
    ma: 'maandag', di: 'dinsdag', wo: 'woensdag', do: 'donderdag',
    vr: 'vrijdag', za: 'zaterdag', zo: 'zondag',
  };

  /* Standard SOMtoday bell schedule (minutes from midnight). Real times
     found on the page always win over this table.

     Tot het 9e uur: veel scholen hebben een 8e en een 9e uur (nadat het 7e
     eindigt om 15:20), en die moeten gewoon te kiezen zijn als je een les
     toevoegt of verplaatst. */
  const SLOT_TIMES = [
    [8 * 60 + 30, 9 * 60 + 20],
    [9 * 60 + 20, 10 * 60 + 10],
    [10 * 60 + 30, 11 * 60 + 20],
    [11 * 60 + 20, 12 * 60 + 10],
    [12 * 60 + 40, 13 * 60 + 30],
    [13 * 60 + 30, 14 * 60 + 20],
    [14 * 60 + 30, 15 * 60 + 20],
    [15 * 60 + 20, 16 * 60 + 10],
    [16 * 60 + 10, 17 * 60],
  ];

  /* Hoeveel lesuren biedt deze school? Altijd minstens tot en met het 9e uur,
     en meer als er op de pagina al een les in een later uur staat (10e, 11e …).
     Zo loopt de keuzelijst mee met wat het rooster echt aankan. */
  const MIN_SLOTS = 9;
  const MAX_SLOTS = 12;

  const PEN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
  const PLUS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z"/></svg>';
  const CLOSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
  const CHEVRON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>';
  /* terugzetten: een cirkel met een pijl terug (hetzelfde idee als de
     "Herstel"-link in het venster, maar dan voor de hele week) */
  const RESET_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L7 6l5 5V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>';
  const EDIT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
  /* twee pijlen rond: "elke week opnieuw" */
  const REPEAT_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>';
  /* dezelfde pijl als merkteken op een kaart die elke week terugkomt */
  const RECUR_BADGE = REPEAT_SVG;
  /* huiswerk: een schrift met een lijntje erin */
  const HW_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm8 1.5V8h4.5L14 3.5zM8 12h8v2H8v-2zm0 4h6v2H8v-2z"/></svg>';
  const EDIT_OFF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z"/><path d="M20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/><path class="sce-slash-cut" d="M3.4 2.6 20.6 19.8"/><path class="sce-slash" d="M3.4 2.6 20.6 19.8"/></svg>';

  /* ------------------------------------------------------------------ */
  /* helpers                                                            */
  /* ------------------------------------------------------------------ */

  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  /* tekst uit de opslag nooit als HTML behandelen */
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function toMinutes(text) {
    const m = String(text).match(/(\d{1,2})[:.](\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  const fmtShort = (mins) => `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
  const fmtLong = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  const uid = () => 'x' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

  function debounce(fn, ms) {
    let t = 0;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  const isOurNode = (node) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(el && el.closest && el.closest('.calendar-edit-pen, .sce-modal, .sce-toast, .sce-fab, .sce-fab-stack, .sce-fab-edit, .sce-fab-add, .sce-toolbar-edit, .sce-toolbar-add, .sce-toolbar-reset, [data-sce-synth]'));
  };

  /* ------------------------------------------------------------------ */
  /* storage — chrome.storage.local with a localStorage fallback        */
  /* ------------------------------------------------------------------ */

  const hasChromeStorage = () => {
    try {
      return !!(window.chrome && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };

  const storageKind = hasChromeStorage() ? 'chrome' : 'local';

  function chromeGet(key) {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(key, (value) => {
          if (chrome.runtime && chrome.runtime.lastError) return resolve({});
          resolve(value || {});
        });
      } catch (e) {
        resolve({});
      }
    });
  }

  /* Schrijfacties lopen via chrome.storage.local. De laatste fout staat op
     <html>, zodat de popup en de tests kunnen zien of de opslag meedeed. */
  function chromeSet(value) {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set(value, () => {
          const err = chrome.runtime && chrome.runtime.lastError;
          document.documentElement.dataset.sceWriteError = err ? err.message : '';
          resolve(!err);
        });
      } catch (e) {
        document.documentElement.dataset.sceWriteError = 'throw:' + e.message;
        resolve(false);
      }
    });
  }

  function normalizeState(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    /* Alles wat een ander onderdeel in `sceState` bewaart (het thema en de
       achtergrond van mod.js, de cijfers, de planning) laten we staan: het
       rooster schrijft alleen zijn eigen twee blokken terug. */
    return {
      ...s,
      version: 2,
      pages: s.pages && typeof s.pages === 'object' ? s.pages : {},
      /* blokken die je op elke week zet ("Elke week" in het huiswerkvenster);
         ze staan naast de blokken van één week, niet erin */
      recurring: Array.isArray(s.recurring) ? s.recurring : [],
      settings: { pens: true, ...(s.settings || {}) },
    };
  }

  function readState() {
    if (storageKind === 'chrome') {
      return chromeGet(STORE_KEY).then((raw) => normalizeState(raw && raw[STORE_KEY]));
    }
    try {
      return Promise.resolve(normalizeState(JSON.parse(localStorage.getItem(STORE_KEY) || 'null')));
    } catch (e) {
      return Promise.resolve(normalizeState(null));
    }
  }

  let state = normalizeState(null);
  let page = null;
  let persistedState = null;
  let persistQueue = Promise.resolve();

  const copyState = (value) => {
    try { return JSON.parse(JSON.stringify(value || {})); } catch (e) { return {}; }
  };

  function mergeContentChanges(latestRaw, snapshot, baseline) {
    const latest = normalizeState(latestRaw);
    const before = baseline || normalizeState(null);
    const beforePages = before.pages || {};
    const afterPages = snapshot.pages || {};
    const mergedPages = { ...(latest.pages || {}) };
    new Set([...Object.keys(beforePages), ...Object.keys(afterPages)]).forEach((key) => {
      if (JSON.stringify(beforePages[key]) === JSON.stringify(afterPages[key])) return;
      if (Object.prototype.hasOwnProperty.call(afterPages, key)) mergedPages[key] = afterPages[key];
      else delete mergedPages[key];
    });
    const settings = { ...(latest.settings || {}) };
    ['pens', 'huiswerkModus'].forEach((key) => {
      if ((before.settings || {})[key] === (snapshot.settings || {})[key]) return;
      if (Object.prototype.hasOwnProperty.call(snapshot.settings || {}, key)) settings[key] = snapshot.settings[key];
      else delete settings[key];
    });
    return {
      ...latest,
      pages: mergedPages,
      recurring: JSON.stringify(before.recurring || []) === JSON.stringify(snapshot.recurring || [])
        ? latest.recurring
        : snapshot.recurring,
      settings,
    };
  }

  function ensurePage(key) {
    if (!state.pages[key]) state.pages[key] = { overrides: {}, added: [] };
    const p = state.pages[key];
    if (!p.overrides || typeof p.overrides !== 'object') p.overrides = {};
    if (!Array.isArray(p.added)) p.added = [];
    page = p;
    return p;
  }

  function persist() {
    const snapshot = copyState(state);
    if (storageKind === 'chrome') {
      persistQueue = persistQueue.catch(() => {}).then(async () => {
        const stored = await chromeGet(STORE_KEY);
        const latestRaw = stored && stored[STORE_KEY] ? stored[STORE_KEY] : {};
        const merged = mergeContentChanges(latestRaw, snapshot, persistedState);
        const ok = await chromeSet({ [STORE_KEY]: merged });
        if (ok) persistedState = copyState(merged);
      });
      return persistQueue;
    }
    try {
      let latestRaw = {};
      try { latestRaw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { /* fresh state */ }
      const merged = mergeContentChanges(latestRaw, snapshot, persistedState);
      localStorage.setItem(STORE_KEY, JSON.stringify(merged));
      persistedState = copyState(merged);
    } catch (e) {
      /* quota — ignore */
    }
    return undefined;
  }

  function adoptState(raw) {
    state = normalizeState(raw);
    persistedState = copyState(state);
    page = ctx && ctx.pageKey ? state.pages[ctx.pageKey] || null : page;
  }

  const editCount = () => (page ? Object.keys(page.overrides).length + page.added.length : 0);

  /* ------------------------------------------------------------------ */
  /* reading the grid                                                   */
  /* ------------------------------------------------------------------ */

  function weekKeyFromPage() {
    const el = document.querySelector('sl-rooster-week-header .weeknummer, .weeknummer');
    const raw = el ? el.getAttribute('aria-label') || el.textContent || '' : '';
    const m = raw.match(/(\d{1,2})/);
    if (m) return 'w' + m[1].padStart(2, '0');

    let date = null;
    try {
      const p = new URLSearchParams(location.search).get('peildatum');
      if (p) date = new Date(p + 'T12:00:00');
    } catch (e) {
      /* noop */
    }
    if (!date || isNaN(date)) date = new Date();
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return 'w' + String(week).padStart(2, '0');
  }

  function pageKeyFor(weekKey) {
    const origin = location.origin && location.origin !== 'null' ? location.origin : '';
    return `${origin}${location.pathname}::${weekKey}`;
  }

  function gridMetrics(weekEl) {
    const fallback = { originY: 168, rowH: 84, anchor: 8 * 60 };
    const root = weekEl || document.querySelector('sl-rooster-week');
    const day = root && root.querySelector('sl-rooster-dag');
    if (!day) return fallback;

    const rows = [...day.querySelectorAll('.uur')];
    if (!rows.length) return fallback;

    const rowH = rows[0].offsetHeight || 84;
    const gutter = [...document.querySelectorAll('sl-rooster-tijden .uur')];
    let idx = gutter.findIndex((u) => /^0?8[:.]00$/.test(norm(u.textContent)));
    if (idx < 0 || idx >= rows.length) idx = Math.min(2, rows.length - 1);

    const dayRect = day.getBoundingClientRect();
    const anchorRect = rows[idx].getBoundingClientRect();
    const originY = anchorRect.top - dayRect.top;
    return {
      originY: Number.isFinite(originY) ? originY : fallback.originY,
      rowH: rowH || fallback.rowH,
      anchor: 8 * 60,
    };
  }

  function boxFor(start, end, grid) {
    const g = grid || (ctx && ctx.grid) || { originY: 168, rowH: 84, anchor: 480 };
    const pxPerMin = g.rowH / 60;
    const top = g.originY + (start - g.anchor) * pxPerMin;
    const height = Math.max(24, (end - start) * pxPerMin - 4);
    return { top: Math.round(top * 100) / 100, height: Math.round(height * 100) / 100 };
  }

  /* SOMtoday is een SPA: als je van het rooster naar een andere pagina gaat,
     laat Angular het rooster soms gewoon in de DOM staan (verborgen). Zonder
     deze controle zouden onze knoppen — en het zwevende bewerk-knopje rechts-
     onder — op elke pagina blijven staan. */
  function visibleInPage(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest && el.closest('[aria-hidden="true"], [inert]')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const box = el.getBoundingClientRect();
    return box.width > 8 && box.height > 8;
  }

  function readWeek() {
    const weeks = [...document.querySelectorAll('sl-rooster-week')];
    let weekEl = weeks.find((w) => w.getAttribute('aria-hidden') !== 'true' && !w.inert);
    if (!weekEl) weekEl = weeks.find((w) => w.dataset.position === 'center');
    if (!weekEl) weekEl = weeks[0];
    if (!weekEl) return null;

    const dayEls = [...weekEl.querySelectorAll('sl-rooster-dag')];
    if (!dayEls.length) return null;

    // het rooster is er wel, maar je ziet het niet: dan zijn we op een andere
    // pagina en doen we niets
    if (!visibleInPage(weekEl)) return null;

    const headerDays = [...document.querySelectorAll('sl-rooster-week-header .dagen .dag')];
    const days = dayEls.map((el, i) => {
      const holder = headerDays[i];
      const p = holder ? holder.querySelector('p[aria-label], p') : null;
      const rawLabel = p ? p.getAttribute('aria-label') || norm(p.textContent) : '';
      const nameFromLabel = norm(rawLabel).split(' ')[0].toLowerCase();
      const keyFromLabel = Object.keys(DAY_NAMES).find((k) => DAY_NAMES[k] === nameFromLabel);
      const num = p && p.querySelector('.nummer') ? norm(p.querySelector('.nummer').textContent) : '';
      const short = holder && holder.querySelector('.dag-naam.dag-kort');
      const title = nameFromLabel
        ? nameFromLabel.charAt(0).toUpperCase() + nameFromLabel.slice(1) + (num ? ` ${num}` : '')
        : short
          ? norm(short.textContent)
          : DAY_KEYS[i];
      return { key: keyFromLabel || DAY_KEYS[i] || 'ma', el, index: i, title, label: rawLabel };
    });

    /* de strook links (de tijdkolom) is breder dan SOMtoday's eigen kolom:
       we meten hem hier en geven hem aan de CSS, zodat de tijdkolom hem
       helemaal vult en er niets meer afgesneden wordt */
    try {
      /* de strook loopt vanaf de linkerkant van de weken-laag tot de eerste dag */
      const houder = weekEl.closest('sl-rooster-weken') || weekEl.parentElement || weekEl;
      const left = houder.getBoundingClientRect().left;
      const firstLeft = dayEls[0].getBoundingClientRect().left;
      const gutter = Math.max(0, Math.round(firstLeft - left));
      if (gutter > 0) document.documentElement.style.setProperty('--sce-gutter', `${gutter}px`);
    } catch (e) {
      /* geen meting: dan doet de CSS het met zijn standaardbreedte */
    }

    const weekKey = weekKeyFromPage();
    return {
      el: weekEl,
      days,
      weekKey,
      pageKey: pageKeyFor(weekKey),
      grid: gridMetrics(weekEl),
      timeMap: new Map(),
    };
  }

  /* ------------------------------------------------------------------ */
  /* parsing a lesson card                                              */
  /* ------------------------------------------------------------------ */

  const NOTE_MARKERS = [
    /Heeft huiswerk/i,
    /De les is verplaatst/i,
    /Het lokaal is gewijzigd/i,
    /De docent is vervangen/i,
    /De les is uitgevallen/i,
    /De les vervalt/i,
    /Let op/i,
  ];

  function splitRoomAndNotes(rest) {
    const out = { room: '', notes: '', teacher: '' };
    let text = norm(rest);
    if (!text) return out;

    if (/^Locatie\s*:/i.test(text)) {
      text = text.replace(/^Locatie\s*:\s*/i, '');
      let cut = -1;
      NOTE_MARKERS.forEach((re) => {
        const m = text.match(re);
        if (m && m.index != null) {
          let i = m.index;
          while (i > 0 && /[\s,]/.test(text[i - 1])) i -= 1;
          if (cut === -1 || i < cut) cut = i;
        }
      });
      out.room = norm(cut === -1 ? text : text.slice(0, cut)).replace(/[,\s]+$/, '');
      out.notes = cut === -1 ? '' : norm(text.slice(cut));
    } else {
      out.notes = text;
    }

    // "Docent: ev" / "Docent ev" — never the "de docent is vervangen (was …)"
    // notice, which is about the *old* teacher.
    const teacher =
      out.room.match(/[,;]?\s*Docent\s*:\s*([^,;]+)/i) ||
      out.room.match(/^Docent\s+([^,;]+)$/i) ||
      out.notes.match(/[,;]?\s*Docent\s*:\s*([^,;]+)/i);
    if (teacher) {
      out.teacher = norm(teacher[1]);
      out.room = norm(out.room.replace(teacher[0], '')).replace(/[,\s]+$/, '');
      out.notes = norm(out.notes.replace(teacher[0], '')).replace(/[,\s]+$/, '');
    }
    return out;
  }

  function parseAriaLabel(label) {
    const m = String(label).match(
      /^(.+?),\s*(\d{1,2})(?:e|de|ste)?\s*uur\s*,\s*(\d{1,2}[:.]\d{2})\s*(?:tot|–|-|t\/m)\s*(\d{1,2}[:.]\d{2})\s*(?:,\s*([\s\S]*))?$/i
    );
    if (!m) return null;
    const { room, notes, teacher } = splitRoomAndNotes(m[5] || '');
    return {
      subject: norm(m[1]),
      slot: Number(m[2]),
      start: toMinutes(m[3]),
      end: toMinutes(m[4]),
      room,
      notes,
      teacher,
    };
  }

  function parseCardDom(el) {
    const titel = el.querySelector('.bovenregel .titel, .titel');
    const subject = titel ? norm(titel.textContent) : '';
    const locEl = el.querySelector('.locatie');
    const room = locEl ? norm(locEl.textContent) : '';

    let slot = 0;
    let start = null;

    const pill = el.querySelector('hmy-pill, hmy-icon-pill, .compact-pill');
    if (pill) {
      const small = pill.querySelector('.opacity-80');
      if (small) slot = parseInt(norm(small.textContent), 10) || 0;
      if (!slot) {
        const m = norm(pill.textContent).match(/(\d{1,2})\s*e\b/i);
        if (m) slot = Number(m[1]);
      }
      const times = [...pill.querySelectorAll('span')].filter((s) => !s.querySelector('span'));
      for (const t of times) {
        const mm = toMinutes(norm(t.textContent));
        if (mm != null && !start) start = mm;
      }
    }
    return { subject, room, slot, start, end: null, notes: '' };
  }

  function parseNotes(notesText, el) {
    const notes = [];
    const text = norm(notesText);
    const add = (id, label) => {
      if (!notes.some((n) => n.id === id)) notes.push({ id, label });
    };
    if (/Heeft huiswerk/i.test(text)) add('homework', 'Heeft huiswerk');
    const moved = text.match(/De les is verplaatst \(komt van ([^)]+)\)/i);
    if (moved) add('moved', `Verplaatst van ${norm(moved[1])}`);
    const room = text.match(/Het lokaal is gewijzigd \(was ([^)]+)\)/i);
    if (room) add('room', `Lokaal was ${norm(room[1])}`);
    const teacher = text.match(/De docent is vervangen \(was ([^)]+)\)/i);
    if (teacher) add('teacher', `Docent was ${norm(teacher[1])}`);
    if (/uitgevallen|vervalt/i.test(text)) add('cancelled', 'Vervallen');

    const classes = el ? el.className || '' : '';
    if (/\bwijziging\b/.test(classes)) add('changed', 'Gewijzigd');
    if (/\buitgevallen\b/.test(classes)) add('cancelled', 'Vervallen');
    if (/\bkwt\b/.test(classes)) add('kwt', 'KWT');
    if (/\bingeschreven\b/.test(classes)) add('enrolled', 'Ingeschreven');
    if (/\bdisabled\b/.test(classes)) add('disabled', 'Niet actief');
    return notes;
  }

  /* The DOM is edited in place, so remember the pristine card once. */
  function pristine(el) {
    if (!el.dataset.sceOrig) {
      const pill = el.querySelector('hmy-pill');
      const small = pill && pill.querySelector('.opacity-80');
      const timeSpan = pill ? [...pill.querySelectorAll('span')].filter((s) => !s.querySelector('span')).pop() : null;
      el.dataset.sceOrig = JSON.stringify({
        aria: el.getAttribute('aria-label') || '',
        title: norm((el.querySelector('.titel') || {}).textContent || ''),
        room: norm((el.querySelector('.locatie') || {}).textContent || ''),
        top: el.style.top || '',
        height: el.style.height || '',
        pillSlot: small ? norm(small.textContent) : '',
        pillTime: timeSpan ? norm(timeSpan.textContent) : '',
      });
    }
    try {
      return JSON.parse(el.dataset.sceOrig);
    } catch (e) {
      return null;
    }
  }

  function parseItem(el, ctx, dayInfo) {
    const orig = pristine(el);
    const label = (orig && orig.aria) || el.getAttribute('aria-label') || '';
    let data = label ? parseAriaLabel(label) : null;
    const dom = parseCardDom(el);

    if (!data || !data.subject) {
      data = {
        subject: dom.subject || (data && data.subject) || '',
        slot: (data && data.slot) || dom.slot || 0,
        start: (data && data.start) || dom.start || null,
        end: (data && data.end) || dom.end || null,
        room: (data && data.room) || dom.room || '',
        notes: (data && data.notes) || '',
        teacher: (data && data.teacher) || '',
      };
    }

    let slot = data.slot || 0;
    let start = data.start;
    let end = data.end;

    if (!slot) {
      const top = parseFloat((orig && orig.top) || el.style.top) || 0;
      const g = ctx.grid;
      const mins = g.anchor + (top - g.originY) / (g.rowH / 60);
      const det = SLOT_TIMES.findIndex(([s]) => Math.abs(s - mins) < 12);
      slot = det >= 0 ? det + 1 : Math.max(1, Math.round((mins - 8 * 60) / 60) + 1);
    }
    if (start == null) start = slotTimes(slot, ctx).start;
    if (end == null) end = slotTimes(slot, ctx).end;

    const lesson = {
      source: 'dom',
      el,
      day: dayInfo.key,
      dayIndex: dayInfo.index,
      dayTitle: dayInfo.title,
      subject: data.subject || 'Onbekend',
      room: data.room || '',
      teacher: data.teacher || '',
      slot,
      start,
      end,
      notes: parseNotes(data.notes, el),
      states: (el.className || '').split(/\s+/).filter((c) => c && c !== 'ng-star-inserted'),
      ariaLabel: label,
    };
    if (lesson.notes.some((n) => n.id === 'cancelled')) lesson.cancelled = true;
    return lesson;
  }

  function slotTimes(slot, c) {
    const t = c && c.timeMap && c.timeMap.get(slot);
    if (t) return t;
    const n = Math.max(1, Math.round(Number(slot) || 1));
    if (SLOT_TIMES[n - 1]) return { start: SLOT_TIMES[n - 1][0], end: SLOT_TIMES[n - 1][1] };
    // voorbij de tabel: reken door met blokken van een uur
    const last = SLOT_TIMES[SLOT_TIMES.length - 1];
    const start = last[0] + (n - SLOT_TIMES.length) * 60;
    return { start, end: start + (last[1] - last[0]) };
  }

  /* het aantal lesuren dat we aanbieden (zie MIN_SLOTS/MAX_SLOTS) */
  function slotCount(c) {
    let count = Math.max(MIN_SLOTS, SLOT_TIMES.length);
    byBase.forEach((rec) => {
      if (rec && rec.slot > count) count = rec.slot;
    });
    const now = c || ctx;
    if (now && now.timeMap) {
      now.timeMap.forEach((_, slot) => {
        if (slot > count) count = slot;
      });
    }
    return Math.min(MAX_SLOTS, count);
  }

  /* de regel onder de titel: bij een les het lokaal, bij huiswerk de duur en
     de taak erachter */
  function cardLine(rec) {
    if (rec.kind !== 'huiswerk') return rec.room || '';
    const bits = [];
    if (Number(rec.minutes) >= 40) bits.push(`${rec.minutes} min`);
    if (rec.title) bits.push(rec.title);
    return bits.join(' · ');
  }

  function buildAriaLabel(rec) {
    const what = rec.kind === 'huiswerk' ? `Huiswerk ${rec.subject || ''}`.trim() : rec.subject || 'Les';
    const parts = [what, `${rec.slot}e uur`, `${fmtLong(rec.start)} tot ${fmtLong(rec.end)}`];
    if (rec.recur) parts.push('elke week');
    if (rec.kind === 'huiswerk' && rec.minutes) parts.splice(1, 0, `${rec.minutes} minuten`);
    if (rec.room) parts.push(`Locatie: ${rec.room}`);
    if (rec.teacher) parts.push(`Docent: ${rec.teacher}`);
    return parts.join(', ');
  }

  /* ------------------------------------------------------------------ */
  /* writing into a native card                                         */
  /* ------------------------------------------------------------------ */

  function titleNode(el) {
    const titel = el.querySelector('.bovenregel .titel, .titel');
    if (!titel) return null;
    let node = [...titel.childNodes].find((n) => n.nodeType === 3 && norm(n.textContent));
    if (!node) {
      node = document.createTextNode(' ');
      titel.appendChild(node);
    }
    return node;
  }

  function setTitle(el, value) {
    const node = titleNode(el);
    if (node) node.nodeValue = ` ${value} `;
  }

  function setRoom(el, value) {
    const onder = el.querySelector('.onderregel');
    if (!onder) return;
    let loc = onder.querySelector('.locatie');
    if (!loc) {
      if (!value) return;
      const template = document.querySelector('sl-rooster-item:not([data-sce-synth]) .locatie');
      loc = document.createElement('span');
      if (template) {
        [...template.attributes].forEach((a) => {
          if (a.name.startsWith('_ng')) loc.setAttribute(a.name, a.value);
        });
        loc.className = template.className;
      } else {
        loc.className = 'locatie';
      }
      onder.appendChild(loc);
    }
    loc.textContent = value;
    loc.style.display = value ? '' : 'none';
  }

  /* De docent hoort **niet** op de kaart. In SOMtoday staat onder de titel
     alleen het lokaal; een tweede regel met de docent eronder maakte de kaart
     onrustig (en na het bewerken van een les zag je hem opeens staan). De
     docent blijft wel bewaard — in het bewerkvenster en in het aria-label,
     zodat je hem hoort als je de kaart voorleest. Wat hier ooit stond, ruimen
     we op.

     Sinds 5.4.8 ruimen we ook op wat *niet* van ons is: staat er in de echte
     SOMtoday-DOM toch een docentregel onder het lokaal (een eigen klasse,
     "Docent: …" of gewoon de naam als losse tekst), dan gaat die ook weg. Op
     een lesuur zie je zo altijd precies wat SOMtoday zelf laat zien: het vak
     en het lokaal. */
  const TEACHER_WORD = /^(docent|leraar|teacher)\b/i;

  function stripTeacherLine(el, teacher) {
    const onder = el.querySelector('.onderregel');
    if (!onder) return;
    const want = norm(teacher || '');
    const isTeacherish = (node) => {
      const cls = node.getAttribute ? String(node.getAttribute('class') || '') : '';
      const txt = norm(node.textContent);
      if (!txt) return false;
      if (/docent|leraar|teacher/i.test(cls)) return true;
      if (TEACHER_WORD.test(txt)) return true;
      return !!want && (txt === want || txt === `Docent: ${want}` || txt === `Locatie: ${want}`);
    };
    const room = onder.querySelector('.locatie');
    const roomTxt = norm(room && room.textContent);
    const keep = (child) => child === room || child.matches('button, a, input, hmy-pill, .sce-pill, .sce-hw-repeat');
    [...onder.children].forEach((child) => {
      if (keep(child)) return;
      if (child.classList.contains('sce-docent') || isTeacherish(child)) return child.remove();
      /* staat het lokaal er al, dan is al het andere in deze regel extra
         (een docentregel van SOMtoday, een tweede notitie): weg ermee */
      if (roomTxt && norm(child.textContent)) child.remove();
    });
    [...onder.childNodes].forEach((node) => {
      if (node.nodeType !== 3) return;
      if (!norm(node.textContent)) return;
      if (roomTxt || isTeacherish(node)) node.remove();
    });
  }

  function setTeacher(el, teacher) {
    el.querySelectorAll('.sce-docent, .sce-teacher-nickname').forEach((n) => n.remove());
    const rec = teacher != null ? { teacher } : null;
    let known = rec ? rec.teacher : '';
    if (!known) {
      const label = el.getAttribute('aria-label') || '';
      const m = label.match(/Docent\s*:\s*([^,]+)/i);
      if (m) known = norm(m[1]);
    }
    stripTeacherLine(el, known);
    /* In bewerkmodus is de docentnaam een directe ingang naar de leseditor.
       Daar kan de leerling per les zijn nickname opslaan; buiten die modus
       blijft de kaart net zo rustig als SOMtoday's origineel. */
    const onder = el.querySelector('.onderregel');
    if (editModeOn() && norm(known) && onder) {
      const nickname = document.createElement('button');
      nickname.type = 'button';
      nickname.className = 'sce-teacher-nickname';
      nickname.textContent = norm(known);
      nickname.title = `Docentnaam aanpassen: ${norm(known)}`;
      nickname.setAttribute('aria-label', `Docent ${norm(known)} bewerken`);
      onder.appendChild(nickname);
    }
    delete el.dataset.sceHasTeacher;
  }

  function setPill(el, rec) {
    const pill = el.querySelector('hmy-pill');
    if (!pill) return;
    const small = pill.querySelector('.opacity-80');
    if (small) small.textContent = `${rec.slot}e`;
    const timeSpan = [...pill.querySelectorAll('span')].filter((s) => !s.querySelector('span')).pop();
    if (timeSpan) timeSpan.textContent = fmtShort(rec.start);
  }

  const TEST_HOUR_WORDS = /(toets|proefwerk|repetitie|examen|mondeling|practicum)/i;

  function isTestHour(rec, override) {
    if (override && typeof override.testHour === 'boolean') return override.testHour;
    if (rec && typeof rec.testHour === 'boolean') return rec.testHour;
    return TEST_HOUR_WORDS.test(`${rec && rec.subject || ''} ${rec && rec.ariaLabel || ''} ${rec && rec.title || ''}`);
  }

  function paintTestHour(el, rec, override) {
    if (!el) return false;
    const marked = isTestHour(rec, override);
    el.dataset.sceToetsManaged = '1';
    el.dataset.sceToets = marked ? '1' : '0';
    el.classList.toggle('sce-toets-uur', state.settings.roosterToetsen !== false && marked);
    /* Verwijder de oude tekstbadge als een bestaande kaart uit de vorige
       versie nog in de DOM staat. De toets herken je nu aan een zachte rode
       rand/gloed, zonder extra label naast de vaknaam. */
    el.querySelectorAll('.sce-toets-badge').forEach((badge) => badge.remove());
    return marked;
  }

  function applyToCard(el, rec, c) {
    const box = boxFor(rec.start, rec.end, c.grid);
    el.style.top = `${box.top}px`;
    el.style.height = `${box.height}px`;
    setTitle(el, rec.subject);
    setRoom(el, rec.room);
    setTeacher(el, rec.teacher);
    setPill(el, rec);
    el.setAttribute('aria-label', buildAriaLabel(rec));
    paintTestHour(el, rec, page.overrides[rec.base]);
    el.dataset.sceApplied = '1';
  }

  function restoreCard(el, orig) {
    el.classList.remove('sce-removed');
    if (orig) {
      const node = titleNode(el);
      if (node && orig.title) node.nodeValue = ` ${orig.title} `;
      const loc = el.querySelector('.locatie');
      if (loc) {
        loc.textContent = orig.room;
        loc.style.display = '';
      }
      const docent = el.querySelector('.sce-docent');
      if (docent) docent.remove();
      el.removeAttribute('data-sce-has-teacher');
      const pill = el.querySelector('hmy-pill');
      if (pill) {
        const small = pill.querySelector('.opacity-80');
        if (small && orig.pillSlot) small.textContent = orig.pillSlot;
        const timeSpan = [...pill.querySelectorAll('span')].filter((s) => !s.querySelector('span')).pop();
        if (timeSpan && orig.pillTime) timeSpan.textContent = orig.pillTime;
      }
      if (orig.top) el.style.top = orig.top;
      if (orig.height) el.style.height = orig.height;
      if (orig.aria) el.setAttribute('aria-label', orig.aria);
    }
    delete el.dataset.sceApplied;
  }

  /* ------------------------------------------------------------------ */
  /* schaduwvakken: de lege uren in de bewerkmodus                      */
  /* ------------------------------------------------------------------ */

  /* In de bewerkmodus is elk uur zonder les een knop: een zachte schaduw met
     een plusje. Je klikt erop en voegt daar meteen een les toe — geen keuzelijst
     met dagen en uren meer, de plek waar je klikt is de plek van de les. */
  const stop = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
  };

  const SHADOW_CLASS = 'sce-slot-shadow';

  function clearShadows() {
    document.querySelectorAll(`.${SHADOW_CLASS}`).forEach((n) => n.remove());
  }

  function occupiedSlots(dayKey) {
    const used = new Set();
    byBase.forEach((rec) => {
      if (!rec) return;
      const ov = page.overrides[rec.base] || {};
      if (ov.deleted) return;
      const movedDay = ov.day || rec.day;
      if (movedDay !== dayKey) return;
      used.add(Number(ov.slot || rec.slot) || 0);
    });
    page.added.forEach((item) => {
      if (item.day === dayKey) used.add(Number(item.slot) || 0);
    });
    return used;
  }

  /* De schaduwen worden steeds bijgewerkt (het rooster verandert onder ons
     door): bestaande vakken blijven staan en alleen wat écht anders is wordt
     aangepast. Zo knippert er niets en blijft een klik altijd op hetzelfde
     element landen. */
  function updateShadow(btn, day, n, box) {
    const top = `${box.top}px`;
    const height = `${Math.max(30, box.height)}px`;
    if (btn.style.top !== top) btn.style.top = top;
    if (btn.style.height !== height) btn.style.height = height;
    const t = slotTimes(n, ctx);
    const wat = hwOn() ? 'Huiswerk inplannen' : 'Les toevoegen';
    const label = `${wat} op ${DAY_NAMES[day.key] || day.title || day.key}, ${n}e uur (${fmtShort(t.start)} tot ${fmtShort(t.end)})`;
    if (btn.getAttribute('aria-label') !== label) {
      btn.setAttribute('aria-label', label);
      btn.title = `${wat} · ${n}e uur · ${fmtShort(t.start)}–${fmtShort(t.end)}`;
    }
    const text = btn.querySelector(`.${SHADOW_CLASS}-label`);
    const woord = hwOn() ? 'Huiswerk' : 'Les toevoegen';
    if (text && text.textContent !== woord) text.textContent = woord;
    const time = btn.querySelector(`.${SHADOW_CLASS}-time`);
    const tekstd = fmtShort(t.start);
    if (time && time.textContent !== tekstd) time.textContent = tekstd;
    return btn;
  }

  function makeShadow(day, n) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = SHADOW_CLASS;
    btn.dataset.sceSlot = String(n);
    btn.dataset.sceDay = day.key;
    btn.innerHTML = `<span class="${SHADOW_CLASS}-plus" aria-hidden="true">${PLUS_SVG}</span><span class="${SHADOW_CLASS}-label">Les toevoegen</span><span class="${SHADOW_CLASS}-time"></span>`;
    btn.addEventListener('pointerdown', stop, { passive: false });
    btn.addEventListener('mousedown', stop, { passive: false });
    btn.addEventListener('click', (ev) => {
      stop(ev);
      onShadowActivate(day.key, n);
    });
    return btn;
  }

  function renderShadows() {
    if (!ctx || !editModeOn()) {
      clearShadows();
      document.documentElement.dataset.sceShadows = '0';
      return 0;
    }
    const base = slotCount(ctx);
    let made = 0;
    ctx.days.forEach((day) => {
      const used = occupiedSlots(day.key);
      const host = day.el;
      if (!host) return;
      const cs = window.getComputedStyle(host);
      if (cs.position === 'static') host.style.position = 'relative';
      const keep = new Set();
      /* eerst de vakken die er al staan bijwerken */
      host.querySelectorAll(`:scope > .${SHADOW_CLASS}`).forEach((btn) => {
        const n = Number(btn.dataset.sceSlot) || 0;
        if (!n || n > base || used.has(n)) {
          btn.remove();
          return;
        }
        const t = slotTimes(n, ctx);
        updateShadow(btn, day, n, boxFor(t.start, t.end, ctx.grid));
        keep.add(n);
        made += 1;
      });
      for (let n = 1; n <= base; n += 1) {
        if (used.has(n) || keep.has(n)) continue;
        const t = slotTimes(n, ctx);
        const btn = makeShadow(day, n);
        updateShadow(btn, day, n, boxFor(t.start, t.end, ctx.grid));
        host.appendChild(btn);
        made += 1;
      }
    });
    document.documentElement.dataset.sceShadows = String(made);
    return made;
  }

  /* een klik op een bestaande les in de bewerkmodus opent onze eigen editor
     (SOMtoday zelf zou zijn detailpaneel openen) */
  function onCardClick(ev) {
    if (!ctx) return;
    /* Ingepland huiswerk blijft direct te openen; toegevoegde/verplaatste
       leskaarten volgen net als SOMtoday-vakken de bewerkmodus. */
    const huiswerk = ev.target.closest && ev.target.closest('.sce-hw-card');
    const synth = ev.target.closest && ev.target.closest('[data-sce-synth="1"]');
    if (!editModeOn() && !huiswerk) return;
    if (isOurNode(ev.target) && !huiswerk && !synth) return;
    /* een taak in je hand: elke klik in een dag legt hem daar neer */
    if (hwArmed) {
      const hit = hwTargetAt(ev.clientX, ev.clientY);
      if (hit) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        onShadowActivate(hit.day, hit.slot);
        return;
      }
    }
    const card = ev.target.closest && ev.target.closest('sl-rooster-item');
    if (!card || !ctx.el.contains(card)) return;
    const base = card.dataset.sceKey;
    if (!base) return;
    if (card.classList.contains('sce-removed')) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    openBase(base);
  }

  /* ------------------------------------------------------------------ */
  /* pen buttons                                                        */
  /* ------------------------------------------------------------------ */


  function ensurePen(el, base) {
    let pen = el.querySelector(':scope > .calendar-edit-pen');
    if (!pen) {
      pen = document.createElement('button');
      pen.type = 'button';
      pen.className = 'calendar-edit-pen';
      pen.innerHTML = PEN_SVG;
      pen.dataset.scePen = '1';
      ['pointerdown', 'mousedown', 'mouseup', 'touchstart'].forEach((t) =>
        pen.addEventListener(t, stop, { passive: false })
      );
      /* Een potloodje op een huiswerkblok hoort de huiswerk-editor te openen
         — niet het lesvenster. We kijken daarvoor naar het record zelf, want
         `openBase` gaat via de kaart en die kan net opnieuw getekend zijn. */
      const openPen = (ev) => {
        stop(ev);
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        const rec = byBase.get(base);
        if (rec && rec.kind === 'huiswerk') return openHWEdit(rec);
        if (rec && rec.source === 'added') return openAdded(rec.id);
        openBase(base);
      };
      pen.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
      });
      pen.addEventListener('click', openPen);
      pen.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') openPen(ev);
      });
      el.appendChild(pen);
    }
    pen.dataset.sceFor = base;
    const rec = byBase.get(base);
    if (rec) {
      pen.setAttribute('aria-label', `Les bewerken: ${rec.subject}, ${DAY_NAMES[rec.day] || rec.day} ${rec.slot}e uur`);
      pen.title = `Bewerk ${rec.subject} · ${DAY_NAMES[rec.day] || rec.day} ${rec.slot}e uur`;
    } else {
      pen.setAttribute('aria-label', 'Les bewerken');
      pen.title = 'Les bewerken';
    }
    /* Het potloodje hoort bij de bewerkmodus. Alleen ingeplande
       huiswerkblokken blijven buiten die modus direct bewerkbaar. */
    const eigen = !!(el && el.matches && el.matches('.sce-hw-card'));
    pen.hidden = !editModeOn() && !eigen;
    return pen;
  }

  /* ------------------------------------------------------------------ */
  /* synthetic cards (moved lessons + lessons added by the user)        */
  /* ------------------------------------------------------------------ */

  function nativeTemplate(c, dayKey) {
    const day = c.days.find((d) => d.key === dayKey) || c.days[0];
    const inDay = day ? [...day.el.querySelectorAll('sl-rooster-item:not([data-sce-synth])')] : [];
    if (inDay.length) return inDay[0];
    return c.el.querySelector('sl-rooster-item:not([data-sce-synth])') || null;
  }

  function buildCard(rec, c) {
    const template = nativeTemplate(c, rec.day);
    let card;

    if (template) {
      card = template.cloneNode(true);
      card.querySelectorAll('.calendar-edit-pen, [data-sce-synth]').forEach((n) => n.remove());
      card.classList.remove('wijziging', 'uitgevallen', 'kwt', 'ingeschreven', 'disabled', 'extra-small');
      card.classList.add('les');
      card.setAttribute(
        'class',
        [...new Set(card.className.split(/\s+/).filter((k) => k && k !== 'ng-star-inserted'))].join(' ')
      );
      Object.keys(card.dataset).forEach((k) => delete card.dataset[k]);
      card.removeAttribute('data-gtm');
      card.removeAttribute('tabindex');
      card.setAttribute('role', 'button');
      const icon = card.querySelector('.titel-icon');
      if (icon) icon.remove();
      card.querySelectorAll('sl-werkdruk-indicator').forEach((n) => n.remove());
      if (!card.querySelector('.locatie')) {
        const onder = card.querySelector('.onderregel');
        if (onder) {
          const span = document.createElement('span');
          span.className = 'locatie ng-star-inserted';
          onder.appendChild(span);
        }
      }
    } else {
      card = document.createElement('div');
      card.className = 'sce-native-card';
      card.innerHTML = `
        <div class="bovenregel">
          <span class="titel"></span>
          <span class="sce-pill"><span class="opacity-80"></span> <span></span></span>
        </div>
        <div class="onderregel"><span class="locatie"></span></div>`;
    }

    card.classList.add(rec.source === 'added' ? 'sce-added' : 'sce-moved');
    card.classList.toggle('sce-recurring', !!rec.recur);
    card.classList.toggle('sce-hw-card', rec.kind === 'huiswerk');
    card.dataset.sceSynth = '1';
    card.dataset.sceKey = rec.base;
    if (rec.kind === 'huiswerk') card.dataset.sceHw = '1';

    card.style.left = (template && template.style.left) || '0px';
    card.style.width = (template && template.style.width) || '230px';
    if (!template) card.style.maxWidth = 'calc(100% - 16px)';

    const box = boxFor(rec.start, rec.end, c.grid);
    card.style.top = `${box.top}px`;
    card.style.height = `${box.height}px`;
    if (rec.kind === 'huiswerk') {
      const preset = hwColor(rec.color);
      card.style.setProperty('--sce-hw-color', preset.color);
      card.dataset.sceHwMinutes = String(Number(rec.minutes) || 0);
      card.classList.toggle('sce-hw-card--compact', Number(rec.minutes) <= 20 || box.height < 48);
    }

    const titel = card.querySelector('.titel');
    if (titel) titel.textContent = ` ${rec.subject} `;
    const loc = card.querySelector('.locatie');
    if (loc) loc.textContent = cardLine(rec);
    if (rec.kind !== 'huiswerk') setTeacher(card, rec.teacher);

    const pill = card.querySelector('hmy-pill, .sce-pill');
    if (pill) {
      const small = pill.querySelector('.opacity-80');
      if (small) small.textContent = `${rec.slot}e`;
      const timeSpan = [...pill.querySelectorAll('span')].filter((s) => !s.querySelector('span')).pop();
      if (timeSpan) timeSpan.textContent = fmtShort(rec.start);
    }
    card.setAttribute('aria-label', buildAriaLabel(rec));
    paintTestHour(card, rec);
    return card;
  }

  /* ------------------------------------------------------------------ */
  /* eindtijd bij elk rooster-item (Instellingen → Rooster)              */
  /* ------------------------------------------------------------------ */

  /* De pil op een les toont SOMtoday's eigen begintijd ("4e 11:20"). Staat
     de instelling aan, dan zetten we daar de eindtijd achter: 11:20–12:10.
     Dat doen we ná het tekenen, zodat SOMtoday's eigen hertekening het niet
     meteen weer weghaalt — en de volgende scan zet het zo terug. */
  const eindtijdAan = () => state.settings.roosterEindtijd === true;

  /* De eindtijd van een lesblok. We hebben hem meestal al (onze eigen kaarten
     en de zichtbare week staan in `byBase`), maar SOMtoday tekent ook de weken
     links en rechts van de zichtbare; die staan daar niet in. Hun aria-label
     zegt het gewoon: "…, 1e uur, 08:30 tot 09:20, Locatie: 184". */
  function eindTijdVan(card) {
    const rec = byBase.get(card.dataset.sceKey);
    if (rec && rec.end != null && rec.end !== '') return Number(rec.end);
    const label = card.getAttribute('aria-label') || '';
    const m = label.match(/(\d{1,2}):(\d{2})\s*tot\s*(\d{1,2}):(\d{2})/i);
    if (!m) return null;
    return Number(m[3]) * 60 + Number(m[4]);
  }

  function paintEndTimes() {
    const aan = eindtijdAan();
    const attr = aan ? '1' : '0';
    if (document.documentElement.dataset.sceEindtijd !== attr) {
      document.documentElement.dataset.sceEindtijd = attr;
    }
    document.querySelectorAll('sl-rooster-item').forEach((card) => {
      const pill = card.querySelector('hmy-pill, .sce-pill');
      if (!pill) return;
      const bestaand = pill.querySelector('.sce-endtime');
      if (!aan) {
        if (bestaand) bestaand.remove();
        return;
      }
      const eind = eindTijdVan(card);
      if (eind == null) {
        if (bestaand) bestaand.remove();
        return;
      }
      const tekst = `–${fmtShort(eind)}`;
      if (bestaand) {
        if (bestaand.textContent !== tekst) bestaand.textContent = tekst;
        return;
      }
      /* achter de begintijd, binnen dezelfde pil */
      const blaadjes = [...pill.querySelectorAll('span')].filter((n) => !n.querySelector('span'));
      const tijd = blaadjes[blaadjes.length - 1];
      const span = document.createElement('span');
      span.className = 'sce-endtime';
      span.textContent = tekst;
      if (tijd && tijd.parentElement) tijd.parentElement.insertBefore(span, tijd.nextSibling);
      else pill.appendChild(span);
    });
  }

  /* ------------------------------------------------------------------ */
  /* scanning                                                           */
  /* ------------------------------------------------------------------ */

  let ctx = null;
  let byBase = new Map();
  let busy = 0;
  let lastPageKey = '';
  let lastSig = '';
  let scanCount = 0;
  let skipCount = 0;
  let observerHits = 0;
  let pendingScan = false;

  function withMutations(fn) {
    busy += 1;
    try {
      fn();
    } finally {
      setTimeout(() => {
        busy = Math.max(0, busy - 1);
        // a relevant mutation arrived while we were writing: pick it up now
        if (busy === 0 && pendingScan) {
          pendingScan = false;
          scanSoon();
        }
      }, 0);
    }
  }

  function renderSynthetic(c) {
    const existing = new Map();
    document.querySelectorAll('[data-sce-synth="1"]').forEach((n) => {
      existing.set(n.dataset.sceKey, n);
    });

    const items = [];

    Object.keys(page.overrides).forEach((base) => {
      const ov = page.overrides[base];
      const orig = byBase.get(base);
      if (!ov || ov.deleted || !orig) return;
      if (ov.day === orig.day) return;
      items.push({
        source: 'moved',
        base,
        day: ov.day,
        subject: ov.subject != null ? ov.subject : orig.subject,
        room: ov.room != null ? ov.room : orig.room,
        teacher: ov.teacher != null ? ov.teacher : orig.teacher,
        testHour: typeof ov.testHour === 'boolean' ? ov.testHour : isTestHour(orig),
        slot: ov.slot || orig.slot,
        start: ov.start || orig.start,
        end: ov.end || orig.end,
      });
    });

    /* "Elke week": hetzelfde blok in elke week, op dezelfde dag en hetzelfde
       uur. De kaart heet `recur|<id>` en draagt een eigen merkteken, zodat je
       hem in het detail ook als terugkerend herkent. */
    (state.recurring || []).forEach((item) => {
      const t = slotTimes(item.slot, c);
      items.push({
        source: 'added',
        recur: true,
        base: `recur|${item.id}`,
        id: item.id,
        kind: item.kind || 'huiswerk',
        title: item.title || '',
        minutes: item.minutes || 0,
        color: item.color || 'blauw',
        taskId: item.taskId || '',
        day: item.day,
        subject: item.subject || 'Huiswerk',
        room: item.room || '',
        teacher: item.teacher || '',
        testHour: typeof item.testHour === 'boolean' ? item.testHour : undefined,
        slot: item.slot,
        start: item.start || t.start,
        end: item.end || t.end,
      });
    });

    page.added.forEach((item) => {
      const t = slotTimes(item.slot, c);
      items.push({
        source: 'added',
        base: `added|${item.id}`,
        id: item.id,
        kind: item.kind || 'les',
        title: item.title || '',
        minutes: item.minutes || 0,
        color: item.color || 'blauw',
        taskId: item.taskId || '',
        day: item.day,
        subject: item.subject || (item.kind === 'huiswerk' ? 'Huiswerk' : 'Nieuwe les'),
        room: item.room || '',
        teacher: item.teacher || '',
        testHour: typeof item.testHour === 'boolean' ? item.testHour : undefined,
        slot: item.slot,
        start: item.start || t.start,
        end: item.end || t.end,
      });
    });

    const keep = new Set();
    const natives = [...byBase.values()].filter(
      (r) => r.source === 'dom' && !(page.overrides[r.base] || {}).deleted
    );

    items.forEach((item) => {
      const day = c.days.find((d) => d.key === item.day);
      if (!day) return;
      keep.add(item.base);

      let card = existing.get(item.base);
      const reusable = card && card.isConnected && card.parentElement === day.el && card.classList.contains(
        item.source === 'added' ? 'sce-added' : 'sce-moved'
      );

      if (reusable) {
        const box = boxFor(item.start, item.end, c.grid);
        card.style.top = `${box.top}px`;
        card.style.height = `${box.height}px`;
        card.classList.toggle('sce-hw-card', item.kind === 'huiswerk');
        card.classList.toggle('sce-recurring', !!item.recur);
        if (item.kind === 'huiswerk') {
          card.style.setProperty('--sce-hw-color', hwColor(item.color).color);
          card.dataset.sceHwMinutes = String(Number(item.minutes) || 0);
          card.classList.toggle('sce-hw-card--compact', Number(item.minutes) <= 20 || box.height < 48);
        } else {
          card.style.removeProperty('--sce-hw-color');
          delete card.dataset.sceHwMinutes;
          card.classList.remove('sce-hw-card--compact');
        }
        const titel = card.querySelector('.titel');
        if (titel) titel.textContent = ` ${item.subject} `;
        const loc = card.querySelector('.locatie');
        if (loc) loc.textContent = cardLine(item);
        setTeacher(card, item.teacher);
        const small = card.querySelector('hmy-pill .opacity-80, .sce-pill .opacity-80');
        if (small) small.textContent = `${item.slot}e`;
        const timeSpan = card.querySelector('hmy-pill, .sce-pill');
        if (timeSpan) {
          const last = [...timeSpan.querySelectorAll('span')].filter((n) => !n.querySelector('span')).pop();
          if (last) last.textContent = fmtShort(item.start);
        }
        card.setAttribute('aria-label', buildAriaLabel(item));
        paintTestHour(card, item);
      } else {
        if (card) card.remove();
        card = buildCard(item, c);
        day.el.appendChild(card);
      }

      // a lesson dropped on top of an existing one stays visible next to it
      const clash = natives.some(
        (n) => n.day === item.day && n.base !== item.base && n.start < item.end && item.start < n.end
      );
      card.classList.toggle('sce-overlap', clash);
      if (clash) {
        card.style.left = '38%';
        card.style.width = 'calc(62% - 12px)';
      }

      byBase.set(item.base, { ...item, el: card, dayTitle: day.title, notes: [] });
      ensurePen(card, item.base);
    });

    existing.forEach((node, key) => {
      if (!keep.has(key)) node.remove();
    });
  }

  function scan(force) {
    scanCount += 1;
    const next = readWeek();
    if (!next) {
      // geen (zichtbaar) rooster: dan zijn we de pagina kwijt en ruimen we op
      if (ctx) leaveRooster();
      return;
    }
    ctx = next;

    // de state kan intussen vervangen zijn — door een reload of door een
    // schrijfactie van de studiewijzer in dezelfde opslag. `page` hangt dan aan
    // het oude object en elke bewerking zou in het niets verdwijnen, dus koppel
    // hem hier opnieuw aan de levende state.
    const pageKeyChanged = ctx.pageKey !== lastPageKey;
    if (pageKeyChanged || !page || page !== state.pages[ctx.pageKey]) {
      if (pageKeyChanged) lastPageKey = ctx.pageKey;
      ensurePage(ctx.pageKey);
      document.documentElement.dataset.scePage = ctx.pageKey;
      force = true;
    }

    // cheap fingerprint of everything the extension cares about
    const sig = [
      ctx.weekKey,
      JSON.stringify(page.overrides),
      JSON.stringify(page.added),
      JSON.stringify(state.recurring || []),
      ...[...ctx.el.querySelectorAll('sl-rooster-item:not([data-sce-synth])')].map(
        (el) => `${el.dataset.sceKey}|${el.getAttribute('aria-label')}|${el.style.cssText}|${el.className}`
      ),
    ].join('~');

    if (!force && sig === lastSig) {
      skipCount += 1;
      paintEndTimes();
      markUnderPopups();
      updateToolbar();
      return;
    }
    lastSig = sig;

    ctx.timeMap.clear();

    withMutations(() => {
      byBase = new Map();

      ctx.days.forEach((day) => {
        const cards = [...day.el.querySelectorAll('sl-rooster-item')].filter((el) => !el.dataset.sceSynth);
        const slotCount = {};

        cards.forEach((el) => {
          const lesson = parseItem(el, ctx, day);
          const key0 = `${ctx.weekKey}|${lesson.day}|${lesson.slot}`;
          let base = el.dataset.sceKey;
          // SOMtoday may re-use a card node for another week/slot: only trust
          // a stored key while it still describes this card.
          if (base && !base.startsWith(key0)) base = null;
          if (!base) {
            slotCount[key0] = (slotCount[key0] || 0) + 1;
            base = slotCount[key0] > 1 ? `${key0}#${slotCount[key0]}` : key0;
          }
          el.dataset.sceKey = base;
          lesson.base = base;
          /* Ook op een les die je nooit hebt aangepast: zet SOMtoday daar zelf
             een docentregel onder het lokaal, dan halen we hem weg. Op het
             rooster hoort alleen het vak en het lokaal te staan. */
          stripTeacherLine(el, lesson.teacher);

          if (!ctx.timeMap.has(lesson.slot)) {
            ctx.timeMap.set(lesson.slot, { start: lesson.start, end: lesson.end });
          }
          byBase.set(base, lesson);

          const ov = page.overrides[base];
          lesson.testHour = isTestHour(lesson, ov);
          paintTestHour(el, lesson, ov);

          if (!ov) {
            if (el.dataset.sceApplied) restoreCard(el, pristine(el));
            ensurePen(el, base);
            return;
          }

          if (ov.deleted) {
            el.classList.add('sce-removed');
            el.dataset.sceApplied = '1';
            ensurePen(el, base);
            return;
          }

          const target = {
            ...lesson,
            base,
            testHour: typeof ov.testHour === 'boolean' ? ov.testHour : lesson.testHour,
            subject: ov.subject != null ? ov.subject : lesson.subject,
            room: ov.room != null ? ov.room : lesson.room,
            teacher: ov.teacher != null ? ov.teacher : lesson.teacher,
            slot: ov.slot || lesson.slot,
            start: ov.start || lesson.start,
            end: ov.end || lesson.end,
            day: ov.day || lesson.day,
          };

          if (target.day !== lesson.day) {
            el.classList.add('sce-removed');
            el.dataset.sceApplied = '1';
          } else {
            el.classList.remove('sce-removed');
            applyToCard(el, target, ctx);
          }
          ensurePen(el, base);
        });
      });

      renderSynthetic(ctx);
      renderShadows();
      paintEndTimes();
      markUnderPopups();
      updateToolbar();
      keepHWPopMounted();
      document.documentElement.dataset.sceEdits = String(editCount());
    });
  }

  /* ------------------------------------------------------------------ */
  /* wat achter de weektaken-popup ligt, is niet half te zien           */
  /* ------------------------------------------------------------------ */

  /* SOMtoday's weektaken-popup hangt boven de dagkolom en begint een paar
     pixels verder naar rechts dan de leskaarten. De kaarten die eronder
     liggen staken daardoor met hun linkerrand (bij een gewijzigde les: een
     oranje streep) net naast de popup uit — een sliert die nergens bij
     hoort. Een kaart die de popup in zijn geheel afdekt, verbergen we; een
     kaart die er nog onderuit komt, blijft gewoon staan. */
  function openPopupRects() {
    return [...document.querySelectorAll('sl-rooster-huiswerk-maatregel-detail')]
      .map((el) => el.closest('sl-popup') || el)
      .filter((el) => el && el.getClientRects().length)
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
  }

  function markUnderPopups() {
    const pops = openPopupRects();
    const cards = [...document.querySelectorAll('sl-rooster-item, .sce-native-card')];
    if (!pops.length) {
      cards.forEach((c) => c.removeAttribute('data-sce-behind-popup'));
      return;
    }
    cards.forEach((card) => {
      const r = card.getBoundingClientRect();
      const behind =
        r.width > 0 &&
        pops.some(
          (p) => r.left < p.left && r.right <= p.right + 1 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1
        );
      const had = card.hasAttribute('data-sce-behind-popup');
      if (behind && !had) card.setAttribute('data-sce-behind-popup', '1');
      else if (!behind && had) card.removeAttribute('data-sce-behind-popup');
    });
  }

  /* Meteen opnieuw tekenen zodra SOMtoday iets in het rooster verandert.

     Dit stond op een debounce van 120 ms: na een bewerking (of als je terug
     naar het rooster kwam) zag je de wijzigingen daardoor een fractie later
     verschijnen dan de rest van de pagina. Nu draait de scan in de eerstvolgende
     frame, en hooguit één keer per frame — sneller kan het scherm niet. */
  let scanQueued = false;

  function scanNow() {
    scanQueued = false;
    try {
      scan(false);
    } catch (err) {
      console.warn('[SCE] scan failed', err);
    }
  }

  function scanSoon() {
    if (scanQueued) return;
    scanQueued = true;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(scanNow);
    else setTimeout(scanNow, 0);
  }

  /* ------------------------------------------------------------------ */
  /* toast                                                              */
  /* ------------------------------------------------------------------ */

  let toastTimer = 0;

  function hideToast() {
    const el = document.querySelector('.sce-toast');
    if (el) el.remove();
    clearTimeout(toastTimer);
  }

  function toast(message, action) {
    hideToast();
    const el = document.createElement('div');
    el.className = 'sce-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    const text = document.createElement('span');
    text.textContent = message;
    el.appendChild(text);
    if (action && action.label) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sce-toast-action';
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        hideToast();
        action.onClick();
      });
      el.appendChild(btn);
    }
    document.body.appendChild(el);
    toastTimer = setTimeout(hideToast, 6000);
  }

  /* ------------------------------------------------------------------ */
  /* edit mode: one switch for the pens + the "add lesson" button        */
  /* ------------------------------------------------------------------ */

  const editModeOn = () => state.settings.pens !== false;

  function syncEditModeUI() {
    const on = editModeOn();
    document.documentElement.dataset.sceEditMode = on ? 'on' : 'off';
    /* De knop "Toon weekend" is er niet meer: sinds 5.4 staat hij altijd uit,
       en gebruikt de rest van de balk de ruimte (zie inject.css). */
    document.documentElement.dataset.sceWeekend = '0';

    document.querySelectorAll('.calendar-edit-pen').forEach((pen) => {
      const eigen = pen.parentElement && pen.parentElement.matches('.sce-hw-card');
      pen.hidden = !on && !eigen;
    });
    /* de schaduwvakken horen bij de bewerkmodus */
    renderShadows();
    /* "Alles terugzetten" hoort bij de bewerkmodus: alleen zichtbaar als je
       aan het bewerken bent, en alleen klikbaar als er iets te herstellen is. */
    document.querySelectorAll('.sce-toolbar-reset').forEach((btn) => {
      btn.hidden = !on;
      const leeg = editCount() === 0;
      btn.disabled = leeg;
      btn.setAttribute('aria-disabled', String(leeg));
      if (leeg) resetArmed = false;
      paintResetButton(btn);
    });
    /* de huiswerkmodus hoort bij de bewerkmodus: zonder potloden geen lade */
    if (!on && state.settings.huiswerkModus) {
      state.settings.huiswerkModus = false;
      persist();
    }
    document.querySelectorAll('.sce-toolbar-hw').forEach((btn) => {
      btn.hidden = !on;
      const aan = hwOn();
      btn.classList.toggle('is-active', aan);
      btn.setAttribute('aria-pressed', String(aan));
      btn.title = aan ? 'Huiswerkmodus uit' : 'Huiswerkmodus: sleep een taak naar een uur';
      btn.setAttribute('aria-label', btn.title);
      const label = btn.querySelector('span');
      if (label) label.textContent = aan ? 'Huiswerk aan' : 'Huiswerk';
    });
    renderHWPanel();

    document.querySelectorAll('.sce-toolbar-edit, .sce-fab-edit').forEach((btn) => {
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on
        ? 'Bewerkmodus uit: de potloden en de lege uren verbergen'
        : 'Bewerkmodus aan: potloden op de lessen en vakken op de lege uren';
      btn.setAttribute('aria-label', btn.title);
      const label = btn.querySelector('span');
      if (label) label.textContent = on ? 'Bewerken aan' : 'Bewerken';
      const icon = btn.querySelector('svg');
      if (icon) icon.outerHTML = on ? EDIT_SVG : EDIT_OFF_SVG;
    });
  }

  function setEditMode(on, opts) {
    const next = !!on;
    if (next === editModeOn()) {
      syncEditModeUI();
      return editModeOn();
    }
    state.settings.pens = next;
    persist();
    if (!next) closeModal();
    syncEditModeUI();
    if (!opts || !opts.quiet) {
      toast(next ? 'Bewerkmodus aan' : 'Bewerkmodus uit');
    }
    return next;
  }

  /* De schakelaars staan waar SOMtoday zijn eigen knoppen heeft: in de
     werkbalk van het rooster, naast "Toon weekend". Is die balk er niet, dan
     zetten we niets in de hoek van het scherm — dan blijven ze van de pagina
     af en gebruik je de popup. */
  function toolbarHost() {
    return (
      document.querySelector('sl-rooster-week-header .container.rechts') ||
      document.querySelector('sl-rooster-week-header .navigation .container.rechts') ||
      document.querySelector('sl-rooster-week-header .navigation')
    );
  }

  function makeEditButton(extraClass) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sce-btn sce-btn--tertiary sce-toolbar-edit ${extraClass || ''}`.trim();
    btn.innerHTML = `${EDIT_SVG}<span>Bewerken aan</span>`;
    btn.addEventListener('click', () => setEditMode(!editModeOn()));
    return btn;
  }

  function makeHWButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sce-btn sce-btn--tertiary sce-toolbar-hw';
    btn.innerHTML = `${HW_SVG}<span>Huiswerk</span>`;
    btn.addEventListener('click', () => setHWMode(!hwOn()));
    return btn;
  }

  /* ---------------------------------------------------------------- */
  /* alles terugzetten (knop in de bewerkmodus)                        */
  /* ---------------------------------------------------------------- */

  let resetArmed = false;
  let resetTimer = 0;

  function paintResetButton(btn) {
    const button = btn || document.querySelector('.sce-toolbar-reset');
    if (!button) return;
    button.classList.toggle('is-armed', resetArmed);
    // de naam blijft altijd hetzelfde (ook voor schermlezers); de uitleg
    // eronder vertelt wat er nu gaat gebeuren
    button.setAttribute('aria-label', 'Alles terugzetten');
    button.title = resetArmed
      ? 'Nog een keer klikken: alles terugzetten'
      : editCount() === 0
        ? 'Alles terugzetten — er is nog niets gewijzigd'
        : 'Alles terugzetten';
    button.setAttribute('aria-pressed', String(resetArmed));
  }

  function disarmReset() {
    if (!resetArmed) return;
    resetArmed = false;
    clearTimeout(resetTimer);
    paintResetButton();
  }

  /* De wijzigingen van de week die je open hebt (elke week heeft zijn eigen
     opslag): een les die je bewerkte, verborg of toevoegde gaat terug naar
     hoe SOMtoday hem gaf. Eén keer klikken wapent de knop, de tweede klik
     zet echt alles terug — en de melding eronder heeft zes seconden lang
     "Ongedaan maken", dus een vergissing kost niets. */
  function resetWeekEdits(force) {
    if (!page) return 0;
    if (!force) {
      if (resetArmed) {
        resetArmed = false;
        clearTimeout(resetTimer);
      } else if (editCount() > 0) {
        resetArmed = true;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(disarmReset, 4000);
        paintResetButton();
        const aantal = editCount();
        toast(
          aantal === 1 ? 'Deze wijziging terugzetten?' : `Alle ${aantal} wijzigingen terugzetten?`,
          { label: 'Ja, terugzetten', onClick: () => resetWeekEdits(true) }
        );
        return aantal;
      } else {
        toast('Geen wijzigingen om terug te zetten');
        return 0;
      }
    } else {
      resetArmed = false;
      clearTimeout(resetTimer);
    }

    const before = JSON.parse(JSON.stringify({ overrides: page.overrides, added: page.added }));
    const count = Object.keys(before.overrides || {}).length + (before.added || []).length;
    if (!count) {
      paintResetButton();
      return 0;
    }

    closeModal();
    page.overrides = {};
    page.added = [];
    persist();
    scan();
    paintResetButton();
    toast(
      count === 1 ? 'Wijziging teruggezet' : `Alle ${count} wijzigingen teruggezet`,
      {
        label: 'Ongedaan maken',
        onClick: () => {
          if (!page) return;
          page.overrides = before.overrides || {};
          page.added = before.added || [];
          persist();
          scan();
          paintResetButton();
          toast('Teruggezet');
        },
      }
    );
    return 0;
  }

  function makeResetButton(extraClass) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sce-btn sce-btn--tertiary sce-toolbar-reset ${extraClass || ''}`.trim();
    // alleen het icoon: de balk van SOMtoday is smal, en met een derde knop
    // met tekst erin ging de rij van de weekkop te hoog staan
    btn.innerHTML = RESET_SVG;
    btn.disabled = true;
    btn.addEventListener('click', () => resetWeekEdits(false));
    paintResetButton(btn);
    return btn;
  }

  /* Het rooster is uit beeld (paginawissel): al onze eigen besturing eraf, en
     niets meer in de opslag aanraken. */
  function leaveRooster() {
    clearShadows();
    ctx = null;
    document.querySelectorAll('.sce-toolbar-add, .sce-toolbar-edit, .sce-toolbar-reset, .sce-fab-stack, .sce-fab').forEach((n) => n.remove());
    const m = document.querySelector('.sce-modal');
    if (m) m.remove();
    delete document.documentElement.dataset.scePage;
  }

  let hwLostTimer = 0;

  function updateToolbar() {
    if (!ctx || !visibleInPage(ctx.el)) {
      document.querySelectorAll('.sce-toolbar-add, .sce-toolbar-edit, .sce-toolbar-hw, .sce-toolbar-reset, .sce-fab-stack, .sce-fab').forEach((n) => n.remove());
      if (hwPanel) hwPanel.remove();
      hwPanel = null;
      /* SOMtoday tekent zijn week regelmatig opnieuw — en dan is het rooster
         heel even weg. Het huiswerkvenster daarbij meteen sluiten liet het
         "wegvliegen" zodra je op een potloodje klikte. We wachten daarom
         rustig af: komt het rooster terug, dan blijft het venster staan. */
      if (hwPop && !hwLostTimer) {
        hwLostTimer = window.setTimeout(() => {
          hwLostTimer = 0;
          if (!ctx || !visibleInPage(ctx.el)) closeHWPop();
        }, 1400);
      }
      return;
    }
    if (hwLostTimer) {
      window.clearTimeout(hwLostTimer);
      hwLostTimer = 0;
    }

    const host = toolbarHost();

    /* Geen werkbalk te vinden? Dan zetten we **geen** zwevende knoppen in de
       hoek van het scherm: die bleven op andere pagina's staan en zaten in de
       weg. Onze twee knoppen horen in SOMtoday's eigen balk, naast "Toon
       weekend" — is die er niet, dan gebruik je de popup van de extensie. */
    if (!host) {
      document.querySelectorAll('.sce-toolbar-add, .sce-toolbar-edit, .sce-toolbar-reset, .sce-fab-stack, .sce-fab').forEach((n) => n.remove());
      return;
    }

    document.querySelectorAll('.sce-fab-stack, .sce-fab').forEach((n) => n.remove());

    let toggle = host.querySelector('.sce-toolbar-edit');
    if (!toggle) {
      toggle = makeEditButton();
      host.prepend(toggle);
    }
    /* "Les toevoegen" bestaat niet meer: in de bewerkmodus staan er
       schaduwvakken op de lege uren en daar voeg je een les mee toe. */
    document.querySelectorAll('.sce-toolbar-add').forEach((n) => n.remove());
    let hw = host.querySelector('.sce-toolbar-hw');
    if (!editModeOn()) {
      /* buiten de bewerkmodus hoort de knop er niet te staan */
      if (hw) hw.remove();
      hw = null;
    } else if (!hw) {
      hw = makeHWButton();
      toggle.after(hw);
    } else if (hw.previousElementSibling !== toggle) {
      toggle.after(hw);
    }
    let reset = host.querySelector('.sce-toolbar-reset');
    const after = hw || toggle;
    if (!reset) {
      reset = makeResetButton();
      after.after(reset);
    } else if (reset.previousElementSibling !== after) {
      after.after(reset);
    }
    syncEditModeUI();
  }

  /* ------------------------------------------------------------------ */
  /* modal                                                              */
  /* ------------------------------------------------------------------ */

  let modal = null;
  let record = null;
  let mode = 'edit';
  let lastFocus = null;

  function buildModal() {
    const wrap = document.createElement('div');
    wrap.className = 'sce-modal';
    wrap.innerHTML = `
      <div class="sce-modal-backdrop" data-act="backdrop"></div>
      <div class="sce-modal-panel" role="dialog" aria-modal="true" aria-labelledby="sce-title">
        <div class="sce-modal-head">
          <div>
            <h2 id="sce-title">Les bewerken</h2>
            <p class="sce-modal-sub" id="sce-sub"></p>
          </div>
          <button type="button" class="sce-icon-btn" data-act="close" aria-label="Sluiten">${CLOSE_SVG}</button>
        </div>
        <div class="sce-chips" id="sce-chips"></div>
        <form class="sce-form" id="sce-form" novalidate>
          <div class="sce-field sce-field--when">
            <span class="sce-label">Wanneer</span>
            <p class="sce-when" id="sce-when"></p>
          </div>
          <div class="sce-field" id="sce-week-field" hidden>
            <span class="sce-label" id="sce-week-label">Week</span>
            <div class="sce-choice sce-choice--weeks" id="sce-week" role="radiogroup" aria-labelledby="sce-week-label"></div>
          </div>
          <p class="sce-hint" id="sce-time"></p>
          <div class="sce-field">
            <label for="sce-subject">Vak</label>
            <input class="sce-input" id="sce-subject" type="text" autocomplete="off" spellcheck="false" placeholder="bijv. wiskunde" maxlength="60">
          </div>
          <div class="sce-grid-2">
            <div class="sce-field">
              <label for="sce-room">Lokaal</label>
              <input class="sce-input" id="sce-room" type="text" autocomplete="off" spellcheck="false" placeholder="bijv. 184" maxlength="40">
            </div>
            <div class="sce-field">
              <label for="sce-teacher">Docent</label>
              <input class="sce-input" id="sce-teacher" type="text" autocomplete="off" spellcheck="false" placeholder="bijv. evel" maxlength="40">
            </div>
          </div>
          <p class="sce-orig" id="sce-orig"></p>
        </form>
        <div class="sce-modal-foot">
          <div class="sce-foot-left">
            <button type="button" class="sce-btn sce-btn--tertiary" data-act="test-hour" aria-pressed="false" hidden>Toets uur</button>
            <button type="button" class="sce-btn sce-btn--tertiary" data-act="new">Nieuwe les</button>
            <button type="button" class="sce-btn sce-btn--danger" data-act="delete">Verwijderen</button>
          </div>
          <div class="sce-foot-right">
            <button type="button" class="sce-btn sce-btn--tertiary" data-act="cancel">Annuleren</button>
            <button type="button" class="sce-btn sce-btn--primary" data-act="save">Opslaan</button>
          </div>
        </div>
      </div>`;

    wrap.addEventListener('mousedown', (ev) => {
      if (ev.target === wrap || ev.target.dataset.act === 'backdrop') closeModal();
    });
    wrap.querySelector('[data-act="close"]').addEventListener('click', closeModal);
    wrap.querySelector('[data-act="cancel"]').addEventListener('click', closeModal);
    wrap.querySelector('[data-act="backdrop"]').addEventListener('click', closeModal);
    wrap.querySelector('[data-act="save"]').addEventListener('click', saveModal);
    wrap.querySelector('[data-act="test-hour"]').addEventListener('click', toggleTestHour);
    wrap.querySelector('[data-act="delete"]').addEventListener('click', deleteModal);
    wrap.querySelector('[data-act="new"]').addEventListener('click', () => openAdd(record && record.day, null));
    wrap.querySelector('#sce-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      saveModal();
    });

    wrap.addEventListener('keydown', onModalKeydown);
    return wrap;
  }

  function onModalKeydown(ev) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      closeModal();
      return;
    }
    if (ev.key !== 'Tab') return;
    const focusables = [...modal.querySelectorAll('select, input, button')].filter((el) => !el.disabled && el.offsetParent);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (ev.shiftKey && document.activeElement === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault();
      first.focus();
    }
  }

  /* Native <select> popups are closed again by SOMtoday's own focus handling
     (that is the bug where a dropdown shut as soon as you picked something),
     so the day, hour and week pickers are plain buttons: no popup at all. */
  function choiceButton(value, html, group, checked) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sce-choice-btn';
    btn.dataset.value = value;
    btn.dataset.group = group;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(!!checked));
    btn.innerHTML = html;
    btn.addEventListener('click', () => {
      setChoice(group, value);
      syncTimeHint();
    });
    return btn;
  }

  function setChoice(group, value) {
    const box = modal.querySelector(`#sce-${group}`);
    if (!box) return;
    [...box.querySelectorAll('.sce-choice-btn')].forEach((b) => {
      const on = b.dataset.value === String(value);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  function choiceValue(group) {
    const box = modal && modal.querySelector(`#sce-${group} [aria-checked="true"]`);
    return box ? box.dataset.value : '';
  }

  const weekNumber = (weekKey) => {
    const n = parseInt(String(weekKey || '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? n : 1;
  };

  const shiftWeek = (week, offset) => ((((week - 1 + offset) % 53) + 53) % 53) + 1;

  const weekKeyFor = (week) => 'w' + String(week).padStart(2, '0');

  function pageFor(weekKey) {
    const key = pageKeyFor(weekKey);
    if (!state.pages[key]) state.pages[key] = { overrides: {}, added: [] };
    const p = state.pages[key];
    if (!p.overrides || typeof p.overrides !== 'object') p.overrides = {};
    if (!Array.isArray(p.added)) p.added = [];
    return p;
  }

  /* De plek van de les staat vast: je klikte op een schaduwvak of op de les
     zelf. Daarom is er geen dag- of uurkeuze meer — alleen de week nog, als je
     een nieuwe les toevoegt. */
  function fillChoices(rec) {
    const base = weekNumber(ctx.weekKey);
    const weekBox = modal.querySelector('#sce-week');
    weekBox.innerHTML = '';
    [
      [0, 'deze'],
      [1, 'volgende'],
      [2, 'week daarna'],
    ].forEach(([offset, label]) => {
      weekBox.appendChild(
        choiceButton(String(offset), `<span class="sce-choice-main">${shiftWeek(base, offset)}</span><span class="sce-choice-time">${label}</span>`, 'week', offset === 0)
      );
    });
  }

  /* de regel onder "Wanneer": welke dag, welk uur, hoe laat */
  function fillWhen(rec) {
    if (!modal || !rec) return;
    const dayTitle = (ctx.days.find((d) => d.key === rec.day) || {}).title || DAY_NAMES[rec.day] || '';
    const t = slotTimes(rec.slot, ctx);
    const start = rec.start || t.start;
    const end = rec.end || t.end;
    const box = modal.querySelector('#sce-when');
    if (box) {
      box.innerHTML = `<b>${dayTitle}</b> · ${rec.slot}e uur · ${fmtShort(start)}–${fmtShort(end)}`;
    }
  }

  function syncTimeHint() {
    if (!modal || !ctx || !record) return;
    const slot = Number(record.slot) || 1;
    const t = slotTimes(slot, ctx);
    let text = `${fmtLong(t.start)} tot ${fmtLong(t.end)} · ${t.end - t.start} minuten`;
    if (mode === 'add') {
      const offset = Number(choiceValue('week')) || 0;
      const target = shiftWeek(weekNumber(ctx.weekKey), offset);
      if (offset > 0) text += ` · je voegt toe aan week ${target}`;
    }
    modal.querySelector('#sce-time').textContent = text;
  }

  function renderChips(rec) {
    const box = modal.querySelector('#sce-chips');
    box.innerHTML = '';
    const notes = (rec && rec.notes) || [];
    const map = {
      changed: 'warning',
      moved: 'warning',
      room: 'warning',
      teacher: 'warning',
      cancelled: 'negative',
      disabled: 'neutral',
      homework: 'alternative',
      kwt: 'alternative',
      enrolled: 'neutral',
    };
    notes.forEach((n) => {
      const chip = document.createElement('span');
      chip.className = `sce-chip sce-chip--${map[n.id] || 'neutral'}`;
      chip.textContent = n.label;
      box.appendChild(chip);
    });
    box.hidden = !notes.length;
  }

  function renderOrig(rec) {
    const box = modal.querySelector('#sce-orig');
    box.innerHTML = '';
    if (!rec || rec.source !== 'dom' || !rec.orig || mode === 'add') {
      box.hidden = true;
      return;
    }
    const span = document.createElement('span');
    span.textContent = `Origineel: ${rec.orig.subject}${rec.orig.room ? ` · ${rec.orig.room}` : ''} · ${rec.orig.slot}e uur`;
    box.appendChild(span);
    if (page.overrides[rec.base]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sce-linkbtn';
      btn.textContent = 'Herstel';
      btn.addEventListener('click', () => {
        delete page.overrides[rec.base];
        persist();
        scan();
        closeModal();
        toast('Wijziging ongedaan gemaakt');
      });
      box.appendChild(btn);
    }
    box.hidden = false;
  }

  function syncTestHourButton() {
    if (!modal) return;
    const button = modal.querySelector('[data-act="test-hour"]');
    if (!button) return;
    /* Ook bij een nieuwe les kun je de markering alvast kiezen; de keuze wordt
       met de nieuwe kaart opgeslagen. */
    const visible = !!record && (mode === 'add' || !!record.base);
    button.hidden = !visible;
    if (!visible) return;
    const on = isTestHour(record, record.base && page.overrides[record.base]);
    button.setAttribute('aria-pressed', String(on));
    button.classList.toggle('is-on', on);
    button.title = on ? 'Toets uur — klik om uit te zetten' : 'Toets uur — klik om aan te zetten';
  }

  function toggleTestHour() {
    if (!record) return;
    const marked = !isTestHour(record, record.base && page.overrides[record.base]);
    if (mode === 'add') {
      record.testHour = marked;
      syncTestHourButton();
      return;
    }
    if (record.source === 'added') {
      const item = page.added.find((entry) => entry.id === record.id) || (state.recurring || []).find((entry) => entry.id === record.id);
      if (!item) return;
      item.testHour = marked;
    } else {
      const previous = page.overrides[record.base] || {};
      page.overrides[record.base] = { ...previous, testHour: marked };
    }
    record.testHour = marked;
    persist();
    scan(true);
    syncTestHourButton();
    toast(marked ? 'Gemarkeerd als toetsuur' : 'Toetsuurmarkering verwijderd');
  }

  function setFootVisibility() {
    const del = modal.querySelector('[data-act="delete"]');
    const neu = modal.querySelector('[data-act="new"]');
    const save = modal.querySelector('[data-act="save"]');
    del.hidden = mode === 'add';
    neu.hidden = mode === 'add';
    save.textContent = mode === 'add' ? 'Toevoegen' : 'Opslaan';
    syncTestHourButton();
  }

  function openModal(rec, nextMode) {
    if (!ctx) return;
    if (!modal) modal = buildModal();
    record = rec;
    mode = nextMode === 'add' ? 'add' : 'edit';
    lastFocus = document.activeElement;

    if (!modal.isConnected) document.body.appendChild(modal);
    document.documentElement.classList.add('sce-modal-open');

    fillChoices();
    setChoice('week', '0');
    fillWhen(rec);
    modal.querySelector('#sce-week-field').hidden = mode !== 'add';
    setFootVisibility();

    modal.querySelector('#sce-title').textContent = mode === 'add' ? 'Nieuwe les' : 'Les bewerken';
    modal.querySelector('#sce-subject').value = rec.subject || '';
    modal.querySelector('#sce-room').value = rec.room || '';
    modal.querySelector('#sce-teacher').value = rec.teacher || '';

    const sub = modal.querySelector('#sce-sub');
    if (mode === 'add') {
      sub.textContent = `Voeg een les toe · week ${weekNumber(ctx.weekKey)} of verder vooruit`;
      renderChips(null);
    } else {
      const dayTitle = (ctx.days.find((d) => d.key === rec.day) || {}).title || DAY_NAMES[rec.day];
      sub.textContent = `${dayTitle} · ${rec.slot}e uur · ${fmtShort(rec.start)}–${fmtShort(rec.end)}`;
      renderChips(rec);
    }

    syncTimeHint();
    renderOrig(rec);

    const field = modal.querySelector('#sce-subject');
    if (field && mode === 'edit') field.select();
    /* preventScroll: anders springt de pagina naar het veld en sta je ineens
       onderaan het rooster */
    if (field) field.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!modal) return;
    modal.remove();
    document.documentElement.classList.remove('sce-modal-open');
    record = null;
    mode = 'edit';
    if (lastFocus && lastFocus.isConnected) {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
    lastFocus = null;
  }

  function openBase(base) {
    const rec = byBase.get(base);
    if (!rec) return;
    if (rec.source === 'added' && rec.id) return openAdded(rec.id);

    const ov = page.overrides[base] || {};
    openModal(
      {
        ...rec,
        subject: ov.subject != null ? ov.subject : rec.subject,
        room: ov.room != null ? ov.room : rec.room,
        teacher: ov.teacher != null ? ov.teacher : rec.teacher,
        slot: ov.slot || rec.slot,
        start: ov.start || rec.start,
        end: ov.end || rec.end,
        day: ov.day || rec.day,
        orig: {
          subject: rec.subject,
          room: rec.room,
          teacher: rec.teacher,
          slot: rec.slot,
          start: rec.start,
          end: rec.end,
          day: rec.day,
        },
      },
      'edit'
    );
  }

  function openAdded(id) {
    const item =
      page.added.find((a) => a.id === id) || (state.recurring || []).find((a) => a.id === id);
    if (!item) return;
    if (item.kind === 'huiswerk') return openHWEdit(item);
    const t = slotTimes(item.slot, ctx);
    openModal(
      {
        source: 'added',
        id,
        base: state.recurring && state.recurring.some((entry) => entry.id === id) ? `recur|${id}` : `added|${id}`,
        testHour: typeof item.testHour === 'boolean' ? item.testHour : undefined,
        day: item.day,
        subject: item.subject,
        room: item.room,
        teacher: item.teacher,
        slot: item.slot,
        start: item.start || t.start,
        end: item.end || t.end,
        notes: [],
      },
      'edit'
    );
  }

  /* SOMtoday owns the week navigation; clicking its own arrow keeps the
     page's state (filters, weekend toggle) intact */
  function gotoWeek(offset) {
    const next = document.querySelector('sl-rooster-week-header .button.next, sl-rooster-week-header .next');
    if (!next) return false;
    let n = Math.abs(offset);
    const step = () => {
      if (n <= 0) return;
      n -= 1;
      next.click();
      setTimeout(step, 450);
    };
    step();
    return true;
  }

  function todayKey() {
    const idx = new Date().getDay(); // 0 = Sunday
    return idx >= 1 && idx <= 5 ? DAY_KEYS[idx - 1] : null;
  }

  function freeSlot(dayKey) {
    const used = new Set();
    byBase.forEach((rec) => {
      if (rec.day !== dayKey) return;
      if (rec.base && page.overrides[rec.base] && page.overrides[rec.base].deleted) return;
      used.add(rec.slot);
    });
    const max = slotCount(ctx);
    for (let n = 1; n <= max; n += 1) if (!used.has(n)) return n;
    return max;
  }

  function openAdd(dayKey, slot) {
    if (!ctx) return;
    const tk = todayKey();
    const preferred =
      dayKey && ctx.days.some((d) => d.key === dayKey)
        ? dayKey
        : tk && ctx.days.some((d) => d.key === tk)
          ? tk
          : ctx.days[0].key;
    const target = slot || freeSlot(preferred);
    const t = slotTimes(target, ctx);
    openModal(
      { source: 'add', day: preferred, subject: '', room: '', slot: target, start: t.start, end: t.end, notes: [] },
      'add'
    );
  }

  function readForm() {
    const day = (record && record.day) || ctx.days[0].key;
    const slot = Number(record && record.slot) || 1;
    const subject = norm(modal.querySelector('#sce-subject').value);
    const room = norm(modal.querySelector('#sce-room').value);
    const teacher = norm(modal.querySelector('#sce-teacher').value);
    const weekOffset = Number(choiceValue('week')) || 0;
    const t = slotTimes(slot, ctx);

    // keep the original duration when the lesson is not moved to another hour
    let start = t.start;
    let end = t.end;
    if (record && record.source !== 'add' && slot === record.slot) {
      start = record.start;
      end = record.end;
    }
    return { day, slot, subject, room, teacher, start, end, weekOffset };
  }

  function invalidSubject() {
    const field = modal.querySelector('#sce-subject');
    field.focus({ preventScroll: true });
    field.setAttribute('aria-invalid', 'true');
    field.style.borderColor = 'var(--border-negative-normal, #d32f0d)';
    field.addEventListener(
      'input',
      () => {
        field.removeAttribute('aria-invalid');
        field.style.borderColor = '';
      },
      { once: true }
    );
    toast('Vul een vak in');
  }

  function saveModal() {
    if (!ctx) return;
    const v = readForm();
    if (!v.subject) return invalidSubject();

    if (mode === 'add') {
      const { weekOffset, ...fields } = v;
      const offset = Number(weekOffset) || 0;
      const targetWeek = shiftWeek(weekNumber(ctx.weekKey), offset);
      const targetKey = weekKeyFor(targetWeek);
      // two weeks ahead: the lesson is stored for that week, not this one
      const target = offset === 0 ? page : pageFor(targetKey);
      const item = { id: uid(), ...fields };
      if (record && typeof record.testHour === 'boolean') item.testHour = record.testHour;
      target.added.push(item);
      persist();
      closeModal();
      if (offset === 0) {
        scan();
        toast(`Toegevoegd: ${v.subject}`, {
          label: 'Ongedaan maken',
          onClick: () => {
            target.added = target.added.filter((a) => a.id !== item.id);
            persist();
            scan();
          },
        });
      } else {
        scan();
        toast(`Toegevoegd aan week ${targetWeek}: ${v.subject}`, {
          label: `Bekijk week ${targetWeek}`,
          onClick: () => gotoWeek(offset),
        });
      }
      return;
    }

    if (!record) return;

    if (record.source === 'added') {
      const item =
        page.added.find((a) => a.id === record.id) || (state.recurring || []).find((a) => a.id === record.id);
      if (item) {
        const { weekOffset, ...fields } = v;
        Object.assign(item, fields);
      }
      persist();
      closeModal();
      scan(true);
      toast(item && state.recurring.includes(item) ? 'Bijgewerkt in elke week' : 'Les bijgewerkt');
      return;
    }

    const base = record.base;
    const orig = record.orig;
    const prev = page.overrides[base];
    const same =
      v.day === orig.day &&
      v.slot === orig.slot &&
      v.subject === orig.subject &&
      norm(v.room) === norm(orig.room) &&
      norm(v.teacher) === norm(orig.teacher);

    const testHour = prev && typeof prev.testHour === 'boolean' ? prev.testHour : undefined;
    if (same) {
      if (testHour === undefined) delete page.overrides[base];
      else page.overrides[base] = { testHour };
    } else {
      page.overrides[base] = { ...v, orig, ...(testHour === undefined ? {} : { testHour }) };
    }

    persist();
    closeModal();
    scan();
    toast(same ? 'Wijziging verwijderd' : `Bijgewerkt: ${v.subject}`, {
      label: 'Ongedaan maken',
      onClick: () => {
        if (prev) page.overrides[base] = prev;
        else delete page.overrides[base];
        persist();
        scan();
      },
    });
  }

  function deleteModal() {
    if (!record || !ctx || mode === 'add') return;

    if (record.source === 'added') {
      const reeksIdx = (state.recurring || []).findIndex((a) => a.id === record.id);
      if (reeksIdx >= 0) {
        const [blok] = state.recurring.splice(reeksIdx, 1);
        persist();
        closeModal();
        scan(true);
        toast(`Verwijderd uit alle weken: ${blok.subject}`, {
          label: 'Ongedaan maken',
          onClick: () => {
            state.recurring.splice(reeksIdx, 0, blok);
            persist();
            scan(true);
          },
        });
        return;
      }
      const idx = page.added.findIndex((a) => a.id === record.id);
      if (idx < 0) return;
      const [item] = page.added.splice(idx, 1);
      persist();
      closeModal();
      scan();
      toast(`Verwijderd: ${item.subject}`, {
        label: 'Ongedaan maken',
        onClick: () => {
          page.added.splice(idx, 0, item);
          persist();
          scan();
        },
      });
      return;
    }

    const base = record.base;
    const prev = page.overrides[base];
    const orig = record.orig;
    page.overrides[base] = {
      ...(prev || {}),
      deleted: true,
      subject: prev && prev.subject != null ? prev.subject : orig.subject,
      room: prev && prev.room != null ? prev.room : orig.room,
      slot: (prev && prev.slot) || orig.slot,
      start: (prev && prev.start) || orig.start,
      end: (prev && prev.end) || orig.end,
      day: (prev && prev.day) || orig.day,
      orig,
    };
    persist();
    closeModal();
    scan();
    toast(`Verwijderd: ${orig.subject}`, {
      label: 'Ongedaan maken',
      onClick: () => {
        if (prev) page.overrides[base] = prev;
        else delete page.overrides[base];
        persist();
        scan();
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /* huiswerkmodus: huiswerk in het rooster plannen                     */
  /* ------------------------------------------------------------------ */

  /* In de bewerkmodus kun je overschakelen naar de **huiswerkmodus**: dan
     komt er een lade met de taken die nog openstaan (die bewaart de
     studiewijzer in `sceState.tasks`). Je pakt een taak en sleept hem naar
     het uur waarop je wilt werken; daar kies je hoe lang (10–120 minuten) en
     hoe laat je begint. Het blok komt als kaart in het rooster te staan —
     dezelfde kaart als een les, met een eigen streepjesrand en de duur
     erbij, zodat je hem nooit voor een echte les aanziet.

     Alles gaat in `page.added` (met `kind: 'huiswerk'`), dus het werkt met
     dezelfde undo, dezelfde "Alles terugzetten" en dezelfde opslag. */

  const HW_MIN = 10;
  const HW_MAX = 120;
  const HW_STEP = 5;
  const HW_CLASS = 'sce-hw';
  const HW_DEFAULT = 30;
  const HW_COLOR_PRESETS = {
    blauw: { label: 'Blauw', color: '#4b91e8' },
    paars: { label: 'Paars', color: '#8b70dd' },
    groen: { label: 'Groen', color: '#2f9b78' },
    amber: { label: 'Amber', color: '#d18c27' },
    roze: { label: 'Roze', color: '#d76591' },
    grijs: { label: 'Grijs', color: '#718096' },
  };
  const hwColor = (key) => HW_COLOR_PRESETS[key] || HW_COLOR_PRESETS.blauw;

  const hwOn = () => editModeOn() && !!state.settings.huiswerkModus;

  /* De studiewijzer bewaart SOMtoday-taken in `tasks.items` en zelfgemaakte
     taken apart in `customTasks`. Toon beide in dezelfde huiswerklade; oudere
     versies kunnen eigen taken nog in de cache hebben staan. */
  function hwTasks() {
    const native = state && state.tasks && Array.isArray(state.tasks.items) ? state.tasks.items : [];
    const custom = Array.isArray(state && state.customTasks) ? state.customTasks : [];
    const legacy = state && state.tasks && Array.isArray(state.tasks.items)
      ? state.tasks.items.filter((task) => task && (task.custom === true || String(task.id || '').startsWith('sce-task-')))
      : [];
    const unique = new Map();
    [...native, ...custom, ...legacy].forEach((task) => {
      if (task && task.id && task.subject) unique.set(task.id, task);
    });
    return [...unique.values()].filter((task) => !task.done && !(state.statuses && state.statuses[task.id] === 'groen'));
  }

  function hwDeadlineLabel(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return '';
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day, 12);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return '';
    const months = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    return `${day} ${months[month]}${year === new Date().getFullYear() ? '' : ` ${year}`}`;
  }

  function hwLabel(task) {
    const bits = [task.subject];
    if (task.title) bits.push(task.title);
    if (task.week) bits.push(task.week);
    const deadline = hwDeadlineLabel(task.deadline);
    if (deadline) bits.push(`deadline ${deadline}`);
    return bits.join(' · ');
  }

  function hwMinutes() {
    const raw = hwDraft && hwDraft.minutes ? hwDraft.minutes : hwLastMinutes;
    const n = Math.round((Number(raw) || HW_DEFAULT) / HW_STEP) * HW_STEP;
    return Math.max(HW_MIN, Math.min(HW_MAX, n));
  }
  let hwLastMinutes = HW_DEFAULT;
  let hwLastColor = 'blauw';

  /* ---- de lade met taken ------------------------------------------- */

  let hwPanel = null;
  let hwArmed = null; /* de taak die je hebt aangeklikt en nog moet neerleggen */
  let hwDraft = null; /* { task, day, slot, minutes, start } */
  let hwPop = null;
  let hwAnchorRect = null;
  let hwResizeBound = false;
  let hwStartDropdown = null;
  let hwDrag = null;
  let hwGhost = null;
  let hwPreview = null;

  function buildHWPanel() {
    const panel = document.createElement('div');
    panel.className = 'sce-hw-panel';
    panel.dataset.role = 'hw-panel';
    panel.innerHTML = `
      <div class="sce-hw-head">
        <span class="sce-hw-title">Huiswerk inplannen</span>
        <span class="sce-hw-count"></span>
        <button type="button" class="sce-icon-btn sce-hw-x" data-act="hw-close" aria-label="Huiswerkmodus uit">${CLOSE_SVG}</button>
      </div>
      <p class="sce-hw-hint">Open de Studiewijzer eenmalig om je openstaande taken lokaal op te halen. Daarna sleep je een taak naar een uur, of selecteer je hem en klik je op het rooster.<br><a class="sce-hw-study-link" href="/studiewijzer" target="_blank" rel="noopener noreferrer">Studiewijzer openen ↗</a></p>
      <div class="sce-hw-list" data-role="hw-list"></div>
      <p class="sce-hw-empty" data-role="hw-empty" hidden>
        Nog geen open huiswerk gevonden. Klik op <b>Studiewijzer openen</b>, wacht tot de taken laden en kies daar zo nodig de week waarin je huiswerk staat. Keer daarna terug naar dit rooster en heropen Huiswerk; Som++ bewaart gevonden taken lokaal.
      </p>`;
    panel.querySelector('[data-act="hw-close"]').addEventListener('click', () => setHWMode(false));
    return panel;
  }

  function paintHWPanel(force) {
    if (!hwPanel) return;
    const syncArmed = () => {
      hwPanel.querySelectorAll('.sce-hw-task').forEach((chip) => {
        chip.classList.toggle('is-armed', !!hwArmed && chip.dataset.hwTask === hwArmed.id);
        chip.setAttribute('aria-pressed', String(!!hwArmed && chip.dataset.hwTask === hwArmed.id));
      });
    };
    const taken = hwTasks();
    const sig = JSON.stringify(taken.map((t) => [t.id, t.subject, t.title, t.week]));
    if (!force && hwPanel.dataset.sig === sig) {
      /* alleen de "in je hand"-stand bijwerken: het lijstje zelf blijft staan,
         zodat je niet steeds een nieuw strookje onder je muis krijgt */
      syncArmed();
      return;
    }
    hwPanel.dataset.sig = sig;
    const list = hwPanel.querySelector('[data-role="hw-list"]');
    const empty = hwPanel.querySelector('[data-role="hw-empty"]');
    const count = hwPanel.querySelector('.sce-hw-count');
    const tasks = taken;
    empty.hidden = tasks.length > 0;
    count.textContent = tasks.length ? `${tasks.length}` : '';
    list.innerHTML = '';
    if (!tasks.length) return;
    tasks.forEach((task) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'sce-hw-task';
      chip.dataset.hwTask = task.id;
      chip.setAttribute('aria-label', `Huiswerk inplannen: ${hwLabel(task)}`);
      const meta = [task.week, task.test ? 'toets' : '', task.kind === 'inlever' ? 'inleveren' : '']
        .filter(Boolean)
        .join(' · ');
      chip.innerHTML =
        `<span class="sce-hw-task-subject">${esc(task.subject)}</span>` +
        (task.title ? `<span class="sce-hw-task-title">${esc(task.title)}</span>` : '') +
        (meta ? `<span class="sce-hw-task-meta">${esc(meta)}</span>` : '');
      chip.addEventListener('pointerdown', (ev) => startHWDrag(ev, task, chip));
      chip.addEventListener('click', (ev) => {
        ev.preventDefault();
        if (hwDrag && hwDrag.moved) return;
        armHWTask(task, chip);
      });
      list.appendChild(chip);
    });
    syncArmed();
  }

  /* zonder slepen: taak aanklikken en dan op een uur klikken */
  function armHWTask(task, chip) {
    const same = hwArmed && hwArmed.id === task.id;
    if (hwPanel) hwPanel.querySelectorAll('.sce-hw-task.is-armed').forEach((n) => n.classList.remove('is-armed'));
    if (same) {
      hwArmed = null;
      document.documentElement.dataset.sceHwArmed = '0';
      return;
    }
    hwArmed = task;
    chip.classList.add('is-armed');
    document.documentElement.dataset.sceHwArmed = '1';
    toast(`Kies een uur voor ${task.subject}`, {
      label: 'Afbreken',
      onClick: () => {
        hwArmed = null;
        document.documentElement.dataset.sceHwArmed = '0';
        if (hwPanel) hwPanel.querySelectorAll('.sce-hw-task.is-armed').forEach((n) => n.classList.remove('is-armed'));
      },
    });
  }

  /* ---- waar valt de muis in het rooster? --------------------------- */

  /* de dag-kolom en het uur onder de aanwijzer; `minute` is de minuut van de
     dag, zodat je ook midden in een uur kunt neerkomen */
  function hwTargetAt(x, y) {
    if (!ctx) return null;
    const el = document.elementFromPoint(x, y);
    if (!el || !el.closest) return null;
    const dayEl = el.closest('sl-rooster-dag');
    if (!dayEl || !ctx.el.contains(dayEl)) return null;
    const day = ctx.days.find((d) => d.el === dayEl);
    if (!day) return null;
    const rect = dayEl.getBoundingClientRect();
    const g = ctx.grid;
    const pxPerMin = g.rowH / 60;
    const minute = Math.round(g.anchor + (y - rect.top - g.originY) / pxPerMin);
    /* welk uur hoort bij deze minuut? het eerste uur waar hij in valt; valt
       hij tussen twee uren (pauze), dan het uur dat het dichtst bij is */
    const max = slotCount(ctx);
    let best = 0;
    for (let n = 1; n <= max; n += 1) {
      const t = slotTimes(n, ctx);
      if (minute >= t.start && minute < t.end) {
        best = n;
        break;
      }
      if (!best && minute < t.start) best = n;
    }
    if (!best) best = max;
    const t = slotTimes(best, ctx);
    return { day: day.key, slot: best, start: t.start, minute };
  }

  /* het lichte blok dat laat zien waar je huiswerk komt te staan */
  function showHWPreview(hit, minutes) {
    if (!hit || !ctx) return;
    const day = ctx.days.find((d) => d.key === hit.day);
    if (!day) return;
    if (!hwPreview) {
      hwPreview = document.createElement('div');
      hwPreview.className = 'sce-hw-preview';
      hwPreview.setAttribute('aria-hidden', 'true');
    }
    if (hwPreview.parentElement !== day.el) day.el.appendChild(hwPreview);
    hwPreview.style.setProperty('--sce-hw-color', hwColor(hwDraft && hwDraft.color || hwLastColor).color);
    const box = boxFor(hit.start, hit.start + minutes, ctx.grid);
    hwPreview.style.top = `${box.top}px`;
    hwPreview.style.height = `${box.height}px`;
    hwPreview.textContent = `${fmtShort(hit.start)}–${fmtShort(hit.start + minutes)} · ${minutes} min`;
  }

  function clearHWPreview() {
    if (hwPreview) hwPreview.remove();
  }

  /* ---- slepen ------------------------------------------------------ */

  function startHWDrag(ev, task, chip) {
    if (ev.button != null && ev.button > 0) return;
    hwDrag = { task, chip, x: ev.clientX, y: ev.clientY, moved: false, id: ev.pointerId };
    try {
      chip.setPointerCapture(ev.pointerId);
    } catch (e) {
      /* noop */
    }
    window.addEventListener('pointermove', onHWDragMove, true);
    window.addEventListener('pointerup', onHWDragUp, true);
    window.addEventListener('pointercancel', onHWDragUp, true);
  }

  function onHWDragMove(ev) {
    if (!hwDrag) return;
    const dx = ev.clientX - hwDrag.x;
    const dy = ev.clientY - hwDrag.y;
    if (!hwDrag.moved && Math.hypot(dx, dy) < 6) return;
    hwDrag.moved = true;
    document.documentElement.dataset.sceHwDragging = '1';
    if (!hwGhost) {
      hwGhost = document.createElement('div');
      hwGhost.className = 'sce-hw-ghost';
      hwGhost.textContent = hwDrag.task.subject;
      document.body.appendChild(hwGhost);
    }
    hwGhost.style.left = `${ev.clientX + 14}px`;
    hwGhost.style.top = `${ev.clientY + 12}px`;
    const hit = hwTargetAt(ev.clientX, ev.clientY);
    if (hit) showHWPreview(hit, hwMinutes());
    else clearHWPreview();
  }

  function onHWDragUp(ev) {
    window.removeEventListener('pointermove', onHWDragMove, true);
    window.removeEventListener('pointerup', onHWDragUp, true);
    window.removeEventListener('pointercancel', onHWDragUp, true);
    const drag = hwDrag;
    hwDrag = null;
    delete document.documentElement.dataset.sceHwDragging;
    if (hwGhost) {
      hwGhost.remove();
      hwGhost = null;
    }
    clearHWPreview();
    if (!drag || !drag.moved) return;
    const hit = hwTargetAt(ev.clientX, ev.clientY);
    if (!hit) return;
    openHWPop(drag.task, hit.day, hit.slot, hit.start);
  }

  /* ---- het venstertje: hoe lang en hoe laat ------------------------ */

  function hwTimeOptions(start, minutes) {
    /* van de hele schoolochtend tot 's avonds, in stapjes van vijf minuten */
    const out = [];
    for (let m = 8 * 60; m <= 22 * 60 - minutes; m += HW_STEP) out.push(m);
    if (!out.includes(start)) out.push(start);
    return out.sort((a, b) => a - b);
  }

  function buildHWPop() {
    const pop = document.createElement('div');
    pop.className = 'sce-hw-pop';
    pop.dataset.role = 'hw-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Huiswerk inplannen');
    pop.innerHTML = `
      <div class="sce-hw-pop-head">
        <span class="sce-hw-pop-subject" data-role="hw-pop-subject"></span>
        <button type="button" class="sce-icon-btn" data-act="hw-cancel" aria-label="Annuleren">${CLOSE_SVG}</button>
      </div>
      <p class="sce-hw-pop-task" data-role="hw-pop-task"></p>
      <p class="sce-hw-pop-when" data-role="hw-pop-when"></p>
      <label class="sce-hw-subject">
        <span class="sce-label">Vak</span>
        <input class="sce-input" type="text" data-act="hw-subject" maxlength="40" autocomplete="off" spellcheck="false" aria-label="Vak">
      </label>
      <div class="sce-hw-durations" data-role="hw-durations" role="radiogroup" aria-label="Hoe lang"></div>
      <div class="sce-hw-colors-row"><span class="sce-label">Kleur</span><div class="sce-hw-colors" data-role="hw-colors" role="radiogroup" aria-label="Kleur van huiswerkblok"></div></div>
      <label class="sce-hw-range">
        <span class="sce-label">Duur</span>
        <input type="range" min="${HW_MIN}" max="${HW_MAX}" step="${HW_STEP}" data-act="hw-range" aria-label="Duur in minuten">
        <output class="sce-hw-range-val" data-role="hw-range-val"></output>
      </label>
      <label class="sce-hw-start">
        <span class="sce-label">Begint om</span>
        <select class="sce-select" data-act="hw-start" aria-label="Begintijd"></select>
      </label>
      <label class="sce-hw-repeat" title="Zet dit blok in elke week op dezelfde dag en hetzelfde uur">
        <input type="checkbox" class="sce-hw-repeat-input" data-act="hw-repeat">
        <span class="sce-hw-repeat-box" aria-hidden="true">${REPEAT_SVG}</span>
        <span class="sce-hw-repeat-text">
          <b>Elke week</b>
          <span class="sce-hw-repeat-hint" data-role="hw-repeat-hint">Ook in de weken erna</span>
        </span>
      </label>
      <div class="sce-hw-pop-foot">
        <button type="button" class="sce-btn sce-btn--danger" data-act="hw-delete" hidden>Verwijderen</button>
        <button type="button" class="sce-btn sce-btn--tertiary" data-act="hw-cancel">Annuleren</button>
        <button type="button" class="sce-btn sce-btn--primary" data-act="hw-save">Inplannen</button>
      </div>`;

    pop.querySelectorAll('[data-act="hw-cancel"]').forEach((b) => b.addEventListener('click', closeHWPop));
    pop.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        /* Het custom tijdmenu vangt Escape zelf af; Escape hier sluit dus
           alleen de planner wanneer er geen keuzemenu open is. */
        if (hwStartDropdown && hwStartDropdown.isOpen()) return;
        closeHWPop();
      }
    });
    pop.querySelector('[data-act="hw-range"]').addEventListener('input', (ev) => {
      if (!hwDraft) return;
      hwDraft.minutes = Number(ev.target.value);
      paintHWPop();
    });
    pop.querySelector('[data-act="hw-subject"]').addEventListener('input', (ev) => {
      if (!hwDraft) return;
      hwDraft.subject = ev.target.value;
    });
    const timeSelect = pop.querySelector('[data-act="hw-start"]');
    timeSelect.addEventListener('change', (ev) => {
      if (!hwDraft) return;
      hwDraft.start = Number(ev.target.value);
      const when = pop.querySelector('[data-role="hw-pop-when"]');
      when.innerHTML = `<b>${esc(hwDayTitle(hwDraft.day))}</b> · ${hwDraft.slot}e uur · ${fmtShort(hwDraft.start)}–${fmtShort(hwDraft.start + hwMinutes())}`;
    });
    pop.querySelector('[data-act="hw-repeat"]').addEventListener('change', (ev) => {
      if (!hwDraft) return;
      hwDraft.repeat = !!ev.target.checked;
      paintHWPop();
    });
    pop.querySelector('[data-role="hw-colors"]').addEventListener('click', (ev) => {
      const choice = ev.target.closest('[data-hw-color]');
      if (!choice || !hwDraft) return;
      hwDraft.color = choice.dataset.hwColor;
      paintHWPop();
    });
    pop.querySelector('[data-act="hw-save"]').addEventListener('click', saveHWPop);
    pop.querySelector('[data-act="hw-delete"]').addEventListener('click', deleteHWBlock);
    hwStartDropdown = window.__SCE_DROPDOWNS__?.mount(timeSelect) || null;
    return pop;
  }

  function paintHWPop() {
    if (!hwPop || !hwDraft || !ctx) return;
    const { task, day, slot } = hwDraft;
    const minutes = hwMinutes();
    const start = Number(hwDraft.start) || slotTimes(slot, ctx).start;
    hwDraft.minutes = minutes;
    hwDraft.start = start;

    hwPop.querySelector('[data-role="hw-pop-subject"]').textContent = hwDraft.subject || task.subject;
    const vak = hwPop.querySelector('[data-act="hw-subject"]');
    if (vak && document.activeElement !== vak) vak.value = hwDraft.subject || task.subject;
    const save = hwPop.querySelector('[data-act="hw-save"]');
    if (save) save.disabled = !norm(hwDraft.subject || task.subject);
    const taskLine = hwPop.querySelector('[data-role="hw-pop-task"]');
    taskLine.textContent = [task.title, task.week].filter(Boolean).join(' · ');
    taskLine.hidden = !taskLine.textContent;
    hwPop.querySelector('[data-role="hw-pop-when"]').innerHTML =
      `<b>${esc(hwDayTitle(day))}</b> · ${slot}e uur · ${fmtShort(start)}–${fmtShort(start + minutes)}`;

    /* de schakelaar "Elke week" */
    const herhaal = hwPop.querySelector('[data-act="hw-repeat"]');
    if (herhaal) herhaal.checked = hwDraft.repeat === true;
    const herhaalBox = hwPop.querySelector('.sce-hw-repeat');
    if (herhaalBox) herhaalBox.classList.toggle('is-on', hwDraft.repeat === true);
    const herhaalHint = hwPop.querySelector('[data-role="hw-repeat-hint"]');
    if (herhaalHint) {
      /* kort houden: de tijd staat al in de regel erboven, en zo past het
         op één regel in het smalle venster */
      herhaalHint.textContent = hwDraft.repeat ? `Elke ${hwDayName(day)} · ${slot}e uur` : 'Ook in de weken erna';
    }

    const dur = hwPop.querySelector('[data-role="hw-durations"]');
    dur.innerHTML = '';
    [10, 15, 20, 30, 45, 60, 90, 120].forEach((n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sce-hw-dur';
      b.dataset.minutes = String(n);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(n === minutes));
      if (n === minutes) b.classList.add('is-on');
      b.textContent = `${n} min`;
      b.addEventListener('click', () => {
        hwDraft.minutes = n;
        paintHWPop();
      });
      dur.appendChild(b);
    });

    const colors = hwPop.querySelector('[data-role="hw-colors"]');
    colors.innerHTML = '';
    Object.entries(HW_COLOR_PRESETS).forEach(([key, preset]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sce-hw-color';
      button.dataset.hwColor = key;
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(key === (hwDraft.color || 'blauw')));
      button.setAttribute('aria-label', preset.label);
      button.title = preset.label;
      button.innerHTML = `<span style="--sce-hw-swatch:${preset.color}"></span><small>${preset.label}</small>`;
      if (key === (hwDraft.color || 'blauw')) button.classList.add('is-on');
      colors.appendChild(button);
    });

    const range = hwPop.querySelector('[data-act="hw-range"]');
    if (Number(range.value) !== minutes) range.value = String(minutes);
    hwPop.querySelector('[data-role="hw-range-val"]').textContent = `${minutes} min`;

    const select = hwPop.querySelector('[data-act="hw-start"]');
    const options = hwTimeOptions(slotTimes(slot, ctx).start, minutes);
    const sig = options.join(',');
    if (select.dataset.sig !== sig) {
      select.dataset.sig = sig;
      select.innerHTML = '';
      options.forEach((m) => {
        const opt = document.createElement('option');
        opt.value = String(m);
        opt.textContent = fmtShort(m);
        select.appendChild(opt);
      });
    }
    select.value = String(start);
    hwStartDropdown?.refresh();
  }

  const hwDayTitle = (key) => (ctx.days.find((d) => d.key === key) || {}).title || DAY_NAMES[key] || key;
  /* "donderdag" in plaats van "Donderdag 29": in een zin als "Elke donderdag" */
  const hwDayName = (key) => {
    const titel = hwDayTitle(key);
    return String(titel).split(' ')[0].toLowerCase();
  };

  /* Meet de echte inhoudshoogte, en positioneer daarna binnen de zichtbare
     viewport. Zo blijft ook op kleine schermen de hele editor bereikbaar. */
  function positionHWPop(anchorRect = hwAnchorRect) {
    if (!hwPop || !hwPop.isConnected || hwStartDropdown?.isOpen()) return;
    const focused = document.activeElement;
    if (focused && hwPop.contains(focused) && /^(INPUT|TEXTAREA)$/.test(focused.tagName)) return;
    const pad = 12;
    const vw = Math.max(280, window.innerWidth || document.documentElement.clientWidth);
    const vh = Math.max(280, window.visualViewport ? window.visualViewport.height : window.innerHeight);
    const bounds = hwPop.getBoundingClientRect();
    const width = Math.min(bounds.width || 410, vw - pad * 2);
    const height = Math.min(bounds.height || 520, vh - pad * 2);
    let left = anchorRect ? anchorRect.right + 12 : (vw - width) / 2;
    if (left + width > vw - pad) left = anchorRect ? anchorRect.left - width - 12 : (vw - width) / 2;
    left = Math.max(pad, Math.min(left, vw - width - pad));
    let top = anchorRect ? anchorRect.top + 10 : (vh - height) / 2;
    top = Math.max(pad, Math.min(top, vh - height - pad));
    hwPop.classList.remove('is-centered');
    hwPop.style.left = `${Math.round(left)}px`;
    hwPop.style.top = `${Math.round(top)}px`;
  }

  function bindHWPopResize() {
    if (hwResizeBound) return;
    hwResizeBound = true;
    window.addEventListener('resize', () => positionHWPop(), { passive: true });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => positionHWPop(), { passive: true });
  }

  function openHWPop(task, day, slot, start) {
    if (!ctx) return;
    /* de taak is neergelegd: hij hangt niet meer aan je muis */
    hwArmed = null;
    delete document.documentElement.dataset.sceHwArmed;
    paintHWPanel();
    hwDraft = {
      task,
      day,
      slot,
      minutes: hwDraft && hwDraft.minutes ? hwDraft.minutes : HW_DEFAULT,
      color: hwLastColor,
      start: Number(start) || slotTimes(slot, ctx).start,
      /* standaard één keer: de schakelaar "Elke week" staat uit */
      repeat: false,
    };
    if (!hwPop) hwPop = buildHWPop();
    if (!hwPop.isConnected) document.body.appendChild(hwPop);
    delete hwPop.dataset.editing;
    delete hwPop.dataset.recurring;
    hwPop.classList.remove('is-centered');
    hwPop.querySelector('[data-act="hw-save"]').textContent = 'Inplannen';
    hwPop.querySelector('[data-act="hw-delete"]').hidden = true;
    /* De eerste plaats is bij de gekozen dag; na het tekenen wordt hij op
       basis van de echte hoogte binnen het scherm geklemd. */
    const dayEl = (ctx.days.find((d) => d.key === day) || {}).el;
    hwAnchorRect = dayEl ? dayEl.getBoundingClientRect() : null;
    paintHWPop();
    positionHWPop(hwAnchorRect);
    bindHWPopResize();
    document.documentElement.dataset.sceHwPop = '1';
    const save = hwPop.querySelector('[data-act="hw-save"]');
    if (save) save.focus({ preventScroll: true });
  }

  function closeHWPop() {
    if (hwPop) hwPop.remove();
    hwDraft = null;
    hwAnchorRect = null;
    hwStartDropdown?.close();
    delete document.documentElement.dataset.sceHwPop;
  }

  /* Het venster hoort te blijven staan tot jij het sluit (Annuleren, Escape,
     Opslaan of een klik ergens anders). Raakt het door een hertekening van
     SOMtoday toch los, dan hangen we het terug in plaats van je te laten
     kijken naar een menu dat "wegvliegt". */
  function keepHWPopMounted() {
    if (!hwPop || !hwDraft) return;
    if (!hwPop.isConnected) document.body.appendChild(hwPop);
  }

  function saveHWPop() {
    if (!ctx || !hwDraft) return;
    const { task, day, slot } = hwDraft;
    const minutes = hwMinutes();
    const start = Number(hwDraft.start) || slotTimes(slot, ctx).start;
    const color = HW_COLOR_PRESETS[hwDraft.color] ? hwDraft.color : 'blauw';
    hwLastMinutes = minutes;
    hwLastColor = color;

    const subject = norm(hwDraft.subject || task.subject) || 'Huiswerk';
    task.subject = subject;

    const herhaal = hwDraft.repeat === true;

    /* een bestaand blok wijzigen */
    const editId = hwPop && hwPop.dataset.editing;
    if (editId) {
      const inPagina = page.added.findIndex((a) => a.id === editId);
      const inReeks = (state.recurring || []).findIndex((a) => a.id === editId);
      const bestaand = inPagina >= 0 ? page.added[inPagina] : inReeks >= 0 ? state.recurring[inReeks] : null;
      if (bestaand) {
        Object.assign(bestaand, {
          day,
          slot,
          start,
          end: Math.min(23 * 60, start + minutes),
          minutes,
          color,
          subject: task.subject || bestaand.subject,
          title: task.title || bestaand.title || '',
        });
        /* van "elke week" naar "één keer" (of andersom): het blok verhuist */
        if (herhaal && inPagina >= 0) {
          page.added.splice(inPagina, 1);
          state.recurring.push(bestaand);
        } else if (!herhaal && inReeks >= 0) {
          state.recurring.splice(inReeks, 1);
          page.added.push(bestaand);
        }
        persist();
        closeHWPop();
        scan();
        toast(
          `${herhaal ? 'Elke week bijgewerkt' : 'Bijgewerkt'}: ${bestaand.subject} · ${minutes} min`,
          herhaal ? { label: 'Alleen deze week', onClick: () => maakEenmalig(bestaand) } : undefined
        );
        return;
      }
    }

    const item = {
      id: uid(),
      kind: 'huiswerk',
      taskId: task.id || '',
      day,
      slot,
      start,
      end: Math.min(23 * 60, start + minutes),
      minutes,
      color,
      subject: task.subject,
      title: task.title || '',
      room: '',
      teacher: '',
    };
    if (herhaal) {
      state.recurring.push(item);
      persist();
      closeHWPop();
      scan();
      toast(`Elke ${hwDayName(day)} ingepland: ${item.subject} · ${minutes} min`, {
        label: 'Ongedaan maken',
        onClick: () => verwijderReeks(item.id),
      });
      return;
    }
    page.added.push(item);
    persist();
    closeHWPop();
    scan();
    toast(`Ingepland: ${task.subject} · ${minutes} min`, {
      label: 'Ongedaan maken',
      onClick: () => {
        page.added = page.added.filter((a) => a.id !== item.id);
        persist();
        scan();
      },
    });
  }

  function deleteHWBlock() {
    if (!hwPop || !ctx) return;
    const id = hwPop.dataset.editing;
    if (!id) return;
    const pageIndex = page.added.findIndex((item) => item.id === id);
    const repeatIndex = (state.recurring || []).findIndex((item) => item.id === id);
    const isRepeat = repeatIndex >= 0;
    const list = isRepeat ? state.recurring : page.added;
    const index = isRepeat ? repeatIndex : pageIndex;
    if (index < 0) return;
    const [item] = list.splice(index, 1);
    persist();
    closeHWPop();
    scan(true);
    toast(isRepeat ? `Verwijderd uit alle weken: ${item.subject}` : `Verwijderd: ${item.subject}`, {
      label: 'Ongedaan maken',
      onClick: () => {
        const target = isRepeat ? state.recurring : page.added;
        target.splice(Math.min(index, target.length), 0, item);
        persist();
        scan(true);
      },
    });
  }

  /* Een terugkerend blok uit elkaar halen: het blijft alleen in deze week
     staan. Handig als je hem één keer overslaat. */
  function maakEenmalig(item) {
    const idx = (state.recurring || []).findIndex((a) => a.id === item.id);
    if (idx < 0) return;
    const [blok] = state.recurring.splice(idx, 1);
    const week = pageFor(ctx && ctx.weekKey);
    if (!week.added.some((a) => a.id === blok.id)) week.added.push(blok);
    persist();
    scan(true);
    toast(`Alleen deze week: ${blok.subject}`);
  }

  /* Het hele blok weghalen (alle weken). */
  function verwijderReeks(id) {
    const idx = (state.recurring || []).findIndex((a) => a.id === id);
    if (idx < 0) return;
    const [blok] = state.recurring.splice(idx, 1);
    persist();
    scan(true);
    toast(`Verwijderd uit alle weken: ${blok.subject}`);
  }

  /* een gepland huiswerkblok openen (klik erop in de bewerkmodus):
     hetzelfde venstertje, nu om het te wijzigen */
  function openHWEdit(item) {
    if (!ctx) return;
    hwArmed = null;
    delete document.documentElement.dataset.sceHwArmed;
    const task = {
      id: item.taskId || item.id,
      subject: item.subject || 'Huiswerk',
      title: item.title || '',
      week: '',
    };
    const herhaalt = !!(state.recurring || []).some((a) => a.id === item.id);
    hwDraft = {
      task,
      day: item.day,
      slot: Number(item.slot) || 1,
      minutes: Number(item.minutes) || HW_DEFAULT,
      color: HW_COLOR_PRESETS[item.color] ? item.color : 'blauw',
      start: Number(item.start) || 0,
      repeat: herhaalt,
    };
    if (!hwPop) hwPop = buildHWPop();
    if (!hwPop.isConnected) document.body.appendChild(hwPop);
    hwPop.dataset.editing = item.id;
    hwPop.dataset.recurring = herhaalt ? '1' : '0';
    const save = hwPop.querySelector('[data-act="hw-save"]');
    save.textContent = 'Opslaan';
    const del = hwPop.querySelector('[data-act="hw-delete"]');
    del.hidden = false;
    del.textContent = herhaalt ? 'Verwijderen uit alle weken' : 'Verwijderen';
    del.setAttribute('aria-label', herhaalt ? 'Dit huiswerkblok uit alle weken verwijderen' : 'Dit huiswerkblok verwijderen');
    /* naast de kaart die je net aanklikte; kunnen we die niet vinden (of valt
       hij buiten beeld), dan midden op het scherm */
    const anker = document.querySelector(
      `[data-sce-synth="1"][data-sce-key="added|${item.id}"], [data-sce-synth="1"][data-sce-key="recur|${item.id}"]`
    );
    const box = anker ? anker.getBoundingClientRect() : null;
    hwAnchorRect = box && box.width > 8 ? box : null;
    paintHWPop();
    positionHWPop(hwAnchorRect);
    bindHWPopResize();
    document.documentElement.dataset.sceHwPop = '1';
    save.focus({ preventScroll: true });
  }

  /* ---- de schakelaar en het opruimen ------------------------------- */

  function setHWMode(on, opts) {
    const next = !!on && editModeOn();
    state.settings.huiswerkModus = next;
    persist();
    if (!next) {
      closeHWPop();
      clearHWPreview();
    }
    syncEditModeUI();
    if (!opts || !opts.quiet) toast(next ? 'Huiswerkmodus aan — sleep een taak naar een uur' : 'Huiswerkmodus uit');
    return next;
  }

  function renderHWPanel() {
    if (!hwOn()) {
      if (hwPanel) hwPanel.remove();
      hwPanel = null;
      /* Staat het venstertje open om een bestaand blok te wijzigen, dan mag
         het niet dichtklappen zodra de huiswerkmodus uit staat: juist zonder
         bewerkmodus wil je een ingepland blok kunnen aanpassen. */
      if (!hwPop || !hwPop.dataset.editing) closeHWPop();
      clearHWPreview();
      document.documentElement.dataset.sceHwMode = '0';
      return;
    }
    document.documentElement.dataset.sceHwMode = '1';
    const vers = !hwPanel;
    if (!hwPanel) hwPanel = buildHWPanel();
    if (!hwPanel.isConnected) document.body.appendChild(hwPanel);
    /* niet bij elke sync het lijstje opnieuw opbouwen: dan raak je het
       strookje kwijt dat je net hebt aangeklikt (of vasthebt) */
    paintHWPanel(vers);
  }

  /* de klik op een leeg uur: in de huiswerkmodus plannen we huiswerk in
     plaats van een les toe te voegen */
  function onShadowActivate(dayKey, slot) {
    const t = slotTimes(slot, ctx);
    if (hwArmed) {
      const task = hwArmed;
      hwArmed = null;
      delete document.documentElement.dataset.sceHwArmed;
      if (hwPanel) hwPanel.querySelectorAll('.sce-hw-task.is-armed').forEach((n) => n.classList.remove('is-armed'));
      openHWPop(task, dayKey, slot, t.start);
      return;
    }
    if (hwOn()) {
      openHWPop({ id: '', subject: 'Huiswerk', title: '', week: '' }, dayKey, slot, t.start);
      return;
    }
    openAdd(dayKey, slot);
  }

  /* ------------------------------------------------------------------ */
  /* observer + boot                                                    */
  /* ------------------------------------------------------------------ */

  function observe() {
    const isTasksPopupMutation = (mutation) => {
      const target = mutation.target && (mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement);
      if (!target) return false;
      /* SOMtoday's task accordion can live inside its sl-popup, directly in
         the day stack, or briefly be reparented while Angular animates it.
         All of those mutations are local to the popup and cannot invalidate
         lesson-card placement; scanning/rebuilding the whole week here caused
         the visible grid jump that users reported. */
      if (target.closest('sl-rooster-huiswerk-stack, sl-rooster-huiswerk-maatregel-detail, sl-rooster-huiswerk-dropdown-items')) return true;
      const popup = target.closest('sl-popup');
      return !!(popup && (popup.matches('sl-rooster-huiswerk-maatregel-detail, sl-rooster-huiswerk-dropdown-items') ||
        popup.querySelector('sl-rooster-huiswerk-maatregel-detail, sl-rooster-huiswerk-dropdown-items')));
    }; 
    const mo = new MutationObserver((mutations) => {
      observerHits += 1;
      const external = mutations.filter((m) => !isOurNode(m.target));
      if (!external.length) return;
      /* Het uitklappen van de takenaccordion wijzigt alleen de inhoud van de
         SOMtoday-popup. Een volledige rooster-scan bouwt dan onnodig ook
         schaduwkaarten opnieuw op (animatie + layout-reflow); alleen de
         overlapmarkering hoeft te worden bijgewerkt. */
      if (external.every(isTasksPopupMutation)) {
        markUnderPopups();
        return;
      }
      if (busy) {
        pendingScan = true;
        return;
      }
      scanSoon();
    });
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'aria-hidden', 'aria-label', 'data-position'],
    });

    // SOMtoday is an SPA: de week verandert zonder herladen, en je kunt naar
    // een andere pagina gaan (en terug) zonder dat de DOM van het rooster weg is
    setInterval(() => {
      try {
        if (!ctx) {
          // terug op het rooster? dan weer aankoppelen
          if (readWeek()) scanSoon();
          return;
        }
        const key = weekKeyFromPage();
        if (key && key !== ctx.weekKey) scanSoon();
        else if (!visibleInPage(ctx.el)) scanSoon();
        /* een popup kan ook verschijnen of verschuiven zonder dat wij iets
           mogen tekenen: elke halve seconde even kijken of er weer een kaart
           onder ligt (goedkoop — een handvol rechthoeken). */
        else markUnderPopups();
      } catch (err) {
        // halverwege een paginawissel kan de DOM even half zijn: volgende ronde
      }
    }, 500);
  }

  function onMessage(msg, sender, sendResponse) {
    if (!msg || typeof msg.type !== 'string') return undefined;
    if (msg.type === 'sce:status') {
      sendResponse({
        ok: true,
        version: VERSION,
        week: ctx ? ctx.weekKey : null,
        pageKey: ctx ? ctx.pageKey : null,
        edits: editCount(),
        lessons: byBase.size,
        storage: storageKind,
        pens: state.settings.pens,
      });
      return undefined;
    }
    if (msg.type === 'sce:clear') {
      if (page) {
        page.overrides = {};
        page.added = [];
        persist();
        scan();
      }
      sendResponse({ ok: true, edits: 0 });
      return undefined;
    }
    if (msg.type === 'sce:toggle-pens' || msg.type === 'sce:edit-mode') {
      const on = setEditMode(msg.value, { quiet: true });
      sendResponse({ ok: true, pens: on, editMode: on });
      return undefined;
    }
    return undefined;
  }

  if (window.chrome && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(onMessage);
  }

  /* Sta niet onderaan als de pagina opent: de browser zet zijn oude
     scrolpositie soms ná 'load' terug en dan begin je onderaan de pagina.
     We grijpen alleen in als we écht onderaan staan (de onderste 25%) en
     zolang je zelf nog niets hebt aangeraakt — een pagina die bewust naar het
     huidige uur scrolt, laten we dus met rust. */
  let bottomGuardDone = false;
  function bottomGuard() {
    if (bottomGuardDone) return;
    bottomGuardDone = true;
    let touched = false;
    const stop = () => {
      touched = true;
    };
    ['wheel', 'touchstart', 'keydown', 'mousedown', 'pointerdown'].forEach((name) => {
      window.addEventListener(name, stop, { passive: true, once: true });
    });
    const check = () => {
      if (touched) return;
      const se = document.scrollingElement || document.documentElement;
      const max = se.scrollHeight - se.clientHeight;
      if (max <= 0) return;
      if (se.scrollTop < max * 0.75) return;
      try {
        window.scrollTo(0, 0);
      } catch (e) {
        /* noop */
      }
      se.scrollTop = 0;
    };
    check();
    [80, 260, 600, 1000].forEach((ms) => window.setTimeout(check, ms));
    window.addEventListener('load', () => {
      check();
      [80, 320, 900].forEach((ms) => window.setTimeout(check, ms));
    });
  }

  function boot() {
    bottomGuard();
    readState().then((loaded) => {
      adoptState(loaded);
      document.documentElement.dataset.sceStorage = storageKind;
      const tryScan = (attempt) => {
        scan();
        if (!ctx && attempt < 40) setTimeout(() => tryScan(attempt + 1), 120);
      };
      tryScan(0);
      observe();

      // Mod-instellingen: "Bewerkmodus (potloden)" e.d. meteen toepassen
      document.addEventListener('click', onCardClick, true);
      document.addEventListener('sce:settings', () => {
        readState().then((loaded) => {
          adoptState(loaded);
          scan(true);
          syncEditModeUI();
          updateToolbar();
        });
      });
      document.addEventListener('sce:state-updated', (ev) => {
        if (!ev.detail || !ev.detail.state) return;
        adoptState(ev.detail.state);
        scan(true);
        syncEditModeUI();
        updateToolbar();
      });
      window.addEventListener('storage', (ev) => {
        if (ev.key !== STORE_KEY) return;
        try {
          adoptState(JSON.parse(ev.newValue || '{}'));
          scan(true);
          syncEditModeUI();
          updateToolbar();
        } catch (e) { /* ignore a partial storage update */ }
      });

      // de studiewijzer schrijft in dezelfde opslag: na een wissel of een
      // bewerking in een andere tab moet het rooster meteen mee
      if (storageKind === 'chrome' && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area !== 'local' || !changes[STORE_KEY]) return;
          adoptState(changes[STORE_KEY].newValue);
          scan(true);
          syncEditModeUI();
          updateToolbar();
        });
      }
    });
  }

  window.__SCE__ = {
    version: VERSION,
    scan: () => scan(true),
    openBase,
    openAdded,
    openAdd,
    setEditMode,
    editMode: () => editModeOn(),
    setField: (group, value) => {
      setChoice(group, value);
      syncTimeHint();
      return choiceValue(group);
    },
    form: () => (modal ? readForm() : null),
    gotoWeek,
    close: closeModal,
    resetWeek: (force) => resetWeekEdits(force !== false),
    armed: () => resetArmed,
    status: () => ({
      week: ctx && ctx.weekKey,
      scans: scanCount,
      skipped: skipCount,
      observerHits,
      busy,
      pageKey: ctx && ctx.pageKey,
      edits: editCount(),
      lessons: byBase.size,
      pens: document.querySelectorAll('.calendar-edit-pen').length,
      storage: storageKind,
      editMode: editModeOn(),
      pensVisible: [...document.querySelectorAll('.calendar-edit-pen')].filter((p) => !p.hidden).length,
      addVisible: !!(document.querySelector('.sce-toolbar-add, .sce-fab-add') || {}).clientWidth,
      resetVisible: !!(document.querySelector('.sce-toolbar-reset') || {}).offsetParent,
      resetDisabled: !!(document.querySelector('.sce-toolbar-reset') || {}).disabled,
      modalOpen: !!document.querySelector('.sce-modal'),
    }),
    getState: () => JSON.parse(JSON.stringify(state)),
    getPage: () => JSON.parse(JSON.stringify(page || {})),
    metrics: () => (ctx ? { grid: ctx.grid, days: ctx.days.map((d) => ({ key: d.key, title: d.title })) } : null),
    /* de huiswerkmodus (rooster) */
    hw: {
      on: () => hwOn(),
      set: (on) => setHWMode(on),
      tasks: () => hwTasks().map((t) => ({ ...t })),
      armed: () => (hwArmed ? hwArmed.id : ''),
      arm: (id) => {
        const chip = hwPanel && hwPanel.querySelector(`[data-hw-task="${id}"]`);
        const task = hwTasks().find((t) => t.id === id);
        if (!task || !chip) return false;
        armHWTask(task, chip);
        return true;
      },
      /* een uur aanklikken zoals een leerling dat doet */
      place: (day, slot) => {
        if (!ctx) return false;
        const t = slotTimes(slot, ctx);
        openHWPop(hwArmed || { id: '', subject: 'Huiswerk', title: '', week: '' }, day, slot, t.start);
        return true;
      },
      /* de duur en de begintijd in het venstertje zetten */
      setDuration: (minutes) => {
        if (!hwDraft) return false;
        hwDraft.minutes = Number(minutes) || HW_DEFAULT;
        paintHWPop();
        return true;
      },
      setStart: (minutes) => {
        if (!hwDraft) return false;
        hwDraft.start = Number(minutes) || 0;
        paintHWPop();
        return true;
      },
      draft: () =>
        hwDraft
          ? { subject: hwDraft.task.subject, day: hwDraft.day, slot: hwDraft.slot, minutes: hwMinutes(), color: hwDraft.color || 'blauw', start: Number(hwDraft.start) || 0 }
          : null,
      save: () => {
        if (!hwDraft) return false;
        saveHWPop();
        return true;
      },
      cancel: () => closeHWPop(),
      open: (item) => openHWEdit(item),
      blocks: () =>
        page
          ? page.added
              .filter((a) => a.kind === 'huiswerk')
              .map((a) => ({ ...a }))
          : [],
      /* de blokken die elke week terugkomen */
      recurring: () => (state.recurring || []).map((a) => ({ ...a })),
      setRepeat: (on) => {
        if (!hwDraft) return false;
        hwDraft.repeat = !!on;
        paintHWPop();
        return true;
      },
      repeat: () => !!(hwDraft && hwDraft.repeat),
      endTimes: () => ({
        aan: eindtijdAan(),
        pillen: [...document.querySelectorAll('sl-rooster-item hmy-pill, sl-rooster-item .sce-pill')]
          .filter((p) => !p.querySelector('.sce-endtime'))
          .length,
        teksten: [...document.querySelectorAll('.sce-endtime')].slice(0, 4).map((n) => n.textContent),
      }),
    },
    slots: () => {
      const count = slotCount(ctx);
      const out = [];
      for (let n = 1; n <= count; n += 1) {
        const t = slotTimes(n, ctx);
        out.push({ slot: n, start: t.start, end: t.end });
      }
      return { count, slots: out };
    },
    clear: () => {
      if (!page) return;
      page.overrides = {};
      page.added = [];
      persist();
      scan();
    },
    storage: storageKind,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
