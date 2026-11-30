/* =====================================================================
   SOMtoday — Cijfers: het tabblad "Gemiddelde" (content script, v3.0.0)

   Naast SOMtoday's eigen tabbladen (Laatste cijfers · Vakgemiddelden ·
   Cijferoverzicht) komt er één bij: **Gemiddelde**. Daar zie je

     • één groot cijfer (1–10): het gemiddelde van ál je cijfers;
     • een grafiek van je cijfers in de tijd;
     • per vak een balk met het gemiddelde — van SOMtoday als het
       vakgemiddelde op de pagina staat, anders uit je eigen cijfers.

   De pagina rendert maar één tabblad tegelijk, dus we onthouden elk cijfer
   dat we een keer hebben gezien (in `sceState.grades`, dezelfde opslag als
   de rest). Zo blijft het gemiddelde compleet, ook als je nooit op
   Cijferoverzicht klikt. Alles lokaal, niets naar buiten.

   DOM (uit de snapshot van /cijfers):

     sl-cijfers > .container
       ├ sl-scrollable-title        ("Cijfers")
       ├ hmy-switch-group > hmy-switch[label="…"][aria-selected]   ← desktop
       ├ .tabs > hmy-tab > .container > span.tab-naam               ← telefoon
       ├ router-outlet
       └ sl-laatsteresultaten | sl-vakresultaten | …                ← de view
          └ sl-resultaat-item > .root[aria-label="Wiskunde, 4,8,
                26 okt • Rekenbewerkingen (H2), Weging: 0 keer, …"]
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_CIJFERS__) return;
  window.__SCE_CIJFERS__ = { pending: true };

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';
  const TAB_ID = 'sce-cijfers-gemiddelde';
  const TAB_ID_MOBILE = 'sce-cijfers-gemiddelde-mobiel';
  const TAB_IDS = [TAB_ID, TAB_ID_MOBILE];
  const isOurTab = (el) => !!el && TAB_IDS.includes(el.id);
  const VIEW_FLAG = 'sce-grades';
  /* SOMtoday's eigen tabblad "Vakgemiddelden" heet hier "Vakcijfers" en toont
     onze eigen lijst: elk vak met zijn gemiddelde, klik erop en je ziet alle
     cijfers van dat vak. */
  const VAK_WORD = 'Vakcijfers';
  const VAK_MATCH = /^\s*vakgemiddelden?\s*$/i;
  /* de instelling (Instellingen → Cijfers): 'origineel' of 'nieuw' */
  const NEW_FLAG = 'sce-grades-new';
  const UI_KEY = 'cijfersUi';

  /* ---------------------------------------------------------------- */
  /* zo werken cijfers op jouw school                                  */
  /* ---------------------------------------------------------------- */

  /* Het tandwiel in de tabbalk van de cijferpagina bewaart hier hoe cijfers
     op jouw school werken (`sceState.gradeScale`). Eén schaal met twee
     kanten:

       • banden  — vanaf welk cijfer iets onvoldoende, matig, voldoende,
                   ruim voldoende, goed of uitstekend is. Zeven grenzen
                   (1,0 is altijd de onderkant, 10,0 de bovenkant), dus
                   elke school kan ze precies zo leggen als hij wil;
       • letters — wat een letter of een ERK-niveau (A1 · A2 · B1 · B2 ·
                   C1 · C2) of een Nederlandse letter (O · V · G · ZG)
                   waard is, uitgedrukt in een cijfer. Daarmee doet een
                   letter gewoon mee in je gemiddelde en in het overzicht.

     Wat 5.1.0 in `gradeRules` bewaarde (pass / lang / excellent) lezen we
     nog steeds: dat wordt omgerekend naar deze schaal. */
  const SCALE_KEY = 'gradeScale';
  const BANDS = [
    { id: 'onvoldoende', name: 'Onvoldoende', tone: 'onvoldoende' },
    { id: 'matig', name: 'Matig', tone: 'matig' },
    { id: 'voldoende', name: 'Voldoende', tone: 'voldoende' },
    { id: 'ruim', name: 'Ruim voldoende', tone: 'ruim' },
    { id: 'goed', name: 'Goed', tone: 'goed' },
    { id: 'uitstekend', name: 'Uitstekend', tone: 'uitstekend' },
  ];
  /* de onderkant van elke band, behalve de eerste (die begint bij 1,0) */
  const BAND_STARTS = { matig: 5.0, voldoende: 5.5, ruim: 7.0, goed: 8.0, uitstekend: 9.0 };

  /* ------------------------------------------------------------------
     De kleur van elk oordeel

     Je kiest zelf welke kleur een onvoldoende, een voldoende of een 9 krijgt
     (Instellingen → Cijfers). Standaard is het de semantische ladder die hier
     altijd stond: rood → oranje → amber → groen → donkergroen → teal. Elke
     kleur heeft een lichte en een donkere tint, zodat donkere modus leesbaar
     blijft. De namen staan in de opslag; de hexen staan hier.
     ------------------------------------------------------------------ */
  const BAND_COLORS = {
    rood: { label: 'Rood', light: '#d32f0d', dark: '#ff7a63' },
    oranje: { label: 'Oranje', light: '#da6710', dark: '#f2a24d' },
    amber: { label: 'Amber', light: '#b8860b', dark: '#e0b23a' },
    groen: { label: 'Groen', light: '#2f7d32', dark: '#5ec46b' },
    donkergroen: { label: 'Donkergroen', light: '#1f6b3f', dark: '#4fb87a' },
    blauw: { label: 'Blauw', light: '#0059b3', dark: '#6cb2ff' },
    teal: { label: 'Teal', light: '#0f7a86', dark: '#4fc3d4' },
    paars: { label: 'Paars', light: '#6a3fb5', dark: '#b393e8' },
    grijs: { label: 'Grijs', light: '#576275', dark: '#a9b4bf' },
  };
  const BAND_COLOR_IDS = Object.keys(BAND_COLORS);
  const DEFAULT_COLORS = {
    onvoldoende: 'rood',
    matig: 'oranje',
    voldoende: 'amber',
    ruim: 'groen',
    goed: 'donkergroen',
    uitstekend: 'teal',
  };

  /* de letters die we kennen, in de volgorde waarin we ze laten zien */
  const LETTER_GROUPS = [
    {
      id: 'erk',
      title: 'ERK-niveaus (talen)',
      hint: 'A1 tot en met C2, zoals SOMtoday ze bij een taaltoets zet.',
      letters: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
      defaults: { A1: 3.0, A2: 5.0, B1: 6.5, B2: 7.5, C1: 8.5, C2: 9.5 },
    },
    {
      id: 'nl',
      title: 'Letters van je school',
      hint: 'O, V, RV (ruim voldoende), G, U (uitstekend) en ZG.',
      letters: ['O', 'V', 'RV', 'G', 'U', 'ZG'],
      defaults: { O: 4.0, V: 6.8, RV: 7.5, G: 8.5, U: 9.0, ZG: 9.5 },
    },
    {
      /* de Nederlandse referentieniveaus voor taal (1F tot en met 4F) */
      id: 'referentieniveau',
      title: 'Referentieniveaus (taal)',
      hint: '1F, 2F, 3F en 4F — de niveaus die je school bij Nederlands en de talen gebruikt.',
      letters: ['1F', '2F', '3F', '4F'],
      defaults: { '1F': 4.5, '2F': 5.5, '3F': 7.0, '4F': 8.5 },
    },
  ];
  const LETTER_DEFAULT = Object.assign({}, ...LETTER_GROUPS.map((g) => g.defaults));
  const CUSTOM_GRADE_DEFAULTS = [
    { label: '<2F', value: 4.0, good: false },
    { label: 'Op weg naar <2F', value: 4.5, good: false },
    { label: 'Op weg naar 2F', value: 5.0, good: false },
  ];
  const gradeTokenKey = (value) => norm(value).toLocaleUpperCase('nl-NL').replace(/\s+/g, ' ');

  const BAND_ENABLED_DEFAULT = Object.fromEntries(BANDS.map((band) => [band.id, true]));
  const SCALE_DEFAULT = {
    bands: { ...BAND_STARTS },
    enabled: { ...BAND_ENABLED_DEFAULT },
    letters: { ...LETTER_DEFAULT },
    customGrades: CUSTOM_GRADE_DEFAULTS.map((item) => ({ ...item })),
    koers: true,
    /* waar staat "op koers: ja" voor als het meetelt in je gemiddelde? */
    koersCijfer: 6.8,
    /* welke kleur elk oordeel krijgt (zie BAND_COLORS) */
    colors: { ...DEFAULT_COLORS },
  };
  let scale = JSON.parse(JSON.stringify(SCALE_DEFAULT));

  /* Het instellingenvenster (settings-panels.js) tekent dezelfde ladder,
     letters en kleuren. Het haalt de standaardwaarden hier vandaan, zodat er
     maar één plek is waar ze staan. */
  window.__SCE_BANDS__ = {
    bands: BANDS.map((b) => ({ ...b })),
    starts: { ...BAND_STARTS },
    colors: BAND_COLORS,
    colorIds: BAND_COLOR_IDS.slice(),
    defaults: { ...DEFAULT_COLORS },
    enabled: { ...BAND_ENABLED_DEFAULT },
    letters: { ...LETTER_DEFAULT },
    customGrades: CUSTOM_GRADE_DEFAULTS.map((item) => ({ ...item })),
    letterGroups: LETTER_GROUPS.map((g) => ({ ...g, letters: g.letters.slice(), defaults: { ...g.defaults } })),
    koers: true,
    koersCijfer: 6.8,
    key: SCALE_KEY,
  };

  /* 5.1.0-begrippen die nog door de tests en de oude opslag gebruikt worden */
  const rules = () => ({ pass: scale.bands.voldoende, lang: scale.bands.voldoende, excellent: scale.bands.goed, koers: scale.koers });
  const passFor = () => scale.bands.voldoende;
  const isLanguage = (subject) => LANG_RE.test(norm(subject));
  const LANG_RE = /(nederlands|engels|duits|frans|spaans|fries|italiaans|latijn|grieks|turks|arabisch)/i;

  const clampGrade = (n, min, max) => Math.min(max, Math.max(min, n));

  function readScale(raw) {
    const out = JSON.parse(JSON.stringify(SCALE_DEFAULT));
    if (!raw || typeof raw !== 'object') return out;

    const block = raw[SCALE_KEY];
    if (block && typeof block === 'object') {
      if (block.bands && typeof block.bands === 'object') {
        Object.keys(BAND_STARTS).forEach((id) => {
          const n = Number(block.bands[id]);
          if (Number.isFinite(n)) out.bands[id] = clampGrade(Math.round(n * 100) / 100, 1, 10);
        });
      }
      if (block.enabled && typeof block.enabled === 'object') {
        Object.keys(out.enabled).forEach((id) => {
          if (typeof block.enabled[id] === 'boolean') out.enabled[id] = block.enabled[id];
        });
      }
      if (!Object.values(out.enabled).some(Boolean)) out.enabled = { ...BAND_ENABLED_DEFAULT };
      if (block.letters && typeof block.letters === 'object') {
        Object.keys(out.letters).forEach((key) => {
          const n = Number(block.letters[key]);
          if (Number.isFinite(n) && n >= 1 && n <= 10) out.letters[key] = Math.round(n * 10) / 10;
        });
      }
      if (Array.isArray(block.customGrades)) {
        const seen = new Set();
        out.customGrades = block.customGrades.slice(0, 40).map((item) => {
          if (!item || typeof item !== 'object') return null;
          const label = norm(item.label).slice(0, 40);
          const value = Number(item.value);
          const key = gradeTokenKey(label);
          if (!label || !key || seen.has(key) || !Number.isFinite(value) || value < 1 || value > 10) return null;
          seen.add(key);
          return { label, value: Math.round(value * 10) / 10, good: item.good === true };
        }).filter(Boolean);
      }
      if (block.colors && typeof block.colors === 'object') {
        Object.keys(DEFAULT_COLORS).forEach((id) => {
          const naam = String(block.colors[id] || '');
          if (BAND_COLORS[naam]) out.colors[id] = naam;
        });
      }
      if (typeof block.koers === 'boolean') out.koers = block.koers;
      const k = Number(block.koersCijfer);
      if (Number.isFinite(k) && k >= 1 && k <= 10) out.koersCijfer = Math.round(k * 10) / 10;
    } else if (raw.gradeRules && typeof raw.gradeRules === 'object') {
      /* de oude vier: pass / lang / excellent / koers */
      const oud = raw.gradeRules;
      const p = Number(oud.pass);
      const x = Number(oud.excellent);
      if (Number.isFinite(p) && p >= 1 && p <= 10) out.bands.voldoende = p;
      if (Number.isFinite(x) && x >= 1 && x <= 10) out.bands.goed = x;
      if (typeof oud.koers === 'boolean') out.koers = oud.koers;
      if (Number.isFinite(Number(oud.lang)) && Number(oud.lang) >= 1 && Number(oud.lang) <= 10) {
        out.letters.B1 = Number(oud.lang);
      }
    }
    /* de banden moeten klimmen: onvoldoende < matig < voldoende < … */
    const order = ['matig', 'voldoende', 'ruim', 'goed', 'uitstekend'];
    for (let i = 1; i < order.length; i += 1) {
      if (out.bands[order[i]] < out.bands[order[i - 1]]) out.bands[order[i]] = out.bands[order[i - 1]];
    }
    return out;
  }

  function saveScale(patch) {
    /* de banden en letters samenvoegen (niet vervangen): "alleen voldoende
       verzetten" mag de rest van de ladder niet wissen */
    const volgende = { ...scale, ...(patch || {}) };
    volgende.bands = { ...scale.bands, ...((patch && patch.bands) || {}) };
    volgende.enabled = { ...scale.enabled, ...((patch && patch.enabled) || {}) };
    if (!Object.values(volgende.enabled).some(Boolean)) return;
    volgende.letters = { ...scale.letters, ...((patch && patch.letters) || {}) };
    volgende.colors = { ...scale.colors, ...((patch && patch.colors) || {}) };
    scale = volgende;
    stateRef = { ...(stateRef || {}), [SCALE_KEY]: scale };
    writeState(stateRef);
    document.documentElement.dataset.sceGradeScale = `${scale.bands.voldoende}/${scale.bands.goed}/${scale.koersCijfer}`;
    applyBandColors();
    /* het staat in de opslag: de andere tabbladen (en de instellingen) weten
       het meteen */
    emitSettings();
    if (active) render(true);
  }

  /* welke band hoort bij dit cijfer? */
  function bandOf(value) {
    const enabled = BANDS.filter((band) => scale.enabled[band.id] !== false);
    if (value == null || !Number.isFinite(value)) return enabled[0] || BANDS[0];
    let found = enabled[0] || BANDS[0];
    enabled.forEach((band) => {
      if (band.id === 'onvoldoende') return;
      if (value >= scale.bands[band.id]) found = band;
    });
    return found;
  }
  const isPass = (value) => value != null && value >= scale.bands.voldoende;
  const customGradeInfo = (label) => {
    const key = gradeTokenKey(label);
    return (scale.customGrades || []).find((item) => gradeTokenKey(item.label) === key) || null;
  };
  const letterValue = (letter) => {
    const key = String(letter || '').toUpperCase().replace(/\s+/g, '');
    if (Object.prototype.hasOwnProperty.call(scale.letters, key)) return scale.letters[key];
    const custom = customGradeInfo(letter);
    return custom ? custom.value : null;
  };
  const letterGood = (letter) => {
    const custom = customGradeInfo(letter);
    return custom ? custom.good : null;
  };
  const isPassItem = (item) => item && typeof item.gradeGood === 'boolean' ? item.gradeGood : isPass(item && item.grade);

  const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const ICONS = {
    chart:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v17a1 1 0 0 0 1 1h17v-2H5V3H3zm5 12 3.5-4.2 2.7 2.6L19 7l-1.6-1.2-3.1 4.4-2.7-2.6L7 13.2 8 14z"/></svg>',
  };

  /* ---------------------------------------------------------------- */
  /* opslag                                                           */
  /* ---------------------------------------------------------------- */

  const hasChromeStorage = () => {
    try {
      return !!(window.chrome && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };
  const storageKind = hasChromeStorage() ? 'chrome' : 'local';

  function readState() {
    return new Promise((resolve) => {
      if (storageKind === 'chrome') {
        try {
          chrome.storage.local.get(STORE_KEY, (value) => {
            if (chrome.runtime && chrome.runtime.lastError) return resolve({});
            resolve((value && value[STORE_KEY]) || {});
          });
          return;
        } catch (e) {
          resolve({});
          return;
        }
      }
      try {
        resolve(JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {});
      } catch (e) {
        resolve({});
      }
    });
  }

  function writeState(state) {
    if (storageKind === 'chrome') {
      try {
        chrome.storage.local.set({ [STORE_KEY]: state });
      } catch (e) {
        /* niets aan te doen */
      }
      return;
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      /* quota */
    }
  }

  /* de andere tabbladen (instellingen, een tweede SOMtoday-tab) laten weten
     dat er iets veranderd is */
  function emitSettings() {
    try {
      document.dispatchEvent(new CustomEvent('sce:settings'));
    } catch (e) {
      /* geen CustomEvent: dan merkt de rest het bij de volgende klik */
    }
  }

  /* De kleuren van de ladder als CSS-variabelen. Eén styleblok van ons, met
     een lichte én een donkere tint, zodat het in beide standen klopt. */
  const COLOR_STYLE_ID = 'sce-band-colors';

  function applyBandColors() {
    const colors = (scale && scale.colors) || DEFAULT_COLORS;
    const light = [];
    const dark = [];
    Object.keys(DEFAULT_COLORS).forEach((id) => {
      const entry = BAND_COLORS[colors[id]] || BAND_COLORS[DEFAULT_COLORS[id]];
      light.push(`--sce-band-${id}: ${entry.light};`);
      dark.push(`--sce-band-${id}: ${entry.dark};`);
    });
    let style = document.getElementById(COLOR_STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = COLOR_STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    /* de voldoende/onvoldoende-verdeling (het rondje, de legenda, de punten
       in de grafiek) volgt dezelfde keuze: voldoende = de kleur van de trede
       Ruim voldoende (standaard groen, zoals het altijd was), onvoldoende =
       die van Onvoldoende (rood) en de tussenstand die van Matig (oranje) */
    const bandLight = (id) => (BAND_COLORS[colors[id]] || BAND_COLORS[DEFAULT_COLORS[id]]).light;
    const bandDark = (id) => (BAND_COLORS[colors[id]] || BAND_COLORS[DEFAULT_COLORS[id]]).dark;
    light.push(`--sce-good: ${bandLight('ruim')};`, `--sce-bad: ${bandLight('onvoldoende')};`, `--sce-mid: ${bandLight('matig')};`);
    dark.push(`--sce-good: ${bandDark('ruim')};`, `--sce-bad: ${bandDark('onvoldoende')};`, `--sce-mid: ${bandDark('matig')};`);
    const css =
      `:root,.sce-grades{${light.join('')}}` +
      `html.dark,html.night,html[data-sce-schema='dark']{${dark.join('')}}` +
      `html.dark .sce-grades,html.night .sce-grades,html[data-sce-schema='dark'] .sce-grades{${dark.join('')}}`;
    if (style.textContent !== css) style.textContent = css;
    document.documentElement.dataset.sceBandColors = Object.keys(DEFAULT_COLORS)
      .map((id) => colors[id] || DEFAULT_COLORS[id])
      .join(',');
  }

  /* ---------------------------------------------------------------- */
  /* lezen                                                            */
  /* ---------------------------------------------------------------- */

  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const esc = (str) =>
    String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  /* Welke pagina wil je? (Instellingen → Cijfers → Vakcijfers of Vakgemiddelde)
       'vakcijfers'     → de vernieuwde Vakcijfers-pagina (en die van SOMtoday
                          zelf heet dan ook zo en toont onze lijst);
       'vakgemiddelde'  → de klassieke Vakgemiddelde-pagina van de extensie.
     Standaard: Vakcijfers. Oude opgeslagen waarden ('nieuw' / 'origineel')
     blijven werken, zodat niemand zijn keuze kwijt is. */
  let uiMode = 'nieuw';

  function modeOf(raw) {
    const block = raw && typeof raw === 'object' ? raw.settings : null;
    const value = block ? block[UI_KEY] : '';
    if (value === 'vakgemiddelde' || value === 'origineel') return 'origineel';
    return 'nieuw';
  }

  /* De naam van ons tabblad.

     In de nieuwe weergave (5.4 en later) staat er geen los gemiddelde meer
     maar een overzicht: het gemiddelde, het rondje, het verloop, de laatste
     cijfers en de balken per vak. Het tabblad heet daarom "Overzicht" — dat
     is wat je krijgt. In de originele weergave is het nog steeds één groot
     cijfer, en daar blijft de naam "Gemiddelde". */
  const tabWord = () => (uiMode === 'nieuw' ? 'Overzicht' : 'Gemiddelde');

  /* SOMtoday noemt zijn eerste tab soms zélf "Overzicht" (de lijst met laatste
     cijfers). Dan zetten we geen tweede tab met diezelfde naam neer — maar we
     nemen die van SOMtoday ook niet over: dat is en blijft zijn eigen tab, en
     daar hoort de pagina op te openen. Ons tabblad krijgt dan een eigen naam,
     zodat je ze uit elkaar houdt. */
  const ownLabel = () => {
    const word = tabWord();
    const lw = word.toLowerCase();
    const clash = [...document.querySelectorAll('sl-cijfers hmy-switch, sl-cijfers hmy-tab')].some(
      (tab) => !isOurTab(tab) && tabText(tab) === lw
    );
    if (!clash) return word;
    return uiMode === 'nieuw' ? 'Mijn overzicht' : 'Mijn gemiddelde';
  };

  /* "4,8" → 4.8 ; "—" → null */
  function toNumber(raw) {
    const m = String(raw || '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    if (!m) return null;
    const n = Number(m[0]);
    return Number.isFinite(n) ? n : null;
  }

  function dateKey(text) {
    const m = norm(text).toLowerCase().match(/(\d{1,2})\s*([a-z]{3})/);
    if (!m) return { sort: 0, label: norm(text) };
    const month = MONTHS.indexOf(m[2]);
    return { sort: (month < 0 ? 0 : month) * 40 + Number(m[1]), label: `${m[1]} ${m[2]}` };
  }

  /* De aria-label van een rij is de bron van waarheid:
     "Wiskunde, 4,8, 26 okt • Rekenbewerkingen (H2), Weging: 0 keer, …" */
  /* Een letter als cijfer: "A2", "B1", "V", "G", "ZG", "1F" — en de
     streepjes die SOMtoday soms meegeeft ("A1/A2"). We pakken het eerste
     stuk dat we kennen; onbekend = geen letter, dan telt gewoon het getal. */
  const LETTER_TOKEN = /^([A-Z]{1,2}\d?|[A-Z]\d|\d[A-Z])$/i;
  function parseLetter(raw) {
    const exact = norm(raw).toUpperCase();
    if (letterValue(exact) != null) return exact;
    const token = exact.split(/[\s/,-]+/).filter(Boolean)[0] || '';
    if (!LETTER_TOKEN.test(token)) return '';
    return letterValue(token) == null ? '' : token;
  }

  function parseGradeLabel(label) {
    const raw = norm(label);
    if (!raw) return null;
    /* "Wiskunde, 4,8, 26 okt • …" — let op: de komma van 4,8 hoort bij het
       cijfer en niet bij het scheidingsteken. Daarom eerst proberen we een
       Nederlandse komma in het cijfer, en anders het gewone patroon. */
    const m =
      raw.match(/^([^,]+),\s*(\d+,\d+)\s*,\s*(.*)$/) ||
      raw.match(/^([^,]+),\s*([^,]+?)\s*,\s*(.*)$/);
    if (!m) return null;
    if (/gemiddelde/i.test(raw)) return null; // dat is een vakgemiddelde, geen cijfer
    const subject = norm(m[1]);
    if (!subject) return null;

    /* eerst kijken of er een letter staat (A2, V, G …) — anders zou "A2"
       als het cijfer 2 gelezen worden en dat is precies de fout van 5.1.0 */
    const letter = parseLetter(m[2]);
    let grade = null;
    if (letter) {
      grade = letterValue(letter);
    } else {
      grade = toNumber(m[2]);
      if (grade == null || grade < 1 || grade > 10) return null;
    }

    const tail = m[3];
    const parts = tail.split('•');
    const datePart = parts.length > 1 ? parts[0] : '';
    const rest = (parts.length > 1 ? parts.slice(1).join('•') : tail).trim();
    const weightMatch = rest.match(/weging[:\s]*(\d+)\s*keer/i);
    const weight = weightMatch ? Number(weightMatch[1]) : 0;
    const title = norm(
      rest
        .replace(/,?\s*weging[:\s]*\d+\s*keer/i, '')
        .replace(/,\s*cijfer heeft [^,]*/i, '')
        .replace(/,\s*voldoende/i, '')
    );
    const date = dateKey(datePart);

    return {
      subject,
      grade,
      /* de letter zoals hij op de pagina staat (leeg bij een gewoon cijfer) */
      letter: letter || '',
      gradeGood: letter ? letterGood(letter) : null,
      label: norm(m[2]),
      weight: weight > 0 ? weight : 0,
      date: date.label,
      sort: date.sort,
      title: title || 'Cijfer',
      base: `${subject}|${date.label}|${title || 'Cijfer'}`,
    };
  }

  function gradeKey(item) {
    return `${item.subject}|${item.date}|${item.title}|${item.grade}`;
  }

  /* Dezelfde cijferrij heeft altijd dezelfde sleutel, ook als je het cijfer
     zelf aanpast: die drie samen (vak, datum, titel) noemen we de basis. */
  function baseKey(item) {
    return `${item.subject}|${item.date}|${item.title}`;
  }

  /* Het vak-icoontje uit SOMtoday's eigen rij, schoon genoeg om te bewaren:
     alleen de <svg> met zijn paden, geen Angular-attributen. */
  function iconFromRow(row) {
    const holder = row.querySelector('hmy-vak-icon') || row.querySelector('.titel-container');
    if (!holder) return '';
    const svg = holder.querySelector('svg');
    if (!svg) return '';
    let html = svg.outerHTML
      .replace(/\s_nghost-[\w-]+="[^"]*"/g, '')
      .replace(/\s_ngcontent-[\w-]+="[^"]*"/g, '')
      .replace(/\sclass="[^"]*"/g, '')
      .replace(/\swidth="[^"]*"/g, '')
      .replace(/\sheight="[^"]*"/g, '')
      .replace(/\sdisplay="[^"]*"/g, '');
    if (!html || html.length > 3600) return '';
    return html;
  }

  /* alle cijferrijen die nú in de pagina staan */
  function scanRows() {
    const rows = [...document.querySelectorAll('sl-cijfers sl-resultaat-item, sl-resultaat-item')];
    const out = [];
    rows.forEach((row) => {
      const holder = row.querySelector('[aria-label]') || row;
      const label = holder.getAttribute('aria-label') || row.getAttribute('aria-label') || '';
      const item = parseGradeLabel(label);
      if (!item) return;
      out.push(item);
      const icon = iconFromRow(row);
      /* het eerste icoon dat we van een vak zien, bewaren we */
      if (icon && cache.icons && !cache.icons[item.subject]) cache.icons[item.subject] = icon;
    });
    return out;
  }

  /* Vakgemiddelden zoals SOMtoday ze toont (Vakgemiddelden-tab). De vorm
     van dat label verschilt per versie, dus we proberen het in stappen:
       "Wiskunde, vakgemiddelde, 6,4"
       "Wiskunde, gemiddelde: 6,4"
       "Wiskunde 6,4 gemiddelde"
       "Wiskunde, 6,4"        (alleen als het label verder niets bevat)
     Een cijfer dat geen 1-10 is (een A2 of een V) valt af. */
  const SUBJECT_PATTERNS = [
    // "Wiskunde, vakgemiddelde, 6,4" / "Wiskunde, gemiddelde: 6,4"
    /^(.+?)\s*,\s*(?:vak)?gemiddelde\s*[,:=]?\s*([\d.,]+)\s*$/i,
    // "Franse taal 5,9 gemiddelde"
    /^(.+?)\s+([\d.,]+)\s*,?\s*(?:vak)?gemiddelde\s*$/i,
    // "Engelse taal, 8,1"
    /^(.+?)\s*,\s*([\d.,]+)\s*$/,
  ];

  function parseSubjectLabel(raw) {
    const label = norm(raw);
    if (!label) return null;
    for (const re of SUBJECT_PATTERNS) {
      const m = label.match(re);
      if (!m) continue;
      const subject = norm(m[1]).replace(/\s+/g, ' ').replace(/[.,;:]$/, '');
      // "Laatste cijfers" en "Cijferoverzicht" zijn tabbladen, geen vakken
      if (!subject || /cijfers|overzicht|gemiddelde/i.test(subject)) continue;
      const value = toNumber(m[2]);
      if (value == null || value < 1 || value > 10) continue;
      return { subject, value };
    }
    return null;
  }

  /* SOMtoday zet bij een vak soms "op koers: ja/nee" in het label. Dat is
     geen cijfer maar een oordeel: ja = goed, nee = niet goed. */
  function koersOf(text) {
    const raw = norm(text).toLowerCase();
    const m = raw.match(/op\s*koers\s*[?:\-–]?\s*(ja|nee|niet|wel|twijfel(?:achtig)?)/);
    if (!m || m[1].startsWith('twijfel')) return null;
    return m[1] === 'ja' || m[1] === 'wel';
  }

  function scanSubjectAverages() {
    const out = {};
    const nodes = [...document.querySelectorAll('sl-cijfers [aria-label], sl-cijfers [class*=\"koers\"]')];
    nodes.forEach((node) => {
      const label = node.getAttribute && node.getAttribute('aria-label');
      const parsed = label ? parseSubjectLabel(label) : null;
      if (!parsed) return;
      const row = node.closest('sl-resultaat-item, sl-vakresultaat-item, li, .rij, .row') || node;
      const koers = koersOf(`${label} ${(row.textContent || '').slice(0, 200)}`);
      out[parsed.subject] = { value: parsed.value, koers };
    });
    return out;
  }

  /* ---------------------------------------------------------------- */
  /* onthouden (per bezoek)                                           */
  /* ---------------------------------------------------------------- */

  let cache = { items: {}, subjects: {}, icons: {}, updated: 0 };
  let stateRef = {};

  function normalizeCache(raw) {
    const c = raw && typeof raw === 'object' ? raw : {};
    return {
      items: c.items && typeof c.items === 'object' ? c.items : {},
      subjects: c.subjects && typeof c.subjects === 'object' ? c.subjects : {},
      /* het vak-icoontje van SOMtoday zelf, per vak (zodat de lijst er precies
         zo uitziet als SOMtoday's eigen rijen) */
      icons: c.icons && typeof c.icons === 'object' ? c.icons : {},
      updated: Number(c.updated) || 0,
      overrides: c.overrides && typeof c.overrides === 'object' ? c.overrides : {},
    };
  }

  function absorb() {
    let added = 0;
    scanRows().forEach((item) => {
      const key = gradeKey(item);
      if (!cache.items[key]) {
        cache.items[key] = item;
        added += 1;
      }
    });
    const iconCount = Object.keys(cache.icons || {}).length;
    const official = scanSubjectAverages();
    Object.entries(official).forEach(([subject, found]) => {
      const prev = cache.subjects[subject];
      if (!prev || prev.value !== found.value || prev.source !== 'site' || prev.koers !== found.koers) {
        cache.subjects[subject] = { ...prev, value: found.value, source: 'site', koers: found.koers };
        added += 1;
      }
    });
    /* een nieuw icoon is ook een wijziging: anders zou het pas bij het
       volgende cijfer bewaard worden */
    if (Object.keys(cache.icons || {}).length !== iconCount) added += 1;
    if (added) {
      cache.updated = Date.now();
      stateRef = { ...(stateRef || {}), grades: cache };
      writeState(stateRef);
      document.documentElement.dataset.sceGradesCache = String(Object.keys(cache.items).length);
      /* Instellingen → Cijfers: kleuren aan/uit en de reveal */
      const prefs = (stateRef && stateRef.settings) || {};
      document.documentElement.dataset.sceGradeColors = prefs.cijferKleuren === false ? '0' : '1';
      document.documentElement.dataset.sceGradeReveal = prefs.cijferReveal === true ? '1' : '0';
    }
    return added;
  }

  /* ---------------------------------------------------------------- */
  /* rekenen                                                          */
  /* ---------------------------------------------------------------- */

  /* de waarde van een letter halen we elke keer opnieuw uit de schaal: pas je
     "V = 7,0" aan, dan telt de V meteen als 7,0 mee (ook in de cache) */
  const items = () =>
    Object.values(cache.items)
      .map((i) => {
        if (!i) return null;
        const grade = i.letter ? letterValue(i.letter) : i.grade;
        const base = i.base || baseKey(i);
        const override = cache.overrides && cache.overrides[base];
        return { ...i, grade: Number.isFinite(Number(override)) ? Number(override) : grade, gradeGood: i.letter ? letterGood(i.letter) : null, base };
      })
      .filter((i) => i && typeof i.grade === 'number');

  function averageOf(list) {
    if (!list.length) return null;
    let sum = 0;
    let weight = 0;
    list.forEach((i) => {
      const w = i.weight > 0 ? i.weight : 1;
      sum += i.grade * w;
      weight += w;
    });
    return weight ? Math.round((sum / weight) * 100) / 100 : null;
  }

  const overall = () => averageOf(items());

  function subjectsOf() {
    const groups = new Map();
    items().forEach((i) => {
      if (!groups.has(i.subject)) groups.set(i.subject, []);
      groups.get(i.subject).push(i);
    });
    /* Vakgemiddelden kan vakken bevatten die niet in de tien laatst gerenderde
       cijferrijen voorkomen (bijvoorbeeld Engels). Neem officiële vakken daarom
       ook zonder lokaal zichtbare cijferregels mee. */
    Object.keys(cache.subjects || {}).forEach((subject) => {
      if (subject && !groups.has(subject)) groups.set(subject, []);
    });
    const out = [];
    groups.forEach((list, subject) => { 
      const official = cache.subjects[subject];
      const own = averageOf(list);
      const koersManual = !!(official && ['ja', 'twijfel', 'nee'].includes(official.koersOverride));
      const koersStatus = koersManual ? official.koersOverride : official && typeof official.koers === 'boolean' ? (official.koers ? 'ja' : 'nee') : null;
      const koers = koersStatus === 'ja' ? true : koersStatus === 'nee' ? false : null;
      const hasLocalOverride = list.some((item) => cache.overrides && Object.prototype.hasOwnProperty.call(cache.overrides, item.base || baseKey(item)));
      let average = !hasLocalOverride && official && official.source === 'site' ? official.value : own;
      const koersMeetellen = koersManual || !(stateRef.settings && stateRef.settings.koersMeetellen === false);
      /* De instelling schakelt alleen de SOMtoday-statussimulatie uit; de
         status zelf blijft in de UI zichtbaar. */
      if (koersMeetellen && (koersManual || scale.koers) && koers === true && average != null) average = Math.max(average, scale.koersCijfer);
      if (koersMeetellen && (koersManual || scale.koers) && koers === false && average != null) {
        average = Math.min(average, Math.round((scale.bands.voldoende - 0.1) * 10) / 10);
      }
      out.push({
        subject,
        average,
        own,
        source: official && official.source === 'site' ? 'site' : 'eigen',
        koers,
        koersStatus,
        koersManual,
        count: list.length,
      });
    });
    return out.sort((a, b) => (b.average || 0) - (a.average || 0) || a.subject.localeCompare(b.subject));
  }

  /* cijfers op volgorde van datum (en anders zoals ze binnenkwamen) */
  function chartItems(list = items()) {
    return list
      .map((i, index) => ({ ...i, index }))
      .sort((a, b) => (a.sort - b.sort) || (a.index - b.index));
  }

  /* ---------------------------------------------------------------- */
  /* formatteren                                                      */
  /* ---------------------------------------------------------------- */

  const fmt = (n) => (n == null ? '—' : String(n.toFixed(1)).replace('.', ','));

  /* wat er in de lijst staat: de letter als het er een is, anders het cijfer */
  const labelGrade = (item) => {
    if (!item) return '';
    const label = norm(item.label || item.letter || '');
    return item.letter || (label && letterValue(label) != null) ? label || item.letter : '';
  };
  /* Labels (letters, ERK- en referentieniveaus) blijven in de cijferlijst
     herkenbaar, ook wanneer hun omgerekende waarde meetelt of is aangepast. */
  const showGrade = (item) => {
    const label = labelGrade(item);
    if (label) return esc(label);
    return item && cache.overrides && Object.prototype.hasOwnProperty.call(cache.overrides, item.base) ? fmt(item.grade) : fmt(item ? item.grade : null);
  };

  /* De kleur van een cijfer hangt aan zijn band: onvoldoende rood, matig
     oranje, voldoende geel-groen, ruim voldoende groen, goed donkergroen,
     uitstekend blauwgroen. Zo zie je in één oogopslag waar het staat. */
  function tone(n) {
    if (n == null || !Number.isFinite(n)) return 'leeg';
    return bandOf(n).tone;
  }

  /* in de compacte weergave telt alleen: wel of niet voldoende */
  const passTone = (n) => {
    if (n == null || !Number.isFinite(n)) return 'leeg';
    return isPass(n) ? 'goed' : 'onvoldoende';
  };

  /* "Lig je op koers" van SOMtoday: ja is goed, nee is niet goed — ongeacht
     het cijfer. Staat het er niet, dan telt gewoon het cijfer. */
  function toneOf(value, subject, koers, force = false) {
    if ((force || !(stateRef.settings && stateRef.settings.koersMeetellen === false)) && (force || scale.koers) && koers === true) return 'goed';
    if ((force || !(stateRef.settings && stateRef.settings.koersMeetellen === false)) && (force || scale.koers) && koers === false) return 'onvoldoende';
    return tone(value);
  }

  function passToneOf(value, subject, koers, force = false) {
    if ((force || !(stateRef.settings && stateRef.settings.koersMeetellen === false)) && (force || scale.koers) && koers === true) return 'goed';
    if ((force || !(stateRef.settings && stateRef.settings.koersMeetellen === false)) && (force || scale.koers) && koers === false) return 'onvoldoende';
    return passTone(value);
  }

  /* een cijfer mét zijn letter, voor de rijen in de lijst */
  function itemTone(item) {
    if (!item) return 'leeg';
    if (!(stateRef.settings && stateRef.settings.koersMeetellen === false) && scale.koers && item.koers === true) return 'goed';
    if (!(stateRef.settings && stateRef.settings.koersMeetellen === false) && scale.koers && item.koers === false) return 'onvoldoende';
    if (typeof item.gradeGood === 'boolean') return item.gradeGood ? 'goed' : 'onvoldoende';
    return tone(item.grade);
  }
  const bandName = (n) => bandOf(n).name.toLowerCase();

  /* ---------------------------------------------------------------- */
  /* het grafiekje                                                    */
  /* ---------------------------------------------------------------- */

  function lineChart(list) {
    /* een letter zonder waarde (of een cijfer dat we niet konden lezen) heeft
       geen plek op de lijn: die slaan we over in plaats van NaN te tekenen */
    list = list.filter((item) => Number.isFinite(item.grade));
    if (!list.length) {
      return `<p class="sce-grades-empty">Nog geen cijfers gezien. Open <b>Cijferoverzicht</b> of <b>Vakcijfers</b> één keer — daarna staat je grafiek hier.</p>`;
    }
    const w = 640;
    const h = 210;
    const padL = 30;
    const padR = 12;
    const padT = 14;
    const padB = 24;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;
    const y = (grade) => padT + innerH - ((Math.max(1, Math.min(10, grade)) - 1) / 9) * innerH;
    const x = (i) => (list.length === 1 ? padL + innerW / 2 : padL + (i / (list.length - 1)) * innerW);

    const points = list.map((item, i) => `${x(i).toFixed(1)},${y(item.grade).toFixed(1)}`).join(' ');
    const area = `M${x(0).toFixed(1)},${(padT + innerH).toFixed(1)} L${points.replace(/ /g, ' L')} L${x(list.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

    const grid = [1, 4, scale.bands.voldoende, 7, scale.bands.goed, 10]
      .filter((g, i, all) => all.indexOf(g) === i)
      .map(
        (g) =>
          `<line class="sce-grid" data-grade="${g}" x1="${padL}" x2="${w - padR}" y1="${y(g).toFixed(1)}" y2="${y(g).toFixed(1)}"/>` +
          `<text class="sce-axis" x="${padL - 8}" y="${(y(g) + 3.5).toFixed(1)}" text-anchor="end">${String(g).replace('.', ',')}</text>`
      )
      .join('');

    const dots = list
      .map(
        (item, i) =>
          `<circle class="sce-dot" data-tone="${itemTone(item)}" cx="${x(i).toFixed(1)}" cy="${y(item.grade).toFixed(1)}" r="${item === list[list.length - 1] ? 5 : 3.5}">` +
          `<title>${item.subject} · ${fmt(item.grade)} · ${item.date}</title></circle>`
      )
      .join('');

    const last = list[list.length - 1];
    /* extra lijn: jouw gemiddelde over alle cijfers */
    const avg = list.reduce((sum, item) => sum + item.grade, 0) / list.length;
    const avgLine = `<line class="sce-avg" x1="${padL}" x2="${w - padR}" y1="${y(avg).toFixed(1)}" y2="${y(avg).toFixed(1)}"/>`;
    const avgLabel = `<text class="sce-avg-label" x="${w - padR + 6}" y="${(y(avg) + 4).toFixed(1)}">${fmt(avg)} — jouw gemiddelde</text>`;
    return `
      <svg class="sce-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Je cijfers in de tijd, laatste ${last.subject} ${fmt(last.grade)}">
        ${grid}
        ${avgLine}
        <path class="sce-area" d="${area}"/>
        <polyline class="sce-line" points="${points}"/>
        ${dots}
        ${avgLabel}
      </svg>`;
  }

  /* Voortschrijdend gemiddelde: elk punt is het gemiddelde tot en met dat
     cijfer. De punten volgen chartItems() op datum, zodat je ziet hoe het
     gemiddelde zich na ieder nieuw cijfer ontwikkelde. */
  function cumulativeAverageChart(list) {
    const valid = list.filter((item) => Number.isFinite(item.grade));
    if (!valid.length) return `<p class="sce-grades-empty">Nog geen cijfers om het gemiddelde door de tijd te tonen.</p>`;
    const w = 640;
    const h = 210;
    const padL = 36;
    const padR = 20;
    const padT = 18;
    const padB = 28;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;
    const y = (grade) => padT + innerH - ((Math.max(1, Math.min(10, grade)) - 1) / 9) * innerH;
    const x = (i) => valid.length === 1 ? padL + innerW / 2 : padL + (i / (valid.length - 1)) * innerW;
    let sum = 0;
    const averages = valid.map((item, index) => {
      sum += item.grade;
      return { item, index, average: sum / (index + 1) };
    });
    const points = averages.map((point) => `${x(point.index).toFixed(1)},${y(point.average).toFixed(1)}`).join(' ');
    const grid = [1, 4, 7, 10].map((grade) =>
      `<line class="sce-grid" x1="${padL}" x2="${w - padR}" y1="${y(grade).toFixed(1)}" y2="${y(grade).toFixed(1)}"/>` +
      `<text class="sce-axis" x="${padL - 8}" y="${(y(grade) + 3.5).toFixed(1)}" text-anchor="end">${grade}</text>`
    ).join('');
    const markers = averages.map((point) =>
      `<circle class="sce-average-dot" data-average="${fmt(point.average)}" data-index="${point.index + 1}" cx="${x(point.index).toFixed(1)}" cy="${y(point.average).toFixed(1)}" r="4"><title>Na cijfer ${point.index + 1} (${point.item.subject}): gemiddelde ${fmt(point.average)}</title></circle>`
    ).join('');
    const last = averages[averages.length - 1];
    return `<svg class="sce-chart sce-average-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Voortschrijdend gemiddelde na elk cijfer; eindgemiddelde ${fmt(last.average)}">
      ${grid}
      <polyline class="sce-average-line" points="${points}"/>
      ${markers}
      <text class="sce-avg-label" x="${w - padR}" y="${Math.max(padT + 8, y(last.average) - 8).toFixed(1)}" text-anchor="end">${fmt(last.average)}</text>
    </svg>`;
  }

  function subjectRows(list, simple) {
    if (!list.length) return '';
    const max = 10;
    const pick = simple ? passToneOf : toneOf;
    return list
      .map((s) => {
        const pct = Math.max(4, Math.min(100, ((s.average || 0) / max) * 100));
        const koers =
          (scale.koers || s.koersManual) && s.koersStatus
            ? `<span class="sce-koers" data-koers="${s.koersStatus}">${s.koersStatus === 'ja' ? 'op koers' : s.koersStatus === 'nee' ? 'niet op koers' : 'twijfel'}</span>`
            : '';
        return `
          <li class="sce-subject" data-tone="${pick(s.average, s.subject, s.koers, s.koersManual)}">
            <span class="sce-subject-name">${s.subject}${koers}</span>
            <span class="sce-subject-bar" aria-hidden="true"><span class="sce-subject-fill" style="width:${pct.toFixed(1)}%"></span></span>
            <span class="sce-subject-num">${fmt(s.average)}</span>
            <span class="sce-subject-count" title="${s.count} cijfer${s.count === 1 ? '' : 's'}">${s.count}×${s.source === 'site' ? ' · van SOMtoday' : ''}</span>
          </li>`;
      })
      .join('');
  }

  /* ---------------------------------------------------------------- */
  /* vakcijfers: alle vakken, met hun gemiddelde                      */
  /* ---------------------------------------------------------------- */

  /* elk vak met zijn gemiddelde en al zijn cijfers (nieuwste eerst) */
  function subjectList() {
    const groups = new Map();
    items().forEach((i) => {
      if (!groups.has(i.subject)) groups.set(i.subject, []);
      groups.get(i.subject).push(i);
    });
    /* De officiële Vakcijfers-pagina bevat ook vakken zonder een cijfer in de
       korte Laatste cijfers-lijst. Houd die vakken zichtbaar met hun officiële
       gemiddelde en nul lokale cijferregels, in plaats van ze te laten vallen. */
    Object.keys(cache.subjects || {}).forEach((subject) => {
      if (subject && !groups.has(subject)) groups.set(subject, []);
    });
    const out = [];
    groups.forEach((list, subject) => { 
      const official = cache.subjects[subject];
      const hasLocalOverride = list.some((item) => cache.overrides && Object.prototype.hasOwnProperty.call(cache.overrides, item.base || baseKey(item)));
      const fromSite = !!(official && official.source === 'site' && !hasLocalOverride);
      out.push({
        subject,
        average: fromSite ? official.value : averageOf(list),
        own: averageOf(list),
        source: fromSite ? 'site' : 'eigen',
        count: list.length,
        icon: (cache.icons && cache.icons[subject]) || '',
        grades: chartItems(list).slice().reverse(),
      });
    });
    /* alfabetisch, zoals SOMtoday zijn vakken ook opnoemt */
    return out.sort((a, b) => a.subject.localeCompare(b.subject, 'nl'));
  }

  const letterOf = (subject) => (norm(subject).match(/[a-z0-9]/i) || ['?'])[0].toUpperCase();

  function gradeRow(item) {
    return `
      <li class="sce-vak-grade" data-tone="${itemTone(item)}">
        <span class="sce-vak-grade-text">
          <span class="sce-vak-grade-title">${esc(item.title)}</span>
          <span class="sce-vak-grade-meta">${esc(item.date)}${item.weight ? ` · weging ${item.weight}×` : ''}${
            item.letter ? ` · ${esc(item.label)} = ${fmt(item.grade)}` : ''
          }</span>
        </span>
        <span class="sce-vak-grade-num${item.letter ? ' is-letter' : ''}">${showGrade(item)}</span>
      </li>`;
  }

  function vakRow(vak, openNow) {
    const tone = passToneOf(vak.average, vak.subject, vak.koers, vak.koersManual);
    const icon = vak.icon
      ? `<span class="sce-vak-svg" aria-hidden="true">${vak.icon}</span>`
      : `<span class="sce-vak-letter" aria-hidden="true">${esc(letterOf(vak.subject))}</span>`;
    return `
      <li class="sce-vak" data-subject="${esc(vak.subject)}" data-tone="${tone}" ${openNow ? 'data-open="1"' : ''}>
        <button type="button" class="sce-vak-row" aria-expanded="${openNow ? 'true' : 'false'}" data-act="vak">
          <span class="sce-vak-icon">${icon}</span>
          <span class="sce-vak-text">
            <span class="sce-vak-name">${esc(vak.subject)}</span>
            <span class="sce-vak-sub">${vak.count} cijfer${vak.count === 1 ? '' : 's'}${
      vak.source === 'site' ? ' · gemiddelde van SOMtoday' : ''
    }</span>
          </span>
          <span class="sce-vak-num">${fmt(vak.average)}</span>
          <span class="sce-vak-chev" aria-hidden="true">${CHEVRON}</span>
        </button>
        <div class="sce-vak-more" ${openNow ? '' : 'hidden'}>
          <ul class="sce-vak-grades">${vak.grades.map(gradeRow).join('')}</ul>
        </div>
      </li>`;
  }

  const CHEVRON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.7 4.3a1 1 0 0 1 1.4 0l7 7a1 1 0 0 1 0 1.4l-7 7a1 1 0 0 1-1.4-1.4l6.3-6.3-6.3-6.3a1 1 0 0 1 0-1.4z"/></svg>';

  /* welke vakken staan er open? (blijft staan zolang je op de pagina bent) */
  let openSubjects = new Set();

  function renderVakcijfers() {
    const list = subjectList();
    const total = items().length;
    const withGrades = list.filter((v) => v.grades.length).length;
    /* dezelfde luchtige kaart als het overzicht: geen eigen kader */
    view.classList.add('sce-grades--new');
    view.setAttribute('data-mode', 'vakken');
    view.innerHTML = `
      <div class="sce-vakken" data-role="vakken">
        <div class="sce-vakken-head">
          <h2 class="sce-vakken-title">Vakcijfers</h2>
          <span class="sce-vakken-count">${
            total ? `${list.length} vak${list.length === 1 ? '' : 'ken'} · ${total} cijfer${total === 1 ? '' : 's'}` : 'nog geen cijfers'
          }</span>
        </div>
        ${
          list.length
            ? `<ul class="sce-vak-list">${list.map((vak) => vakRow(vak, openSubjects.has(vak.subject))).join('')}</ul>
               <p class="sce-vakken-foot">Klik op een vak om al je cijfers ervoor te zien.${
                 withGrades && list.some((v) => v.source === 'eigen') ? ' Het gemiddelde komt van SOMtoday als het er is, anders rekenen we het zelf uit.' : ''
               }</p>`
            : `<p class="sce-vak-empty">Zodra er een cijfer binnenkomt, staat je vak hier met zijn gemiddelde.</p>`
        }
      </div>`;

    /* uitklappen */
    view.querySelectorAll('.sce-vak-row').forEach((button) => {
      button.addEventListener('click', () => {
        const holder = button.closest('.sce-vak');
        const more = holder && holder.querySelector('.sce-vak-more');
        if (!holder || !more) return;
        const openNow = button.getAttribute('aria-expanded') !== 'true';
        button.setAttribute('aria-expanded', String(openNow));
        holder.dataset.open = openNow ? '1' : '0';
        if (openNow) {
          openSubjects.add(holder.dataset.subject);
          more.hidden = false;
          more.style.height = '0px';
          const target = more.scrollHeight;
          requestAnimationFrame(() => {
            more.style.height = `${target}px`;
            window.setTimeout(() => {
              more.style.height = '';
            }, 240);
          });
        } else {
          openSubjects.delete(holder.dataset.subject);
          more.style.height = `${more.scrollHeight}px`;
          requestAnimationFrame(() => {
            more.style.height = '0px';
            window.setTimeout(() => {
              more.hidden = true;
              more.style.height = '';
            }, 200);
          });
        }
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* de view                                                          */
  /* ---------------------------------------------------------------- */

  let view = null;
  let active = false;
  /* 'average' (het grote cijfer), 'overview' (het dashboard) of 'vakken' */
  let viewKind = 'average';
  const defaultKind = () => (uiMode === 'nieuw' ? 'overview' : 'average');

  function buildView() {
    const section = document.createElement('section');
    section.className = 'sce-grades';
    section.setAttribute('data-sce-grades', '1');
    section.setAttribute('aria-label', 'Gemiddelde');
    return section;
  }

  /* ---------------------------------------------------------------- */
  /* de nieuwe weergave: één overzicht in de stijl van de starttegels  */
  /* ---------------------------------------------------------------- */

  /* voldoende = de grens van dat vak of hoger (standaard 5,5),
     onvoldoende = daaronder. Wat die grens is, zet je in het menuutje in de
     tabbalk van de cijfers. */

  function splitGrades(list) {
    const ok = list.filter((i) => isPassItem(i));
    const bad = list.filter((i) => !isPassItem(i));
    const pct = list.length ? Math.round((ok.length / list.length) * 100) : 0;
    /* hoeveel cijfers zitten er in elke band? */
    const bands = BANDS.filter((band) => scale.enabled[band.id] !== false).map((band) => ({
      ...band,
      count: list.filter((i) => bandOf(i.grade).id === band.id).length,
    }));
    return { ok, bad, total: list.length, pct, badPct: list.length ? 100 - pct : 0, bands };
  }

  /* het rondje: groen voor voldoende, rood voor onvoldoende */
  function donutChart(list) {
    const s = splitGrades(list);
    const size = 168;
    const stroke = 18;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const okLen = (s.pct / 100) * c;
    const center = size / 2;
    const label =
      s.total === 0
        ? 'Nog geen cijfers'
        : `${s.pct}% voldoende, ${s.ok.length} van ${s.total} cijfers`;

    if (!s.total) {
      return `
        <svg class="sce-donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="Nog geen cijfers">
          <circle class="sce-donut-track" cx="${center}" cy="${center}" r="${r}" stroke-width="${stroke}"/>
          <text class="sce-donut-num" x="${center}" y="${center + 2}" text-anchor="middle">—</text>
          <text class="sce-donut-cap" x="${center}" y="${center + 22}" text-anchor="middle">nog geen cijfers</text>
        </svg>`;
    }

    return `
      <svg class="sce-donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}">
        <circle class="sce-donut-track" cx="${center}" cy="${center}" r="${r}" stroke-width="${stroke}"/>
        <circle class="sce-donut-ok" cx="${center}" cy="${center}" r="${r}" stroke-width="${stroke}"
          stroke-dasharray="${okLen.toFixed(2)} ${c.toFixed(2)}"
          stroke-dashoffset="0"
          transform="rotate(-90 ${center} ${center})"/>
        <circle class="sce-donut-bad" cx="${center}" cy="${center}" r="${r}" stroke-width="${stroke}"
          stroke-dasharray="${(c - okLen).toFixed(2)} ${c.toFixed(2)}"
          stroke-dashoffset="${(-okLen).toFixed(2)}"
          transform="rotate(-90 ${center} ${center})"/>
        <text class="sce-donut-num" x="${center}" y="${center + 4}" text-anchor="middle">${s.pct}%</text>
        <text class="sce-donut-cap" x="${center}" y="${center + 26}" text-anchor="middle">voldoende</text>
      </svg>`;
  }

  /* de vier nieuwste cijfers, nieuwste vooraan */
  function latestCards(list) {
    if (!list.length) {
      return `<p class="sce-dash-empty">Zodra er een cijfer binnenkomt, staat het hier.</p>`;
    }
    return list
      .slice(-4)
      .reverse()
      .map(
        (item) => `
        <li class="sce-dash-grade" data-tone="${itemTone(item)}" data-key="${esc(
          `${item.subject}|${item.date}|${item.title}|${item.grade}`
        )}" data-value="${item.grade == null ? '' : item.grade}">
          <span class="sce-dash-grade-top">
            <span class="sce-dash-grade-sub">${esc(item.subject)}</span>
            <span class="sce-dash-grade-num${item.letter ? ' is-letter' : ''}">${showGrade(item)}</span>
          </span>
          <span class="sce-dash-grade-title">${esc(item.title)}</span>
          <span class="sce-dash-grade-meta">${esc(item.date)}${item.weight ? ` · weging ${item.weight}×` : ''}</span>
        </li>`
      )
      .join('');
  }

  /* Cijfer reveal (Instellingen → Cijfers): een cijfer dat je nog niet hebt
     gezien staat wazig. Klik erop en het telt van 1,0 op tot het punt dat je
     haalde; daarna onthouden we het, zodat het niet elke keer terugkomt. */
  const SEEN_KEY = 'sceGradesSeen';

  function seenSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (e) {
      return new Set();
    }
  }

  function rememberSeen(key) {
    try {
      const set = seenSet();
      set.add(key);
      localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-300)));
    } catch (e) {
      /* niets */
    }
  }

  function markReveal() {
    if (document.documentElement.dataset.sceGradeReveal !== '1') return;
    const seen = seenSet();
    document.querySelectorAll('.sce-dash-grade[data-key]').forEach((card) => {
      const key = card.dataset.key;
      if (!key || seen.has(key)) return;
      card.classList.add('sce-grade--new');
      const num = card.querySelector('.sce-dash-grade-num');
      if (num && !num.dataset.sceOrigineel) num.dataset.sceOrigineel = num.textContent;
    });
  }

  function revealCard(card) {
    if (!card || !card.classList.contains('sce-grade--new')) return false;
    card.classList.add('is-revealed');
    const key = card.dataset.key;
    const num = card.querySelector('.sce-dash-grade-num');
    const doel = Number(card.dataset.value);
    if (num && num.dataset.sceOrigineel && Number.isFinite(doel)) {
      const eind = num.dataset.sceOrigineel;
      const start = 1;
      const duur = 900;
      const t0 = performance.now();
      const stap = (t) => {
        const p = Math.min(1, (t - t0) / duur);
        /* langzaam uitlopen, zoals een teller die tot stilstand komt */
        const waarde = start + (doel - start) * (1 - Math.pow(1 - p, 3));
        num.textContent = waarde.toFixed(1).replace('.', ',');
        if (p < 1) requestAnimationFrame(stap);
        else num.textContent = eind;
      };
      requestAnimationFrame(stap);
    }
    card.classList.remove('sce-grade--new');
    if (key) rememberSeen(key);
    return true;
  }

  function trendOf(list) {
    if (list.length < 2) return '';
    const half = Math.floor(list.length / 2);
    const before = averageOf(list.slice(0, half));
    const now = averageOf(list.slice(half));
    if (before == null || now == null) return '';
    const diff = Math.round((now - before) * 100) / 100;
    if (!diff) return '<span class="sce-trend" data-dir="vlak">gelijk gebleven</span>';
    return `<span class="sce-trend" data-dir="${diff > 0 ? 'op' : 'neer'}">${
      diff > 0 ? '▲' : '▼'
    } ${fmt(Math.abs(diff))} ${diff > 0 ? 'hoger' : 'lager'} dan eerst</span>`;
  }

  function renderOverview() {
    const all = items();
    const list = chartItems();
    const avg = overall();
    const subjects = subjectsOf();
    const split = splitGrades(all);
    const best = subjects[0];
    const worst = subjects[subjects.length - 1];

    view.innerHTML = `
      <div class="sce-dash" data-role="dash">
        <div class="sce-dash-grid">
          <section class="sce-dash-tile sce-dash-tile--avg" aria-label="Gemiddelde">
            <div class="sce-dash-head">
              <h2 class="sce-dash-title">Gemiddelde</h2>
            </div>
            <div class="sce-dash-avg" data-role="average" data-tone="${tone(avg)}">${fmt(avg)}</div>
            <p class="sce-dash-sub">${
              all.length
                ? `over ${all.length} cijfer${all.length === 1 ? '' : 's'} · ${subjects.length} vak${subjects.length === 1 ? '' : 'ken'}`
                : 'nog geen cijfers gezien'
            }</p>
            ${trendOf(list)}
            ${
              best && worst && best !== worst
                ? `<p class="sce-dash-extremes">hoogst: <b>${esc(best.subject)}</b> ${fmt(best.average)} · laagst: <b>${esc(worst.subject)}</b> ${fmt(worst.average)}</p>`
                : ''
            }
          </section>

          <section class="sce-dash-tile sce-dash-tile--donut" aria-label="Voldoende en onvoldoende">
            <div class="sce-dash-head">
              <h2 class="sce-dash-title">Voldoende</h2>
            </div>
            <div class="sce-dash-donutwrap">
              ${donutChart(all)}
              <ul class="sce-dash-legend">
                <li data-tone="goed"><i aria-hidden="true"></i><span>voldoende</span><b>${split.ok.length}</b></li>
                <li data-tone="onvoldoende"><i aria-hidden="true"></i><span>onvoldoende</span><b>${split.bad.length}</b></li>
              </ul>
            </div>
          </section>

          <section class="sce-dash-tile sce-dash-tile--chart" aria-label="Verloop">
            <div class="sce-dash-head">
              <h2 class="sce-dash-title">Verloop</h2>
              ${all.length ? `<span class="sce-dash-count">${all.length} cijfers</span>` : ''}
            </div>
            ${lineChart(list)}
          </section>

          <section class="sce-dash-tile sce-dash-tile--chart sce-dash-tile--average-trend" aria-label="Gemiddelde door de tijd">
            <div class="sce-dash-head">
              <h2 class="sce-dash-title">Gemiddelde</h2>
              ${all.length ? `<span class="sce-dash-count">na elk cijfer</span>` : ''}
            </div>
            ${cumulativeAverageChart(list)}
          </section>

          <section class="sce-dash-tile sce-dash-tile--latest" aria-label="Laatste cijfers">
            <div class="sce-dash-head">
              <h2 class="sce-dash-title">Laatste 4 cijfers</h2>
              <button class="sce-dash-link" type="button" data-act="native">
                Alle cijfers<span aria-hidden="true">›</span>
              </button>
            </div>
            <ul class="sce-dash-grades" data-role="latest">${latestCards(list)}</ul>
          </section>

          <section class="sce-dash-tile sce-dash-tile--subjects" aria-label="Per vak">
            <div class="sce-dash-head">
              <h2 class="sce-dash-title">Per vak</h2>
            </div>
            ${
              subjects.length
                ? `<ul class="sce-subjects">${subjectRows(subjects, true)}</ul>`
                : `<p class="sce-dash-empty">Nog geen vakken met cijfers.</p>`
            }
          </section>
        </div>

        <p class="sce-grades-foot">
          Berekend uit de cijfers die op deze pagina hebben gestaan. Open één keer
          <b>Vakcijfers</b> voor de officiële gemiddelden van SOMtoday.
        </p>
      </div>`;
  }

  /* een korte vingerafdruk van de cijfers: alleen als die verandert tekenen
     we opnieuw. Zonder dit werd het overzicht bij elke wijziging op de pagina
     herbouwd en begon het rondje telkens opnieuw te animeren. */
  let lastSig = '';

  function dataSig() {
    /* De opengeklapte vakken horen *niet* in de handtekening: openen en
       sluiten doen we in de lijst zelf, met een eigen animatie. Zou dit er
       wel in staan, dan bouwt de 700 ms-controle de hele lijst opnieuw op
       zodra je op een vak klikt — en dan knippert het scherm. */
    const kind = `${viewKind}`;
    const list = items()
      .map((i) => `${i.subject}|${i.grade}|${i.date}|${i.title}|${i.weight}`)
      .sort()
      .join('\u0001');
    const subs = Object.keys(cache.subjects)
      .sort()
      .map((k) => `${k}=${cache.subjects[k].value}`)
      .join(',');
    return `${uiMode}\u0002${kind}\u0002${list}\u0002${subs}`;
  }

  function render(force) {
    if (!view) return;
    const sig = dataSig();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    if (viewKind === 'vakken') {
      renderVakcijfers();
      return;
    }
    if (uiMode === 'nieuw') {
      view.classList.add('sce-grades--new');
      view.setAttribute('data-mode', 'nieuw');
      renderOverview();
      markReveal();
      return;
    }
    view.classList.remove('sce-grades--new');
    view.setAttribute('data-mode', 'origineel');
    const all = items();
    const avg = overall();
    const trend = (() => {
      const list = chartItems();
      if (list.length < 2) return '';
      const half = Math.floor(list.length / 2);
      const first = averageOf(list.slice(0, half));
      const last = averageOf(list.slice(half));
      if (first == null || last == null) return '';
      const diff = Math.round((last - first) * 100) / 100;
      if (!diff) return '<span class="sce-trend" data-dir="vlak">gelijk gebleven</span>';
      return `<span class="sce-trend" data-dir="${diff > 0 ? 'op' : 'neer'}">${diff > 0 ? '▲' : '▼'} ${fmt(Math.abs(diff))} ${diff > 0 ? 'hoger' : 'lager'} dan eerst</span>`;
    })();

    const subjects = subjectsOf();
    const best = subjects[0];
    const worst = subjects[subjects.length - 1];

    view.innerHTML = `
      <div class="sce-grades-hero" data-tone="${tone(avg)}">
        <div class="sce-grades-number" data-role="average">${fmt(avg)}</div>
        <div class="sce-grades-meta">
          <span class="sce-grades-kicker">Gemiddeld cijfer</span>
          <span class="sce-grades-sub">${all.length ? `over ${all.length} cijfer${all.length === 1 ? '' : 's'} · ${subjects.length} vak${subjects.length === 1 ? '' : 'ken'}` : 'nog geen cijfers gezien'}</span>
          ${trend}
          ${best && worst && best !== worst ? `<span class="sce-grades-extremes">hoogst: <b>${best.subject}</b> ${fmt(best.average)} · laagst: <b>${worst.subject}</b> ${fmt(worst.average)}</span>` : ''}
        </div>
      </div>

      <h3 class="sce-grades-title">${ICONS.chart}<span>Verloop</span></h3>
      ${lineChart(chartItems())}

      <h3 class="sce-grades-title"><span>Per vak</span></h3>
      <ul class="sce-subjects">${subjectRows(subjects)}</ul>

      <p class="sce-grades-foot">
        Berekend uit de cijfers die op deze pagina hebben gestaan. Open één keer
        <b>Vakcijfers</b> voor de officiële gemiddelden van SOMtoday.
      </p>`;
  }

  function currentViewNode() {
    const container = document.querySelector('sl-cijfers > .container');
    if (!container) return null;
    return (
      container.querySelector('sl-laatsteresultaten, sl-vakresultaten, sl-cijferoverzicht, sl-cijfer-overzicht') ||
      null
    );
  }

  /* SOMtoday's eigen views zetten hun eigen display (flex) op het component,
     waardoor [hidden] niets doet. Daarom verbergen we ze met een eigen
     attribuut en een regel in de CSS, zodat het altijd werkt. */
  function hideNative(yes) {
    const container = document.querySelector('sl-cijfers > .container');
    if (!container) return;
    [...container.children].forEach((node) => {
      if (node.classList && node.classList.contains(VIEW_FLAG)) return;
      if (['SL-SCROLLABLE-TITLE', 'HMY-SWITCH-GROUP', 'ROUTER-OUTLET'].includes(node.tagName)) return;
      if (node.classList && node.classList.contains('tabs')) return;
      if (yes) node.dataset.sceGradesHide = '1';
      else delete node.dataset.sceGradesHide;
    });
  }

  /* Onze weergave staat onderaan in SOMtoday's kolom. `scrollIntoView` zou
     dan naar de onderkant van het scherm springen — precies waar je niet wilt
     beginnen. We zetten alleen de bovenkant van de weergave in beeld, en pas
     als die echt buiten beeld valt. */
  function revealTop(node) {
    const rect = node.getBoundingClientRect();
    const vh = window.innerHeight || 0;
    if (rect.top >= 0 && rect.top < vh - 160) return;
    const y = Math.max(0, Math.round(window.scrollY + rect.top - 16));
    try {
      window.scrollTo({ top: y, behavior: 'auto' });
    } catch (e) {
      window.scrollTo(0, y);
    }
  }

  function open(force, kind) {
    const container = document.querySelector('sl-cijfers > .container');
    if (!container) return false;
    if (!view) {
      view = buildView();
    }
    if (view.parentElement !== container) container.appendChild(view);
    viewKind = kind || defaultKind();
    view.setAttribute('data-kind', viewKind);
    document.documentElement.dataset.sceGradesView = viewKind;
    if (viewKind === 'vakken') openSubjects = openSubjects || new Set();
    absorb();
    render(true);
    hideNative(true);
    active = true;
    view.hidden = false;
    document.documentElement.dataset.sceGradesTab = 'open';
    markTabs();
    if (force) revealTop(view);
    return true;
  }

  /* SOMtoday bouwt de cijferpagina zomaar opnieuw op: de kolom leegt, onze
     weergave verdwijnt mee en SOMtoday's eigen lijst staat er weer — terwijl
     het tabblad nog "Overzicht" heet. Dan lijkt het of je op het overzicht
     staat terwijl je de lijst met laatste cijfers ziet, en moet je opnieuw op
     het tabblad klikken. Dit zet hem terug: dezelfde weergave in de kolom,
     SOMtoday's eigen inhoud erachter, en ons tabblad weer actief. */
  function keep() {
    if (!active) return false;
    const container = document.querySelector('sl-cijfers > .container');
    if (!container) return false;
    let changed = false;
    if (!view) {
      view = buildView();
      changed = true;
    }
    if (view.parentElement !== container) {
      container.appendChild(view);
      changed = true;
    }
    if (view.hidden) {
      view.hidden = false;
      changed = true;
    }
    hideNative(true);
    markTabs();
    if (document.documentElement.dataset.sceGradesTab !== 'open') {
      document.documentElement.dataset.sceGradesTab = 'open';
      changed = true;
    }
    return changed;
  }

  function close() {
    if (!active) return false;
    active = false;
    hideNative(false);
    if (view) view.hidden = true;
    document.documentElement.dataset.sceGradesTab = 'dicht';
    delete document.documentElement.dataset.sceGradesView;
    markTabs();
    return true;
  }

  /* SOMtoday's tabblad "Vakgemiddelden" heet hier "Vakcijfers" — de tekst
     staat in het label én in de span eronder (desktop) of in de tab (telefoon) */
  function renameVakTabs() {
    let changed = false;
    document.querySelectorAll('sl-cijfers hmy-switch, sl-cijfers hmy-tab').forEach((tab) => {
      if (isOurTab(tab)) return;
      /* In de klassieke stand laten we SOMtoday's eigen tab met rust: daar is
         "Vakgemiddelden" precies wat je wilt zien. */
      if (uiMode !== 'nieuw') {
        if (tab.dataset && tab.dataset.sceVakcijfers === '1') {
          const label = norm(tab.getAttribute('label') || '');
          if (label === VAK_WORD) {
            tab.setAttribute('label', 'Vakgemiddelden');
            const span = tab.querySelector('span.label, span.tab-naam, span');
            if (span) span.textContent = 'Vakgemiddelden';
          }
          delete tab.dataset.sceVakcijfers;
          changed = true;
        }
        return;
      }
      const label = norm(tab.getAttribute('label') || '');
      const inner = tab.querySelector('span.label, span.tab-naam, span');
      const text = norm((inner && inner.textContent) || tab.textContent);
      if (!VAK_MATCH.test(label) && !VAK_MATCH.test(text)) return;
      tab.dataset.sceVakcijfers = '1';
      if (VAK_MATCH.test(label) && label !== VAK_WORD) tab.setAttribute('label', VAK_WORD);
      if (inner) {
        if (norm(inner.textContent) !== VAK_WORD) inner.textContent = VAK_WORD;
      } else if (norm(tab.textContent) !== VAK_WORD) tab.textContent = VAK_WORD;
      changed = true;
    });
    return changed;
  }

  /* De tekst op een tabblad, zoals je hem leest (label-attribuut of de span
     eronder). Nodig om te zien of SOMtoday zelf al een tab met onze naam
     heeft: dan nemen we die over in plaats van er een tweede naast te zetten. */
  function tabText(el) {
    if (!el) return '';
    const inner = el.querySelector('span.label, span.tab-naam, span');
    const label = norm(el.getAttribute('label') || '');
    const text = norm((inner && inner.textContent) || '');
    return (text || label || norm(el.textContent)).toLowerCase();
  }

  /* is dit (of zit dit in) SOMtoday's Vakgemiddelden-tab? */
  function isVakTab(node) {
    if (!node || !node.closest) return null;
    const tab = node.closest('hmy-switch, hmy-tab');
    if (!tab || isOurTab(tab)) return null;
    if (tab.dataset && tab.dataset.sceVakcijfers === '1') return tab;
    const label = norm(tab.getAttribute('label') || '');
    const inner = tab.querySelector('span.label, span.tab-naam, span');
    const text = norm((inner && inner.textContent) || tab.textContent);
    if (VAK_MATCH.test(label) || VAK_MATCH.test(text) || text === VAK_WORD) return tab;
    return null;
  }

  /* ---------------------------------------------------------------- */
  /* zo werken cijfers op jouw school                                  */
  /* ---------------------------------------------------------------- */

  /* De ladder, de letters en de kleuren stonden hier tot 5.4.8 achter een
     tandwiel in de tabbalk van de cijfers. Die horen bij de *instellingen*,
     niet tussen je cijfers — sinds 5.4.8 staan ze in het instellingenvenster
     (Instellingen → Cijfers → "Zo werken cijfers op jouw school"). Wat hier
     overblijft is het lezen en toepassen van die instellingen. */

  /* ---------------------------------------------------------------- */
  /* het tabblad                                                      */
  /* ---------------------------------------------------------------- */

  /* Instellingen → Cijfers → "Wanneer zie ik nieuwe cijfers?": uit = het
     uitklapblok verdwijnt en de cijfers schuiven omhoog. De kolom blijft
     daarbij de klassieke breedte (zie cijfers.css — 5.2.0 haalde de verbreding
     er weer uit). */
  function applyPublication() {
    const block = stateRef && typeof stateRef === 'object' ? stateRef.settings : null;
    const on = !block || block.cijferPublicatie !== false;
    document.documentElement.dataset.scePub = on ? '1' : '0';
    return on;
  }

  /* het publicatieblok en de kleuren: één plek waar ze allebei langskomen */
  function syncChrome() {
    applyPublication();
    applyBandColors();
    const prefs = (stateRef && stateRef.settings) || {};
    document.documentElement.dataset.sceGradeColors = prefs.cijferKleuren === false ? '0' : '1';
    document.documentElement.dataset.sceGradeReveal = prefs.cijferReveal === true ? '1' : '0';
  }

  function markTabs() {
    const ours = active && viewKind !== 'vakken';
    document.querySelectorAll(`#${TAB_ID}, #${TAB_ID_MOBILE}`).forEach((tab) => {
      tab.classList.toggle('active', ours);
      tab.setAttribute('aria-selected', String(ours));
    });
    if (active) {
      document
        .querySelectorAll('sl-cijfers hmy-switch, sl-cijfers hmy-tab')
        .forEach((tab) => {
          if (isOurTab(tab)) return;
          const keep = viewKind === 'vakken' && !!isVakTab(tab);
          tab.classList.toggle('active', keep);
          tab.setAttribute('aria-selected', String(keep));
        });
    }
  }

  /* de instelling kan ook later veranderen (ander tabblad van de instellingen):
     dan heet ons tabblad meteen anders */
  function syncTabWord() {
    const word = ownLabel();
    document.querySelectorAll(`#${TAB_ID}, #${TAB_ID_MOBILE}`).forEach((tab) => {
      if (tab.id === TAB_ID) tab.setAttribute('label', word);
      const span = tab.querySelector('span.label') || tab.querySelector('span.tab-naam') || tab.querySelector('span');
      if (span) span.textContent = word;
      else tab.textContent = word;
      tab.dataset.sceGradesMode = uiMode;
    });
  }

  function onOurTab(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    userClosed = false;
    open(true);
    /* het tabblad opent met dezelfde korte pop-up als de rest (0,35 s, en
       uit te zetten in Instellingen → Menu & weergave) */
    if (view) popIn(view);
  }

  /* de animatie van een tabblad (zie ook inject.css; hier zodat de cijfers
     ook zonder de andere stylesheet werkt) */
  function popIn(node) {
    const block = stateRef && typeof stateRef === 'object' ? stateRef.settings : null;
    if (!node || (block && block.animaties === false)) return;
    node.classList.remove('sce-anim-pop');
    void node.offsetWidth;
    node.classList.add('sce-anim-pop');
    window.setTimeout(() => node.classList.remove('sce-anim-pop'), 420);
  }

  /* Ons eigen tabblad krijgt altijd een eigen id; een tab van SOMtoday nemen
     we nooit over. Zijn tabbladen zijn van hem, ook als er eentje toevallig
     hetzelfde heet — daar landt de pagina op, en dat blijft zo. */

  function applyLocalOverridesToPage() {
    const rows = [...document.querySelectorAll('sl-cijfers sl-resultaat-item, sl-resultaat-item')];
    rows.forEach((row) => {
      const labelNode = row.querySelector('[aria-label]') || row;
      const item = parseGradeLabel(labelNode.getAttribute('aria-label') || row.getAttribute('aria-label') || '');
      if (!item) return;
      const valueNode = row.querySelector('.wegingcijfer .cijfer span, .cijfer span');
      if (!valueNode) return;
      const hasOverride = Object.prototype.hasOwnProperty.call(cache.overrides || {}, item.base);
      /* De eigen cijferlijst mag een cijfer overschrijven, maar SOMtoday's
         letter- en niveaulabels blijven altijd als label zichtbaar. */
      if (item.letter) {
        if (Object.prototype.hasOwnProperty.call(valueNode.dataset, 'sceOriginalGrade')) {
          valueNode.textContent = valueNode.dataset.sceOriginalGrade;
          delete valueNode.dataset.sceOriginalGrade;
        }
        return;
      }
      if (hasOverride && Number.isFinite(Number(cache.overrides[item.base]))) {
        if (!Object.prototype.hasOwnProperty.call(valueNode.dataset, 'sceOriginalGrade')) valueNode.dataset.sceOriginalGrade = valueNode.textContent.trim();
        const displayGrade = fmt(Number(cache.overrides[item.base]));
        if (valueNode.textContent.trim() !== displayGrade) valueNode.textContent = displayGrade;
        return;
      }
      if (Object.prototype.hasOwnProperty.call(valueNode.dataset, 'sceOriginalGrade')) {
        if (valueNode.textContent.trim() !== valueNode.dataset.sceOriginalGrade) valueNode.textContent = valueNode.dataset.sceOriginalGrade;
        delete valueNode.dataset.sceOriginalGrade;
      }
    });
  }

  function openGradeEditor() {
    absorb();
    applyLocalOverridesToPage();
    document.querySelector('.sce-grade-editor')?.remove();
    const entries = items().sort((a, b) => (b.sort || 0) - (a.sort || 0));
    const overlay = document.createElement('div');
    overlay.className = 'sce-grade-editor';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    const card = document.createElement('section');
    card.className = 'sce-grade-editor-card';
    const header = document.createElement('header');
    header.innerHTML = '<div><strong>Laatste cijfers</strong><p>Aanpassingen worden alleen lokaal in Som++ bewaard.</p></div>';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Sluiten');
    close.addEventListener('click', () => overlay.remove()); header.appendChild(close); card.appendChild(header);
    const list = document.createElement('div'); list.className = 'sce-grade-editor-list';
    if (!entries.length) {
      const empty = document.createElement('p'); empty.textContent = 'Er staan nog geen bewaarde cijfers. Open eerst Laatste cijfers of Cijferoverzicht.'; list.appendChild(empty);
    }
    entries.forEach((item) => {
      const row = document.createElement('label'); row.className = 'sce-grade-editor-row';
      const desc = document.createElement('span'); desc.className = 'sce-grade-editor-desc';
      const subject = document.createElement('b'); subject.textContent = item.subject;
      const title = document.createElement('small'); title.textContent = `${item.title} · ${item.date}`;
      desc.append(subject, title);
      const input = document.createElement('input'); input.type = 'text'; input.inputMode = 'decimal'; input.autocomplete = 'off'; input.spellcheck = false; input.value = String(item.grade).replace('.', ','); input.dataset.base = item.base;
      input.placeholder = '1,0–10,0';
      input.setAttribute('aria-label', `Lokaal cijfer voor ${item.subject}, ${item.title}. Gebruik een komma voor decimalen.`);
      row.append(desc, input); list.appendChild(row);
    });
    card.appendChild(list);

    /* Statuskeuzes staan naast de cijfereditor zodat de override, de opslag
       en het zichtbare cijferoverzicht via dezelfde module lopen. */
    const koersSection = document.createElement('section');
    koersSection.className = 'sce-grade-koers';
    const koersHeading = document.createElement('h3');
    koersHeading.textContent = 'Op-koersstatus per vak';
    koersSection.appendChild(koersHeading);
    const koersHint = document.createElement('p');
    koersHint.textContent = 'Kies Ja, Twijfel of Nee om SOMtoday te overschrijven. Je eigen keuze blijft werken als de algemene simulatie uitstaat. Kies SOMtoday om de eigen status weer te volgen.';
    koersSection.appendChild(koersHint);
    const koersList = document.createElement('div');
    koersList.className = 'sce-grade-koers-list';
    const subjects = [...new Set([...Object.keys(cache.subjects || {}), ...entries.map((item) => item.subject)])].sort((a, b) => a.localeCompare(b));
    if (!subjects.length) {
      const empty = document.createElement('p');
      empty.className = 'sce-grade-koers-empty';
      empty.textContent = 'Vakken verschijnen zodra Som++ ze op de cijferspagina heeft ingelezen.';
      koersList.appendChild(empty);
    }
    subjects.forEach((subjectName) => {
      const row = document.createElement('label');
      row.className = 'sce-grade-koers-row';
      row.dataset.subject = subjectName;
      const name = document.createElement('span');
      name.textContent = subjectName;
      const select = document.createElement('select');
      select.dataset.subject = subjectName;
      select.setAttribute('aria-label', `Op-koersstatus voor ${subjectName}`);
      [
        { value: '', label: 'SOMtoday volgen' },
        { value: 'ja', label: 'Ja' },
        { value: 'twijfel', label: 'Twijfel' },
        { value: 'nee', label: 'Nee' },
      ].forEach(({ value, label }) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      });
      const official = cache.subjects[subjectName];
      select.value = official && ['ja', 'twijfel', 'nee'].includes(official.koersOverride) ? official.koersOverride : '';
      select.addEventListener('change', () => {
        window.__SCE_CIJFERS__?.setKoersOverride(subjectName, select.value);
      });
      row.append(name, select);
      koersList.appendChild(row);
    });
    koersSection.appendChild(koersList);
    card.appendChild(koersSection);

    const feedback = document.createElement('p');
    feedback.className = 'sce-grade-editor-feedback';
    feedback.setAttribute('role', 'status');
    feedback.textContent = 'Cijfers van 1,0 tot 10,0. Gebruik een komma of punt voor decimalen.';
    card.appendChild(feedback);
    const actions = document.createElement('footer');
    const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = 'Reset aangepaste cijfers';
    reset.addEventListener('click', () => {
      cache.overrides = {};
      cache.updated = Date.now(); stateRef = { ...stateRef, grades: cache }; writeState(stateRef);
      applyLocalOverridesToPage();
      overlay.remove(); render(true); emitSettings();
    });
    const save = document.createElement('button'); save.type = 'button'; save.className = 'primary'; save.textContent = 'Opslaan';
    save.addEventListener('click', () => {
      const inputs = [...list.querySelectorAll('input[data-base]')];
      let firstInvalid = null;
      inputs.forEach((input) => {
        const raw = input.value.trim();
        const value = Number(raw.replace(',', '.'));
        const invalid = raw !== '' && (!Number.isFinite(value) || value < 1 || value > 10);
        input.setAttribute('aria-invalid', String(invalid));
        if (invalid && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) {
        feedback.textContent = 'Controleer het gemarkeerde cijfer: vul een waarde van 1,0 tot 10,0 in.';
        feedback.dataset.kind = 'error';
        firstInvalid.focus();
        return;
      }
      const overrides = { ...(cache.overrides || {}) };
      inputs.forEach((input) => {
        const raw = input.value.trim();
        if (raw !== '') overrides[input.dataset.base] = Math.round(Number(raw.replace(',', '.')) * 10) / 10;
      });
      cache.overrides = overrides; cache.updated = Date.now();
      stateRef = { ...stateRef, grades: cache }; writeState(stateRef);
      applyLocalOverridesToPage();
      overlay.remove(); render(true); emitSettings();
    });
    actions.append(reset, save); card.appendChild(actions); overlay.appendChild(card);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay); close.focus();
  }

  function mountDesktopTab() {
    const group = document.querySelector('sl-cijfers hmy-switch-group');
    if (!group || group.querySelector(`#${TAB_ID}`)) return false;
    const source = [...group.querySelectorAll('hmy-switch')].find((s) => /cijferoverzicht/i.test(s.getAttribute('label') || '')) ||
      group.querySelector('hmy-switch:last-of-type');
    if (!source) return false;
    const tab = source.cloneNode(true);
    tab.id = TAB_ID;
    tab.classList.remove('active');
    tab.setAttribute('aria-selected', 'false');
    tab.setAttribute('label', ownLabel());
    tab.removeAttribute('data-gtm');
    tab.dataset.gtm = 'cijfers-gemiddelde-tab';
    tab.setAttribute('tabindex', '103');
    const span = tab.querySelector('span.label') || tab.querySelector('span');
    if (span) span.textContent = ownLabel();
    else tab.textContent = ownLabel();
    tab.addEventListener('click', onOurTab);
    source.insertAdjacentElement('afterend', tab);
    document.documentElement.dataset.sceGradesSwitch = '1';
    return true;
  }

  function mountMobileTab() {
    const tabs = document.querySelector('sl-cijfers .tabs');
    if (!tabs || tabs.querySelector(`#${TAB_ID_MOBILE}`)) return false;
    const switches = [...tabs.querySelectorAll('hmy-tab')];
    const source = switches[switches.length - 1];
    if (!source) return false;
    const tab = source.cloneNode(true);
    tab.id = TAB_ID_MOBILE;
    tab.classList.remove('active');
    tab.setAttribute('aria-selected', 'false');
    tab.removeAttribute('data-gtm');
    const span = tab.querySelector('span.tab-naam') || tab.querySelector('span');
    if (span) {
      span.textContent = ownLabel();
      span.setAttribute('aria-label', ownLabel());
    } else tab.textContent = ownLabel();
    tab.addEventListener('click', onOurTab);
    // vóór het streepje (.filler), dus direct na Cijferoverzicht
    const filler = tabs.querySelector('.filler');
    if (filler) tabs.insertBefore(tab, filler);
    else source.insertAdjacentElement('afterend', tab);
    return true;
  }

  /* klikt de leerling op een echt SOMtoday-tabblad, dan gaat onze view dicht */
  function onDocClick(ev) {
    /* Een synthetische tweede klik laat SOMtoday zijn volledige Vakcijfers-tab
       zelf laden; pas daarna lezen we alle vakken en tonen we onze vormgeving. */
    if (harvestingVakTab) return;
    /* een wazig cijfer: eerst onthullen, en de klik niet doorgeven aan de
       kaart eronder (die opent het vak) */
    const wazig = ev.target && ev.target.closest && ev.target.closest('.sce-dash-grade.sce-grade--new');
    if (wazig && revealCard(wazig)) {
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    /* Eerst SOMtoday zijn volledige Vakcijfers-tab laten opbouwen. De native
       pagina bevat vaak vakken die niet in de korte lijst met recente cijfers
       staan. We lezen die DOM lokaal in en zetten daarna onze overzichtelijke
       lijst terug; zo blijft ook bijvoorbeeld Engels in Vakcijfers en Gemiddelde. */
    const vak = uiMode === 'nieuw' && ev.target && ev.target.closest && isVakTab(ev.target);
    if (vak) {
      const tab = ev.target.closest('hmy-switch, hmy-tab');
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      close();
      window.setTimeout(() => {
        if (!tab || !tab.isConnected) {
          absorb();
          open(true, 'vakken');
          return;
        }
        harvestingVakTab = true;
        try {
          tab.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        } catch (e) { /* fallback: de eerder gelezen cache blijft bruikbaar */ }
        harvestingVakTab = false;
        let tries = 0;
        const harvest = () => {
          absorb();
          tries += 1;
          /* Angular kan de officiële lijst een paar honderd milliseconden later
             tekenen; blijf kort lezen maar houd de UI responsief. */
          if (tries < 9 && document.querySelector('sl-cijfers') && tab.isConnected) {
            window.setTimeout(harvest, 100);
            return;
          }
          open(true, 'vakken');
        };
        window.setTimeout(harvest, 120);
      }, 0);
      return;
    }
    if (!active) return;
    /* "Alle cijfers" in het overzicht: terug naar SOMtoday's eigen lijst */
    const back = ev.target.closest && ev.target.closest('[data-act="native"]');
    if (back) {
      ev.preventDefault();
      userClosed = true;
      close();
      const first = document.querySelector('sl-cijfers hmy-switch-group hmy-switch, sl-cijfers .tabs hmy-tab');
      if (first) first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    const tab = ev.target.closest && ev.target.closest('hmy-switch, hmy-tab');
    if (!tab || isOurTab(tab)) return;
    userClosed = true;
    close();
  }

  /* ---------------------------------------------------------------- */
  /* start                                                            */
  /* ---------------------------------------------------------------- */

  let started = false;
  let pageNode = null;
  let bound = false;
  let harvestingVakTab = false;
  let absorbTimer = 0;
  /* heeft de leerling zelf ons tabblad losgelaten (bijv. op "Alle cijfers")? 
     Dan openen we het niet vanzelf weer. */
  let userClosed = false;

  /* de lijst met cijfers van de pagina aflezen en het tabblad neerzetten */
  /* Sta bovenaan als de pagina opent. De browser zet zijn oude scrolpositie
     soms pas ná 'load' terug (en dan sta je onderaan), dus blijven we het
     eerste seconde een paar keer bovenaan staan. Raak je intussen zelf iets
     aan, dan laten we de pagina met rust. */
  let userHere = false;
  function topGuard() {
    const stop = () => {
      userHere = true;
    };
    ['wheel', 'touchstart', 'keydown', 'mousedown', 'pointerdown'].forEach((name) => {
      window.addEventListener(name, stop, { passive: true, once: true });
    });
    const top = () => {
      if (userHere) return;
      try {
        window.scrollTo(0, 0);
      } catch (e) {
        /* noop */
      }
      try {
        const se = document.scrollingElement;
        if (se) se.scrollTop = 0;
      } catch (e) {
        /* noop */
      }
    };
    top();
    [60, 180, 380, 700, 1100].forEach((ms) => window.setTimeout(top, ms));
    window.addEventListener('load', () => {
      top();
      [80, 300, 800].forEach((ms) => window.setTimeout(top, ms));
    });
    window.addEventListener('pageshow', () => {
      top();
      window.setTimeout(top, 80);
    });
  }

  function start() {
    const root = document.querySelector('sl-cijfers');
    if (!root) return;
    if (started && pageNode === root) return;
    started = true;
    pageNode = root;
    userClosed = false;
    topGuard();
    bind();

    readState().then((raw) => {
      stateRef = raw && typeof raw === 'object' ? raw : {};
      cache = normalizeCache(stateRef.grades);
      uiMode = modeOf(stateRef);
      scale = readScale(stateRef);
      applyBandColors();
      document.documentElement.dataset.sceGradesMode = uiMode;
      document.documentElement.dataset.sceGradeScale = `${scale.bands.voldoende}/${scale.bands.goed}/${scale.koersCijfer}`;
      absorb();
      applyLocalOverridesToPage();
      syncChrome();
      renameVakTabs();
      mountDesktopTab();
      mountMobileTab();
      syncTabWord();
      document.documentElement.dataset.sceGradesCache = String(Object.keys(cache.items).length);
      /* De pagina opent altijd op SOMtoday's eigen eerste tab — in deze versie
         "Laatste cijfers". Ons overzicht staat als tabblad in de balk en komt
         pas in beeld als je er zelf op klikt. */
      if (active) render();
      markReveal();
    });

    document.documentElement.dataset.sceGrades = 'ready';
    // de tabbalk kan er later pas zijn (een verse pagina, een her-render):
    // meteen nog eens kijken en het zo nodig nog een paar keer proberen
    mountDesktopTab();
    mountMobileTab();
    syncChrome();
    [80, 260, 700, 1500].forEach((ms) =>
      window.setTimeout(() => {
        renameVakTabs();
        mountDesktopTab();
        mountMobileTab();
        syncChrome();
      }, ms)
    );
  }

  /* alles wat maar één keer nodig is: de klik buiten ons tabblad, de
     mutation-watcher en de opslag van een ander tabblad */
  function bind() {
    if (bound) return;
    bound = true;

    document.addEventListener('click', onDocClick, true);
    /* Cijfers/Vakcijfers gebruikt op sommige SOMtoday-accounts een virtuele
       lijst: er staan dan maar ongeveer tien rijen tegelijk in de DOM. Lees de
       rijen opnieuw na iedere scroll, vóór de vorige reeks uit het DOM verdwijnt. */
    document.addEventListener('scroll', () => {
      window.clearTimeout(absorbTimer);
      absorbTimer = window.setTimeout(() => {
        if (!document.querySelector('sl-cijfers')) return;
        const added = absorb();
        if (added) {
          applyLocalOverridesToPage();
          if (active) render(true);
        }
      }, 90);
    }, true);

    /* de instelling kan in het instellingenvenster omgezet worden, of in een
       ander tabblad — dan volgen we meteen, zonder herladen */
    const reread = () => {
      readState().then((raw) => {
        stateRef = raw && typeof raw === 'object' ? raw : {};
        scale = readScale(stateRef);
        applyBandColors();
        document.documentElement.dataset.sceGradeScale = `${scale.bands.voldoende}/${scale.bands.goed}/${scale.koersCijfer}`;
        applyPublication();
        const prefs = (stateRef && stateRef.settings) || {};
        document.documentElement.dataset.sceGradeColors = prefs.cijferKleuren === false ? '0' : '1';
        document.documentElement.dataset.sceGradeReveal = prefs.cijferReveal === true ? '1' : '0';
        const mode = modeOf(stateRef);
        if (mode === uiMode) {
          if (active) render(true);
          return;
        }
        uiMode = mode;
        document.documentElement.dataset.sceGradesMode = uiMode;
        /* de tab van SOMtoday zelf heet in de nieuwe stand Vakcijfers en in de
           klassieke stand gewoon weer Vakgemiddelden */
        renameVakTabs();
        syncTabWord();
        if (uiMode === 'origineel' && active) close();
        if (active) render();
      });
    };
    document.addEventListener('sce:settings', reread);
    window.addEventListener('resize', () => {
    });
    window.addEventListener('storage', (ev) => {
      if (!ev.key || ev.key === STORE_KEY) reread();
    });

    /* Ons eigen werk mag geen nieuwe ronde uitlokken: anders rendert de view
       zichzelf in een lus. */
    const isOurs = (node) => {
      const el = node && (node.nodeType === 1 ? node : node.parentElement);
      return !!(el && el.closest && (el.closest('[data-sce-grades]') || isOurTab(el)));
    };

    const mo = new MutationObserver((mutations) => {
      if (mutations.every((m) => isOurs(m.target))) return;
      renameVakTabs();
      mountDesktopTab();
      mountMobileTab();
      syncChrome();
      absorb();
      applyLocalOverridesToPage();
      if (active) {
        /* staat onze weergave er nog? zo niet, dan zetten we hem terug */
        keep();
        render();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    if (storageKind === 'chrome' && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes[STORE_KEY]) return;
        stateRef = changes[STORE_KEY].newValue || {};
        const next = normalizeCache(stateRef.grades);
        // alleen overnemen wat een ander tabblad erbij heeft gezet
        Object.assign(cache.items, next.items);
        Object.assign(cache.subjects, next.subjects);
        Object.assign(cache.icons, next.icons);
        cache.overrides = next.overrides || {};
        applyLocalOverridesToPage();
        if (active) render(true);
      });
    }
  }

  /* ---------------------------------------------------------------- */
  /* de pagina kan komen en gaan (SOMtoday wisselt van pagina zonder    */
  /* herladen): elke keer dat de cijferpagina er is, zorgen we dat het  */
  /* tabblad er staat — ook als de leerling pas later binnenkomt.       */
  /* ---------------------------------------------------------------- */

  function ensure() {
    const root = document.querySelector('sl-cijfers');
    if (!root) {
      if (started) {
        // de pagina is weg (via het menu naar iets anders): laat alles los,
        // zodat we bij een volgende keer weer netjes aankoppelen
        active = false;
        view = null;
        started = false;
        pageNode = null;
        uiMode = modeOf(stateRef);
        delete document.documentElement.dataset.sceGrades;
        delete document.documentElement.dataset.sceGradesSwitch;
        delete document.documentElement.dataset.sceGradesTab;
      }
      return false;
    }
    start();
    renameVakTabs();
    mountDesktopTab();
    mountMobileTab();
    syncChrome();
    const mode = modeOf(stateRef);
    if (mode !== uiMode) {
      uiMode = mode;
      document.documentElement.dataset.sceGradesMode = uiMode;
      syncTabWord();
      if (active) render();
    }
    if (active) {
      keep();
      render();
    }
    return true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensure, { once: true });
  } else {
    ensure();
  }

  /* geen losse retry meer: dit is dezelfde controle, maar hij blijft lopen
     zolang de pagina bestaat — en pakt ook een pagina die later opduikt */
  const routeWatch = window.setInterval(ensure, 700);
  window.addEventListener('popstate', ensure);
  window.addEventListener('hashchange', ensure);

  /* ---------------------------------------------------------------- */
  /* haakjes voor de tests en de startpagina                          */
  /* ---------------------------------------------------------------- */

  window.__SCE_CIJFERS__ = {
    version: VERSION,
    open,
    close,
    /* welke weergave staat er aan (Instellingen → Cijfers)? */
    mode: () => uiMode,
    edit: openGradeEditor,
    /* voldoende / onvoldoende, voor de tests en het rondje */
    split: () => {
      const s = splitGrades(items());
      return { voldoende: s.ok.length, onvoldoende: s.bad.length, totaal: s.total, procent: s.pct };
    },
    isOpen: () => active,
    /* welke weergave staat er open: 'average', 'overview' of 'vakken' */
    kind: () => viewKind,
    /* Vakcijfers: alle vakken met hun gemiddelde en al hun cijfers */
    vakken: () => subjectList().map((v) => ({ ...v, grades: v.grades.map((g) => ({ ...g })) })),
    openVakken: () => open(true, 'vakken'),
    toggleVak: (subject) => {
      if (!view) return false;
      const row = [...view.querySelectorAll('.sce-vak')].find((n) => n.dataset.subject === subject);
      if (!row) return false;
      const button = row.querySelector('.sce-vak-row');
      if (button) button.click();
      return true;
    },
    openSubjects: () => [...openSubjects],
    /* heet SOMtoday's tabblad nu "Vakcijfers"? */
    vakTab: () => {
      const tab = [...document.querySelectorAll('sl-cijfers hmy-switch, sl-cijfers hmy-tab')].find(
        (t) => !isOurTab(t) && isVakTab(t)
      );
      return tab ? (tab.getAttribute('label') || tab.textContent).trim() : '';
    },
    tab: () => TAB_IDS.some((id) => !!document.getElementById(id)),
    /* waar de pagina op landt: de tekst van SOMtoday's actieve tab (leeg als
       wijzelf open staan) */
    activeTab: () => {
      const tab = [...document.querySelectorAll('sl-cijfers hmy-switch, sl-cijfers hmy-tab')].find(
        (t) => !isOurTab(t) && (t.classList.contains('active') || t.getAttribute('aria-selected') === 'true')
      );
      return tab ? (tab.getAttribute('label') || tab.textContent).trim() : '';
    },
    tabs: () => [...document.querySelectorAll(`#${TAB_ID}, #${TAB_ID_MOBILE}`)].map((t) => t.textContent.trim()),
    items: () => items().map((i) => ({ ...i })),
    subjects: () => subjectsOf(),
    editGrades: openGradeEditor,
    setKoersOverride: (subject, value) => {
      if (!subject || !['ja', 'twijfel', 'nee', ''].includes(value)) return false;
      const current = { ...(cache.subjects[subject] || { value: null, source: 'eigen', koers: null }) };
      if (value) current.koersOverride = value; else delete current.koersOverride;
      cache.subjects[subject] = current;
      cache.updated = Date.now();
      stateRef = { ...stateRef, grades: cache };
      writeState(stateRef);
      if (active) render(true);
      emitSettings();
      return true;
    },
    knownSubjects: () => [...new Set([...Object.keys(cache.subjects || {}), ...items().map((i) => i.subject)])].sort((a,b) => a.localeCompare(b)),
    average: () => overall(),
    fmt,
    parseSubjectLabel,
    /* het menuutje "zo werken cijfers op jouw school" (voor de tests) */
    /* de schaal (voor de tests, de startpagina en het tandwielmenu) */
    rules: () => rules(),
    scale: () => JSON.parse(JSON.stringify(scale)),
    setScale: (patch) => {
      saveScale(JSON.parse(JSON.stringify(patch || {})));
      return JSON.parse(JSON.stringify(scale));
    },
    setRule: (key, value) => {
      if (key === 'pass' || key === 'lang') saveScale({ bands: { voldoende: value } });
      else if (key === 'excellent') saveScale({ bands: { goed: value } });
      else if (key === 'koers') saveScale({ koers: !!value });
      return rules();
    },
    bandOf: (n) => bandOf(n).id,
    bandName: (n) => bandName(n),
    letterValue,
    letterGood,
    parseGradeLabel,
    koersOf,
    isPassItem,
    /* de instellingen staan sinds 5.4.8 in het instellingenvenster; deze
       sleutel zegt alleen nog of het oude tandwiel weg is */
    gear: () => !!document.getElementById('sce-cijfers-regels'),
    colors: () => ({ ...(scale.colors || DEFAULT_COLORS) }),
    bandColors: () => BAND_COLORS,
    publication: () => document.documentElement.dataset.scePub !== '0',
    passFor,
    toneOf,
    /**
     * Voor de startpagina: lees de opgeslagen cijfers zonder de cijferpagina te
     * hoeven openen.
     */
    fromStorage: () =>
      readState().then((raw) => {
        const c = normalizeCache(raw && raw.grades);
        const list = Object.values(c.items)
          .filter((i) => i && typeof i.grade === 'number')
          .map((i) => {
            const item = i.base ? i : { ...i, base: baseKey(i) };
            const override = c.overrides && c.overrides[item.base];
            return Number.isFinite(Number(override)) ? { ...item, grade: Number(override), letter: '' } : item;
          });
        const groups = new Map();
        list.forEach((i) => {
          if (!groups.has(i.subject)) groups.set(i.subject, []);
          groups.get(i.subject).push(i);
        });
        const subjects = [];
        groups.forEach((g, subject) => {
          const official = c.subjects[subject];
          const hasLocalOverride = g.some((item) => c.overrides && Object.prototype.hasOwnProperty.call(c.overrides, item.base || baseKey(item)));
          subjects.push({
            subject,
            average: !hasLocalOverride && official && official.source === 'site' ? official.value : averageOf(g),
            count: g.length,
          });
        });
        return {
          average: averageOf(list),
          count: list.length,
          subjects: subjects.sort((a, b) => (b.average || 0) - (a.average || 0)),
          items: chartItems(list),
          fmt,
        };
      }),
  };
})();
