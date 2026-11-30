/* =====================================================================
   SOMtoday — Studiewijzer: de nieuwe weergave (bèta)

   Een andere indeling van de studiewijzerpagina: links je huiswerk als
   kaartjes met een **afscheurstrookje** (het vak), rechts een
   **weekplanner** met de dagen en de lesuren. Je trekt een strookje van
   het kaartje en legt het op een vak in de planner — daarmee staat het
   huiswerk ingepland. Wat je afvinkt, zakt naar linksonder: klein, met
   een vinkje. Onderaan wissel je van week, met de teller 4/10 ernaast.

   Alles wat de extensie aan de gewone studiewijzer toevoegde, doet hier
   mee: de **vier statuskleuren** (via hetzelfde menu), **toetsen rood**,
   de **tellers**, het **detailpaneel** met studieplanning en notities en
   de **Modus**-knop. De knoppen *Inleveropdrachten* en *Studiemateriaal*
   van SOMtoday zelf blijven gewoon staan.

   De gegevens komen uit de echte pagina: `studiewijzer.js` leest elke
   `sl-studiewijzer-item` (via `window.__SCE_SW__`) en bewaart statussen
   en studiemomenten in `sceState`. Daarom zie je dezelfde planning ook
   terug in het rooster en in SOMtoday's eigen lijst — en andersom.

   Staat de nieuwe weergave uit (Instellingen → Studiewijzer → Weergave),
   dan blijft de pagina exact zoals SOMtoday hem maakt.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_SWUI__) return;
  window.__SCE_SWUI__ = { pending: true };

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';

  const ICONS = {
    check:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.7 21.3 2.3 13.9a1.2 1.2 0 0 1 0-1.7l2-2a1.2 1.2 0 0 1 1.7 0l3.7 3.7 8.3-8.3a1.2 1.2 0 0 1 1.7 0l2 2a1.2 1.2 0 0 1 0 1.7l-10 10a1.2 1.2 0 0 1-1.7 0"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m8.6 16.6 1.4 1.4 6-6-6-6-1.4 1.4L13.2 12z"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>',
    tear:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h10v2H3V6zm0 5h8v2H3v-2zm0 5h10v2H3v-2zM17 4l4 4-4 4v-3h-3V7h3V4z"/></svg>',
    /* drie korte regels: de kleine weergave */
    rows: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5h18v2.4H3zM3 10.8h18v2.4H3zM3 16.6h13v2.4H3z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 2a2 2 0 0 0-2 2c0 .7.3 1.3.8 1.7L8.5 9.9 5.6 9a1 1 0 0 0-1.2 1.5l3.4 3.4-4 4a1 1 0 0 0 1.4 1.4l4-4 3.4 3.4c.4.4 1 .5 1.5.2a1 1 0 0 0 .5-1.4l-.9-2.9 4.2-4.3c.4.5 1 .8 1.7.8a2 2 0 1 0-1.4-3.4z"/></svg>',
    dot: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="6"/></svg>',
    inbox:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 11h-4a3 3 0 0 1-6 0H5V5h14v9z"/></svg>',
    book:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 2a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h13a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H6zm0 2h12v14H6a1 1 0 0 0-1 1v.5A1.5 1.5 0 0 1 3.5 18V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M8 6h8v2H8V6zm0 4h6v2H8v-2z"/></svg>',
    /* het huisje dat SOMtoday zelf bij huiswerk zet */
    house:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3 2.6 11.3a1 1 0 0 0 .7 1.7H5v7.5a.5.5 0 0 0 .5.5h4.2v-5.3h4.6V21h4.2a.5.5 0 0 0 .5-.5V13h1.7a1 1 0 0 0 .7-1.7z"/></svg>',
    /* een schrift met een vlaggetje: een toets */
    test:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 2h11l4 4v16H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1 4v2h6V6zm0 4v2h9v-2zm0 4v2h5v-2z"/></svg>',
    /* dezelfde drie balken als SOMtoday's eigen filter-icoon */
    filter:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect width="24" height="5" y="1" rx="1"/><rect width="18" height="5" x="3" y="10" rx="1"/><rect width="12" height="5" x="6" y="19" rx="1"/></svg>',
  };

  const DAYS = [
    ['ma', 'Maandag', 'Ma'],
    ['di', 'Dinsdag', 'Di'],
    ['wo', 'Woensdag', 'Wo'],
    ['do', 'Donderdag', 'Do'],
    ['vr', 'Vrijdag', 'Vr'],
  ];

  /* dezelfde lesuren als het rooster (1e t/m 9e) */
  /* de negen lesuren van het rooster … */
  const LESSON_TIMES = [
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

  /* … en de avond erachter: je kunt tot 22:00 inplannen */
  const EVENING_TIMES = [
    [17 * 60, 18 * 60],
    [18 * 60, 19 * 60],
    [19 * 60, 20 * 60],
    [20 * 60, 21 * 60],
    [21 * 60, 22 * 60],
  ];

  const SLOT_TIMES = [...LESSON_TIMES, ...EVENING_TIMES];
  const isEvening = (slot) => slot > LESSON_TIMES.length;

  const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const MONTHS_LONG = [
    'januari', 'februari', 'maart', 'april', 'mei', 'juni',
    'juli', 'augustus', 'september', 'oktober', 'november', 'december',
  ];

  const STATUS_LABEL = {
    rood: 'Nog niet begonnen',
    oranje: 'Mee bezig',
    geel: 'Bijna klaar',
    groen: 'Klaar',
  };

  const TEST_WORDS = /(toets|proefwerk|repetitie|examen|mondeling|practicum)/i;

  /* wat voor dagtaak is dit? SOMtoday zet toetsen en inleveropdrachten bij de
     dag waarop ze gelden; die laten we hier ook zien */
  function daytaskKind(task) {
    const type = `${task.typeLabel || ''} ${task.type || ''}`.toLowerCase();
    if (/inlever/.test(type)) return { id: 'inlever', label: 'Inleveren' };
    if (task.isTest) return { id: 'toets', label: 'Toets' };
    return { id: 'huiswerk', label: 'Huiswerk' };
  }

  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const el = (tag, cls, html) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  };
  const fmtTime = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
  const esc = (str) =>
    String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  /* ---------------------------------------------------------------- */
  /* opslag (alleen lezen; schrijven doet studiewijzer.js)             */
  /* ---------------------------------------------------------------- */

  const hasChromeStorage = () => {
    try {
      return !!(window.chrome && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };
  const storageKind = hasChromeStorage() ? 'chrome' : 'local';

  function readRaw() {
    if (storageKind === 'chrome') {
      return new Promise((resolve) => {
        try {
          chrome.storage.local.get([STORE_KEY], (res) => resolve((res && res[STORE_KEY]) || null));
        } catch (e) {
          resolve(null);
        }
      });
    }
    try {
      return Promise.resolve(JSON.parse(localStorage.getItem(STORE_KEY) || 'null'));
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  /* één instelling bewaren: de rest van het blok blijft staan */
  function savePatch(patch) {
    const merge = (raw) => {
      const next = raw && typeof raw === 'object' ? raw : {};
      next.settings = { ...(next.settings || {}), ...((patch && patch.settings) || {}) };
      return next;
    };
    if (storageKind === 'chrome') {
      return new Promise((resolve) => {
        try {
          chrome.storage.local.get([STORE_KEY], (res) => {
            const next = merge(res && res[STORE_KEY]);
            chrome.storage.local.set({ [STORE_KEY]: next }, () => resolve(next));
          });
        } catch (e) {
          resolve(null);
        }
      });
    }
    try {
      const next = merge(JSON.parse(localStorage.getItem(STORE_KEY) || 'null'));
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
      return Promise.resolve(next);
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  let settings = {};

  function loadSettings() {
    return readRaw().then((raw) => {
      settings = (raw && raw.settings) || {};
      loadFilter();
      return settings;
    });
  }

  /* Twee smaken van de nieuwe weergave:
       'strips' — de bèta zoals hij was: kaartjes met een afscheurstrookje;
       'cards2' — "Nieuw 2": geen strookjes, taken op halve breedte (twee
                  naast elkaar) en de hele kaart is het handvat om te slepen.
     Ze delen alles behalve de takenlijst. */
  /* `nieuw` was the pre-6.0 persisted value for the Planner (strip layout).
     Keep accepting it so existing installations and fixtures migrate cleanly;
     the settings panel only offers the current `nieuw2` value. */
  const layout = () => (settings.swUi === 'nieuw2' ? 'cards2' : 'strips');
  const mode = () => (settings.swUi === 'nieuw2' || settings.swUi === 'nieuw' ? 'nieuw' : 'origineel');

  /* dezelfde schakelaars als in de gewone lijst */
  const flags = () => ({
    colors: settings.swColors !== false,
    tests: settings.swTests !== false,
    counters: settings.swCounters !== false,
    /* kleine weergave (Instellingen → Studiewijzer) is dezelfde keuze, maar
       dan voor de hele lijst: geen beschrijving onder de taak */
    descriptions: settings.swDescriptions !== false && settings.swCompact !== true,
    compact: settings.swCompact === true,
    icons: settings.swIcons !== false,
  });

  /* ---------------------------------------------------------------- */
  /* weken                                                             */
  /* ---------------------------------------------------------------- */

  const isoWeekKey = (date) => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}~${week}`;
  };

  const sortKey = (key) => {
    const [y, w] = String(key || '').split('~').map(Number);
    return (y || 0) * 100 + (w || 0);
  };

  const weekNumber = (key) => String(key || '').split('~')[1] || '';

  /* de maandag van ISO-week `week` in jaar `year` */
  function mondayOf(year, week) {
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const day = jan4.getUTCDay() || 7;
    const monday = new Date(jan4);
    monday.setUTCDate(jan4.getUTCDate() - day + 1 + (week - 1) * 7);
    return monday;
  }

  /* de vijf schooldagen van een week, met datum */
  function daysOf(key) {
    const [y, w] = String(key || '').split('~').map(Number);
    const today = new Date().toISOString().slice(0, 10);
    if (!y || !w) {
      return DAYS.map(([id, name, short]) => ({ id, name, short, date: null, today: false }));
    }
    const monday = mondayOf(y, w);
    return DAYS.map(([id, name, short], i) => {
      const date = new Date(monday);
      date.setUTCDate(monday.getUTCDate() + i);
      const iso = date.toISOString().slice(0, 10);
      return {
        id,
        name,
        short,
        date,
        iso,
        today: iso === today,
        label: `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`,
        long: `${name} ${date.getUTCDate()} ${MONTHS_LONG[date.getUTCMonth()]}`,
      };
    });
  }

  /* ---------------------------------------------------------------- */
  /* taken                                                             */
  /* ---------------------------------------------------------------- */

  const hook = () => (window.__SCE_SW__ && typeof window.__SCE_SW__.items === 'function' ? window.__SCE_SW__ : null);

  const weekKeyOf = (rec) => {
    const key = String(rec.id).split('|')[0] || '';
    return /^\d{4}~\d{1,2}$/.test(key) ? key : '';
  };

  const dayIdOf = (rec) => {
    const raw = norm(rec.day || '');
    const hit = DAYS.find(([, name]) => new RegExp(`^${name}`, 'i').test(raw));
    return hit ? hit[0] : '';
  };

  function allTasks() {
    const api = hook();
    if (!api) return [];
    let state = {};
    try {
      state = api.getState() || {};
    } catch (e) {
      state = {};
    }
    const statuses = state.statuses || {};
    const deadlines = state.deadlines || {};
    const study = state.study || {};

    /* Native SOMtoday taken via DOM */
    const nativeTasks = api.items().map((rec) => {
      const status = statuses[rec.id] || '';
      const moments = (study[rec.id] && Array.isArray(study[rec.id].moments) ? study[rec.id].moments : [])
        .filter((m) => m && m.day);
      const typeLabel = rec.typeLabel || '';
      return {
        ...rec,
        deadline: deadlines[rec.id] || rec.deadline || '',
        status,
        moments,
        weekKey: weekKeyOf(rec),
        dayId: dayIdOf(rec),
        isTest: TEST_WORDS.test(`${typeLabel} ${rec.type || ''}`) || /toets/i.test(rec.type || ''),
        done: !!rec.done || status === 'groen',
      };
    });

    /* Eigen taken staan apart van de cache met native DOM-taken. Neem ook
       eventuele oude task-adder records mee tijdens de overgang. */
    const customById = new Map();
    (Array.isArray(state.customTasks) ? state.customTasks : []).forEach((task) => {
      if (task && task.id) customById.set(task.id, task);
    });
    (state.tasks && Array.isArray(state.tasks.items) ? state.tasks.items : [])
      .filter((task) => task && (task.custom === true || String(task.id || '').startsWith('sce-task-')))
      .forEach((task) => {
        if (!customById.has(task.id)) customById.set(task.id, task);
      });
    const addedTasks = [...customById.values()];
    const addedMapped = addedTasks.map((task) => {
      const status = statuses[task.id] || task.status || '';
      const savedMoments = study[task.id] && Array.isArray(study[task.id].moments) ? study[task.id].moments : task.moments;
      const moments = Array.isArray(savedMoments) ? savedMoments.filter((m) => m && m.day) : [];
      const typeLabel = task.typeLabel || '';
      return {
        ...task,
        /* Legacy-taakbeschrijvingen stonden als `overview`; behandel ze bij
           het tonen als gewone beschrijving, niet als persoonlijke notitie.
           De notitie zelf blijft per taak in state.overview opgeslagen. */
        text: task.text || task.description || task.title || task.overview || '',
        overview: state.overview && state.overview[task.id] || '',
        status,
        moments,
        weekKey: task.weekKey || weekKeyOf(task),
        dayId: task.dayId || dayIdOf(task),
        isTest: TEST_WORDS.test(`${typeLabel} ${task.type || ''}`) || /toets/i.test(task.type || ''),
        done: !!task.done || status === 'groen',
      };
    });

    const nativeIds = new Set(nativeTasks.map((t) => t.id));
    return [...nativeTasks, ...addedMapped.filter((t) => !nativeIds.has(t.id))];
  }

  /* de weken waarin iets te doen is (plus de week van vandaag) */
  function weekPool(tasks) {
    const keys = new Set(tasks.map((t) => t.weekKey).filter(Boolean));
    keys.add(isoWeekKey(new Date()));
    return [...keys].sort((a, b) => sortKey(a) - sortKey(b));
  }

  /* De week waarin we beginnen: de week van vandaag als daar taken in staan,
     anders de eerstvolgende week met taken. (SOMtoday's eigen `weekNow()`
     kijkt naar wat er in beeld staat; die vertrouwen we alleen als er niets
     beters is.) */
  function defaultWeek(tasks) {
    const keys = weekPool(tasks);
    const iso = isoWeekKey(new Date());
    const api = hook();
    const guess = api ? api.weekNow() : iso;
    if (keys.includes(iso)) return iso;
    if (guess && keys.includes(guess)) return guess;
    const withTasks = keys.filter((key) => tasks.some((t) => t.weekKey === key));
    return withTasks[0] || keys[0] || iso;
  }

  /* ---------------------------------------------------------------- */
  /* state van de weergave                                             */
  /* ---------------------------------------------------------------- */

  let root = null; // sl-studiewijzer
  let section = null; // onze eigen kaart
  let hiddenNodes = [];
  let selectedWeek = '';
  let picked = false; // heeft de gebruiker zelf een week opgezocht?
  let selected = ''; // taak die je in de planner klikt
  /* welke vakken je hebt uitgeklapt ("+N meer") — per week, want een nieuwe
     week is een nieuwe planning */
  let openCells = new Set();
  let started = false;
  let lastData = { tasks: [], week: '', days: [] };
  let lastWeekDrawn = '';
  let seenTasks = new Set();
  let seenCards = new Set();
  let lastScore = null;
  let swallowClick = 0;
  let lastSig = '';
  let keepSeen = false;
  let doneSeq = new Map();
  let doneTick = 0;

  const currentWeek = () => isoWeekKey(new Date());

  function ensureWeek(tasks) {
    const keys = weekPool(tasks);
    if (!picked || !keys.includes(selectedWeek)) selectedWeek = defaultWeek(tasks);
    return keys;
  }

  /* ---------------------------------------------------------------- */
  /* bouwen                                                            */
  /* ---------------------------------------------------------------- */

  function buildShell() {
    const node = el('section', 'sce-swui sce-swui--in');
    node.setAttribute('data-sce-swui', '1');
    node.setAttribute('aria-label', 'Studiewijzer en de weekplanner');
    node.innerHTML = `
      <div class="sce-swui-top">
        <div class="sce-swui-brand">
          <h1 class="sce-swui-h1">Studiewijzer</h1>
        </div>
        <div class="sce-swui-bar" data-role="actionbar">
          <button type="button" class="sce-swui-mode" data-act="filter" aria-pressed="false"
            title="Filter de taken op soort (huiswerk, toets, inleveren) en op vak">
            <span class="sce-swui-mode-icon" aria-hidden="true">${ICONS.filter}</span>
            <span>Filter</span>
            <b class="sce-swui-mode-badge" data-role="filter-badge" hidden>0</b>
          </button>
          <button type="button" class="sce-swui-mode" data-act="inlever"
            title="Open de inleveropdrachten van SOMtoday">
            <span class="sce-swui-mode-icon" aria-hidden="true">${ICONS.inbox}</span>
            <span>Inleveropdrachten</span>
          </button>
          <button type="button" class="sce-swui-mode" data-act="materiaal"
            title="Open het studiemateriaal van SOMtoday">
            <span class="sce-swui-mode-icon" aria-hidden="true">${ICONS.book}</span>
            <span>Studiemateriaal</span>
          </button>
          <button type="button" class="sce-swui-taskadder" data-act="taskadder"
            title="Voeg een nieuwe taak toe aan je studiewijzer">
            <span aria-hidden="true">+</span>
            <span>Taak toevoegen</span>
          </button>
          <button type="button" class="sce-swui-filter-chip" data-act="filter-clear"
            aria-pressed="false" hidden
            title="Filter wissen: alle soorten en vakken weer zichtbaar">
            <span class="sce-swui-filter-chip-icon" aria-hidden="true">${ICONS.filter}</span>
            <span>Filter <b data-role="filter-n">0</b></span>
          </button>
        </div>
        <div class="sce-swui-score" role="status" aria-live="polite">
          <span class="sce-swui-score-num" data-role="score">0/0</span>
          <span class="sce-swui-score-label" data-role="score-label">klaar deze week</span>
        </div>
      </div>
      <div class="sce-swui-pick" data-role="pickbanner" hidden>
        <span class="sce-swui-pick-text" data-role="pick-text"></span>
        <button type="button" class="sce-swui-pick-x" data-act="unpick" aria-label="Niet meer inplannen">${ICONS.close}</button>
      </div>
      <div class="sce-swui-cols">
        <div class="sce-swui-col sce-swui-col--tasks">
          <div class="sce-swui-colhead">
            <h2 class="sce-swui-h2">Te doen</h2>
            <span class="sce-swui-count" data-role="open-count">0</span>
          </div>
          <ul class="sce-swui-tasks" data-role="tasks"></ul>
          <p class="sce-swui-empty" data-role="empty" hidden>Niets te doen in deze week. Kies met de pijltjes onderin een andere week.</p>
        </div>
        <div class="sce-swui-col sce-swui-col--plan">
          <div class="sce-swui-colhead sce-swui-colhead--plan">
            <div class="sce-swui-colhead-text">
              <h2 class="sce-swui-h2">Weekplanner</h2>
              <p class="sce-swui-hint" data-role="planhint">Sleep een taak in de weekplanner om hem in te plannen.</p>
            </div>
            <span class="sce-swui-weeklabel" data-role="week-label">Week</span>
          </div>
          <div class="sce-swui-cal" data-role="cal"></div>
          <div class="sce-swui-weekbar">
            <button type="button" class="sce-swui-weekbtn" data-nav="-1" aria-label="Vorige week">${ICONS.left}</button>
            <span class="sce-swui-weekpill" data-role="week-pill">Week</span>
            <button type="button" class="sce-swui-weekbtn" data-nav="1" aria-label="Volgende week">${ICONS.right}</button>
            <button type="button" class="sce-swui-today" data-role="today" hidden>Deze week</button>
          </div>
        </div>
      </div>`;

    node.addEventListener('click', onClick);
    node.addEventListener('keydown', onKeyDown);
    return node;
  }

  /* het raster: vijf dagen × negen lesuren, met de tellers van elke dag */
  function buildCalendar(days, inWeek, weekKey) {
    const cal = el('div', 'sce-swui-cal-body');
    const head = el('div', 'sce-swui-cal-head');
    head.appendChild(el('span', 'sce-swui-hour sce-swui-hour--head', '<span>Uur</span>'));
    const showCounters = flags().counters;

    days.forEach((day) => {
      const mine = inWeek.filter((t) => t.dayId === day.id);
      const finished = mine.filter((t) => t.done).length;
      const node = el('span', 'sce-swui-dayhead');
      node.dataset.day = day.id;
      if (day.today) node.dataset.today = '1';
      /* de dagtaken, toetsen en inleveropdrachten van die dag */
      const pills = mine
        .map((task) => {
          const kind = daytaskKind(task);
          return `<button type="button" class="sce-swui-daytask" data-act="daytask" data-id="${task.id}"
            data-kind="${kind.id}"${task.done ? ' data-done="1"' : ''}
            title="${kind.label} · ${esc(task.subject)}${task.text ? ` — ${esc(task.text)}` : ''}"
            aria-label="${kind.label}: ${esc(task.subject)}. Open het detail">
            <span class="sce-swui-daytask-dot" aria-hidden="true"></span>
            <span class="sce-swui-daytask-subject">${esc(task.subject)}</span>
            <span class="sce-swui-daytask-kind">${kind.label}</span>
          </button>`;
        })
        .join('');
      node.innerHTML = `
        <b>${day.name}</b>
        <i>${day.label || ''}</i>
        ${showCounters && mine.length ? `<u class="sce-swui-daycount" title="${finished} van ${mine.length} klaar">${finished}/${mine.length}</u>` : ''}
        ${pills ? `<span class="sce-swui-daypills">${pills}</span>` : ''}`;
      head.appendChild(node);
    });
    cal.appendChild(head);

    const nowSlot = (() => {
      const d = new Date();
      const minutes = d.getHours() * 60 + d.getMinutes();
      const i = SLOT_TIMES.findIndex(([from, to]) => minutes >= from && minutes < to);
      return i >= 0 ? i + 1 : 0;
    })();

    const body = el('div', 'sce-swui-cal-grid');
    SLOT_TIMES.forEach((times, i) => {
      const evening = isEvening(i + 1);
      const hour = el(
        'span',
        `sce-swui-hour${evening ? ' sce-swui-hour--avond' : ''}`,
        evening
          ? `<b>${fmtTime(times[0])}</b><i>avond</i>`
          : `<b>${i + 1}e</b><i>${fmtTime(times[0])}</i>`
      );
      hour.dataset.slot = String(i + 1);
      body.appendChild(hour);
      days.forEach((day) => {
        const cell = el('div', 'sce-swui-cell');
        cell.dataset.day = day.id;
        cell.dataset.slot = String(i + 1);
        cell.setAttribute('role', 'gridcell');
        if (day.today) cell.dataset.today = '1';
        if (evening) cell.classList.add('sce-swui-cell--avond');
        if (day.today && nowSlot === i + 1) cell.classList.add('sce-swui-cell--now');
        const range = `${fmtTime(times[0])}–${fmtTime(times[1])}`;
        const slotName = evening ? 'avond' : `${i + 1}e uur`;
        cell.setAttribute('aria-label', `${day.name} ${slotName}, ${range}`);
        cell.setAttribute('title', `${day.name} ${slotName} · ${range}`);
        body.appendChild(cell);
      });
    });
    cal.appendChild(body);
    cal.dataset.week = weekKey;
    return cal;
  }

  /* Eén taak in de te-doen-lijst. Sinds 5.4 staat er alleen wat je nodig hebt:
     links het icoon (huisje of toets), daarnaast het vak met daaronder je korte
     notitie, en rechts de statusknop. Geen meta-regel, geen badge, geen
     strookje — dat maakte de lijst drukker dan hij hoefde te zijn.

     Inplannen gaat met de hele kaart: pak hem op en sleep hem naar de
     weekplanner (of klik hem aan en klik daarna op een vak). */
  /* het korte moment voor de regel onder de notitie: "di 7e" of "do avond" */
  function momentShort(moment) {
    const day = DAYS.find(([id]) => id === moment.day);
    const dag = day ? day[2] : String(moment.day || '');
    return `${dag} ${isEvening(moment.slot) ? 'avond' : `${moment.slot}e`}`.trim();
  }

  function deadlineLabel(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return '';
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day, 12);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return '';
    const months = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    const yearSuffix = year === new Date().getFullYear() ? '' : ` ${year}`;
    return `${day} ${months[month]}${yearSuffix}`;
  }

  function taskRow(task, freshDone) {
    const li = el('li', 'sce-swui-task');
    li.dataset.id = task.id;
    /* Instellingen → Studiewijzer: de statuskleuren en het rood van een toets
       zijn allebei uit te zetten. Zet je ze uit, dan blijft de taak werken —
       alleen de kleur gaat weg. */
    const colors = flags().colors;
    const testSkin = flags().tests;
    li.dataset.status = colors ? task.status || '' : '';
    li.dataset.type = task.type || '';
    if (task.isTest && testSkin) li.dataset.test = '1';
    if (task.done) {
      li.classList.add('sce-swui-task--done');
      if (freshDone && freshDone.has(task.id)) li.classList.add('sce-swui-task--justdone');
    }
    li.dataset.planned = task.moments.length ? '1' : '0';
    if (task.done) li.dataset.done = '1';
    /* een toets heeft twee standen; dat werkt ook met de kleuren uit */
    if (task.isTest) li.dataset.toets = '1';
    if (task.id === selected) li.classList.add('sce-swui-task--picked');
    li.dataset.drag = 'card';
    if (!task.done) {
      li.title = `Sleep ${task.subject} naar de weekplanner om hem in te plannen`;
    }

    /* de korte notitie: jouw overzichtsnotitie gaat vóór de beschrijving van
       SOMtoday; is de beschrijving uitgezet, dan blijft je eigen notitie staan */
    const ownNote = norm(task.overview || '');
    const desc = ownNote || (flags().descriptions ? norm(task.text || '') : '');
    const statusLabel = STATUS_LABEL[task.status] || '';

    /* Eén knop rechts. Bij een gewone taak opent hij het kleurenmenu van
       SOMtoday (Klaar vinkt af). Een toets heeft er maar twee: nog niet
       gemaakt (rood) en klaar (groen) — daar vinkt de knop meteen om. */
    const stateLabel = task.isTest
      ? task.done
        ? `Toets klaar: ${task.subject}`
        : `Toets nog niet gemaakt: ${task.subject}`
      : task.done
        ? `Klaar: ${task.subject}`
        : statusLabel
          ? `Status ${statusLabel.toLowerCase()}: ${task.subject}`
          : `Nog geen status: ${task.subject}`;
    const stateBtn = `<button type="button" class="sce-swui-state" data-act="status"
      aria-haspopup="${task.isTest ? 'false' : 'menu'}" aria-expanded="false"
      aria-label="${stateLabel}. ${task.isTest ? 'Klik om hem klaar te zetten' : 'Kies een status of vink af'}"
      title="${
        task.isTest
          ? task.done
            ? 'Klaar — klik om hem weer op nog niet gemaakt te zetten'
            : 'Klik als je deze toets gemaakt hebt'
          : task.done
            ? 'Klaar — klik om de status te kiezen of weer open te zetten'
            : 'Kies een kleur of vink af'
      }"
      ><span class="sce-swui-state-ring" aria-hidden="true">${ICONS.check}</span></button>`;

    const icon = task.isTest ? ICONS.test : ICONS.house;
    const deleteButton = task.custom === true || String(task.id || '').startsWith('sce-task-')
      ? `<button type="button" class="sce-swui-task-delete" data-act="task-delete" aria-label="Verwijder toegevoegde taak: ${esc(task.subject)}" title="Verwijder deze toegevoegde taak">${ICONS.close}</button>`
      : '';

    /* In *Nieuw* (de bèta met de kaartjes) hoort bij elke taak weer het
       afscheurstrookje waar je hem aan vastpakt, en naast het vak een label
       met de status in woorden — aan een ringetje alleen zie je te weinig.
       *Nieuw 2* blijft de opgeruimde kaart: daar is de hele kaart het handvat
       en is de kleur van de kaart zelf de status. */
    const strips = layout() === 'strips';
    const badge =
      strips && !task.done && colors && statusLabel
        ? `<span class="sce-swui-badge" data-status="${esc(task.status)}">${esc(statusLabel)}</span>`
        : '';
    const planned = task.moments.length
      ? `Ingepland: ${task.moments.map(momentShort).join(', ')}`
      : 'Nog niet ingepland';
    const meta = strips && !task.done ? `<span class="sce-swui-taskmeta">${esc(planned)}</span>` : '';
    const deadline = deadlineLabel(task.deadline);
    const deadlineNode = deadline
      ? `<span class="sce-swui-deadline" data-deadline="${esc(task.deadline)}">${esc(deadline)}</span>`
      : '';
    const stub =
      strips && !task.done
        ? `<span class="sce-swui-stubwrap" aria-hidden="true" title="Pak de kaart en sleep hem naar de weekplanner"><span class="sce-swui-stub"><span class="sce-swui-stub-label">${esc(
            task.subject
          )}</span><span class="sce-swui-stub-hint" aria-hidden="true">${ICONS.tear}</span></span></span>`
        : '';

    li.innerHTML = `
      ${stub}
      ${flags().icons ? `<span class="sce-swui-icon" aria-hidden="true">${icon}</span>` : ''}
      <span class="sce-swui-tasktext">
        <span class="sce-swui-taskhead">
          <span class="sce-swui-subject">${esc(task.subject)}</span>
          ${badge}
          ${deleteButton}
        </span>
        ${desc ? `<span class="sce-swui-desc${ownNote ? ' sce-swui-desc--own' : ''}">${esc(desc)}</span>` : ''}
        ${deadlineNode}
        ${meta}
      </span>
      ${stateBtn}`;
    if (!seenTasks.has(task.id)) {
      li.classList.add('sce-swui-task--in');
      li.style.setProperty('--i', String(Math.min(seenTasks.size, 10)));
      seenTasks.add(task.id);
    }
    return li;
  }

  /* De beschrijving van één rij bijwerken zonder de hele lijst opnieuw te
     bouwen: terwijl je in de overzichtsnotitie typt zie je de tekst meteen
     meelopen, zonder dat de rest van het dashboard verspringt. */
  function refreshTaskDesc(id, overviewText) {
    if (!section) return false;
    const row = [...section.querySelectorAll('.sce-swui-task')].find((n) => n.dataset.id === id);
    if (!row) return false;
    const text = row.querySelector('.sce-swui-tasktext');
    if (!text) return false;
    const task = (lastData.tasks || []).find((t) => t.id === id) || {};
    if (task.done) return true;
    const own = norm(overviewText || '');
    const desc = own || (flags().descriptions ? norm(task.text || '') : '');
    let node = text.querySelector('.sce-swui-desc');
    if (!desc) {
      if (node) node.remove();
      return true;
    }
    if (!node) {
      node = el('span', 'sce-swui-desc');
      const head = text.querySelector('.sce-swui-taskhead');
      if (head && head.nextSibling) text.insertBefore(node, head.nextSibling);
      else text.appendChild(node);
    }
    node.classList.toggle('sce-swui-desc--own', !!own);
    node.innerHTML = `${own ? '<span class="sce-swui-desc-tag">eigen notitie</span>' : ''}${esc(desc)}`;
    node.classList.remove('sce-swui-desc--flash');
    void node.offsetWidth;
    node.classList.add('sce-swui-desc--flash');
    return true;
  }

  function planCard(task, moment, slotLabel) {
    const card = el('div', 'sce-swui-planitem');
    card.dataset.moment = moment.id;
    card.dataset.task = task.id;
    card.dataset.status = task.status || '';
    if (moment.done) card.classList.add('sce-swui-planitem--done');
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const deadline = deadlineLabel(task.deadline);
    card.setAttribute(
      'aria-label',
      `${task.subject}, ${slotLabel}${deadline ? `, deadline ${deadline}` : ''}. Enter om af te vinken, Delete om weg te halen`
    );
    card.innerHTML = `
      <span class="sce-swui-planitem-head">
        <span class="sce-swui-planitem-sub">${task.subject}</span>
        ${deadline ? `<span class="sce-swui-planitem-deadline" data-deadline="${esc(task.deadline)}" aria-label="Deadline ${esc(deadline)}">${esc(deadline)}</span>` : ''}
      </span>
      <span class="sce-swui-planitem-text">${task.text || task.typeLabel || ''}</span>
      <span class="sce-swui-planitem-time" aria-hidden="true">${slotLabel.split(' · ')[1] || ''}</span>
      <button type="button" class="sce-swui-planitem-x" data-act="unplan" aria-label="Uit de planning halen">
        ${ICONS.close}
      </button>`;
    if (!seenCards.has(moment.id)) {
      card.classList.add('sce-swui-planitem--new');
      seenCards.add(moment.id);
    }
    return card;
  }

  /* ---------------------------------------------------------------- */
  /* tekenen                                                           */
  /* ---------------------------------------------------------------- */

  function countUp(node, from, to) {
    if (!node) return;
    if (from === to || document.documentElement.dataset.sceSwuiMotion === 'off') {
      node.textContent = `${to.from}/${to.total}`;
      return;
    }
    const started = performance.now();
    const dur = 380;
    const step = (now) => {
      const p = Math.min(1, (now - started) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = Math.round((from.from != null ? from.from : to.from) + (to.from - (from.from != null ? from.from : to.from)) * eased);
      const total = Math.round((from.total != null ? from.total : to.total) + (to.total - (from.total != null ? from.total : to.total)) * eased);
      node.textContent = `${value}/${total}`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let renderWaiting = false;

  /* een korte vingerafdruk van alles wat er in het dashboard staat: alleen
     als die verandert bouwen we opnieuw op. Zonder dit werd de kalender elk
     seconde (en bij elke wijziging op de pagina) in zijn geheel vervangen —
     dat is precies het geflikker dat je zag. */
  function dataSig(tasks) {
    /* `layout()` hoort erbij: Nieuw en Nieuw 2 zijn allebei 'nieuw', maar de
       kaarten zijn anders (met of zonder strookje). Zonder deze regel bleef de
       oude lijst staan als je tussen de twee smaken wisselde. */
    const parts = [selectedWeek, selected, mode(), layout(), String(flags().colors), String(flags().tests), String(flags().counters), String(flags().descriptions), String(flags().compact)];
    tasks.forEach((t) => {
      parts.push(
        [
          t.id,
          t.weekKey || '',
          t.dayId || '',
          t.deadline || '',
          t.done ? '1' : '0',
          t.status || '',
          t.text ? t.text.length : 0,
          t.overview || '',
          t.moments.map((m) => `${m.id}${m.day}${m.slot}${m.week || ''}${m.done ? 'd' : ''}`).join(','),
        ].join('~')
      );
    });
    return parts.join('\u0001');
  }

  /* staat het kleurenmenu open, dan mag er niets opnieuw opgebouwd worden:
     de knop waar het menu aan hangt zou verdwijnen en het menu klapte dan
     dicht zodra SOMtoday ergens anders op de pagina iets veranderde. */
  let menuWait = 0;

  function waitForMenu() {
    if (menuWait) return;
    renderWaiting = true;
    menuWait = window.setInterval(() => {
      if (document.querySelector('.sce-status-menu')) return;
      window.clearInterval(menuWait);
      menuWait = 0;
      document.querySelectorAll('.sce-swui-state[aria-expanded="true"]').forEach((btn) => {
        btn.setAttribute('aria-expanded', 'false');
      });
      if (renderWaiting) {
        renderWaiting = false;
        render(true);
      }
    }, 120);
  }

  /* welke kleur had elke taak de vorige keer? Zo kan het rondje een tikje
     opspringen op het moment dat je een status kiest. */
  const statusSeen = new Map();
  const statusChangedAt = new Map();

  function markStatusChanges(tasks) {
    const now = Date.now();
    tasks.forEach((task) => {
      const key = `${task.status || ''}${task.done ? '1' : '0'}`;
      const before = statusSeen.get(task.id);
      statusSeen.set(task.id, key);
      if (before != null && before !== key) statusChangedAt.set(task.id, now);
      const at = statusChangedAt.get(task.id);
      if (!at || now - at > 700) return;
      /* de rij kan inmiddels opnieuw getekend zijn: dan zetten we de
         animatie op de nieuwe knop nog eens (hij is toch net begonnen) */
      const row = [...section.querySelectorAll('.sce-swui-task')].find((n) => n.dataset.id === task.id);
      const btn = row ? row.querySelector('.sce-swui-state') : null;
      if (!btn || btn.classList.contains('sce-swui-state--pop')) return;
      btn.classList.add('sce-swui-state--pop');
      window.setTimeout(() => btn.classList.remove('sce-swui-state--pop'), 640);
    });
  }

  function render(force) {
    if (!section || !root) return;
    /* Instellingen → Studiewijzer: hoeveel kolommen de takenlijst heeft, of
       de weekplanner er is, en hoe de teller eruitziet. Attributen op de
       sectie, zodat de stylesheet het kan oppakken zonder de lijst opnieuw
       op te bouwen. */
    section.dataset.kolommen = layout() === 'cards2' ? String(settings.swKolommen || '1') : '1';
    section.dataset.planner = settings.swPlanner === false ? '0' : '1';
    section.dataset.voortgang = settings.swVoortgang || 'teller';
    section.dataset.icons = settings.swIcons === false ? '0' : '1';
    /* Aan zodra niet expliciet uitgezet; oudere saves bevatten deze key nog
       niet, terwijl de huidige instelling standaard aan staat. */
    section.dataset.sceSwuiTaskAdder = settings.swTaskAdder !== false ? '1' : '0';
    /* tijdens het slepen niets opbouwen: dan verdwijnt het vak onder je vinger */
    if (drag) {
      renderWaiting = true;
      return;
    }
    /* hetzelfde geldt voor een open kleurenmenu */
    if (document.querySelector('.sce-status-menu')) {
      waitForMenu();
      return;
    }
    const api = hook();
    if (!api) return;

    /* Kleine weergave wordt alleen via Instellingen → Studiewijzer bediend. */
    section.dataset.sceSwuiCompact = flags().compact ? '1' : '0';
    syncLayout();

    const tasks = allTasks();
    const sig = dataSig(tasks);
    if (!force && sig === lastSig) return;
    lastSig = sig;

    /* waar stond de planner? na een nieuwe opbouw springt hij anders omhoog */
    const calNode = section.querySelector('[data-role="cal"]');
    const scrollTop = calNode ? calNode.scrollTop : 0;

    const keys = ensureWeek(tasks);
    const week = selectedWeek;
    const days = daysOf(week);
    lastData = { tasks, week, days, keys };

    /* elk vak dat we tegenkomen onthouden we: het menu blijft dan compleet
       als je op één vak filtert en de rest even uit beeld is */
    tasks.forEach((t) => {
      if (t.subject) knownSubjects.add(t.subject);
    });

    const weekTasks = tasks.filter((t) => t.weekKey === week || (!t.weekKey && week === currentWeek()));
    /* en dan het filter: soorten en/of vakken die je zelf hebt aangezet */
    const inWeek = weekTasks.filter(matchFilter);
    const open = inWeek.filter((t) => !t.done);
    const done = inWeek.filter((t) => t.done);

    /* de afgeronde taken blijven in de lijst, maar wie je net afvinkt zakt
       naar de onderkant van dat rijtje in plaats van bovenaan te belanden */
    const freshDone = new Set();
    done.forEach((t) => {
      if (!doneSeq.has(t.id)) {
        doneSeq.set(t.id, ++doneTick);
        freshDone.add(t.id);
      }
    });
    [...doneSeq.keys()].forEach((id) => {
      if (!done.some((t) => t.id === id)) doneSeq.delete(id);
    });
    done.sort((a, b) => (doneSeq.get(a.id) || 0) - (doneSeq.get(b.id) || 0));

    /* kop en teller */
    const score = section.querySelector('[data-role="score"]');
    const total = inWeek.length;
    const finished = done.length;
    const pct = total ? Math.round((finished / total) * 100) : 0;
    /* Instellingen → Studiewijzer → Taken voortgang: teller, percentage of uit.
       De losse voortgangsbalk is verwijderd. */
    const voortgang = settings.swVoortgang || 'teller';
    const scoreBox = section.querySelector('.sce-swui-score');
    if (scoreBox) scoreBox.dataset.voortgang = voortgang;
    if (voortgang === 'percentage') {
      if (score) score.textContent = `${pct}%`;
      lastScore = { from: finished, total };
    } else {
      const now = { from: finished, total };
      countUp(score, lastScore || { from: finished, total }, now);
      lastScore = now;
    }
    if (scoreBox) scoreBox.dataset.state = total && finished === total ? 'klaar' : 'bezig';

    const openCount = section.querySelector('[data-role="open-count"]');
    if (openCount) openCount.textContent = String(open.length);

    /* de modus van de gewone lijst, hier zichtbaar en omschakelbaar */

    /* de takenlijst: één rij, met de afgeronde taken onderaan — die zijn
       kleiner (geen beschrijving, geen strookje) maar blijven in de lijst */
    const list = section.querySelector('[data-role="tasks"]');
    list.innerHTML = '';
    /* Alle open taken staan eerst. Ook afgeronde toetsen zakken daarnaar af,
       zodat niets dat al klaar is tussen werk blijft staan. Binnen open en
       afgerond houden we toetsen wel als herkenbare subgroep bij elkaar. */
    const orderedTasks = [
      ...open.filter((task) => task.isTest),
      ...open.filter((task) => !task.isTest),
      ...done.filter((task) => task.isTest),
      ...done.filter((task) => !task.isTest),
    ];
    orderedTasks.forEach((task) => list.appendChild(taskRow(task, freshDone)));
    markStatusChanges(inWeek);
    const empty = section.querySelector('[data-role="empty"]');
    if (empty) {
      empty.hidden = open.length + done.length > 0;
      empty.textContent =
        filterActive() && !open.length && !done.length
          ? 'Geen taken met dit filter. Haal het filter weg met het knopje bovenin.'
          : 'Niets te doen in deze week. Kies met de pijltjes onderin een andere week.';
    }
    syncFilterChip();

    /* weekplanner */
    /* een nieuwe week: de dagkoppen en de dagtaken komen één voor één binnen */
    const weekChanged = week !== lastWeekDrawn;
    lastWeekDrawn = week;

    const cal = section.querySelector('[data-role="cal"]');
    cal.innerHTML = '';
    cal.appendChild(buildCalendar(days, inWeek, week));
    if (weekChanged) {
      cal.dataset.fresh = '1';
      window.setTimeout(() => {
        if (cal.isConnected) delete cal.dataset.fresh;
      }, 900);
    }
    cal.dataset.slide = cal.dataset.slide === 'next' ? 'next' : cal.dataset.slide === 'prev' ? 'prev' : '';

    const weekLabel = `Week ${weekNumber(week)}`;
    const isNow = week === currentWeek();
    const label = section.querySelector('[data-role="week-label"]');
    if (label) label.textContent = weekLabel;
    const pill = section.querySelector('[data-role="week-pill"]');
    if (pill) {
      pill.textContent = weekLabel;
      if (isNow) pill.dataset.current = '1';
      else delete pill.dataset.current;
    }
    const today = section.querySelector('[data-role="today"]');
    if (today) today.hidden = isNow || !keys.includes(currentWeek());

    section.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.disabled = keys.length < 2;
    });

    /* Ingeplande taken in de vakken. Per vak hooguit twee kaartjes: anders
       duwt een derde (of vierde) kaartje het hele uur op en schuift de week
       onder je handen weg — dat zag eruit als door elkaar lopende tekst. De
       rest staat achter "+N" en klapt pas open als je erop klikt. */
    const perVak = new Map();
    inWeek.forEach((task) => {
      task.moments.forEach((moment) => {
        const mWeek = moment.week || task.weekKey;
        if (mWeek !== week) return;
        const sleutel = `${moment.day}|${moment.slot}`;
        if (!perVak.has(sleutel)) perVak.set(sleutel, []);
        perVak.get(sleutel).push({ task, moment });
      });
    });

    const slotLabelVan = (moment) => {
      const times = SLOT_TIMES[(moment.slot || 1) - 1] || SLOT_TIMES[0];
      const day = DAYS.find(([id]) => id === moment.day);
      return `${day ? day[1] : moment.day} ${
        isEvening(moment.slot) ? 'avond' : `${moment.slot}e uur`
      } · ${fmtTime(times[0])}–${fmtTime(times[1])}`;
    };

    perVak.forEach((items, sleutel) => {
      const [dayId, slotId] = sleutel.split('|');
      const cell = cal.querySelector(`.sce-swui-cell[data-day="${dayId}"][data-slot="${slotId}"]`);
      if (!cell) return;
      cell.classList.add('sce-swui-cell--filled');
      const uitgeklapt = openCells.has(sleutel);
      const zichtbaar = uitgeklapt ? items : items.slice(0, 2);
      if (items.length > 1) cell.classList.add('sce-swui-cell--vol');
      zichtbaar.forEach(({ task, moment }) => {
        cell.appendChild(planCard(task, moment, slotLabelVan(moment)));
      });
      if (items.length > 2) {
        const chip = el(
          'button',
          'sce-swui-more',
          uitgeklapt ? 'minder' : `+${items.length - 2} meer`
        );
        chip.type = 'button';
        chip.dataset.act = 'cell-more';
        chip.dataset.cell = sleutel;
        chip.setAttribute(
          'aria-label',
          uitgeklapt
            ? 'Minder taken van dit uur laten zien'
            : `${items.length - 2} taken van dit uur erbij laten zien`
        );
        cell.appendChild(chip);
      }
    });

    if (calNode && scrollTop) calNode.scrollTop = scrollTop;

    /* de taak die je gaat inplannen: laat zien waar hij heen kan */
    section.classList.toggle('sce-swui--picking', !!selected);
    const banner = section.querySelector('[data-role="pickbanner"]');
    if (banner) banner.hidden = !selected;
    const pickText = section.querySelector('[data-role="pick-text"]');
    if (pickText && selected) {
      const task = tasks.find((t) => t.id === selected);
      pickText.innerHTML = `<b>${task ? task.subject : 'Deze taak'}</b> inplannen — klik op een vak in de weekplanner.`;
    }

    document.documentElement.dataset.sceSwuiWeek = week;
    document.documentElement.dataset.sceSwui = 'ready';
  }

  /* ---------------------------------------------------------------- */
  /* acties                                                            */
  /* ---------------------------------------------------------------- */

  let toastNode = null;
  let toastTimer = 0;

  function flash(message) {
    if (!section) return;
    if (!toastNode || !toastNode.isConnected) {
      toastNode = el('div', 'sce-swui-toast');
      toastNode.setAttribute('role', 'status');
      toastNode.setAttribute('aria-live', 'polite');
      (document.body || document.documentElement).appendChild(toastNode);
    }
    toastNode.textContent = message;
    toastNode.classList.add('sce-swui-toast--open');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      if (toastNode) toastNode.classList.remove('sce-swui-toast--open');
    }, 2400);
  }

  function setDone(id, done) {
    const api = hook();
    if (!api) return;
    if (typeof api.setDone === 'function') api.setDone(id, done);
    else api.setStatus(id, done ? 'groen' : '');
    if (done) flash('Afgevinkt — hij staat nu bij de afgeronde taken');
    render();
  }

  function planAt(id, week, day, slot, { quiet } = {}) {
    const api = hook();
    if (!api) return null;
    const moments = api.addMoment(id, { week, day, slot });
    const task = allTasks().find((t) => t.id === id);
    if (moments && task && !quiet) {
      const dayName = (DAYS.find(([k]) => k === day) || [, day])[1];
      const times = SLOT_TIMES[(slot || 1) - 1] || SLOT_TIMES[0];
      const when = isEvening(slot) ? fmtTime(times[0]) : `${slot}e uur`;
      flash(`Ingepland: ${task.subject} · ${dayName} ${when}`);
    }
    selected = '';
    render();
    return moments;
  }

  function unplan(taskId, momentId) {
    const api = hook();
    if (!api) return;
    api.removeMoment(taskId, momentId);
    render();
  }

  function pickTask(id) {
    selected = selected === id ? '' : id;
    render();
    if (selected) {
      const task = lastData.tasks.find((t) => t.id === id);
      flash(`Kies een vak in de planner voor ${task ? task.subject : 'deze taak'}`);
    }
  }

  /* het eerstvolgende vrije moment in deze week (voor een klik op het strookje) */
  function firstFreeSlot(tasks, week) {
    const taken = new Set();
    tasks.forEach((t) =>
      t.moments.forEach((m) => {
        if ((m.week || t.weekKey) === week) taken.add(`${m.day}-${m.slot}`);
      })
    );
    for (let slot = 1; slot <= SLOT_TIMES.length; slot += 1) {
      for (const [day] of DAYS) {
        if (!taken.has(`${day}-${slot}`)) return { day, slot };
      }
    }
    return { day: 'ma', slot: 1 };
  }

  /* naar de week van vandaag, met een zachte terugslag in de kalender */
  function goToday() {
    picked = false;
    selectedWeek = defaultWeek(lastData.tasks);
    if (section) {
      const cal = section.querySelector('[data-role="cal"]');
      if (cal) cal.dataset.slide = 'prev';
    }
    render();
    if (section) {
      try {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) {
        /* geen smooth scroll in deze browser */
      }
    }
    flash('Deze week');
    return selectedWeek;
  }

  /* SOMtoday's eigen "Vandaag"-knop staat in de kop en blijft daar ook in de
     nieuwe indeling. Omdat de lijst eronder verborgen is, deed hij daar niets
     meer — nu brengt hij je naar onze eigen week van vandaag. */
  function onNativeBarClick(ev) {
    if (!started || !section || mode() !== 'nieuw') return;
    if (section.contains(ev.target)) return;
    if (!ev.target.closest('sl-studiewijzer-weken-header')) return;
    const button = ev.target.closest('button, [role="button"], [role="link"]');
    if (!button) return;
    const label = `${button.getAttribute('aria-label') || ''} ${button.textContent || ''}`;
    /* SOMtoday's eigen "Filteren" opent zijn kleine popupje. In deze weergave
       vangen we die klik af en openen we ons eigen menu — op dezelfde knop,
       met dezelfde vier soorten en dezelfde vakken. */
    const isFilter =
      !!ev.target.closest('sl-studiewijzer-filter-button') || /\bfilter/i.test(label);
    if (isFilter) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      openFilter(button);
      return;
    }
    if (!/\bvandaag\b/i.test(label)) return;
    goToday();
  }

  function goWeek(delta) {
    openCells = new Set();
    const keys = weekPool(lastData.tasks);
    const i = keys.indexOf(selectedWeek);
    const next = keys[i + delta];
    if (!next) return false;
    picked = true;
    selectedWeek = next;
    if (section) section.querySelector('[data-role="cal"]').dataset.slide = delta > 0 ? 'next' : 'prev';
    render();
    return true;
  }

  function onClick(ev) {
    if (Date.now() < swallowClick) {
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }

    const nav = ev.target.closest('[data-nav]');
    if (nav && section.contains(nav)) {
      goWeek(Number(nav.dataset.nav));
      return;
    }

    const today = ev.target.closest('[data-role="today"]');
    if (today) {
      goToday();
      return;
    }

    if (ev.target.closest('[data-act="filter-clear"]')) {
      clearFilter();
      flash('Filter gewist');
      return;
    }

    /* De filterknop in onze eigen balk: SOMtoday's eigen knop zit in de lijst
       die wij in deze weergave verbergen, dus zonder deze knop kon je hier
       niet meer filteren. Hij opent hetzelfde menu. */
    const filterBtn = ev.target.closest('[data-act="filter"]');
    if (filterBtn) {
      openFilter(filterBtn);
      return;
    }

    /* Taak toevoegen: mooie modal met type, dag, beschrijving en "in te doen lijst" */
    const taskAdderBtn = ev.target.closest('[data-act="taskadder"]');
    if (taskAdderBtn) {
      openTaskAdder();
      return;
    }

    const deleteTaskBtn = ev.target.closest('[data-act="task-delete"]');
    if (deleteTaskBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const row = deleteTaskBtn.closest('.sce-swui-task');
      const api = hook();
      if (row && api && api.removeTask && api.removeTask(row.dataset.id)) {
        if (selected === row.dataset.id) selected = '';
        render(true);
        flash('Taak verwijderd');
      }
      return;
    }

    /* Inleveropdrachten: precies de knop van SOMtoday */
    const nativeBtn = ev.target.closest('[data-act="inlever"], [data-act="materiaal"]');
    if (nativeBtn) {
      const sel =
        nativeBtn.dataset.act === 'inlever'
          ? '[data-gtm="sw-inleveropdrachten-button-desktop"], .inleveropdrachten-btn'
          : '[data-gtm="sw-studiemateriaal-openen"], .studiemateriaal-btn';
      if (!clickNative(sel)) flash('Die knop staat niet op deze pagina');
      return;
    }

    /* een dagtaak in de kalender: open hetzelfde detail als in de lijst */
    const daytask = ev.target.closest('[data-act="daytask"]');
    if (daytask) {
      const api = hook();
      if (api && api.openDetailById) api.openDetailById(daytask.dataset.id);
      return;
    }

    const unpick = ev.target.closest('[data-act="unpick"]');
    if (unpick) {
      selected = '';
      render();
      return;
    }

    const statusBtn = ev.target.closest('[data-act="status"]');
    if (statusBtn) {
      const row = statusBtn.closest('[data-id]');
      const api = hook();
      /* een toets heeft maar twee standen: nog niet gemaakt (rood) en klaar
         (groen). Daar vinkt de knop meteen om — geen kleurenmenu. */
      if (row && row.dataset.toets === '1') {
        const id = row.dataset.id;
        const done = row.dataset.done === '1';
        if (api && api.setDone) api.setDone(id, !done);
        flash(!done ? 'Toets klaar' : 'Toets weer open');
        render(true);
        return;
      }
      if (row && api && api.openStatusMenu) {
        api.openStatusMenu(row.dataset.id, statusBtn);
        statusBtn.setAttribute('aria-expanded', 'true');
      }
      return;
    }

    const pick = ev.target.closest('[data-act="pick"]');
    if (pick) {
      const id = pick.dataset.id || (pick.closest('[data-id]') || {}).dataset.id;
      if (id) pickTask(id);
      return;
    }

    const more = ev.target.closest('[data-act="cell-more"]');
    if (more) {
      ev.stopPropagation();
      const key = more.dataset.cell || '';
      if (openCells.has(key)) openCells.delete(key);
      else openCells.add(key);
      render(true);
      return;
    }

    const unplanBtn = ev.target.closest('[data-act="unplan"]');
    if (unplanBtn) {
      const card = unplanBtn.closest('[data-moment]');
      ev.stopPropagation();
      unplan(card.dataset.task, card.dataset.moment);
      return;
    }

    const stub = ev.target.closest('[data-act="stub"]');
    if (stub) {
      const row = stub.closest('[data-id]');
      const free = firstFreeSlot(lastData.tasks, selectedWeek);
      planAt(row.dataset.id, selectedWeek, free.day, free.slot);
      return;
    }

    /* een vak in de planner: de gekozen taak erin zetten */
    const cell = ev.target.closest('.sce-swui-cell');
    if (cell) {
      if (ev.target.closest('[data-moment]')) return;
      if (selected) {
        planAt(selected, selectedWeek, cell.dataset.day, Number(cell.dataset.slot));
      } else {
        cell.classList.add('sce-swui-cell--nudge');
        window.setTimeout(() => cell.classList.remove('sce-swui-cell--nudge'), 500);
        flash('Kies eerst een taak met de pin');
      }
      return;
    }

    /* een klik op een ingepland kaartje vinkt het studiemoment af */
    const card = ev.target.closest('[data-moment]');
    if (card) {
      const api = hook();
      const taskId = card.dataset.task;
      const momentId = card.dataset.moment;
      const task = lastData.tasks.find((t) => t.id === taskId);
      const moment = task && task.moments.find((m) => m.id === momentId);
      if (moment && api) {
        api.setMomentDone(taskId, momentId, !moment.done);
        render();
      }
      return;
    }

    /* een klik op de taak zelf: het detail met status, studie en notitie */
    const row = ev.target.closest('.sce-swui-task');
    if (row) {
      const api = hook();
      if (api && api.openDetailById) api.openDetailById(row.dataset.id);
    }
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape' && selected) {
      ev.preventDefault();
      selected = '';
      render();
      return;
    }
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      const card = ev.target.closest && ev.target.closest('[data-moment]');
      if (!card) return;
      ev.preventDefault();
      unplan(card.dataset.task, card.dataset.moment);
      return;
    }
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const target = ev.target;
    if (!target || !target.closest) return;
    const card = target.closest('[data-moment]');
    if (card && target === card) {
      ev.preventDefault();
      const task = lastData.tasks.find((t) => t.id === card.dataset.task);
      const moment = task && task.moments.find((m) => m.id === card.dataset.moment);
      if (task && moment) {
        hook().setMomentDone(task.id, moment.id, !moment.done);
        render();
      }
    }
  }

  /* een knop van SOMtoday zelf aanklikken (hmy-button heeft een <button>) */
  function clickNative(selector) {
    const host = document.querySelector(selector);
    if (!host) return false;
    const target = host.tagName === 'BUTTON' ? host : host.querySelector('button') || host;
    target.click();
    return true;
  }

  /* Welke smaak staat er aan (Nieuw of Nieuw 2)? De takenlijst leest dit uit
     `data-sce-swui-layout`; de uitleg erboven past mee. */
  function syncLayout() {
    if (!section) return;
    const kind = layout();
    section.dataset.sceSwuiLayout = kind;
    /* In de Planner (nieuw2) bepaalt swKolommen hoeveel kaartjes naast elkaar
       staan. Op Origineel en Nieuw is het altijd één kolom. */
    const columns = kind === 'cards2' ? String(settings.swKolommen || '1') : '1';
    section.style.setProperty('--sce-swui-columns', columns);
    const sub = section.querySelector('[data-role="sub"]');
    if (sub) {
      sub.textContent =
        kind === 'cards2'
          ? 'Sleep een taak naar de weekplanner om hem in te plannen — twee kaartjes naast elkaar, dus je ziet meer in één oogopslag.'
          : 'Sleep een taak in de weekplanner om hem in te plannen.';
    }
    /* de grijze regel onder "Weekplanner" vertelt hetzelfde, korter */
    const hint = section && section.querySelector('[data-role="planhint"]');
    if (hint) hint.textContent = 'Sleep een taak in de weekplanner om hem in te plannen.';
  }

  /* ------------------------------------------------------------------ */
  /* taak toevoegen — mooie modal                                       */
  /* ------------------------------------------------------------------ */

  /* de beschikbare taak-types met hun iconen en labels */
  const TASK_TYPES = [
    { id: 'huiswerk', label: 'Huiswerk', icon: '📝' },
    { id: 'toets', label: 'Toets', icon: '📋' },
    { id: 'groot', label: 'Grote toets', icon: '📚' },
    { id: 'dagtaak', label: 'Dagtaak', icon: '☀️' },
  ];

  /* dagen van de week voor de dag-kenzer */
  const WEEK_DAYS = [
    { key: 'ma', label: 'Maandag' },
    { key: 'di', label: 'Dinsdag' },
    { key: 'wo', label: 'Woensdag' },
    { key: 'do', label: 'Donderdag' },
    { key: 'vr', label: 'Vrijdag' },
    { key: 'za', label: 'Zaterdag' },
    { key: 'zo', label: 'Zondag' },
  ];

  /* de huidige week-sleutel voor de nieuwe taak */
  function currentWeekKey() {
    const now = new Date();
    const week = Math.floor((now.getDate() - 1) / 7) + 1;
    const day = now.getDay() || 7;
    return `${now.getFullYear()}~${week}`;
  }

  /* de dag-sleutel voor de nieuwe taak */
  function currentDayId() {
    const now = new Date();
    const week = Math.floor((now.getDate() - 1) / 7) + 1;
    const day = now.getDay() || 7;
    return `${now.getFullYear()}-W${week}-${day}`;
  }

  /* de task-adder modal bouwen en tonen */
  function openTaskAdder() {
    /* verwijder eventuele bestaande modal */
    const existing = document.querySelector('.sce-task-add-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.className = 'sce-task-add-modal sce-scale-in';
    modal.innerHTML = `
      <div class="sce-task-add-dialog sce-fade-in" role="dialog" aria-modal="true" aria-label="Nieuwe taak toevoegen">
        <div class="sce-task-add-header">
          <h2>Nieuwe taak</h2>
          <button type="button" class="sce-task-add-close" aria-label="Sluiten">✕</button>
        </div>
        <div class="sce-task-add-body">
          <div class="sce-task-add-field">
            <label>Titel</label>
            <input type="text" class="sce-task-add-title" placeholder="Bijv. Wiskunde samenvatting" maxlength="200" aria-label="Taak titel">
          </div>
          <div class="sce-task-add-field">
            <label>Type</label>
            <div class="sce-task-add-type" role="radiogroup" aria-label="Taak type">
              ${TASK_TYPES.map((t) => `
                <button type="button" class="sce-task-add-type-btn${t.id === 'huiswerk' ? ' is-on' : ''}" data-type="${t.id}" aria-pressed="${t.id === 'huiswerk'}">
                  <span class="sce-task-add-type-icon">${t.icon}</span>
                  <span>${t.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="sce-task-add-field" data-role="task-day-field">
            <label>Dag</label>
            <select class="sce-task-add-day" aria-label="Dag">
              <option value="" selected>Kies een dag</option>
              ${WEEK_DAYS.map((d) => `<option value="${d.key}">${d.label}</option>`).join('')}
            </select>
          </div>
          <div class="sce-task-add-field" data-role="task-deadline-field">
            <label for="sce-task-add-deadline">Deadline (optioneel)</label>
            <input type="date" class="sce-task-add-deadline" id="sce-task-add-deadline" aria-label="Deadline voor huiswerk">
          </div>
          <div class="sce-task-add-field">
            <label>Beschrijving</label>
            <textarea class="sce-task-add-desc" placeholder="Wat moet er gedaan worden? (optioneel)" aria-label="Taak beschrijving"></textarea>
          </div>
          <div class="sce-task-add-field" style="flex-direction: row; align-items: center; gap: 10px;">
            <input type="checkbox" class="sce-task-add-todo" id="sce-task-add-todo" aria-label="Zet in de te doen lijst">
            <label for="sce-task-add-todo" style="margin: 0; font-weight: 400;">Zet direct in de te doen lijst</label>
          </div>
        </div>
        <div class="sce-task-add-actions">
          <button type="button" class="sce-task-add-cancel">Annuleren</button>
          <button type="button" class="sce-task-add-save" disabled>Toevoegen</button>
        </div>
      </div>
    `;

    const dialog = modal.querySelector('.sce-task-add-dialog');
    const titleInput = modal.querySelector('.sce-task-add-title');
    const saveBtn = modal.querySelector('.sce-task-add-save');
    const cancelBtn = modal.querySelector('.sce-task-add-cancel');
    const closeBtn = modal.querySelector('.sce-task-add-close');
    const typeBtns = modal.querySelectorAll('.sce-task-add-type-btn');
    const todoCheckbox = modal.querySelector('.sce-task-add-todo');
    const dayField = modal.querySelector('[data-role="task-day-field"]');
    const deadlineField = modal.querySelector('[data-role="task-deadline-field"]');
    const deadlineInput = modal.querySelector('.sce-task-add-deadline');
    const dayInput = modal.querySelector('.sce-task-add-day');
    window.__SCE_DROPDOWNS__?.mount(dayInput);

    let selectedType = 'huiswerk';
    const syncDateFields = () => {
      const homework = selectedType === 'huiswerk';
      dayField.hidden = homework;
      deadlineField.hidden = !homework;
    };
    syncDateFields();

    /* type selecteren */
    typeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        typeBtns.forEach((b) => {
          b.classList.remove('is-on');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-on');
        btn.setAttribute('aria-pressed', 'true');
        selectedType = btn.dataset.type;
        syncDateFields();
        checkSave();
      });
    });

    /* Een dagtaak/toets mag niet stilzwijgend op maandag landen. De knop komt
       pas vrij als naast de titel ook expliciet een dag is gekozen. */
    function checkSave() {
      saveBtn.disabled = !titleInput.value.trim() || (selectedType !== 'huiswerk' && !dayInput.value);
    }

    titleInput.addEventListener('input', checkSave);
    dayInput.addEventListener('change', checkSave);

    /* sluiten */
    function closeModal() {
      modal.remove();
    }

    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) closeModal();
    });
    document.addEventListener('keydown', function escHandler(ev) {
      if (ev.key === 'Escape') {
        closeModal();
        document.removeEventListener('keydown', escHandler);
      }
    });

    /* opslaan */
    saveBtn.addEventListener('click', () => {
      const titel = titleInput.value.trim();
      if (!titel) return;

      const api = hook();
      if (api && api.addTask) {
        const taskData = {
          titel,
          type: selectedType,
          description: modal.querySelector('.sce-task-add-desc').value.trim(),
          todo: todoCheckbox.checked,
        };
        if (selectedType === 'huiswerk') taskData.deadline = deadlineInput.value;
        else taskData.day = modal.querySelector('.sce-task-add-day').value;
        const created = api.addTask(taskData);
        if (created && created.weekKey) {
          selectedWeek = created.weekKey;
          picked = true;
        }
      } else {
        const nativeAdd = document.querySelector('[data-gtm*="task-add"], [data-gtm*="add-task"], button[title*="taak toevoegen"], button[aria-label*="taak toevoegen"]');
        if (nativeAdd) nativeAdd.click();
        else flash('Taak toevoegen is niet beschikbaar in deze weergave');
      }

      modal.remove();
      render(true);
      flash('Taak toegevoegd');
    });

    document.body.appendChild(modal);
    modal.setAttribute('open', '');
    titleInput.focus();
  }

  /* de knop "Klein" in onze eigen balk volgt de instelling */
  /* ---------------------------------------------------------------- */
  /* filteren                                                          */
  /* ---------------------------------------------------------------- */

  /* SOMtoday filtert de lijst met vier soorten taken en met de vakken die in
     je studiewijzer staan. Diezelfde keuzes maken wij — alleen in een menu dat
     bij de rest van de nieuwe weergave past: geen klein native popupje meer,
     maar een kaart met alle soorten bovenaan en daaronder je vakken. Wat je
     aanklikt filtert de takenlijst én de weekplanner meteen. */
  const FILTER_TYPES = [
    { id: 'huiswerk', label: 'Huiswerk' },
    { id: 'toets', label: 'Toets' },
    { id: 'groot', label: 'Grote toets' },
    { id: 'inlever', label: 'Inleveropdracht' },
  ];

  const FILTER_BOX =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.7 21.6 23.6 7.5c.5-.5.6-1.4 0-2l-2.7-3a1.4 1.4 0 0 0-2.1 0L9.8 11.9a1.4 1.4 0 0 1-2 0L5.4 9.3a1.4 1.4 0 0 0-2 0L.4 12.3a1.5 1.5 0 0 0 0 2l7.3 7.3c.5.5 1.4.5 2 0"/></svg>';

  /* welk van de vier soorten is dit? (de labels van SOMtoday zelf) */
  function kindOf(task) {
    const type = `${task.typeLabel || ''} ${task.type || ''}`.toLowerCase();
    if (/inlever/.test(type)) return 'inlever';
    if (/grote\s*toets|toets\s*groot|toetsgroot/.test(type)) return 'groot';
    if (/toets|proefwerk|repetitie|examen|mondeling|practicum/.test(type) || task.isTest) return 'toets';
    return 'huiswerk';
  }

  let filter = { types: [], subjects: [] };
  /* de vakken die we ooit gezien hebben: als je op één vak filtert blijven de
     andere vakken in het menu staan, ook al zijn hun taken even weg */
  const knownSubjects = new Set();

  function loadFilter() {
    const raw = settings && settings.swFilter;
    const types = raw && Array.isArray(raw.types) ? raw.types.filter((t) => FILTER_TYPES.some((x) => x.id === t)) : [];
    const subjects = raw && Array.isArray(raw.subjects) ? raw.subjects.filter((x) => typeof x === 'string') : [];
    filter = { types, subjects };
  }

  const filterCount = () => filter.types.length + filter.subjects.length;
  const filterActive = () => filterCount() > 0;

  function matchFilter(task) {
    if (!filterActive()) return true;
    if (filter.types.length && !filter.types.includes(kindOf(task))) return false;
    if (filter.subjects.length && !filter.subjects.includes(task.subject)) return false;
    return true;
  }

  function saveFilter() {
    settings.swFilter = { types: filter.types.slice(), subjects: filter.subjects.slice() };
    savePatch({ settings: { swFilter: settings.swFilter } });
  }

  function toggleFilter(kind, value) {
    const list = kind === 'type' ? filter.types : filter.subjects;
    const i = list.indexOf(value);
    if (i >= 0) list.splice(i, 1);
    else list.push(value);
    saveFilter();
    render(true);
    paintFilterMenu();
    syncFilterChip();
  }

  function clearFilter() {
    filter = { types: [], subjects: [] };
    saveFilter();
    render(true);
    paintFilterMenu();
    syncFilterChip();
  }

  /* het chipje in onze balk: alleen zichtbaar als er gefilterd wordt, en dan
     met het aantal keuzes erin; klikken zet alles weer open */
  function syncFilterChip() {
    if (!section) return;
    const chip = section.querySelector('[data-act="filter-clear"]');
    if (!chip) return;
    const n = filterCount();
    chip.hidden = n === 0;
    const num = chip.querySelector('[data-role="filter-n"]');
    if (num) num.textContent = String(n);
    chip.setAttribute('aria-label', n ? `Filter wissen (${n} keuzes)` : 'Geen filter');
    /* de knop in de balk laat zien dat er gefilterd wordt */
    const btn = section.querySelector('[data-act="filter"]');
    if (btn) {
      btn.classList.toggle('is-on', n > 0);
      btn.setAttribute('aria-pressed', n > 0 ? 'true' : 'false');
      const badge = btn.querySelector('[data-role="filter-badge"]');
      if (badge) {
        badge.hidden = n === 0;
        badge.textContent = String(n);
      }
    }
  }

  let filterMenu = null;

  function closeFilter() {
    if (filterMenu) {
      filterMenu.remove();
      filterMenu = null;
    }
    const btn = document.querySelector('sl-studiewijzer-filter-button');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  /* telt hoeveel taken er per soort en per vak in deze week staan */
  function filterTally(tasks) {
    const week = selectedWeek;
    const inWeek = tasks.filter((t) => t.weekKey === week || (!t.weekKey && week === currentWeek()));
    const types = new Map();
    const subjects = new Map();
    inWeek.forEach((t) => {
      const k = kindOf(t);
      types.set(k, (types.get(k) || 0) + 1);
      subjects.set(t.subject, (subjects.get(t.subject) || 0) + 1);
    });
    return { inWeek, types, subjects };
  }

  function filterRowHtml(kind, value, label, count, on) {
    return `<li>
      <button type="button" class="sce-swui-frow" role="checkbox" aria-checked="${on ? 'true' : 'false'}"
        data-filter-kind="${kind}" data-filter-value="${esc(value)}"${on ? ' data-on="1"' : ''}>
        <span class="sce-swui-fbox" aria-hidden="true">${FILTER_BOX}</span>
        <span class="sce-swui-ftext">${esc(label)}</span>
        <span class="sce-swui-fcount">${count}</span>
      </button>
    </li>`;
  }

  function paintFilterMenu() {
    if (!filterMenu) return;
    const tasks = lastData.tasks && lastData.tasks.length ? lastData.tasks : allTasks();
    const tally = filterTally(tasks);
    const subjects = [...knownSubjects].sort((a, b) => a.localeCompare(b, 'nl'));

    const typesHtml = FILTER_TYPES.map((t) =>
      filterRowHtml('type', t.id, t.label, tally.types.get(t.id) || 0, filter.types.includes(t.id))
    ).join('');
    const subjectsHtml = subjects.length
      ? subjects
          .map((s) => filterRowHtml('subject', s, s, tally.subjects.get(s) || 0, filter.subjects.includes(s)))
          .join('')
      : '<li class="sce-swui-fempty">Nog geen vakken gezien in deze studiewijzer.</li>';

    const shown = tally.inWeek.filter(matchFilter).length;

    filterMenu.innerHTML = `
      <div class="sce-swui-fhead">
        <span class="sce-swui-ftitle">Filteren</span>
        <button type="button" class="sce-swui-fclear" data-filter-clear ${filterActive() ? '' : 'disabled'}>Alles wissen</button>
      </div>
      <div class="sce-swui-fbody">
        <div class="sce-swui-fcol">
          <p class="sce-swui-flabel">Soort</p>
          <ul class="sce-swui-flist">${typesHtml}</ul>
        </div>
        <div class="sce-swui-fcol">
          <p class="sce-swui-flabel">Vak</p>
          <ul class="sce-swui-flist sce-swui-flist--vakken">${subjectsHtml}</ul>
        </div>
      </div>
      <div class="sce-swui-ffoot">
        <span class="sce-swui-fsum">${shown} van ${tally.inWeek.length} taken</span>
        <button type="button" class="sce-swui-fdone" data-filter-done>Klaar</button>
      </div>`;

    const btn = document.querySelector('sl-studiewijzer-filter-button');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function placeFilter(anchor) {
    if (!filterMenu || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const box = filterMenu.getBoundingClientRect();
    const pad = 10;
    let left = Math.min(Math.max(pad, rect.left), window.innerWidth - box.width - pad);
    let top = rect.bottom + 8;
    if (top + box.height > window.innerHeight - pad) {
      const above = rect.top - box.height - 8;
      top = above > pad ? above : Math.max(pad, window.innerHeight - box.height - pad);
    }
    filterMenu.style.left = `${Math.round(left)}px`;
    filterMenu.style.top = `${Math.round(top)}px`;
  }

  /* het menu: dezelfde kaart als de rest (tokens, lichte schaduw) en hij
     hangt aan het element waar je op klikte */
  function openFilter(anchor) {
    if (filterMenu) {
      closeFilter();
      return false;
    }
    const host = anchor || document.querySelector('sl-studiewijzer-filter-button');
    filterMenu = el('div', 'sce-swui-filter');
    filterMenu.setAttribute('role', 'dialog');
    filterMenu.setAttribute('aria-label', 'Filteren');
    filterMenu.setAttribute('data-sce-swui-filter', '1');
    paintFilterMenu();
    (document.body || document.documentElement).appendChild(filterMenu);
    placeFilter(host);
    filterMenu.addEventListener('click', onFilterClick);
    /* buiten het menu klikken sluit het, net als Escape */
    window.setTimeout(() => {
      document.addEventListener('pointerdown', onFilterOutside, true);
    }, 0);
    return true;
  }

  function onFilterOutside(ev) {
    if (!filterMenu) return;
    if (filterMenu.contains(ev.target)) return;
    if (ev.target.closest && ev.target.closest('sl-studiewijzer-filter-button, .sce-swui-filter-chip')) return;
    closeFilter();
  }

  function onFilterClick(ev) {
    const clear = ev.target.closest('[data-filter-clear]');
    if (clear) {
      clearFilter();
      return;
    }
    if (ev.target.closest('[data-filter-done]')) {
      closeFilter();
      flash(filterActive() ? `Filter: ${filterCount()} keuze${filterCount() === 1 ? '' : 's'}` : 'Filter gewist');
      return;
    }
    const row = ev.target.closest('[data-filter-kind]');
    if (!row) return;
    toggleFilter(row.dataset.filterKind, row.dataset.filterValue);
  }

  function onFilterKey(ev) {
    if (ev.key === 'Escape' && filterMenu) {
      ev.preventDefault();
      closeFilter();
    }
  }

  /* ---------------------------------------------------------------- */
  /* slepen: het strookje van de kaart naar een vak in de planner      */
  /* ---------------------------------------------------------------- */

  let drag = null;

  /* het strookje dat je in je hand houdt: klein, zodat je het vak eronder
     blijft zien; het hangt iets boven je vinger */
  const GHOST_W = 150;
  const GHOST_H = 34;

  /* Een `position: fixed`-element hoort bij het venster — maar niet als er
     boven ons een `transform` staat. SOMtoday zet die zelf op zijn containers
     en onze eigen entree-animatie deed het ook: dan rekent de browser vanaf
     dìe doos en hangt het strookje opeens centimeters naast en onder je muis.
     Daarom hangen we het strookje aan <body> en meten we eerst waar die doos
     begint; dat verschil trekken we er weer af. */
  let ghostOrigin = { x: 0, y: 0 };

  function fixedOrigin(host) {
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;margin:0;padding:0;border:0;visibility:hidden;pointer-events:none;';
    host.appendChild(probe);
    const rect = probe.getBoundingClientRect();
    probe.remove();
    return { x: rect.left, y: rect.top };
  }

  function placeGhost(ghost, x, y) {
    /* het echte formaat, niet het gewenste: het strookje heeft een maximale
       breedte en een minimale hoogte, en dan zou het net naast je muis hangen */
    const w = ghost.offsetWidth || GHOST_W;
    const h = ghost.offsetHeight || GHOST_H;
    ghost.style.left = `${Math.round(x - ghostOrigin.x - w / 2)}px`;
    ghost.style.top = `${Math.round(y - ghostOrigin.y - h - 10)}px`;
  }

  function ghostFor(stub, x, y) {
    const host = document.body || document.documentElement;

    /* Een hele kaart is te groot om aan je muis te hangen: we maken er een
       klein strookje van, met het vak en (sinds 5.4) de korte notitie erop. */
    if (stub.classList && stub.classList.contains('sce-swui-task')) {
      const ghostCard = el('div', 'sce-swui-ghost sce-swui-ghost--card');
      const name = stub.querySelector('.sce-swui-subject');
      const note = stub.querySelector('.sce-swui-desc');
      ghostCard.innerHTML = `<span class="sce-swui-stub-label">${esc(
        (name && name.textContent) || ''
      )}</span>${
        note ? `<span class="sce-swui-stub-note">${esc(note.textContent)}</span>` : ''
      }<span class="sce-swui-stub-hint" aria-hidden="true">${ICONS.tear}</span>`;
      ghostCard.style.width = `${GHOST_W}px`;
      ghostCard.style.height = `${GHOST_H}px`;
      ghostCard.style.margin = '0';
      ghostOrigin = fixedOrigin(host);
      host.appendChild(ghostCard);
      placeGhost(ghostCard, x, y);
      return ghostCard;
    }

    const ghost = stub.cloneNode(true);
    ghost.classList.add('sce-swui-ghost');
    ghost.removeAttribute('data-act');
    ghost.style.width = `${GHOST_W}px`;
    ghost.style.height = `${GHOST_H}px`;
    ghost.style.margin = '0';
    ghostOrigin = fixedOrigin(host);
    host.appendChild(ghost);
    placeGhost(ghost, x, y);
    return ghost;
  }

  function onStubDown(ev) {
    /* Sinds 5.4 hangt er geen strookje meer aan de kaart: je pakt de hele
       taak op en sleept hem naar de weekplanner. Een klik op een knop (het
       statusrondje) blijft gewoon een klik. */
    const onButton = ev.target.closest('button, a, input, [data-act="status"], [data-act="unplan"]');
    const card = !onButton ? ev.target.closest('.sce-swui-task:not(.sce-swui-task--done)') : null;
    const stub = card || ev.target.closest('[data-moment]');
    if (!stub || ev.button === 2) return;
    if (ev.button != null && ev.button !== 0) return;
    const row = stub.closest('[data-id], [data-task]');
    const isPlan = !!stub.closest('[data-moment]');
    const id = isPlan ? stub.closest('[data-moment]').dataset.task : row.dataset.id;
    if (!id) return;

    drag = {
      id,
      isPlan,
      moment: isPlan ? stub.closest('[data-moment]').dataset.moment : '',
      node: stub,
      startX: ev.clientX,
      startY: ev.clientY,
      lastX: ev.clientX,
      lastY: ev.clientY,
      ghost: null,
      moved: false,
      cell: null,
    };
    window.addEventListener('pointermove', onStubMove, true);
    window.addEventListener('pointerup', onStubUp, true);
    window.addEventListener('pointercancel', onStubUp, true);
    /* tekst selecteren of de pagina laten meescrollen tijdens het slepen
       maakt het gevoelig; net als bij de tegels zetten we dat hier uit */
    if (ev.cancelable) ev.preventDefault();
  }

  /* het vak onder de vinger oplichten */
  function markCell(cell) {
    if (!drag || cell === drag.cell) return;
    if (drag.cell) drag.cell.classList.remove('sce-swui-cell--over');
    drag.cell = cell;
    if (cell) cell.classList.add('sce-swui-cell--over');
  }

  function cellAt(x, y) {
    const under = document.elementFromPoint(x, y);
    return under && under.closest ? under.closest('.sce-swui-cell') : null;
  }

  /* sleept de vinger langs de rand van het scherm, dan schuift de pagina mee
     — anders kun je nooit bij de onderste lesuren komen */
  let dragTick = 0;

  let edgeSince = 0;

  function dragScroll() {
    dragTick = 0;
    if (!drag) {
      edgeSince = 0;
      return;
    }
    const y = drag.lastY;
    /* rustig meeschuiven: pas als je echt tegen de rand hangt, en dan een
       paar pixels per beeld. De oude versie schoot weg zodra je in de buurt
       kwam, waardoor je het vak onder je muis kwijtraakte. */
    const edge = 36;
    const dir = y > window.innerHeight - edge ? 1 : y < edge ? -1 : 0;
    if (!dir) {
      edgeSince = 0;
    } else {
      const now = window.performance && performance.now ? performance.now() : Date.now();
      if (!edgeSince) edgeSince = now;
      if (now - edgeSince > 140) {
        const depth = dir > 0 ? y - (window.innerHeight - edge) : edge - y;
        const step = dir * Math.min(7, 1 + Math.round(depth / 6));
        const before = window.scrollY;
        window.scrollBy(0, step);
        if (window.scrollY !== before) markCell(cellAt(drag.lastX, y));
      }
    }
    dragTick = window.requestAnimationFrame(dragScroll);
  }

  function onStubMove(ev) {
    if (!drag) return;
    const dx = ev.clientX - drag.startX;
    const dy = ev.clientY - drag.startY;
    drag.lastX = ev.clientX;
    drag.lastY = ev.clientY;
    /* pas slepen na een paar pixels — precies de drempel van de tegels, zodat
       een klik nooit als slepen voelt en het strookje niet trilt onder je muis */
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;

    if (!drag.moved) {
      drag.moved = true;
      drag.ghost = ghostFor(drag.node, ev.clientX, ev.clientY);
      drag.node.classList.add(drag.node.classList.contains('sce-swui-task') ? 'sce-swui-task--tearing' : 'sce-swui-stub--tearing');
      document.documentElement.classList.add('sce-swui-dragging');
      if (section) section.classList.add('sce-swui--dragging');
      if (!dragTick) dragTick = window.requestAnimationFrame(dragScroll);
    }

    placeGhost(drag.ghost, ev.clientX, ev.clientY);
    drag.ghost.style.setProperty('--tilt', `${Math.max(-8, Math.min(8, dx / 14))}deg`);

    markCell(cellAt(ev.clientX, ev.clientY));
  }

  function onStubUp(ev) {
    if (!drag) return;
    window.removeEventListener('pointermove', onStubMove, true);
    window.removeEventListener('pointerup', onStubUp, true);
    window.removeEventListener('pointercancel', onStubUp, true);

    const dragged = drag;
    drag = null;
    /* na een echte sleep geen klik meer: anders plant hij de taak nóg eens in */
    if (dragged.moved) swallowClick = Date.now() + 400;
    if (dragTick) {
      window.cancelAnimationFrame(dragTick);
      dragTick = 0;
    }
    if (renderWaiting) {
      renderWaiting = false;
      window.setTimeout(() => render(), 0);
    }
    if (dragged.ghost) {
      dragged.ghost.classList.add('sce-swui-ghost--drop');
      const ghost = dragged.ghost;
      window.setTimeout(() => ghost.remove(), 220);
    }
    dragged.node.classList.remove('sce-swui-stub--tearing', 'sce-swui-task--tearing');
    document.documentElement.classList.remove('sce-swui-dragging');
    if (section) section.classList.remove('sce-swui--dragging');
    if (dragged.cell) {
      dragged.cell.classList.remove('sce-swui-cell--over');
      dragged.cell.classList.add('sce-swui-cell--drop');
      const cell = dragged.cell;
      window.setTimeout(() => cell.classList.remove('sce-swui-cell--drop'), 420);
    }

    if (!dragged.moved) return; // een klik: dat doet onClick

    const inView =
      ev.clientX >= 0 && ev.clientY >= 0 && ev.clientX <= window.innerWidth && ev.clientY <= window.innerHeight;
    const cell = inView ? cellAt(ev.clientX, ev.clientY) : dragged.cell;

    if (cell) {
      if (dragged.isPlan) {
        // verplaatsen: hetzelfde moment op de nieuwe plek
        hook().removeMoment(dragged.id, dragged.moment);
        planAt(dragged.id, selectedWeek, cell.dataset.day, cell.dataset.slot);
      } else {
        planAt(dragged.id, selectedWeek, cell.dataset.day, cell.dataset.slot);
      }
      return;
    }
    if (dragged.isPlan) {
      // terug naar de lijst = uit de planning
      const list = document.querySelector('.sce-swui-tasks');
      const box = list ? list.getBoundingClientRect() : null;
      if (box && ev.clientX >= box.left - 40 && ev.clientX <= box.right + 40 && ev.clientY >= box.top - 80) {
        unplan(dragged.id, dragged.moment);
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* aan- en uitzetten                                                 */
  /* ---------------------------------------------------------------- */

  /* Alleen de lijst met weken gaat opzij. De kop van SOMtoday — met de
     maand, *Vandaag*, *Filteren*, *Inleveropdrachten* en *Studiemateriaal* —
     blijft staan, net als de Modus-knop die wij daar neerzetten. */
  function nativeList() {
    if (!root) return null;
    return (
      root.querySelector('sl-studiewijzer-weken') ||
      root.querySelector('.container > .studiewijzer') ||
      null
    );
  }

  /* de dagafkortingen boven de gewone lijst horen bij de kop, maar niet bij
     ons eigen raster: die verstoppen we mee */
  function nativeStrip() {
    const header = document.querySelector('sl-studiewijzer-weken-header');
    return header ? header.querySelector('.dag-afkortingen') : null;
  }

  /* de drie knoppen rechts bovenin (Modus, Inleveropdrachten,
     Studiemateriaal) staan ook in onze eigen balk; de kop zelf blijft */
  function nativeActions() {
    const header = document.querySelector('sl-studiewijzer-weken-header');
    return header ? header.querySelector('.actiepanel .container.rechts') : null;
  }

  function hideNative(yes) {
    /* Het echte werk doet de CSS: die verbergt alles onder sl-studiewijzer
       behalve de kop, de tabbalk en onze eigen sectie. Dat blijft kloppen als
       SOMtoday zijn lijst opnieuw opbouwt (een kenmerk op zo'n knoop raakte
       juist kwijt — en dan kwam de lijst terug). */
    if (yes) document.documentElement.dataset.sceSwuiActief = '1';
    else delete document.documentElement.dataset.sceSwuiActief;
    const list = nativeList();
    const strip = nativeStrip();
    if (list) {
      const nodes = [list, strip, nativeActions()].filter(Boolean);
      nodes.forEach((node) => {
        if (yes) node.dataset.sceSwuiHide = '1';
        else delete node.dataset.sceSwuiHide;
      });
      hiddenNodes = yes ? nodes : [];
      return;
    }
    /* onbekende opbouw: dan alles behalve de kop en de tabbalk */
    const kids = [...(root ? root.children : [])].filter(
      (node) =>
        node !== section &&
        !node.classList.contains('sce-swui') &&
        node.tagName !== 'SL-HEADER' &&
        node.tagName !== 'SL-TAB-BAR' &&
        !/weken-header/i.test(node.tagName)
    );
    const actions = nativeActions();
    if (actions) kids.push(actions);
    kids.forEach((node) => {
      if (yes) node.dataset.sceSwuiHide = '1';
      else delete node.dataset.sceSwuiHide;
    });
    hiddenNodes = yes ? kids : [];
  }

  let bootedOnce = false;
  let listenersBound = false;
  let mutWatch = null;
  /* hoe vaak we de pagina nog bovenaan mogen zetten na het openen */
  let guardExtends = 0;
  /* Heeft de leerling zélf iets gedaan (wiel, vinger, toets, klik)? Pas dán
     laten we de pagina met rust. Een scroll-event is géén aanraking: SOMtoday
     scrolt zelf ook (naar de huidige week, naar het huidige uur) — en juist
     die sprongen moeten we terugdraaien, anders sta je onderaan. */
  let userTouched = false;
  /* hoe lang we de pagina nog bovenaan houden; daarna bemoeien we ons er
     niet meer mee, ook niet als er dan nog iets scrolt */
  let guardDeadline = 0;
  let hardDeadline = 0;
  let frame = 0;
  /* de elementen die sinds de laatste controle zelf scrollden — daar zetten
     we alleen díe terug, dat is veel goedkoper dan elke keer de hele boom */
  const scrolled = new Set();
  /* zetten wij de pagina zelf bovenaan? Dan is de scroll die daarvan komt
     niet van iemand anders. */
  let selfScroll = false;
  const markSelf = () => {
    selfScroll = true;
    window.setTimeout(() => {
      selfScroll = false;
    }, 150);
  };

  /* telt hoe vaak we de pagina teruggezet hebben (voor de tests) */
  let topRuns = 0;
  const guardActive = () => !userTouched && Date.now() < guardDeadline;

  /* Scroll-anchoring: de browser houdt een element in beeld door de pagina
     mee te schuiven zodra er boven je iets bij komt of weggaat. Zetten we
     het venster terug naar boven, dan zet hij het zo weer naar beneden —
     precies waarom je "onderaan" bleef landen. Zolang de bewaker loopt zetten
     we dat mechanisme uit; daarna mag de browser het gewoon weer doen. */
  const anchored = new Set();
  function anchorOff(on, node) {
    const list = node ? [node] : [document.documentElement, document.body].filter(Boolean);
    list.forEach((el) => {
      try {
        if (on) {
          el.style.overflowAnchor = 'none';
          anchored.add(el);
        } else if (anchored.has(el)) {
          el.style.overflowAnchor = '';
          anchored.delete(el);
        }
      } catch (e) {
        /* noop */
      }
    });
  }
  function anchorRestore() {
    [...anchored].forEach((el) => anchorOff(false, el));
  }

  function armGuard(ms) {
    const until = Math.min(Date.now() + ms, hardDeadline || Infinity);
    if (until > guardDeadline) guardDeadline = until;
    if (guardActive()) anchorOff(true);
  }

  /* de goedkope versie: alleen het venster en de dozen die net scrollden */
  function softTop() {
    if (!guardActive()) return;
    topRuns += 1;
    markSelf();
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
    scrolled.forEach((node) => {
      try {
        node.scrollTop = 0;
        node.scrollLeft = 0;
      } catch (e) {
        /* noop */
      }
    });
    scrolled.clear();
  }

  /* Elke scroll — ook die van een doos ín de pagina — komt hier langs (een
     scroll-event borrelt niet, maar de capture-fase wel). Staat de bewaker
     aan, dan zetten we hem in het volgende beeld weer bovenaan. */
  function onAnyScroll(ev) {
    const target = ev && ev.target;
    if (target && target.nodeType === 1) scrolled.add(target);
    else scrolled.add(document.scrollingElement || document.documentElement);
    if (!guardActive() || selfScroll) return;
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      softTop();
    });
  }

  function watchScrollIntent() {
    if (listenersBound) return;
    listenersBound = true;
    const touch = () => {
      userTouched = true;
      anchorRestore();
    };
    ['wheel', 'touchstart', 'keydown', 'mousedown', 'pointerdown'].forEach((name) => {
      window.addEventListener(name, touch, { passive: true });
    });
    ['scroll', 'touchmove'].forEach((name) => {
      document.addEventListener(name, onAnyScroll, { capture: true, passive: true });
    });
    window.addEventListener('scroll', onAnyScroll, { passive: true });
  }

  /* Alle dozen ín de studiewijzer die zelf scrollen (SOMtoday zet de lange
     lijst vaak in zo'n doos, niet in het venster). We lopen de boom één keer
     door en zetten alles met een scrolpositie terug naar boven. Alleen lezen
     en zetten, geen opmaak: dit kost niets en het draait alleen bij het
     openen, tot je zelf iets aanraakt. */
  function innerScrollers() {
    const out = [];
    const start = root || document.querySelector('sl-studiewijzer') || document.body;
    if (!start) return out;
    const walker = document.createTreeWalker(start, NodeFilter.SHOW_ELEMENT, null);
    let node = walker.currentNode;
    while (node) {
      if (node.scrollTop > 0 || node.scrollLeft > 0) out.push(node);
      node = walker.nextNode();
    }
    return out;
  }

  /* alle scrollbare dozen tussen ons en de pagina weer bovenaan zetten —
     SOMtoday scrolt niet altijd in het venster maar in een eigen container */
  function scrollers() {
    const out = [];
    let node = root;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      if (/(auto|scroll)/.test(cs.overflowY) && node.scrollHeight > node.clientHeight + 4) out.push(node);
      node = node.parentElement;
    }
    return out;
  }

  function goTop() {
    if (userTouched) return;
    topRuns += 1;
    markSelf();
    guardDeadline = Math.max(guardDeadline, Date.now() + 400);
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
    scrollers().forEach((node) => {
      try {
        node.scrollTop = 0;
      } catch (e) {
        /* noop */
      }
      anchorOff(true, node);
    });
    /* de pagina zelf kan ook nog een doos hebben (main / role=main) */
    document.querySelectorAll('main, [role="main"]').forEach((node) => {
      try {
        if (node.scrollTop) node.scrollTop = 0;
      } catch (e) {
        /* noop */
      }
    });
    /* en de dozen ín de studiewijzer zelf: daar zit de lange lijst van
       SOMtoday in, en die staat bij het openen soms al kilometers naar
       beneden. Met de nieuwe weergave is de pagina kort — dan lijkt het of
       je onderaan begint. */
    innerScrollers().forEach((node) => {
      try {
        node.scrollTop = 0;
        node.scrollLeft = 0;
      } catch (e) {
        /* noop */
      }
      anchorOff(true, node);
    });
  }

  /* De eigen weergave is veel korter dan de lange lijst van SOMtoday; sta
     bovenaan in plaats van ergens halverwege die lijst.

     Dit is een bewaker, geen eenmalige sprong: SOMtoday zet zijn eigen lange
     lijst soms pas seconden later neer, de browser zet zijn oude scrolpositie
     ná 'load' terug, en scroll-anchoring schuift de pagina op zodra er boven
     je iets bij komt. Al die sprongen draaien we terug — tot je zelf iets
     doet. Daarom duurt het tien seconden en kijken we ook naar wat er in de
     pagina verandert, niet naar een handjevol tijdstippen. */
  function startAtTop() {
    guardExtends = 0;
    watchScrollIntent();
    /* elke keer dat de studiewijzer opent opnieuw: een klik van daarnet op
       het menu mag niet betekenen dat we de volgende pagina loslaten */
    userTouched = false;
    hardDeadline = Date.now() + 15000;
    guardDeadline = hardDeadline;
    anchorOff(true);
    /* ook als je niets doet, houdt het een keer op */
    window.setTimeout(anchorRestore, 16000);
    goTop();
    [40, 120, 260, 480, 800, 1300, 1900, 2600, 3600, 5000, 7000, 9000].forEach((ms) =>
      window.setTimeout(goTop, ms)
    );
    if (!bootedOnce) {
      bootedOnce = true;
      window.addEventListener('load', () => {
        armGuard(6000);
        goTop();
        [60, 260, 700, 1400].forEach((ms) => window.setTimeout(goTop, ms));
      });
      window.addEventListener('pageshow', () => {
        armGuard(6000);
        goTop();
        window.setTimeout(goTop, 80);
      });
    }
    /* Alles wat er in de pagina bij komt of weggaat kan de pagina laten
       verschuiven (en doet dat op de echte site ook: de wekenlijst laadt na
       ons). Zolang de bewaker loopt zetten we hem daarna weer bovenaan. */
    if (!mutWatch) {
      let last = 0;
      mutWatch = new MutationObserver(() => {
        if (!guardActive()) return;
        const now = Date.now();
        if (now - last < 180) return;
        last = now;
        /* Niet eindeloos verlengen: op de echte pagina verandert er constant
           iets, en dan bleef de pagina zichzelf naar boven trekken terwijl je
           aan het lezen was. Twee verlengingen is genoeg. */
        if (guardExtends >= 2) return;
        guardExtends += 1;
        armGuard(1600);
        goTop();
      });
      mutWatch.observe(document.body, { childList: true, subtree: true });
    }
  }

  function mount() {
    if (!root || mode() !== 'nieuw') return false;
    if (!section) {
      section = buildShell();
      root.appendChild(section);
      section.addEventListener('pointerdown', onStubDown);
      hideNative(true);
      render(true);
      started = true;
      startAtTop();
      return true;
    }
    /* SOMtoday kan zijn eigen lijst opnieuw opbouwen en onze sectie laten
       staan; staat hij er niet meer, dan zetten we hem terug. */
    if (!section.isConnected) root.appendChild(section);
    hideNative(true);
    started = true;
    /* al gemonteerd: alleen bijwerken als er iets veranderd is */
    render();
    return true;
  }

  function unmount() {
    closeFilter();
    if (toastNode) {
      toastNode.remove();
      toastNode = null;
    }
    if (section) {
      section.remove();
      section = null;
    }
    hideNative(false);
    started = false;
    selected = '';
    /* de studiewijzer gaat dicht: de bewaker hoeft niet meer */
    userTouched = true;
    guardDeadline = 0;
    anchorRestore();
    if (!keepSeen) {
      seenTasks = new Set();
      seenCards = new Set();
    }
    keepSeen = false;
    doneSeq = new Map();
    doneTick = 0;
    lastSig = '';

    lastScore = null;
    delete document.documentElement.dataset.sceSwui;
    delete document.documentElement.dataset.sceSwuiWeek;
  }

  function sync() {
    const node = document.querySelector('sl-studiewijzer');
    if (!node) {
      if (root) {
        unmount();
        root = null;
      }
      return false;
    }
    if (node !== root) {
      /* SOMtoday heeft de pagina opnieuw opgebouwd: alleen de plek is nieuw,
         niet de inhoud — dus laten we de rijen niet opnieuw binnenkomen */
      keepSeen = true;
      unmount();
      root = node;
    }
    if (mode() === 'nieuw') {
      mount();
      document.documentElement.dataset.sceSwui = 'ready';
      return true;
    }
    if (section) unmount();
    return false;
  }

  /* ---------------------------------------------------------------- */
  /* start                                                             */
  /* ---------------------------------------------------------------- */

  function boot() {
    /* De studiewijzer-pagina van SOMtoday is (met alle weken erin) kilometers
       lang. Deed de browser bij het openen of herladen zijn oude scrolpositie
       terugzetten, dan kwam je onderaan de lijst uit. Wij bepalen zelf waar we
       beginnen: bovenaan. */
    try {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    } catch (e) {
      /* geen history-api: dan niets */
    }
    loadSettings().then(sync);

    document.addEventListener('sce:settings', () => {
      loadSettings().then(sync);
    });

    /* een kleur kiezen (uit het menu van de gewone lijst) tekent hier mee */
    document.addEventListener('sce:status', () => {
      if (started) render();
    });

    /* je overzichtsnotitie komt als beschrijving onder de taak */
    document.addEventListener('sce:overview', (ev) => {
      if (!started || drag) return;
      const detail = ev && ev.detail ? ev.detail : {};
      if (detail.id && refreshTaskDesc(detail.id, detail.text)) {
        /* de rij is bijgewerkt; alleen de vingerafdruk moet mee, anders zou
           de volgende render denken dat er niets veranderd is */
        if (lastData.tasks) {
          const t = lastData.tasks.find((x) => x.id === detail.id);
          if (t) t.overview = detail.text || '';
        }
        lastSig = dataSig(lastData.tasks || allTasks());
        return;
      }
      render();
    });

    document.addEventListener('sce:deadline', () => {
      if (started && !drag) render(true);
    });

    if (storageKind === 'chrome' && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes[STORE_KEY]) loadSettings().then(sync);
      });
    } else {
      window.addEventListener('storage', (ev) => {
        if (ev.key === STORE_KEY) loadSettings().then(sync);
      });
    }

    /* SOMtoday bouwt de pagina opnieuw op (en wisselt hem soms weg) */
    let queued = 0;
    let lastRecheck = 0;
    const recheck = () => {
      /* SOMtoday wijzigt op zijn eigen pagina voortdurend van alles (klokken,
         de week die inlaadt, tooltips). Bij elke wijziging opnieuw opbouwen
         is nergens voor nodig — en het is precies wat het paneel liet
         knipperen. Eens per 300 ms kijken is ruim genoeg, en `render()` doet
         zelf niets als er niets veranderd is. */
      const now = Date.now();
      if (now - lastRecheck < 300) return;
      if (queued) return;
      queued = window.setTimeout(() => {
        queued = 0;
        lastRecheck = Date.now();
        if (drag) return;
        sync();
        if (started && section) render();
      }, 120);
    };
    const mo = new MutationObserver((mutations) => {
      if (mutations.every((m) => {
        const node = m.target;
        const elNode = node && (node.nodeType === 1 ? node : node.parentElement);
        return !!(elNode && elNode.closest && elNode.closest('[data-sce-swui]'));
      })) {
        return;
      }
      recheck();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    window.setInterval(() => {
      if (!drag) sync();
    }, 900);
    document.addEventListener('click', onNativeBarClick, true);
    document.addEventListener('keydown', onFilterKey);
    window.addEventListener('resize', () => {
      const btn = document.querySelector('sl-studiewijzer-filter-button');
      if (filterMenu && btn) placeFilter(btn);
    });
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);

    /* de klok: statussen en planning kunnen uit een ander tabblad komen */
    window.setInterval(() => {
      if (started && section) render();
    }, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  /* ---------------------------------------------------------------- */
  /* haakjes voor de tests                                            */
  /* ---------------------------------------------------------------- */

  window.__SCE_SWUI__ = {
    version: VERSION,
    mode,
    mount: () => sync(),
    open: () => mount(),
    close: () => {
      unmount();
      return true;
    },
    week: () => selectedWeek,
    setWeek: (key) => {
      picked = true;
      selectedWeek = key;
      render();
      return selectedWeek;
    },
    nextWeek: () => goWeek(1),
    prevWeek: () => goWeek(-1),
    /* De panelen van SOMtoday houden hun eigen maat: wij meten en rekken
       daar niets op. Deze teller blijft bestaan voor de tests. */
    panes: () => ({ runs: 0, scans: 0, log: [], klaar: 0 }),
    goToday,
    pick: (id) => {
      pickTask(id);
      return selected;
    },
    /* hetzelfde detail (status, studie, notitie) als wanneer je op de taak klikt */
    detail: (id) => {
      const api = hook();
      if (api && api.openDetailById) api.openDetailById(id);
      return !!api;
    },
    picked: () => selected,
    status: () => ({
      ready: !!started,
      mode: mode(),
      week: selectedWeek,
      mounted: !!section,
      /* hoe lang we de pagina nog bovenaan houden, en of de leerling zelf al
         iets heeft gedaan (dan laten we hem met rust) */
      topGuard: () => ({
        touched: userTouched,
        active: guardActive(),
        msLeft: Math.max(0, guardDeadline - Date.now()),
        runs: topRuns,
        y: Math.round(window.scrollY),
      }),
      tasks: lastData.tasks.length,
      open: lastData.tasks.filter((t) => !t.done && t.weekKey === selectedWeek).length,
      done: lastData.tasks.filter((t) => t.done && t.weekKey === selectedWeek).length,
      planned: lastData.tasks.reduce(
        (n, t) => n + t.moments.filter((m) => (m.week || t.weekKey) === selectedWeek).length,
        0
      ),
      hidden: !!(root && root.querySelector('[data-sce-swui-hide]')),
      headerVisible: !!(() => {
        const h = root && root.querySelector('sl-studiewijzer-weken-header');
        return h && getComputedStyle(h).display !== 'none';
      })(),
      selected,
    }),
    plan: (id, day, slot) => planAt(id, selectedWeek, day, slot),
    unplan,
    setDone,
    openStatus: (id) => {
      const row = section && section.querySelector(`.sce-swui-task[data-id="${CSS.escape(id)}"]`);
      const btn = row && row.querySelector('[data-act="status"]');
      const api = hook();
      if (!btn || !api || !api.openStatusMenu) return false;
      api.openStatusMenu(id, btn);
      return true;
    },
    /* filteren (tests en handmatig spelen) */
    filter: () => ({ types: filter.types.slice(), subjects: filter.subjects.slice(), active: filterActive() }),
    setFilter: (next) => {
      const raw = next || {};
      filter = {
        types: Array.isArray(raw.types) ? raw.types.filter((t) => FILTER_TYPES.some((x) => x.id === t)) : [],
        subjects: Array.isArray(raw.subjects) ? raw.subjects.slice() : [],
      };
      saveFilter();
      render(true);
      paintFilterMenu();
      syncFilterChip();
      return { types: filter.types.slice(), subjects: filter.subjects.slice() };
    },
    clearFilter: () => {
      clearFilter();
      return true;
    },
    openFilter: (anchor) => openFilter(anchor || document.querySelector('sl-studiewijzer-filter-button')),
    closeFilter: () => {
      closeFilter();
      return true;
    },
    subjects: () => [...knownSubjects].sort((a, b) => a.localeCompare(b, 'nl')),
    refresh: () => render(true),
    sig: () => dataSig(allTasks()),
    firstFreeSlot: () => firstFreeSlot(lastData.tasks, selectedWeek),
    days: () => daysOf(selectedWeek),
  };
})();
