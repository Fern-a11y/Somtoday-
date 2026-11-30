/* Som++ — startpagina
 *
 * De startpagina van SOMtoday toont twee tegels: "Volgende les" en
 * "Laatste cijfer". Deze module zet daar een klein pennetje bij. In
 * bewerkmodus kun je de tegels verslepen (met animaties), van plaats
 * wisselen, weggooien en er tegels bij halen uit de lade rechts — onder
 * andere een aftelklok die je op een groot scherm kunt zetten, en een tegel
 * met je eigen snelkoppelingen (link, favicon en kleur, standaard paren van 2).
 *
 * Alles in de echte light DOM, met de SOMtoday-tokens, zodat het mee
 * schakelt met het thema. Geen frameworks, geen externe bestanden.
 */
(() => {
  'use strict';

  const VERSION = '1.4.0';
  const STORE_KEY = 'sceStart';
  const ROOT_ATTR = 'sceStartPage';

  /* dezelfde twee potloden als de bewerkknop van het rooster: uit met een
     streep erdoor, aan zonder */
  const PEN_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
  const PEN_OFF_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z"/><path d="M20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/><path class="sce-pen-cut" d="M3.4 2.6 20.6 19.8"/><path class="sce-pen-slash" d="M3.4 2.6 20.6 19.8"/></svg>';
  const CROSS_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
  const CHEVRON_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m8.7.7 10.6 10.6a1 1 0 0 1 0 1.4L8.7 23.3a1 1 0 0 1-1.4 0L4.7 20.7a1 1 0 0 1 0-1.4L11.3 12.7a1 1 0 0 0 0-1.4L4.7 4.7a1 1 0 0 1 0-1.4L7.3.7a1 1 0 0 1 1.4 0"/></svg>';
  const LEFT_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
  const RIGHT_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>';

  /* de lesuren van de school: dezelfde als in het rooster */
  /* tot en met het 9e uur: een les die pas om 16:10 begint telt gewoon mee
     voor het aftellen (en daarna is de dag pas echt klaar) */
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

  const NATIVE = {
    'volgende-les': { selector: 'sl-rooster-volgende-les-widget', title: 'Volgende les' },
    'laatste-cijfer': { selector: 'sl-laatste-resultaat-widget', title: 'Laatste cijfer' },
  };

  const TILES = {
    'volgende-les': { title: 'Volgende les', note: 'Je eerstvolgende les met lokaal en tijd.' },
    'laatste-cijfer': { title: 'Laatste cijfer', note: 'Het cijfer dat je het laatst kreeg.' },
    countdown: { title: 'Aftellen tot einde les', note: 'Klok naar het einde van dit lesuur. Klik voor groot scherm.' },
    cijfer: { title: 'Aftellen tot nieuw cijfer', note: 'Klok naar 17:00, het moment waarop nieuwe cijfers binnenkomen.' },
    leertimer: { title: 'Leer timer', note: 'Rustige timer op een zwart scherm; flitst en belt als de tijd om is.' },
    gemiddelde: { title: 'Gemiddelde', note: 'Eén groot getal: het gemiddelde van al je cijfers.' },
    snelkoppelingen: {
      title: 'Snelkoppelingen',
      note: 'Je eigen links naar websites, met favicon en kleur. Standaard twee aan twee.',
    },
    cijferverloop: { title: 'Cijferverloop', note: 'Een klein grafiekje van je cijfers in de tijd.' },
    taken: { title: 'Taken', note: 'Het aantal openstaande weektaken; klik om de Studiewijzer te openen.' },
    vakantie: { title: 'Vakantieteller', note: 'Dagen tot de volgende schoolvakantie voor jouw regio.' },
  };

  const DEFAULT_ORDER = ['volgende-les', 'laatste-cijfer', 'gemiddelde', 'cijferverloop', 'taken', 'countdown', 'vakantie', 'cijfer', 'leertimer'];

  const state = { version: 1, order: DEFAULT_ORDER.slice(), links: [], holidayRegion: '', holidayPrompted: false };
  let started = false;
  let editMode = false;
  let bar = null;
  let pen = null;
  let tray = null;
  let countdownTile = null;
  let gradeTile = null;
  let holidayTile = null;
  let holidayRegionModal = null;
  let holidayPromptTimer = 0;
  let full = null;
  let fullMode = null;
  let ticker = 0;
  let observer = null;
  let storageKind = 'memory';
  let fakeNow = null;
  let lastPaint = '';
  let closedFull = false;

  const now = () => (fakeNow ? fakeNow() : new Date());

  /* Schoolvakanties volgens de gepubliceerde overzichten van Rijksoverheid
     voor 2026–2027 en 2027–2028. Herfst- en voorjaarsvakantie zijn adviesdata;
     scholen mogen afwijken. De meivakantie kan bovendien met een week worden
     verlengd. Daarom toont de tegel altijd een verwijzing naar de schoolgids. */
  const HOLIDAY_REGION_LABELS = { noord: 'Noord', midden: 'Midden', zuid: 'Zuid' };
  const HOLIDAY_SOURCE = 'https://www.rijksoverheid.nl/themas/onderwijs/schoolvakanties/overzicht-schoolvakanties-per-schooljaar';
  const HOLIDAYS = {
    noord: [
      ['Herfstvakantie', '2026-10-10', '2026-10-18'], ['Kerstvakantie', '2026-12-19', '2027-01-03'],
      ['Voorjaarsvakantie', '2027-02-20', '2027-02-28'], ['Meivakantie', '2027-04-24', '2027-05-02'],
      ['Zomervakantie', '2027-07-10', '2027-08-22'], ['Herfstvakantie', '2027-10-16', '2027-10-24'],
      ['Kerstvakantie', '2027-12-25', '2028-01-09'], ['Voorjaarsvakantie', '2028-02-19', '2028-02-27'],
      ['Meivakantie', '2028-04-29', '2028-05-07'], ['Zomervakantie', '2028-07-15', '2028-08-27'],
    ],
    midden: [
      ['Herfstvakantie', '2026-10-17', '2026-10-25'], ['Kerstvakantie', '2026-12-19', '2027-01-03'],
      ['Voorjaarsvakantie', '2027-02-20', '2027-02-28'], ['Meivakantie', '2027-04-24', '2027-05-02'],
      ['Zomervakantie', '2027-07-17', '2027-08-29'], ['Herfstvakantie', '2027-10-16', '2027-10-24'],
      ['Kerstvakantie', '2027-12-25', '2028-01-09'], ['Voorjaarsvakantie', '2028-02-26', '2028-03-05'],
      ['Meivakantie', '2028-04-29', '2028-05-07'], ['Zomervakantie', '2028-07-08', '2028-08-20'],
    ],
    zuid: [
      ['Herfstvakantie', '2026-10-17', '2026-10-25'], ['Kerstvakantie', '2026-12-19', '2027-01-03'],
      ['Voorjaarsvakantie', '2027-02-13', '2027-02-21'], ['Meivakantie', '2027-04-24', '2027-05-02'],
      ['Zomervakantie', '2027-07-24', '2027-09-05'], ['Herfstvakantie', '2027-10-23', '2027-10-31'],
      ['Kerstvakantie', '2027-12-25', '2028-01-09'], ['Voorjaarsvakantie', '2028-02-26', '2028-03-05'],
      ['Meivakantie', '2028-04-29', '2028-05-07'], ['Zomervakantie', '2028-07-22', '2028-09-03'],
    ],
  };

  /* ------------------------------------------------------------------ */
  /* helpers                                                            */
  /* ------------------------------------------------------------------ */

  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

  function el(tag, className, html) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (html != null) node.innerHTML = html;
    return node;
  }

  const widgets = () => document.querySelector('main.container > section.widgets, section.widgets');
  const main = () => document.querySelector('main.container') || (widgets() && widgets().parentElement);

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  /* ------------------------------------------------------------------ */
  /* opslag                                                             */
  /* ------------------------------------------------------------------ */

  const STORE_VERSION = 4;

  function normalize(raw) {
    const version = raw && Number(raw.version) > 0 ? Number(raw.version) : 1;
    const region = raw && HOLIDAY_REGION_LABELS[String(raw.holidayRegion || '').toLowerCase()]
      ? String(raw.holidayRegion).toLowerCase()
      : '';
    const next = {
      version, order: [], saved: !!raw, links: sanitizeLinks(raw && raw.links),
      holidayRegion: region, holidayPrompted: !!(raw && raw.holidayPrompted),
    };
    const seen = new Set();
    const list = raw && Array.isArray(raw.order) ? raw.order : [];
    list.forEach((id) => {
      if (!TILES[id] || seen.has(id)) return;
      seen.add(id);
      next.order.push(id);
    });
    return next;
  }

  function read() {
    return new Promise((resolve) => {
      try {
        if (window.chrome && chrome.storage && chrome.storage.local) {
          storageKind = 'chrome';
          chrome.storage.local.get([STORE_KEY], (res) => {
            if (chrome.runtime && chrome.runtime.lastError) {
              resolve(normalize(null));
              return;
            }
            resolve(normalize(res && res[STORE_KEY]));
          });
          return;
        }
      } catch (e) {
        /* valt terug op localStorage */
      }
      storageKind = 'local';
      try {
        resolve(normalize(JSON.parse(localStorage.getItem(STORE_KEY) || 'null')));
      } catch (e) {
        resolve(normalize(null));
      }
    });
  }

  function save() {
    const payload = {
      version: STORE_VERSION,
      order: state.order.slice(),
      links: state.links.map((l) => ({ ...l })),
      holidayRegion: state.holidayRegion || '',
      holidayPrompted: !!state.holidayPrompted,
      savedAt: Date.now(),
    };
    try {
      if (storageKind === 'chrome' && window.chrome && chrome.storage) {
        chrome.storage.local.set({ [STORE_KEY]: payload });
        return;
      }
    } catch (e) {
      /* localStorage als terugval */
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    } catch (e) {
      /* opslag geweigerd: de sessie blijft gewoon werken */
    }
  }

  /* ------------------------------------------------------------------ */
  /* tegels                                                             */
  /* ------------------------------------------------------------------ */

  function tileEl(id) {
    const host = widgets();
    if (!host) return null;
    return host.querySelector(`:scope > [data-sce-tile="${id}"]`);
  }

  function allTiles() {
    const host = widgets();
    return host ? [...host.querySelectorAll(':scope > [data-sce-tile]')] : [];
  }

  function visibleTiles() {
    return allTiles().filter((el) => !el.hidden);
  }

  /* de afteltegels (lessen en cijfers) delen hun opbouw; alleen het doel van
     de klok verschilt */
  function buildClockTile(id, title, ariaLabel, initialLabel) {
    const tile = el('section', 'sce-tile sce-tile--countdown');
    tile.dataset.sceTile = id;
    tile.setAttribute('aria-label', ariaLabel);
    tile.innerHTML = `
      <div class="sce-tile-head">
        <h2 class="sce-tile-title">${title}</h2>
        <button class="sce-tile-link" type="button" data-act="full">
          <span>Groot scherm</span>${CHEVRON_SVG}
        </button>
      </div>
      <div class="sce-cd-body">
        <div class="sce-cd-time" data-role="time">--:--</div>
        <div class="sce-cd-sub" data-role="label">${initialLabel}</div>
        <div class="sce-cd-bar"><span class="sce-cd-fill" data-role="fill"></span></div>
      </div>`;
    tile.querySelector('.sce-cd-body').addEventListener('click', () => openFull(id));
    tile.querySelector('[data-act="full"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      openFull(id);
    });
    return tile;
  }

  const buildCountdown = () => buildClockTile('countdown', 'Aftellen', 'Aftellen tot einde les', 'rekenen…');
  const buildGrade = () => buildClockTile('cijfer', 'Nieuw cijfer', 'Aftellen tot nieuw cijfer', 'tot 17:00');

  function openStudyTimer() {
    if (window.__SCE_TIMER__ && window.__SCE_TIMER__.open) {
      window.__SCE_TIMER__.open({ minutes: 25 });
      return true;
    }
    return false;
  }

  function buildTimerTile() {
    const tile = el('section', 'sce-tile sce-tile--leertimer');
    tile.dataset.sceTile = 'leertimer';
    tile.setAttribute('aria-label', 'Leer timer');
    tile.innerHTML = `
      <div class="sce-tile-head">
        <h2 class="sce-tile-title">Leer timer</h2>
        <button class="sce-tile-link" type="button" data-act="timer"><span>Openen</span>${CHEVRON_SVG}</button>
      </div>
      <div class="sce-cd-body">
        <div class="sce-cd-time" data-role="time">25:00</div>
        <div class="sce-cd-sub">tik om te starten · zwart scherm</div>
      </div>`;
    tile.addEventListener('click', (ev) => {
      if (editMode) return;
      ev.preventDefault();
      openStudyTimer();
    });
    if (window.__SCE_TIMER__ && window.__SCE_TIMER__.defaultMinutes) {
      window.__SCE_TIMER__.defaultMinutes().then((m) => {
        const node = tile.querySelector('[data-role="time"]');
        if (node && m > 0) node.textContent = `${String(m).padStart(2, '0')}:00`;
      });
    }
    return tile;
  }

  /* De cijfers komen uit de cijferpagina (cijfers.js bewaart elk cijfer in
     `sceState.grades`). We lezen dat hier, zodat de tegel ook zonder die
     pagina klopt. */
  function gradesData() {
    const api = window.__SCE_CIJFERS__;
    if (api && api.fromStorage) {
      return api.fromStorage().catch(() => null);
    }
    // geen cijfers-script op deze pagina: zelf de opslag lezen
    return new Promise((resolve) => {
      const done = (raw) => {
        const c = (raw && raw.grades) || {};
        const items = Object.values(c.items || {}).filter((i) => i && typeof i.grade === 'number');
        if (!items.length) return resolve(null);
        let sum = 0;
        items.forEach((i) => {
          sum += i.grade;
        });
        resolve({ average: Math.round((sum / items.length) * 100) / 100, count: items.length, items });
      };
      try {
        if (window.chrome && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get('sceState', (v) => done(v && v.sceState));
          return;
        }
        // demo's en tests bewaren in localStorage
        done(JSON.parse(localStorage.getItem('sceState') || 'null'));
      } catch (e) {
        resolve(null);
      }
    });
  }

  const fmtGrade = (n) => (n == null ? '—' : n.toFixed(1).replace('.', ','));

  const toneOf = (n) => (n == null ? 'leeg' : n < 5.5 ? 'onvoldoende' : n < 7 ? 'voldoende' : 'goed');

  function buildAverageTile() {
    const tile = el('section', 'sce-tile sce-tile--average');
    tile.dataset.sceTile = 'gemiddelde';
    tile.setAttribute('aria-label', 'Gemiddelde');
    tile.innerHTML = `
      <div class="sce-tile-head">
        <h2 class="sce-tile-title">Gemiddelde</h2>
        <button class="sce-tile-link" type="button" data-act="grades">
          <span>Cijfers</span>${CHEVRON_SVG}
        </button>
      </div>
      <div class="sce-cd-body">
        <div class="sce-cd-time sce-avg-num" data-role="average" data-tone="leeg">—</div>
        <div class="sce-cd-sub" data-role="label">nog geen cijfers gezien</div>
      </div>`;
    tile.querySelector('[data-act="grades"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      goToGrades();
    });
    tile.addEventListener('click', () => {
      if (!editMode) goToGrades();
    });
    paintAverage(tile);
    return tile;
  }

  function paintAverage(tile) {
    gradesData().then((data) => {
      if (!data || typeof data !== 'object') return;
      const num = tile.querySelector('[data-role="average"]');
      const label = tile.querySelector('[data-role="label"]');
      if (!num || !label) return;
      num.textContent = fmtGrade(data.average);
      num.dataset.tone = toneOf(data.average);
      label.textContent = data.count
        ? `over ${data.count} cijfer${data.count === 1 ? '' : 's'}`
        : 'nog geen cijfers gezien';
    });
  }

  function buildChartTile() {
    const tile = el('section', 'sce-tile sce-tile--gradechart');
    tile.dataset.sceTile = 'cijferverloop';
    tile.setAttribute('aria-label', 'Cijferverloop');
    tile.innerHTML = `
      <div class="sce-tile-head">
        <h2 class="sce-tile-title">Cijferverloop</h2>
        <button class="sce-tile-link" type="button" data-act="grades">
          <span>Bekijken</span>${CHEVRON_SVG}
        </button>
      </div>
      <div class="sce-cd-body sce-mini">
        <svg class="sce-mini-chart" viewBox="0 0 280 90" preserveAspectRatio="none" aria-hidden="true">
          <line class="sce-mini-grid" x1="0" y1="24" x2="280" y2="24"/>
          <line class="sce-mini-grid sce-mini-line-pass" x1="0" y1="57" x2="280" y2="57"/>
          <polyline class="sce-mini-path" points=""/>
        </svg>
        <div class="sce-cd-sub" data-role="label">nog geen cijfers gezien</div>
      </div>`;
    const open = (ev) => {
      ev.stopPropagation();
      goToGrades();
    };
    tile.querySelector('[data-act="grades"]').addEventListener('click', open);
    tile.addEventListener('click', () => {
      if (!editMode) goToGrades();
    });
    paintChart(tile);
    return tile;
  }

  /* dezelfde volgorde als op de cijferpagina: op datum */
  function paintChart(tile) {
    gradesData().then((data) => {
      if (!data) return;
      const path = tile.querySelector('.sce-mini-path');
      const label = tile.querySelector('[data-role="label"]');
      if (!path || !label) return;
      const list = (data.items || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
      if (!list.length) return;
      const w = 280;
      const h = 90;
      const y = (g) => h - 6 - ((Math.max(1, Math.min(10, g)) - 1) / 9) * (h - 12);
      const x = (i) => (list.length === 1 ? w / 2 : (i / (list.length - 1)) * w);
      path.setAttribute(
        'points',
        list.map((item, i) => `${x(i).toFixed(1)},${y(item.grade).toFixed(1)}`).join(' ')
      );
      const last = list[list.length - 1];
      label.textContent = `laatste: ${last.subject} ${fmtGrade(last.grade)}`;
    });
  }

  /* Volgende les tegel: toont de eerstkomende les uit het rooster */
  function buildNextLessonTile() {
    const tile = el('section', 'sce-tile sce-tile--nextlesson');
    tile.dataset.sceTile = 'volgende-les';
    tile.setAttribute('aria-label', 'Volgende les');
    tile.innerHTML = `\n      <div class="sce-tile-head">\n        <h2 class="sce-tile-title">Volgende les</h2>\n        <button class="sce-tile-link" type="button" data-act="rooster">\n          <span>Rooster</span>${CHEVRON_SVG}\n        </button>\n      </div>\n      <div class="sce-cd-body">\n        <div class="sce-cd-time" data-role="time">--:--</div>\n        <div class="sce-cd-sub" data-role="label">geen roosterdata</div>\n      </div>`;
    tile.querySelector('[data-act="rooster"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      goToRooster();
    });
    tile.addEventListener('click', () => {
      if (!editMode) goToRooster();
    });
    paintNextLesson(tile);
    return tile;
  }

  function paintNextLesson(tile) {
    const timeEl = tile.querySelector('[data-role="time"]');
    const labelEl = tile.querySelector('[data-role="label"]');
    if (!timeEl || !labelEl) return;
    // probeer het rooster-item van vandaag te vinden
    const nu = new Date();
    const minuten = nu.getHours() * 60 + nu.getMinutes();
    const items = document.querySelectorAll('sl-rooster-item');
    let next = null;
    items.forEach((item) => {
      const label = item.getAttribute('aria-label') || '';
      const m = label.match(/(\d{1,2}):(\d{2})\s*(?:tot|-|–|t\/m)\s*(\d{1,2}):(\d{2})/i);
      if (!m) return;
      const start = Number(m[1]) * 60 + Number(m[2]);
      if (start > minuten && (!next || start < next.start)) {
        next = { start, label };
      }
    });
    if (next) {
      const hh = String(Math.floor(next.start / 60)).padStart(2, '0');
      const mm = String(next.start % 60).padStart(2, '0');
      timeEl.textContent = `${hh}:${mm}`;
      labelEl.textContent = next.label.replace(/\s*[0-9]{1,2}:[0-9]{2}.*$/, '');
    } else {
      timeEl.textContent = '--:--';
      labelEl.textContent = 'geen volgende les vandaag';
    }
  }

  function isoWeekKey(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}~${week}`;
  }

  /* Taken tegel: toont alleen de openstaande taken van de huidige week */
  function buildTasksTile() {
    const tile = el('section', 'sce-tile sce-tile--tasks');
    tile.dataset.sceTile = 'taken';
    tile.setAttribute('aria-label', 'Taken');
    tile.innerHTML = `\n      <div class="sce-tile-head">\n        <h2 class="sce-tile-title">Taken</h2>\n        <button class="sce-tile-link" type="button" data-act="studiewijzer">\n          <span>Studiewijzer</span>${CHEVRON_SVG}\n        </button>\n      </div>\n      <div class="sce-cd-body">\n        <div class="sce-cd-time" data-role="time">--</div>\n        <div class="sce-cd-sub" data-role="label">openstaande taken</div>\n      </div>`;
    tile.querySelector('[data-act="studiewijzer"]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      goToStudiewijzer();
    });
    tile.addEventListener('click', () => {
      if (!editMode) goToStudiewijzer();
    });
    paintTasks(tile);
    return tile;
  }

  function paintTasks(tile) {
    const timeEl = tile.querySelector('[data-role="time"]');
    if (!timeEl) return;
    const paint = (raw) => {
      const state = raw || {};
      const statuses = state.statuses || {};
      const native = state.tasks && Array.isArray(state.tasks.items) ? state.tasks.items : [];
      const custom = Array.isArray(state.customTasks) ? state.customTasks : [];
      const legacy = state.settings && state.settings.swTasks && Array.isArray(state.settings.swTasks.items)
        ? state.settings.swTasks.items
        : [];
      const tasks = new Map();
      [...native, ...custom, ...legacy].forEach((task) => {
        if (task && task.id) tasks.set(task.id, task);
      });
      const currentWeek = isoWeekKey(new Date());
      const currentWeekNumber = Number(currentWeek.split('~')[1]);
      const weekOf = (task) => {
        const direct = String(task.weekKey || '').match(/^(\d{4}~\d{1,2})$/);
        if (direct) return direct[1];
        const fromId = String(task.id || '').match(/^(\d{4}~\d{1,2})\|/);
        if (fromId) return fromId[1];
        const date = String(task.iso || task.deadline || '').match(/^(\d{4}-\d{2}-\d{2})$/);
        if (date) return isoWeekKey(new Date(`${date[1]}T12:00:00`));
        const numbered = String(task.week || '').match(/(?:week|wk)\s*(\d{1,2})/i);
        if (numbered && Number(numbered[1]) === currentWeekNumber) return currentWeek;
        return '';
      };
      const open = [...tasks.values()].filter((task) => !task.done && statuses[task.id] !== 'groen' && weekOf(task) === currentWeek);
      timeEl.textContent = String(open.length);
    };
    try {
      if (window.chrome && chrome.storage && chrome.storage.local) {
        const read = () => chrome.storage.local.get('sceState', (v) => {
          let fallback = null;
          try { fallback = JSON.parse(localStorage.getItem('sceState') || 'null'); } catch (e) { /* ignore */ }
          paint(v && v.sceState ? v.sceState : fallback);
        });
        read();
        if (!tile.dataset.sceTaskListener) {
          tile.dataset.sceTaskListener = '1';
          try {
            chrome.storage.onChanged.addListener((changes, area) => {
              if (area === 'local' && changes.sceState && tile.isConnected) paint(changes.sceState.newValue || {});
            });
          } catch (e) { /* opslagversie zonder listeners */ }
          window.addEventListener('storage', (ev) => {
            if (ev.key !== 'sceState' || !tile.isConnected) return;
            try { paint(JSON.parse(ev.newValue || '{}')); } catch (e) { paint({}); }
          });
        }
        return;
      }
      paint(JSON.parse(localStorage.getItem('sceState') || 'null'));
      if (!tile.dataset.sceTaskListener) {
        tile.dataset.sceTaskListener = '1';
        window.addEventListener('storage', (ev) => {
          if (ev.key !== 'sceState' || !tile.isConnected) return;
          try { paint(JSON.parse(ev.newValue || '{}')); } catch (e) { paint({}); }
        });
      }
    } catch (e) {
      timeEl.textContent = '0';
    }
  }

  function buildHolidayTile() {
    const tile = el('section', 'sce-tile sce-tile--holiday');
    tile.dataset.sceTile = 'vakantie';
    tile.setAttribute('aria-label', 'Vakantieteller');
    tile.innerHTML = `
      <div class="sce-tile-head">
        <h2 class="sce-tile-title">Vakantieteller</h2>
        <button class="sce-tile-link" type="button" data-act="holiday-region" aria-label="Vakantieregio instellen">
          <span data-role="region">Regio kiezen</span>${CHEVRON_SVG}
        </button>
      </div>
      <div class="sce-cd-body sce-holiday-body">
        <div class="sce-cd-time sce-holiday-days" data-role="days">—</div>
        <div class="sce-cd-sub sce-holiday-name" data-role="holiday-name">Kies je regio</div>
        <div class="sce-holiday-dates" data-role="dates"></div>
      </div>
      <div class="sce-holiday-foot" data-role="holiday-foot">Schoolvakanties · regio-afhankelijk</div>`;
    tile.querySelector('[data-act="holiday-region"]').addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openHolidayRegionPicker();
    });
    tile.addEventListener('click', (ev) => {
      if (ev.target.closest('button, a, .sce-tile-tools')) return;
      if (!editMode) openHolidayRegionPicker();
    });
    paintHoliday(tile);
    return tile;
  }

  const ordinalDate = (date) => {
    const [year, month, day] = String(date).split('-').map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  };

  const todayOrdinal = (date) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const monthShort = (month) => ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][month - 1];
  const dayMonth = (iso) => {
    const [, month, day] = iso.split('-').map(Number);
    return `${day} ${monthShort(month)}`;
  };

  function holidayStatus(region, at = now()) {
    const list = HOLIDAYS[region];
    if (!list) return null;
    const today = todayOrdinal(at);
    for (const [name, start, end] of list) {
      const from = ordinalDate(start);
      const to = ordinalDate(end);
      if (today >= from && today <= to) {
        return { active: true, name, start, end, daysToStart: 0, daysRemaining: to - today };
      }
      if (from > today) return { active: false, name, start, end, daysToStart: from - today, daysRemaining: 0 };
    }
    return null;
  }

  function paintHoliday(tile = holidayTile) {
    if (!tile) return;
    const daysEl = tile.querySelector('[data-role="days"]');
    const nameEl = tile.querySelector('[data-role="holiday-name"]');
    const datesEl = tile.querySelector('[data-role="dates"]');
    const regionEl = tile.querySelector('[data-role="region"]');
    const footEl = tile.querySelector('[data-role="holiday-foot"]');
    if (!daysEl || !nameEl || !datesEl || !regionEl) return;
    const region = state.holidayRegion;
    regionEl.textContent = region ? `Regio ${HOLIDAY_REGION_LABELS[region]}` : 'Regio kiezen';
    if (!region) {
      daysEl.textContent = '—';
      nameEl.textContent = 'Kies je regio';
      datesEl.textContent = 'Noord · Midden · Zuid';
      if (footEl) footEl.textContent = 'Selecteer de regio van je school';
      return;
    }
    const upcoming = holidayStatus(region);
    if (!upcoming) {
      daysEl.textContent = '—';
      nameEl.textContent = 'Vakantieschema bijwerken';
      datesEl.textContent = `Regio ${HOLIDAY_REGION_LABELS[region]}`;
      if (footEl) footEl.textContent = 'Bekijk de nieuwste data bij Rijksoverheid';
      return;
    }
    if (upcoming.active) {
      daysEl.textContent = 'NU';
      nameEl.textContent = upcoming.daysRemaining ? `${upcoming.name} · nog ${upcoming.daysRemaining} dagen` : `${upcoming.name} · laatste dag`;
      tile.dataset.holidayState = 'active';
    } else {
      daysEl.textContent = String(upcoming.daysToStart);
      nameEl.textContent = `dagen tot ${upcoming.name}`;
      tile.dataset.holidayState = 'upcoming';
    }
    datesEl.textContent = `${dayMonth(upcoming.start)} – ${dayMonth(upcoming.end)} ${upcoming.end.slice(0, 4)}`;
    if (footEl) footEl.textContent = `Regio ${HOLIDAY_REGION_LABELS[region]} · adviesdata, controleer je schoolgids`;
  }

  function setHolidayRegion(region) {
    const key = String(region || '').toLowerCase();
    if (!HOLIDAY_REGION_LABELS[key]) return false;
    state.holidayRegion = key;
    state.holidayPrompted = true;
    save();
    paintHoliday();
    closeHolidayRegionPicker(false);
    return true;
  }

  function closeHolidayRegionPicker(markLater = false) {
    if (!holidayRegionModal) return;
    if (markLater) {
      state.holidayPrompted = true;
      save();
    }
    document.removeEventListener('keydown', holidayPickerKeydown, true);
    holidayRegionModal.remove();
    holidayRegionModal = null;
    document.documentElement.classList.remove('sce-holiday-picker-open');
    paintHoliday();
  }

  function holidayPickerKeydown(ev) {
    if (!holidayRegionModal) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeHolidayRegionPicker(true);
      return;
    }
    if (ev.key !== 'Tab') return;
    const focusable = [...holidayRegionModal.querySelectorAll('button, a[href]')].filter((node) => !node.disabled);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (ev.shiftKey && document.activeElement === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault();
      first.focus();
    }
  }

  function openHolidayRegionPicker() {
    if (holidayRegionModal) {
      holidayRegionModal.querySelector(`[data-region="${state.holidayRegion || 'noord'}"]`)?.focus();
      return;
    }
    holidayRegionModal = el('div', 'sce-holiday-picker');
    holidayRegionModal.innerHTML = `
      <button class="sce-holiday-backdrop" type="button" data-act="later" aria-label="Later kiezen"></button>
      <section class="sce-holiday-dialog" role="dialog" aria-modal="true" aria-labelledby="sce-holiday-title" aria-describedby="sce-holiday-description">
        <span class="sce-holiday-kicker">Vakantieteller instellen</span>
        <h2 id="sce-holiday-title">In welke regio zit je school?</h2>
        <p id="sce-holiday-description">Schoolvakanties verschillen per regio. Kies Noord, Midden of Zuid om af te tellen naar de volgende vakantie.</p>
        <div class="sce-holiday-region-options" role="group" aria-label="Kies je regio">
          <button type="button" data-region="noord" class="sce-holiday-region"><strong>Noord</strong><span>Regio Noord</span></button>
          <button type="button" data-region="midden" class="sce-holiday-region"><strong>Midden</strong><span>Regio Midden</span></button>
          <button type="button" data-region="zuid" class="sce-holiday-region"><strong>Zuid</strong><span>Regio Zuid</span></button>
        </div>
        <p class="sce-holiday-disclaimer">Herfst- en voorjaarsvakanties zijn adviesdata. Controleer altijd de schoolgids; scholen kunnen afwijken.</p>
        <div class="sce-holiday-actions"><a href="${HOLIDAY_SOURCE}" target="_blank" rel="noopener noreferrer">Vakantiedata Rijksoverheid</a><button type="button" class="sce-holiday-later" data-act="later">Later kiezen</button></div>
      </section>`;
    document.body.appendChild(holidayRegionModal);
    document.documentElement.classList.add('sce-holiday-picker-open');
    holidayRegionModal.querySelectorAll('[data-region]').forEach((button) => {
      button.addEventListener('click', () => setHolidayRegion(button.dataset.region));
    });
    holidayRegionModal.querySelectorAll('[data-act="later"]').forEach((button) => {
      button.addEventListener('click', () => closeHolidayRegionPicker(true));
    });
    document.addEventListener('keydown', holidayPickerKeydown, true);
    const selected = holidayRegionModal.querySelector(`[data-region="${state.holidayRegion || 'noord'}"]`);
    (selected || holidayRegionModal.querySelector('[data-region]'))?.focus();
    return holidayRegionModal;
  }

  function maybeAskHolidayRegion() {
    if (state.holidayRegion || state.holidayPrompted || holidayPromptTimer) return;
    const tryOpen = () => {
      holidayPromptTimer = 0;
      if (!started || !widgets() || state.holidayRegion || state.holidayPrompted) return;
      const welcomeOpen = document.querySelector('#sce-welcome') ||
        (window.__SCE_WELCOME__ && typeof window.__SCE_WELCOME__.isOpen === 'function' && window.__SCE_WELCOME__.isOpen());
      if (welcomeOpen) {
        holidayPromptTimer = window.setTimeout(tryOpen, 350);
        return;
      }
      openHolidayRegionPicker();
    };
    /* Geef Som++'s eerste-installatie welkomkaart eerst de ruimte; twee
       overlays tegelijk zouden elkaar onbereikbaar maken. In fixtures zonder
       die module vragen we direct om de regio. */
    holidayPromptTimer = window.setTimeout(tryOpen, window.__SCE_WELCOME__ ? 1100 : 0);
  }

  /* ------------------------------------------------------------------ */
  /* snelkoppelingen                                                    */
  /*                                                                    */
  /* Een eigen tegel met links naar websites. Per snelkoppeling stel je  */
  /* naam, link, favicon en kleur in; het icoon en de kleur mogen ook    */
  /* automatisch (favicon van de site, kleur uit de favicon). Standaard  */
  /* staan ze twee aan twee: een 4-koloms raster met breedte 2.          */
  /* ------------------------------------------------------------------ */

  const LINKS_ID = 'snelkoppelingen';
  const MAX_LINKS = 24;
  const PLUS_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>';

  function urlOf(raw) {
    let value = String(raw == null ? '' : raw).trim();
    if (!value) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value.replace(/^\/+/, '')}`;
    try {
      const parsed = new URL(value);
      if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname.includes('.')) return '';
      return parsed.href;
    } catch (e) {
      return '';
    }
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, '');
    } catch (e) {
      return '';
    }
  }

  function titleOf(link) {
    return norm(link && link.title) || hostOf(link && link.url) || 'Link';
  }

  function letterOf(text) {
    const clean = String(text || '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    return clean ? clean[0].toUpperCase() : '?';
  }

  /* een vaste, vrolijke tint per site — dezelfde site geeft altijd dezelfde
     kleur, ook als je de tegel opnieuw toevoegt */
  function hueOf(text) {
    let hash = 0;
    for (let i = 0; i < String(text).length; i += 1) hash = (hash * 31 + String(text).charCodeAt(i)) % 360;
    return hash;
  }

  function spanOf(link) {
    return clamp(Number(link && link.span) || 2, 1, 4);
  }

  function sanitizeLink(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const url = urlOf(raw.url);
    if (!url) return null;
    const title = norm(raw.title).slice(0, 42);
    const icon = /^https?:\/\//i.test(String(raw.icon || '').trim()) ? String(raw.icon).trim() : '';
    const color = /^#[0-9a-f]{3,8}$/i.test(String(raw.color || '').trim())
      ? String(raw.color).trim().toLowerCase()
      : 'auto';
    return {
      id: String(raw.id || '').trim() || `link-${hueOf(url + title)}-${url.length}`,
      title,
      url,
      icon,
      color,
      span: clamp(Number(raw.span) || 2, 1, 4),
    };
  }

  function sanitizeLinks(list) {
    const out = [];
    const seen = new Set();
    (Array.isArray(list) ? list : []).forEach((raw) => {
      const link = sanitizeLink(raw);
      if (!link || seen.has(link.url)) return;
      seen.add(link.url);
      out.push(link);
    });
    return out.slice(0, MAX_LINKS);
  }

  /* de favicon: jouw eigen adres, anders de icoondienst van DuckDuckGo
     (die geeft voor elke site een icoon, ook als de site er zelf geen heeft) */
  function iconOf(link) {
    if (link.icon) return link.icon;
    const host = hostOf(link.url);
    return host ? `https://icons.duckduckgo.com/ip3/${host}.ico` : '';
  }

  function tintOf(link) {
    if (link.color && link.color !== 'auto') return link.color;
    return `hsl(${hueOf(hostOf(link.url) || titleOf(link))} 58% 44%)`;
  }

  function paintIcon(host, link) {
    host.innerHTML = '';
    host.classList.remove('sce-link-icon--letter');
    const fallback = el('span', 'sce-link-letter', letterOf(titleOf(link)));
    const src = iconOf(link);
    if (!src) {
      host.classList.add('sce-link-icon--letter');
      host.appendChild(fallback);
      return;
    }
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.src = src;
    const hostName = hostOf(link.url);
    let stage = 0;
    img.addEventListener('error', () => {
      stage += 1;
      /* eerst nog de favicon van de site zelf proberen, daarna de letter */
      if (stage === 1 && hostName && !link.icon) {
        img.src = `https://${hostName}/favicon.ico`;
        return;
      }
      img.remove();
      host.classList.add('sce-link-icon--letter');
      host.appendChild(fallback);
    });
    host.appendChild(img);
  }

  function linkCard(link) {
    const card = el('a', 'sce-link');
    card.href = link.url;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.dataset.span = String(spanOf(link));
    card.dataset.autoColor = link.color === 'auto' ? '1' : '0';
    card.style.setProperty('--sce-link-tint', tintOf(link));
    const glow = iconOf(link);
    if (glow) card.style.setProperty('--sce-link-icon', `url("${glow}")`);
    card.setAttribute('aria-label', `${titleOf(link)} — ${hostOf(link.url)}`);
    const icon = el('span', 'sce-link-icon');
    icon.setAttribute('aria-hidden', 'true');
    card.appendChild(icon);
    paintIcon(icon, link);
    const text = el('span', 'sce-link-text');
    const name = el('span', 'sce-link-name');
    name.textContent = titleOf(link);
    const sub = el('span', 'sce-link-host');
    sub.textContent = hostOf(link.url);
    text.appendChild(name);
    text.appendChild(sub);
    card.appendChild(text);
    return card;
  }

  function buildLinksTile() {
    const tile = el('section', 'sce-tile sce-tile--links');
    tile.dataset.sceTile = LINKS_ID;
    tile.setAttribute('aria-label', 'Snelkoppelingen');
    tile.innerHTML = `
      <div class="sce-tile-head">
        <h2 class="sce-tile-title">Snelkoppelingen</h2>
        <button class="sce-tile-link" type="button" data-act="links-edit">
          <span>Aanpassen</span>${CHEVRON_SVG}
        </button>
      </div>
      <div class="sce-links" data-role="links"></div>`;
    tile.querySelector('[data-act="links-edit"]').addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openLinks();
    });
    paintLinks(tile);
    return tile;
  }

  function paintLinks(tile) {
    const host = tile || tileEl(LINKS_ID);
    if (!host) return;
    const grid = host.querySelector('[data-role="links"]');
    if (!grid) return;
    const links = state.links || [];
    host.classList.toggle('sce-tile--links-empty', !links.length);
    grid.innerHTML = '';
    if (!links.length) {
      const empty = el('div', 'sce-links-empty');
      empty.innerHTML = '<span>Nog geen snelkoppelingen.</span>';
      const add = el('button', 'sce-links-add');
      add.type = 'button';
      add.innerHTML = `${PLUS_SVG}<span>Eerste toevoegen</span>`;
      add.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        openLinks();
      });
      empty.appendChild(add);
      grid.appendChild(empty);
      return;
    }
    links.forEach((link) => grid.appendChild(linkCard(link)));
  }

  /* ---------------------------------------------------------------- */
  /* het venster waarin je ze instelt                                  */
  /* ---------------------------------------------------------------- */

  let linksModal = null;
  let linksDraft = [];

  function openLinks() {
    if (linksModal) return;
    linksDraft = state.links.map((link) => ({ ...link }));
    if (!linksDraft.length) linksDraft.push({ id: '', title: '', url: '', icon: '', color: 'auto', span: 2 });
    const wrap = el('div', 'sce-lm');
    wrap.innerHTML = `
      <div class="sce-lm-backdrop" data-act="cancel"></div>
      <section class="sce-lm-card" role="dialog" aria-modal="true" aria-label="Snelkoppelingen">
        <header class="sce-lm-head">
          <div class="sce-lm-titles">
            <h2 class="sce-lm-title">Snelkoppelingen</h2>
            <p class="sce-lm-sub">Naam, link, favicon en kleur. Laat <b>favicon</b> leeg, dan pakken we het icoon van de site zelf — de kleur gaat dan mee met dat icoon.</p>
          </div>
          <button type="button" class="sce-lm-x" data-act="cancel" aria-label="Sluiten">${CROSS_SVG}</button>
        </header>
        <div class="sce-lm-body" data-role="rows"></div>
        <footer class="sce-lm-foot">
          <button type="button" class="sce-btn sce-btn--tertiary sce-lm-add" data-act="add">${PLUS_SVG}<span>Snelkoppeling</span></button>
          <span class="sce-lm-gap"></span>
          <button type="button" class="sce-btn sce-btn--tertiary" data-act="cancel">Annuleren</button>
          <button type="button" class="sce-btn sce-btn--primary" data-act="save">Opslaan</button>
        </footer>
      </section>`;
    document.body.appendChild(wrap);
    linksModal = wrap;
    document.documentElement.classList.add('sce-lm-open');
    wrap.addEventListener('click', onLinksClick);
    document.addEventListener('keydown', onLinksKey, true);
    renderLinksRows();
    const first = wrap.querySelector('[data-f="title"]');
    if (first) {
      try {
        first.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
  }

  function closeLinks() {
    if (!linksModal) return;
    document.removeEventListener('keydown', onLinksKey, true);
    linksModal.remove();
    linksModal = null;
    linksDraft = [];
    document.documentElement.classList.remove('sce-lm-open');
    const back = document.querySelector('[data-sce-tile="' + LINKS_ID + '"] [data-act="links-edit"]');
    if (back) {
      try {
        back.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
  }

  function onLinksKey(ev) {
    if (!linksModal) return;
    if (ev.key === 'Escape') {
      const openMenu = linksModal.querySelector('[data-role="span-menu"]:not([hidden])');
      if (openMenu) {
        ev.preventDefault();
        ev.stopPropagation();
        openMenu.hidden = true;
        const trigger = openMenu.parentElement.querySelector('[data-act="span-toggle"]');
        trigger?.setAttribute('aria-expanded', 'false');
        trigger?.focus({ preventScroll: true });
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      closeLinks();
    }
  }

  function onLinksClick(ev) {
    const act = ev.target.closest('[data-act]');
    if (!act) {
      linksModal?.querySelectorAll('[data-role="span-menu"]:not([hidden])').forEach((menu) => {
        if (menu.parentElement.contains(ev.target)) return;
        menu.hidden = true;
        menu.parentElement.querySelector('[data-act="span-toggle"]')?.setAttribute('aria-expanded', 'false');
      });
      return;
    }
    const step = act.dataset.act;
    if (step === 'span-toggle') {
      ev.preventDefault();
      const picker = act.closest('[data-span-picker]');
      const menu = picker?.querySelector('[data-role="span-menu"]');
      if (!menu) return;
      menu.hidden = !menu.hidden;
      act.setAttribute('aria-expanded', String(!menu.hidden));
      return;
    }
    if (step === 'span-select') {
      ev.preventDefault();
      const row = act.closest('[data-row]');
      const picker = act.closest('[data-span-picker]');
      const menu = picker?.querySelector('[data-role="span-menu"]');
      const trigger = picker?.querySelector('[data-act="span-toggle"]');
      const value = clamp(Number(act.dataset.value) || 2, 1, 4);
      if (row) linksDraft[Number(row.dataset.row)].span = value;
      if (trigger) {
        trigger.querySelector('[data-role="span-label"]').textContent = `${value} — ${['', '¼ breedte', '½ breedte', '¾ breedte', 'volle breedte'][value]}`;
        trigger.setAttribute('aria-expanded', 'false');
      }
      if (menu) menu.hidden = true;
      picker?.querySelectorAll('[role="option"]').forEach((option) => option.setAttribute('aria-selected', String(option === act)));
      return;
    }
    if (step === 'cancel') {
      ev.preventDefault();
      closeLinks();
      return;
    }
    if (step === 'save') {
      ev.preventDefault();
      const list = linksDraft
        .map((draft) => ({
          ...draft,
          title: norm(draft.title).slice(0, 42),
          url: String(draft.url || '').trim(),
        }))
        .filter((draft) => urlOf(draft.url));
      state.links = sanitizeLinks(list);
      save();
      paintLinks();
      renderTray();
      closeLinks();
      return;
    }
    if (step === 'add') {
      ev.preventDefault();
      if (linksDraft.length >= MAX_LINKS) return;
      linksDraft.push({ id: '', title: '', url: '', icon: '', color: 'auto', span: 2 });
      renderLinksRows();
      const rows = linksModal ? linksModal.querySelectorAll('.sce-lm-row') : [];
      const last = rows[rows.length - 1];
      const field = last && last.querySelector('[data-f="title"]');
      if (field) {
        try {
          field.focus({ preventScroll: true });
        } catch (e) {
          /* noop */
        }
      }
      return;
    }
    if (step === 'del') {
      ev.preventDefault();
      const row = act.closest('[data-row]');
      const index = row ? Number(row.dataset.row) : -1;
      if (index >= 0) {
        linksDraft.splice(index, 1);
        renderLinksRows();
      }
      return;
    }
    if (step === 'auto') {
      ev.preventDefault();
      const row = act.closest('[data-row]');
      const index = row ? Number(row.dataset.row) : -1;
      if (index < 0) return;
      const draft = linksDraft[index];
      draft.color = 'auto';
      row.classList.add('sce-lm-row--auto');
      act.setAttribute('aria-pressed', 'true');
      paintFace(row, draft);
    }
  }

  function renderLinksRows() {
    const body = linksModal && linksModal.querySelector('[data-role="rows"]');
    if (!body) return;
    body.innerHTML = '';
    linksDraft.forEach((draft, index) => body.appendChild(linkRow(draft, index)));
    const count = linksModal.querySelector('[data-role="count"]');
    if (count) count.textContent = String(linksDraft.length);
  }

  function paintFace(row, draft) {
    const face = row.querySelector('.sce-lm-face');
    if (!face) return;
    const icon = face.querySelector('.sce-lm-icon');
    const swatch = face.querySelector('.sce-lm-swatch');
    if (swatch) swatch.style.background = tintOf(draft);
    if (icon) {
      if (urlOf(draft.url)) paintIcon(icon, draft);
      else icon.innerHTML = '<span class="sce-link-letter">?</span>';
    }
    const label = face.querySelector('.sce-lm-face-name');
    if (label) label.textContent = titleOf(draft);
  }

  function linkRow(draft, index) {
    const row = el('div', 'sce-lm-row');
    row.dataset.row = String(index);
    const auto = draft.color === 'auto' || !draft.color;
    row.classList.toggle('sce-lm-row--auto', auto);
    row.innerHTML = `
      <div class="sce-lm-face" aria-hidden="true">
        <span class="sce-lm-icon sce-link-icon"></span>
        <span class="sce-lm-swatch"></span>
        <span class="sce-lm-face-name"></span>
      </div>
      <label class="sce-lm-field sce-lm-field--name">
        <span>Naam</span>
        <input type="text" data-f="title" maxlength="42" placeholder="Bijv. SOMtoday" autocomplete="off">
      </label>
      <label class="sce-lm-field sce-lm-field--url">
        <span>Link</span>
        <input type="text" data-f="url" inputmode="url" spellcheck="false" placeholder="somtoday.nl" autocomplete="off">
      </label>
      <label class="sce-lm-field sce-lm-field--icon">
        <span>Favicon</span>
        <input type="text" data-f="icon" spellcheck="false" placeholder="automatisch" autocomplete="off">
      </label>
      <label class="sce-lm-field sce-lm-field--color">
        <span>Kleur</span>
        <span class="sce-lm-colorwrap">
          <input type="color" data-f="color" aria-label="Kleur">
          <button type="button" class="sce-lm-auto" data-act="auto" aria-pressed="${auto}">auto</button>
        </span>
      </label>
      <div class="sce-lm-field sce-lm-field--span">
        <span>Breedte</span>
        <span class="sce-lm-span-picker" data-span-picker>
          <button type="button" class="sce-lm-span-trigger" data-act="span-toggle" aria-haspopup="listbox" aria-expanded="false" aria-label="Breedte">
            <span data-role="span-label"></span><span class="sce-lm-span-chevron" aria-hidden="true">▾</span>
          </button>
          <span class="sce-lm-span-menu" data-role="span-menu" role="listbox" aria-label="Tegelbreedte" hidden>
            <button type="button" role="option" data-act="span-select" data-value="1">1 — vier naast elkaar</button>
            <button type="button" role="option" data-act="span-select" data-value="2">2 — een paar</button>
            <button type="button" role="option" data-act="span-select" data-value="3">3 — driekwart</button>
            <button type="button" role="option" data-act="span-select" data-value="4">4 — volle breedte</button>
          </span>
        </span>
      </div>
      <button type="button" class="sce-lm-del" data-act="del" aria-label="Deze snelkoppeling verwijderen">${CROSS_SVG}</button>`;

    const title = row.querySelector('[data-f="title"]');
    const url = row.querySelector('[data-f="url"]');
    const icon = row.querySelector('[data-f="icon"]');
    const color = row.querySelector('[data-f="color"]');
    const span = spanOf(draft);
    const spanPicker = row.querySelector('[data-span-picker]');
    const spanTrigger = spanPicker.querySelector('[data-act="span-toggle"]');
    spanTrigger.querySelector('[data-role="span-label"]').textContent = `${span} — ${['', '¼ breedte', '½ breedte', '¾ breedte', 'volle breedte'][span]}`;
    spanPicker.querySelectorAll('[role="option"]').forEach((option) => option.setAttribute('aria-selected', String(Number(option.dataset.value) === span)));
    title.value = draft.title || '';
    url.value = draft.url || '';
    icon.value = draft.icon || '';
    color.value = auto ? '#2f6bd8' : draft.color;
    /* Laat de browserkleurkiezer altijd direct bruikbaar zijn. De 'auto'-
       modus blijft alleen actief tot de gebruiker zelf een kleur kiest. */
    color.disabled = false;

    title.addEventListener('input', () => {
      draft.title = title.value;
      paintFace(row, draft);
    });
    url.addEventListener('input', () => {
      draft.url = url.value;
      paintFace(row, draft);
    });
    icon.addEventListener('input', () => {
      draft.icon = icon.value.trim();
      paintFace(row, draft);
    });
    color.addEventListener('input', () => {
      draft.color = color.value;
      row.classList.remove('sce-lm-row--auto');
      const autoBtn = row.querySelector('[data-act="auto"]');
      if (autoBtn) autoBtn.setAttribute('aria-pressed', 'false');
      paintFace(row, draft);
    });
    paintFace(row, draft);
    return row;
  }

  function goToGrades() {
    location.href = 'https://leerling.somtoday.nl/cijfers';
  }

  /* de cijfers kunnen in een ander tabblad veranderen: bijwerken bij terugkomst */
  function refreshGradeTiles() {
    const avg = document.querySelector('[data-sce-tile="gemiddelde"]');
    const chart = document.querySelector('[data-sce-tile="cijferverloop"]');
    if (avg) paintAverage(avg);
    if (chart) paintChart(chart);
  }

  function ensureTiles() {
    const host = widgets();
    if (!host) return;
    Object.entries(NATIVE).forEach(([id, cfg]) => {
      const node = host.querySelector(cfg.selector);
      if (node) node.dataset.sceTile = id;
    });
    if (!host.querySelector('[data-sce-tile="countdown"]')) {
      countdownTile = buildCountdown();
      host.appendChild(countdownTile);
    } else {
      countdownTile = host.querySelector('[data-sce-tile="countdown"]');
    }
    if (!host.querySelector('[data-sce-tile="cijfer"]')) {
      gradeTile = buildGrade();
      host.appendChild(gradeTile);
    } else {
      gradeTile = host.querySelector('[data-sce-tile="cijfer"]');
    }
    if (!host.querySelector('[data-sce-tile="leertimer"]')) host.appendChild(buildTimerTile());
    if (!host.querySelector('[data-sce-tile="' + LINKS_ID + '"]')) host.appendChild(buildLinksTile());
    else paintLinks();
    /* de cijfertegels horen vóór de klok te staan, net als in de standaardorde */
    const anchor = host.querySelector('[data-sce-tile="countdown"]');
    const place = (node) => (anchor ? host.insertBefore(node, anchor) : host.appendChild(node));
    if (!host.querySelector('[data-sce-tile="gemiddelde"]')) place(buildAverageTile());
    if (!host.querySelector('[data-sce-tile="cijferverloop"]')) place(buildChartTile());
    if (!host.querySelector('[data-sce-tile="volgende-les"]')) place(buildNextLessonTile());
    if (!host.querySelector('[data-sce-tile="taken"]')) place(buildTasksTile());
    if (!host.querySelector('[data-sce-tile="vakantie"]')) {
      holidayTile = buildHolidayTile();
      host.appendChild(holidayTile);
    } else {
      holidayTile = host.querySelector('[data-sce-tile="vakantie"]');
    }
  }

  function applyOrder(animate = false) {
    const host = widgets();
    if (!host) return;
    const known = state.order.filter((id) => tileEl(id));
    // iets dat niet meer bestaat (of nog niet geladen) overslaan we netjes
    const run = () => {
      allTiles().forEach((node) => {
        const id = node.dataset.sceTile;
        const index = known.indexOf(id);
        node.hidden = index === -1;
        node.style.order = index === -1 ? '' : String(index * 2);
      });
    };
    if (animate) flip(run);
    else run();
    decorateTiles();
  }

  /* ------------------------------------------------------------------ */
  /* flip-animatie                                                      */
  /* ------------------------------------------------------------------ */

  function flip(mutate) {
    const nodes = visibleTiles();
    const before = new Map();
    nodes.forEach((node) => before.set(node, node.getBoundingClientRect()));
    mutate();
    nodes.forEach((node) => {
      const a = before.get(node);
      if (!a || node.hidden) return;
      const b = node.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (!dx && !dy) return;
      node.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: 'translate(0, 0)' },
        ],
        { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }
      );
    });
  }

  function popIn(node) {
    node.animate(
      [
        { transform: 'scale(.92)', opacity: 0.4 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
  }

  function fadeOut(node, done) {
    const anim = node.animate(
      [
        { transform: 'scale(1)', opacity: 1 },
        { transform: 'scale(.9)', opacity: 0 },
      ],
      { duration: 180, easing: 'ease-in' }
    );
    anim.onfinish = () => done && done();
  }

  /* ------------------------------------------------------------------ */
  /* bewerkmodus                                                        */
  /* ------------------------------------------------------------------ */

  function setEditMode(on) {
    editMode = !!on;
    document.documentElement.classList.toggle('sce-start-edit', editMode);
    document.documentElement.dataset.sceStartEdit = editMode ? 'on' : 'off';
    if (pen) {
      // dezelfde knop als "Bewerken aan" op het rooster: icoon + tekst, en in
      // de bewerkmodus de ingedrukte (blauwe) stand
      const label = editMode ? 'Klaar met aanpassen' : 'Tegels aanpassen';
      pen.innerHTML = `${editMode ? PEN_SVG : PEN_OFF_SVG}<span class="sce-start-pen-label">${label}</span>`;
      pen.setAttribute('aria-label', label);
      pen.setAttribute('aria-pressed', String(editMode));
      pen.title = editMode
        ? 'Klaar met aanpassen: de tegels staan weer vast'
        : 'Tegels aanpassen: versleep ze of haal er een bij';
      pen.classList.toggle('is-active', editMode);
    }
    decorateTiles();
    if (editMode) openTray();
    else closeTray();
  }

  const toggleEdit = () => setEditMode(!editMode);

  function decorateTiles() {
    allTiles().forEach((node) => {
      let tools = node.querySelector(':scope > .sce-tile-tools');
      if (!editMode || node.hidden) {
        if (tools) tools.remove();
        node.removeAttribute('tabindex');
        node.classList.remove('sce-tile--editable');
        node.draggable = false;
        return;
      }
      node.classList.add('sce-tile--editable');
      node.tabIndex = 0;
      node.draggable = false; // we slepen met pointer events
      if (!tools) {
        tools = el('div', 'sce-tile-tools');
        tools.innerHTML = `
          <button type="button" class="sce-tool" data-tool="left" aria-label="Tegel naar links">${LEFT_SVG}</button>
          <button type="button" class="sce-tool" data-tool="right" aria-label="Tegel naar rechts">${RIGHT_SVG}</button>
          <button type="button" class="sce-tool sce-tool--danger" data-tool="remove" aria-label="Tegel weghalen">${CROSS_SVG}</button>`;
        node.appendChild(tools);
      }
      tools.dataset.sceSw = '1';
    });
  }

  function move(id, delta) {
    const index = state.order.indexOf(id);
    if (index === -1) return index;
    const next = clamp(index + delta, 0, state.order.length - 1);
    if (next === index) return index;
    flip(() => {
      state.order.splice(index, 1);
      state.order.splice(next, 0, id);
      applyOrder(false);
    });
    save();
    renderTray();
    return next;
  }

  function removeTile(id) {
    const index = state.order.indexOf(id);
    if (index === -1) return;
    const node = tileEl(id);
    const commit = () => {
      state.order.splice(index, 1);
      applyOrder(true);
      save();
      renderTray();
    };
    if (node) fadeOut(node, commit);
    else commit();
  }

  function addTile(id, index) {
    if (state.order.includes(id)) return;
    if (!TILES[id]) return;
    if (NATIVE[id] && !tileEl(id)) return; // niet aanwezig op deze pagina
    flip(() => {
      const at = index == null ? state.order.length : clamp(index, 0, state.order.length);
      state.order.splice(at, 0, id);
      applyOrder(false);
    });
    const node = tileEl(id);
    if (node) popIn(node);
    save();
    renderTray();
  }

  /* ------------------------------------------------------------------ */
  /* de lade rechts                                                     */
  /* ------------------------------------------------------------------ */

  function openTray() {
    if (!tray) buildTray();
    if (!tray) return;
    tray.hidden = false;
    document.documentElement.classList.add('sce-start-tray');
    requestAnimationFrame(() => tray.classList.add('sce-tray--open'));
    renderTray();
  }

  function closeTray() {
    if (!tray) return;
    tray.classList.remove('sce-tray--open');
    document.documentElement.classList.remove('sce-start-tray');
    const hide = () => {
      if (!editMode) tray.hidden = true;
    };
    setTimeout(hide, 260);
  }

  function buildTray() {
    const host = document.body;
    tray = el('aside', 'sce-tray');
    tray.hidden = true;
    tray.setAttribute('aria-label', 'Tegels die je kunt plaatsen');
    tray.innerHTML = `
      <div class="sce-tray-head">
        <h2 class="sce-tray-title">Tegels</h2>
        <p class="sce-tray-hint">Sleep een tegel naar het overzicht, of klik erop om hem achteraan te zetten.</p>
      </div>
      <div class="sce-tray-list" data-role="list"></div>
      <p class="sce-tray-foot">Klaar? Klik weer op <b>Klaar met aanpassen</b>.</p>`;
    host.appendChild(tray);
    tray.querySelector('[data-role="list"]').addEventListener('pointerdown', onTrayPointerDown);
    tray.addEventListener('keydown', onTrayKeyDown);
  }

  /* Een kleine, echte afbeelding van de tegel zelf: we klonen hem en zetten
     hem verkleind in de lade. Zo zie je meteen hoe hij eruitziet in plaats van
     te moeten lezen wat hij doet. De kloon is niet aanklikbaar en heeft geen
     id's, zodat hij niets van de echte tegel overneemt. */
  function tilePreview(id) {
    const source = tileEl(id);
    if (!source) return null;
    const holder = el('span', 'sce-tray-preview');
    const inner = el('span', 'sce-tray-preview-inner');
    const clone = source.cloneNode(true);
    clone.removeAttribute('id');
    clone.removeAttribute('hidden');
    clone.removeAttribute('tabindex');
    clone.removeAttribute('data-sce-tile');
    clone.removeAttribute('style');
    clone.removeAttribute('aria-live');
    clone.removeAttribute('aria-label');
    clone.setAttribute('role', 'presentation');
    clone.removeAttribute('aria-hidden');
    clone.classList.add('sce-tray-preview-tile');
    clone.classList.remove('sce-tile--editable', 'sce-tile--lifted', 'sce-tile--source');
    /* de knoppen van de bewerkmodus horen niet in het plaatje */
    clone.querySelectorAll('.sce-tile-tools, .sce-start-bar, .sce-tray').forEach((n) => n.remove());
    clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    clone.querySelectorAll('[tabindex]').forEach((n) => n.removeAttribute('tabindex'));
    clone.querySelectorAll('button, input, a, [role="button"]').forEach((n) => {
      n.setAttribute('tabindex', '-1');
      n.setAttribute('aria-hidden', 'true');
    });
    /* de maat van de echte tegel: verborgen tegels (nog niet geplaatst)
       hebben geen breedte, die krijgen de maat van het overzicht */
    const box = source.getBoundingClientRect();
    const width = box.width > 120 ? Math.round(box.width) : 520;
    const height = box.height > 40 ? Math.round(box.height) : 0;
    inner.style.width = `${width}px`;
    if (height) inner.style.height = `${height}px`;
    inner.appendChild(clone);
    holder.appendChild(inner);
    return holder;
  }

  /* De kloon is zo breed als de echte tegel; hier persen we hem in de lade.
     De hoogte van het venster volgt de verkleining, zodat er geen lege
     strook onder de tegel overblijft. */
  function fitPreview(face) {
    const holder = face && face.querySelector('.sce-tray-preview');
    const inner = holder && holder.querySelector('.sce-tray-preview-inner');
    if (!inner) return;
    const width = inner.offsetWidth;
    const height = inner.offsetHeight;
    const room = holder.clientWidth;
    if (!width || !height || !room) return;
    const scale = room / width;
    inner.style.transform = `scale(${scale})`;
    holder.style.height = `${Math.round(height * scale)}px`;
  }

  function renderTray() {
    if (!tray) return;
    const list = tray.querySelector('[data-role="list"]');
    list.innerHTML = '';
    const entries = Object.entries(TILES).sort((a, b) => {
      const pa = state.order.includes(a[0]) ? 1 : 0;
      const pb = state.order.includes(b[0]) ? 1 : 0;
      return pa - pb;
    });
    entries.forEach(([id, meta]) => {
      const item = el('div', 'sce-tray-tile');
      item.dataset.trayTile = id;
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      const available = !NATIVE[id] || !!tileEl(id);
      const placed = state.order.includes(id);
      if (!available) item.classList.add('sce-tray-tile--unavailable');
      if (placed) item.classList.add('sce-tray-tile--placed');
      /* geen beschrijving meer: de tegel zelf staat erboven al te kijken */
      item.innerHTML = `
        <span class="sce-tray-face" aria-hidden="true"></span>
        <span class="sce-tray-text">
          <span class="sce-tray-name">${meta.title}</span>
          <span class="sce-tray-note">${placed ? 'staat al in het overzicht' : ''}</span>
        </span>
        <span class="sce-tray-add" aria-hidden="true">${placed ? '\u2713' : '+'}</span>`;
      const face = item.querySelector('.sce-tray-face');
      const preview = tilePreview(id);
      if (preview) face.appendChild(preview);
      item.setAttribute('aria-label', placed ? `${meta.title} — al geplaatst` : `${meta.title} toevoegen`);
      /* de beschrijving staat niet meer in de lade, maar blijft wel bruikbaar
         als tooltip als je met de muis even blijft hangen */
      item.title = meta.note || meta.title;
      list.appendChild(item);
      fitPreview(face);
    });
  }

  function onTrayKeyDown(ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const item = ev.target.closest('[data-tray-tile]');
    if (!item) return;
    ev.preventDefault();
    const id = item.dataset.trayTile;
    if (state.order.includes(id)) return;
    addTile(id);
    if (id === LINKS_ID) openLinks();
  }

  /* ------------------------------------------------------------------ */
  /* slepen                                                             */
  /* ------------------------------------------------------------------ */

  let drag = null;
  let dropMarker = null;

  /* een kloon van de tegel die onder de cursor "door de lucht zweeft" */
  /* De tegel hangt iets naast de cursor, zodat het gat waar hij straks valt
     zichtbaar blijft in plaats van eronder te verdwijnen. */
  const GHOST_SHIFT_X = 18;
  const GHOST_SHIFT_Y = 12;

  function ghostFor(node, x, y) {
    const rect = node.getBoundingClientRect();
    const ghost = node.cloneNode(true);
    ghost.classList.add('sce-drag-ghost');
    ghost.removeAttribute('id');
    ghost.removeAttribute('data-sce-tile');
    ghost.removeAttribute('data-tray-tile');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.left = `${x - rect.width / 2 + GHOST_SHIFT_X}px`;
    ghost.style.top = `${y - rect.height / 2 + GHOST_SHIFT_Y}px`;
    document.body.appendChild(ghost);
    return ghost;
  }

  /* het gat waar de tegel straks valt */
  function showMarker(width, height, index) {
    const host = widgets();
    if (!host) return null;
    if (!dropMarker || !dropMarker.isConnected) {
      dropMarker = el('div', 'sce-drop-marker');
      dropMarker.setAttribute('aria-hidden', 'true');
      host.appendChild(dropMarker);
    }
    dropMarker.style.width = `${Math.round(width)}px`;
    dropMarker.style.height = `${Math.round(height)}px`;
    dropMarker.style.order = String(index * 2 - 1);
    return dropMarker;
  }

  function clearMarker() {
    if (dropMarker) dropMarker.remove();
    dropMarker = null;
  }

  /* De posities van het raster op het moment dat je de tegel oppakt. Tijdens
     het slepen verandert de indeling (er komt een gat bij), dus rekenen met
     de actuele DOM-posities zou de tegel onder je hand laten wegschuiven — en
     dat voelt precies als "te gevoelig". */
  function snapshotRects(skipId) {
    return visibleTiles()
      .filter((n) => n.dataset.sceTile !== skipId)
      .map((n) => {
        const r = n.getBoundingClientRect();
        return {
          id: n.dataset.sceTile,
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };
      });
  }

  /* waar komt de tegel als je hier loslaat? (index in de volgorde) */
  function dropIndexAt(x, y, rects) {
    if (!rects || !rects.length) return 0;
    const inside = rects.find((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
    if (inside) {
      // boven de helft = vóór die tegel, onder de helft = erachter
      const middle = inside.top + inside.height / 2;
      const index = state.order.indexOf(inside.id);
      if (index === -1) return state.order.length;
      return y > middle + inside.height * 0.16 ? Math.min(state.order.length, index + 1) : index;
    }

    let best = null;
    let bestDist = Infinity;
    rects.forEach((r) => {
      const dist = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (dist < bestDist) {
        best = r;
        bestDist = dist;
      }
    });
    if (!best) return state.order.length;
    const index = state.order.indexOf(best.id);
    if (index === -1) return state.order.length;
    return y > best.bottom - best.height / 3 ? Math.min(state.order.length, index + 1) : index;
  }

  function onGridPointerDown(ev) {
    if (!editMode) return;
    if (ev.button != null && ev.button !== 0) return;
    if (ev.target.closest('.sce-tile-tools, [data-act="full"], .sce-tile-link, .sce-link, .sce-links-add')) return;
    const node = ev.target.closest('[data-sce-tile]');
    if (!node || node.hidden) return;

    const rect = node.getBoundingClientRect();
    drag = {
      id: node.dataset.sceTile,
      node,
      startX: ev.clientX,
      startY: ev.clientY,
      moved: false,
      fromGrid: true,
      ghost: null,
      rect,
      rects: snapshotRects(node.dataset.sceTile),
      size: { width: rect.width, height: rect.height },
    };
    node.classList.add('sce-tile--lifted');
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    ev.preventDefault();
  }

  function onTrayPointerDown(ev) {
    const item = ev.target.closest('[data-tray-tile]');
    if (!item) return;
    if (state.order.includes(item.dataset.trayTile)) return;
    const rect = item.getBoundingClientRect();
    const rects0 = snapshotRects(null)[0] || { width: rect.width, height: rect.height };
    drag = {
      id: item.dataset.trayTile,
      node: item,
      startX: ev.clientX,
      startY: ev.clientY,
      moved: false,
      fromGrid: false,
      ghost: null,
      rect,
      rects: snapshotRects(null),
      size: {
        width: rects0.width || rect.width,
        height: rects0.height || rect.height,
      },
    };
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    ev.preventDefault();
  }

  function onPointerMove(ev) {
    if (!drag) return;
    const moved = Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY);

    // pas slepen na een paar pixels: een klik mag nooit als slepen voelen
    if (!drag.moved) {
      if (moved < 6) return;
      drag.moved = true;
      drag.ghost = ghostFor(drag.node, ev.clientX, ev.clientY);
      document.documentElement.classList.add('sce-start-dragging');
      if (drag.fromGrid) drag.node.classList.add('sce-tile--source');
    }

    drag.ghost.style.left = `${ev.clientX - drag.ghost.offsetWidth / 2 + GHOST_SHIFT_X}px`;
    drag.ghost.style.top = `${ev.clientY - drag.ghost.offsetHeight / 2 + GHOST_SHIFT_Y}px`;

    // De volgorde verandert pas bij het neerleggen. Tot die tijd staat er een
    // gat op de plek waar de tegel komt — dat is rustiger dan elke pixel
    // opnieuw wisselen (en het is duidelijk waar hij landt).
    if (!overGrid(ev.clientX, ev.clientY)) {
      drag.index = null;
      clearMarker();
      return;
    }
    const index = dropIndexAt(ev.clientX, ev.clientY, drag.rects);
    if (index !== drag.index) {
      drag.index = index;
      showMarker(drag.size.width, drag.size.height, index);
    }
  }

  function moveTo(id, index) {
    const from = state.order.indexOf(id);
    if (from === -1) return;
    const to = clamp(index == null ? from : index, 0, state.order.length - 1);
    if (to !== from) {
      flip(() => {
        state.order.splice(from, 1);
        state.order.splice(to, 0, id);
        applyOrder(false);
      });
    }
    save();
    renderTray();
  }

  function overGrid(x, y) {
    const host = widgets();
    if (!host) return false;
    const r = host.getBoundingClientRect();
    return x >= r.left - 24 && x <= r.right + 24 && y >= r.top - 24 && y <= r.bottom + 60;
  }

  function onPointerUp(ev) {
    if (!drag) return;
    window.removeEventListener('pointermove', onPointerMove, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('pointercancel', onPointerUp, true);

    const d = drag;
    drag = null;
    document.documentElement.classList.remove('sce-start-dragging');
    if (d.ghost) d.ghost.remove();
    clearMarker();
    d.node.classList.remove('sce-tile--lifted', 'sce-tile--source');
    if (!editMode) return;

    const dropped = overGrid(ev.clientX, ev.clientY);
    const index = dropped ? dropIndexAt(ev.clientX, ev.clientY, d.rects) : null;

    if (!d.fromGrid) {
      if (!d.moved) {
        addTile(d.id);
        /* een lege snelkoppelingentegel heeft niets te zien: meteen instellen */
        if (d.id === LINKS_ID) openLinks();
        return;
      }
      if (!dropped) return;
      addTile(d.id, index);
      return;
    }

    if (!d.moved) return;
    if (!dropped) {
      removeTile(d.id);
      return;
    }
    moveTo(d.id, index);
  }

  /* ------------------------------------------------------------------ */
  /* aftellen                                                           */
  /* ------------------------------------------------------------------ */

  function lessonRangeFromPage() {
    const widget = document.querySelector('sl-rooster-volgende-les-widget');
    if (!widget) return null;
    const text = norm(widget.textContent);
    const m = text.match(/(\d{1,2})[:.](\d{2})\s*(?:tot|-|–|—)\s*(\d{1,2})[:.](\d{2})/);
    if (!m) return null;
    return {
      start: Number(m[1]) * 60 + Number(m[2]),
      end: Number(m[3]) * 60 + Number(m[4]),
      label: norm(text.split(m[0])[0]).slice(-40) || 'volgende les',
    };
  }

  function phase(at) {
    const minutes = at.getHours() * 60 + at.getMinutes() + at.getSeconds() / 60;
    const real = lessonRangeFromPage();
    if (real && minutes < real.end && minutes >= real.start - 60) {
      return { kind: 'during', from: real.start, to: real.end, label: real.label };
    }
    for (let i = 0; i < SLOT_TIMES.length; i += 1) {
      const [from, to] = SLOT_TIMES[i];
      if (minutes < from) return { kind: 'before', from: minutes, to: from, slot: i + 1, label: `${i + 1}e uur begint` };
      if (minutes < to) return { kind: 'during', from, to, slot: i + 1, label: `einde ${i + 1}e uur` };
    }
    return { kind: 'done', label: 'klaar voor vandaag' };
  }

  function clock(seconds) {
    const s = Math.max(0, Math.round(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  }

  /* --------------------------------------------- nieuw cijfer om 17:00 --- */

  const GRADE_HOUR = 17;

  function gradePhase(at) {
    const target = new Date(at.getTime());
    target.setHours(GRADE_HOUR, 0, 0, 0);
    const tomorrow = at.getTime() >= target.getTime();
    if (tomorrow) target.setDate(target.getDate() + 1);
    const startOfDay = new Date(target.getTime());
    startOfDay.setHours(0, 0, 0, 0);
    const left = Math.max(0, (target.getTime() - at.getTime()) / 1000);
    const total = Math.max(1, (target.getTime() - startOfDay.getTime()) / 1000);
    return {
      kind: tomorrow ? 'morgen' : 'vandaag',
      left,
      fill: clamp(1 - left / total, 0, 1),
      label: tomorrow ? 'tot morgen 17:00' : 'tot vandaag 17:00',
    };
  }

  function paintInto(root, time, label, fill, kind) {
    const t = root.querySelector('[data-role="time"]');
    const l = root.querySelector('[data-role="label"]');
    const f = root.querySelector('[data-role="fill"]');
    if (t) t.textContent = time;
    if (l) l.textContent = label;
    if (f) f.style.width = `${Math.round(fill * 100)}%`;
    if (kind) root.dataset.kind = kind;
  }

  function paintCountdown() {
    const at = now();
    const ph = phase(at);
    const minutes = at.getHours() * 60 + at.getMinutes() + at.getSeconds() / 60 + at.getMilliseconds() / 60000;
    const left = ph.kind === 'done' ? 0 : Math.max(0, (ph.to - minutes) * 60);
    const time = clock(left);
    const fill = ph.kind === 'during' ? clamp((minutes - ph.from) / (ph.to - ph.from), 0, 1) : 0;
    const label =
      ph.kind === 'during' ? `tot ${ph.label}` : ph.kind === 'before' ? ph.label : 'klaar voor vandaag';

    if (countdownTile && countdownTile.isConnected) paintInto(countdownTile, time, label, fill, ph.kind);
    if (full && fullMode === 'countdown') paintInto(full, time, label, fill, ph.kind);

    const sig = `${time}|${label}|${ph.kind}`;
    if (sig !== lastPaint) {
      lastPaint = sig;
      if (countdownTile) countdownTile.dataset.time = time;
      document.documentElement.dataset.sceCountdown = ph.kind;
    }
  }

  function paintGrade() {
    const at = now();
    const ph = gradePhase(at);
    const time = clock(ph.left);
    const tile = gradeTile && gradeTile.isConnected ? gradeTile : null;
    if (tile) {
      paintInto(tile, time, ph.label, ph.fill, ph.kind);
      tile.dataset.time = time;
    }
    if (full && fullMode === 'cijfer') paintInto(full, time, ph.label, ph.fill, ph.kind);
    if (document.documentElement.dataset.sceCijfer !== ph.kind) {
      document.documentElement.dataset.sceCijfer = ph.kind;
    }
    if (tile && tile.dataset.painted !== time) tile.dataset.painted = time;
    return { time, label: ph.label, kind: ph.kind };
  }

  function paintClocks() {
    paintCountdown();
    paintGrade();
    paintHoliday();
  }

  function startTicker() {
    if (ticker) return;
    paintClocks();
    ticker = window.setInterval(() => {
      if (document.hidden && !full) return;
      paintClocks();
    }, 500);
  }

  function openFull(kind) {
    const mode = kind === 'cijfer' ? 'cijfer' : 'countdown';
    if (full) {
      if (fullMode === mode) return;
      closeFull();
    }
    if (editMode) return;
    fullMode = mode;
    full = el('div', 'sce-cd-full');
    full.setAttribute('role', 'dialog');
    full.setAttribute('aria-modal', 'true');
    full.setAttribute('aria-label', mode === 'cijfer' ? 'Aftellen tot nieuw cijfer' : 'Aftellen tot einde les');
    full.dataset.mode = mode;
    full.innerHTML = `
      <button type="button" class="sce-cd-close" aria-label="Sluiten">${CROSS_SVG}</button>
      <div class="sce-cd-inner">
        <div class="sce-cd-full-time" data-role="time">--:--</div>
        <div class="sce-cd-full-label" data-role="label"></div>
        <div class="sce-cd-full-bar"><span class="sce-cd-fill" data-role="fill"></span></div>
        <p class="sce-cd-hint">Druk op Esc om te sluiten</p>
      </div>`;
    document.body.appendChild(full);
    closedFull = false;
    document.documentElement.dataset.sceFull = 'on';
    full.querySelector('.sce-cd-close').addEventListener('click', closeFull);
    full.addEventListener('click', (ev) => {
      if (ev.target === full) closeFull();
    });
    document.addEventListener('keydown', onFullKeyDown, true);
    paintClocks();
    requestAnimationFrame(() => full && full.classList.add('sce-cd-full--open'));
    const closeBtn = full.querySelector('.sce-cd-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function onFullKeyDown(ev) {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    closeFull();
  }

  function closeFull() {
    if (!full || closedFull) return;
    closedFull = true;
    document.removeEventListener('keydown', onFullKeyDown, true);
    const node = full;
    full = null;
    fullMode = null;
    node.classList.remove('sce-cd-full--open');
    document.documentElement.removeAttribute('data-sce-full');
    setTimeout(() => node.remove(), 220);
  }

  /* ------------------------------------------------------------------ */
  /* pen + balk                                                         */
  /* ------------------------------------------------------------------ */

  /* De knop staat naast SOMtoday's eigen knop "Studiemateriaal": in dezelfde
     rij, direct links ervan. Die rij is de flex-rij met de groet en die knop
     (`section.welkom-section`). Is er geen zo'n knop, dan hangt de balk boven
     de tegels, zoals vroeger. */
  const MATERIAAL = [
    '[data-gtm="start-studiemateriaal-openen"]',
    'hmy-button[label="Studiemateriaal"]',
    'hmy-button[label="Studiematerialen"]',
  ].join(', ');

  function materiaalButton() {
    const hit = document.querySelector(MATERIAAL);
    if (hit) return hit;
    /* geen label (andere taal of versie): zoek op de zichtbare tekst */
    const nodes = document.querySelectorAll('main.container hmy-button, main.container button, main.container a');
    return [...nodes].find((n) => /^\s*studiema(teri)?a(a)?l/i.test(n.textContent || '')) || null;
  }

  /* de rij waarin die knop staat (een flex-rij, dus we kunnen ernaast gaan staan) */
  function barHost() {
    const btn = materiaalButton();
    const row = btn && btn.parentElement;
    if (row && row !== document.body) return { host: row, before: btn };
    const grid = widgets();
    if (!grid) return null;
    return { host: grid, before: grid.firstChild };
  }

  function ensureBar() {
    const grid = widgets();
    if (!grid) return;
    grid.classList.add('sce-start-widgets');
    const place = barHost();
    const host = place ? place.host : grid;

    /* de balk kan al ergens staan (bijvoorbeeld omdat SOMtoday de rij
       opnieuw opbouwde): we zoeken hem in de hele pagina en verplaatsen
       hem naar de goede plek */
    bar = host.querySelector(':scope > .sce-start-bar') || document.querySelector('.sce-start-bar');
    if (!bar) {
      bar = el('div', 'sce-start-bar');
      bar.innerHTML = `
        <span class="sce-start-hint" aria-live="polite">Sleep de tegels waar je ze wilt hebben</span>
        <button type="button" class="sce-btn sce-btn--tertiary sce-start-pen" aria-pressed="false">
          ${PEN_OFF_SVG}<span class="sce-start-pen-label">Tegels aanpassen</span>
        </button>`;
      pen = bar.querySelector('.sce-start-pen');
      pen.setAttribute('aria-label', 'Tegels aanpassen');
      pen.title = 'Tegels aanpassen';
      pen.addEventListener('click', toggleEdit);
      if (grid) grid.addEventListener('pointerdown', onGridPointerDown);
    } else {
      pen = bar.querySelector('.sce-start-pen');
    }

    const before = place && place.before && place.before.parentElement === host ? place.before : host.firstChild;
    if (bar.parentElement !== host || (before && bar.nextElementSibling !== before)) {
      host.insertBefore(bar, before || null);
    }
    bar.dataset.sceBarIn = host === grid ? 'tegels' : 'welkom';
  }

  /* ------------------------------------------------------------------ */
  /* start                                                              */
  /* ------------------------------------------------------------------ */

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

  function start() {
    if (started) return;
    const host = widgets();
    if (!host) return;
    started = true;
    bottomGuard();
    document.documentElement.dataset[ROOT_ATTR] = VERSION;

    ensureTiles();
    ensureBar();
    applyOrder(false);
    renderTray();
    startTicker();
    document.documentElement.dataset.sceStart = 'ready';
    maybeAskHolidayRegion();

    if (observer) observer.disconnect();
    observer = new MutationObserver(() => {
      if (!widgets()) return;
      ensureTiles();
      ensureBar();
      applyOrder(false);
      if (editMode) renderTray();
    });
    observer.observe(host, { childList: true });
    const mp = main();
    if (mp && mp !== host) observer.observe(mp, { childList: true });

    bindKeys();
  }

  let keysBound = false;

  function bindKeys() {
    if (keysBound) return;
    keysBound = true;
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && editMode) {
        ev.preventDefault();
        setEditMode(false);
      }
    });
    document.addEventListener('keydown', onTileKeyDown, true);
  }

  function onTileKeyDown(ev) {
    if (!editMode) return;
    const node = ev.target.closest && ev.target.closest('[data-sce-tile]');
    if (!node) return;
    const id = node.dataset.sceTile;
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      move(id, -1);
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      move(id, 1);
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      ev.preventDefault();
      removeTile(id);
    }
  }

  /* knoppen in de tegel-toolbar */
  document.addEventListener(
    'click',
    (ev) => {
      const tool = ev.target.closest && ev.target.closest('.sce-tool');
      if (!tool) return;
      const node = tool.closest('[data-sce-tile]');
      if (!node) return;
      ev.preventDefault();
      ev.stopPropagation();
      const id = node.dataset.sceTile;
      if (tool.dataset.tool === 'left') move(id, -1);
      else if (tool.dataset.tool === 'right') move(id, 1);
      else if (tool.dataset.tool === 'remove') removeTile(id);
    },
    true
  );

  /* ------------------------------------------------------------------ */
  /* debug-hook (tests)                                                 */
  /* ------------------------------------------------------------------ */

  window.__SCE_START__ = {
    version: VERSION,
    status: () => ({
      ready: started,
      edit: editMode,
      order: state.order.slice(),
      tiles: allTiles().map((n) => ({ id: n.dataset.sceTile, hidden: n.hidden, order: n.style.order })),
      tray: !!tray && !tray.hidden,
      full: !!full,
      storage: storageKind,
      countdown: countdownTile ? countdownTile.dataset.time || null : null,
      holidayRegion: state.holidayRegion || '',
      holidayPrompted: !!state.holidayPrompted,
    }),
    setEdit: (on) => setEditMode(on),
    toggleEdit,
    move,
    remove: removeTile,
    add: (id, index) => {
      addTile(id, index);
      return state.order.slice();
    },
    reset: () => {
      state.order = DEFAULT_ORDER.slice();
      applyOrder(true);
      save();
      renderTray();
    },
    links: () => state.links.map((link) => ({ ...link })),
    setLinks: (list) => {
      state.links = sanitizeLinks(list);
      save();
      paintLinks();
      renderTray();
      return state.links.length;
    },
    openLinks: () => {
      openLinks();
      return !!linksModal;
    },
    closeLinks: () => {
      closeLinks();
      return !linksModal;
    },
    iconOf: (url) => iconOf({ url: urlOf(url) || String(url || ''), icon: '' }),
    tintOf: (url) => tintOf({ url: urlOf(url) || String(url || ''), color: 'auto' }),
    openFull,
    closeFull,
    setNow: (iso) => {
      fakeNow = iso == null ? null : () => new Date(iso);
      paintClocks();
      return true;
    },
    holiday: () => ({ region: state.holidayRegion, prompted: state.holidayPrompted, upcoming: holidayStatus(state.holidayRegion) }),
    setHolidayRegion,
    openHolidayRegionPicker,
    grade: () => {
      const ph = gradePhase(now());
      return { kind: ph.kind, label: ph.label, left: Math.round(ph.left) };
    },
    tick: paintClocks,
    phase: () => {
      const p = phase(now());
      return { kind: p.kind, label: p.label, slot: p.slot || null };
    },
  };

  /* ------------------------------------------------------------------ */
  /* zonder reload van pagina wisselen (SPA)                            */
  /* ------------------------------------------------------------------ */

  let pageKey = '';
  let watcher = 0;
  let goneTimer = 0;

  const pageNow = () => location.pathname + location.search;

  function applyLoaded(loaded) {
    if (!loaded) return;
    state.links = sanitizeLinks(loaded.links);
    state.holidayRegion = loaded.holidayRegion || '';
    state.holidayPrompted = !!loaded.holidayPrompted;
    const saved = loaded.saved && loaded.order && loaded.order.length;
    if (!saved) {
      state.order = DEFAULT_ORDER.slice();
      return;
    }
    /* Nieuwe tegels worden bij een versie-update één keer toegevoegd; daarna
       blijft verwijderen/herschikken door de gebruiker gerespecteerd. */
    const order = loaded.order.slice();
    if (loaded.version < STORE_VERSION) {
      if (loaded.version < 2) {
        DEFAULT_ORDER.forEach((id) => {
          if (!order.includes(id)) order.push(id);
        });
      } else {
        if (loaded.version < 3 && !order.includes('vakantie')) order.push('vakantie');
        if (loaded.version < 4 && !order.includes('taken')) order.push('taken');
      }
      state.version = STORE_VERSION;
      state.order = order;
      save();
      return;
    }
    state.order = order;
  }

  function tryStart() {
    if (started) return;
    if (!widgets()) return;
    start();
  }

  /* alles wat aan de vorige pagina hing loslaten */
  function resetPage() {
    started = false;
    if (holidayRegionModal) closeHolidayRegionPicker(false);
    holidayTile = null;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (tray && tray.parentNode) tray.parentNode.removeChild(tray);
    tray = null;
    bar = null;
    pen = null;
    countdownTile = null;
    gradeTile = null;
    lastPaint = '';
    editMode = false;
    document.documentElement.classList.remove('sce-start-edit', 'sce-start-dragging', 'sce-start-tray');
    delete document.documentElement.dataset.sceStart;
  }

  /* opnieuw beginnen: opslag opnieuw lezen en de tegels weer opbouwen */
  function reenter() {
    resetPage();
    read()
      .then((loaded) => {
        applyLoaded(loaded);
        if (widgets()) start();
        paintClocks();
      })
      .catch(() => tryStart());
  }

  function checkRoute() {
    const key = pageNow();
    if (key === pageKey) return;
    pageKey = key;
    reenter();
  }

  function watch() {
    pageKey = pageNow();
    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    // Somtoday wisselt van pagina zonder de geschiedenis-API te gebruiken;
    // de URL is dan de enige betrouwbare bron. Vier keer per seconde kijken
    // kost niets en werkt ook als de pagina al lang open staat.
    if (!watcher) watcher = window.setInterval(checkRoute, 400);

    const mo = new MutationObserver(() => {
      if (!started) {
        if (widgets() && !goneTimer) {
          // de startpagina is (opnieuw) opgebouwd: meteen aankoppelen
          tryStart();
        }
        return;
      }
      if (widgets()) {
        if (goneTimer) {
          clearTimeout(goneTimer);
          goneTimer = 0;
        }
        return;
      }
      // het raster is weg: even wachten (Angular bouwt de pagina opnieuw op)
      if (!goneTimer) {
        goneTimer = window.setTimeout(() => {
          goneTimer = 0;
          if (!widgets()) resetPage();
        }, 600);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    read()
      .then((loaded) => {
        applyLoaded(loaded);
        watch();
        if (widgets()) start();
        else if (document.documentElement.dataset.sceStart) {
          delete document.documentElement.dataset.sceStart;
        }
      })
      .catch(() => {
        watch();
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
