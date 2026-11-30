/* =====================================================================
 * SOMtoday Studiewijzer — statussen & notities (content script, v2.1)
 *
 * Built against the real /studiewijzer DOM (Blink snapshot):
 *
 *   sl-studiewijzer
 *     └ sl-studiewijzer-weken-header
 *          └ .actiepanel
 *               ├ .container.links   (maand, ←/→, Vandaag, Filteren)
 *               └ .container.rechts  (hmy-button.inleveropdrachten-btn,
 *                                     .studiemateriaal-btn, .weekend-toggle, …)
 *     └ sl-studiewijzer-weken
 *          └ sl-studiewijzer-week[data-week="2026~44"]
 *               ├ .week > .header            (Weektaken · Week 44)
 *               ├ sl-studiewijzer-items      (weektaken)
 *               └ sl-studiewijzer-dag × 5
 *                    ├ .dag-header[aria-label="Maandag 26 oktober 2 van 2 items afgevinkt"]
 *                    └ sl-studiewijzer-items[data-testid="dagitems"]
 *                         └ sl-studiewijzer-item
 *                              ├ i.type[icon=huiswerk|toets|inleveropdracht|toetsGroot]
 *                              ├ .info[aria-label="WEEKtaak, huiswerk, aard.
 *                              │        kunde, niet afgevinkt, <volledige tekst>"]
 *                              │    ├ .titel
 *                              │    └ .omschrijving
 *                              └ hmy-checkbox > label > input[type=checkbox]
 *
 * Features
 *   1. "Modus" knop naast Inleveropdrachten: normaal (checkbox werkt zoals
 *      altijd) of status (klik op de checkbox opent het statusmenu).
 *   2. Statusmenu: rood = nog niet begonnen, oranje = mee bezig, geel = bijna
 *      klaar, groen = klaar (vinkt de les op de normale manier af).
 *   3. Klik op een taak → detailvenster met alle tekst/instructies en daaronder
 *      een notitieveld dat automatisch bewaard wordt.
 *
 * Alles lokaal (chrome.storage.local), alles in SOMtoday's design tokens.
 * ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_SW_LOADED__) return;
  window.__SCE_SW_LOADED__ = true;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceState';

  /* Status definitions: the four colours the school uses everywhere else. */
  const STATUSES = [
    {
      id: 'rood',
      label: 'Nog niet begonnen',
      hint: 'Ik moet dit nog doen',
      token: 'negative',
    },
    {
      id: 'oranje',
      label: 'Mee bezig',
      hint: 'Begonnen, nog niet af',
      token: 'warning',
    },
    {
      id: 'geel',
      label: 'Bijna klaar',
      hint: 'Alleen de laatste stap',
      token: 'accent',
    },
    {
      id: 'groen',
      label: 'Klaar',
      hint: 'Afvinken zoals normaal',
      token: 'positive',
    },
  ];
  const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));

  const ICONS = {
    dot: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.7 21.6 23.6 7.5c.5-.5.6-1.4 0-2l-2.7-3a1.4 1.4 0 0 0-2.1 0L9.8 11.9a1.4 1.4 0 0 1-2 0L5.4 9.3a1.4 1.4 0 0 0-2 0L.4 12.3a1.5 1.5 0 0 0 0 2l7.3 7.3c.5.5 1.4.5 2 0"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>',
    mode: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15z"/><path d="M12 5.5a6.5 6.5 0 0 1 0 13z"/></svg>',
    /* drie korte regels: de compacte weergave */
    compact: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v2.4H3zM3 10.8h18v2.4H3zM3 16.6h13v2.4H3z"/></svg>',
  };

  const TYPE_LABELS = {
    huiswerk: 'Huiswerk',
    toets: 'Toets',
    toetsGroot: 'Grote toets',
    inleveropdracht: 'Inleveropdracht',
  };

  /* ------------------------------------------------------------------ */
  /* helpers                                                            */
  /* ------------------------------------------------------------------ */

  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

  function parseIsoDate(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day, 12);
    return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
  }

  function formatDeadline(value) {
    const date = parseIsoDate(value);
    if (!date) return { short: '', full: '' };
    const months = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
    const year = date.getFullYear() === new Date().getFullYear() ? '' : ` ${date.getFullYear()}`;
    return {
      short: `${date.getDate()} ${months[date.getMonth()]}${year}`,
      full: new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }).format(date),
    };
  }

  function debounce(fn, ms) {
    let t = 0;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  function djb2(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  const isOurNode = (node) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(
      el &&
      el.closest &&
      el.closest(
        '.sce-sw-detail, .sce-sw-drawer, .sce-timer, .sce-toast, .sce-status-menu,' +
          '.sce-count, .sce-test-pill'
      )
    );
  };

  /* ------------------------------------------------------------------ */
  /* storage — shared key with the rooster module                      */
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

  function chromeSet(value) {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set(value, () => resolve(true));
      } catch (e) {
        resolve(false);
      }
    });
  }

  /* Keep whatever the rooster module stored: only fill in our own keys. */
  function normalizeState(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    return {
      ...s,
      version: s.version || 2,
      pages: s.pages && typeof s.pages === 'object' ? s.pages : {},
      settings: { pens: true, checkMode: 'normal', swStatus: false, ...(s.settings || {}) },
      notes: s.notes && typeof s.notes === 'object' ? s.notes : {},
      overview: s.overview && typeof s.overview === 'object' ? s.overview : {},
      statuses: s.statuses && typeof s.statuses === 'object' ? s.statuses : {},
      deadlines: s.deadlines && typeof s.deadlines === 'object' ? s.deadlines : {},
      /* subtaken: per taak een lijstje stapjes (max 30) */
      subtasks: s.subtasks && typeof s.subtasks === 'object' ? s.subtasks : {},
      study: s.study && typeof s.study === 'object' ? s.study : {},
      /* de toetsen die we zagen: de startpagina heeft er een eigen tegel voor
         ("Volgende toets") en hoeft daarvoor niet op deze pagina te zijn */
      tests: s.tests && typeof s.tests === 'object' && Array.isArray(s.tests.items) ? s.tests : { items: [], savedAt: 0 },
      /* de openstaande taken van deze week(en): het rooster leest ze voor de
         huiswerkmodus (daar staat de studiewijzer niet) */
      tasks: s.tasks && typeof s.tasks === 'object' && Array.isArray(s.tasks.items) ? s.tasks : { items: [], savedAt: 0 },
    };
  }

  let state = normalizeState(null);
  const STUDY_STATE_KEYS = ['notes', 'overview', 'statuses', 'deadlines', 'subtasks', 'study', 'tests', 'tasks', 'customTasks'];
  const dirtySettings = new Set();
  let stateWriteQueue = Promise.resolve();

  const copyState = (value) => {
    try { return JSON.parse(JSON.stringify(value || {})); } catch (e) { return {}; }
  };

  function mergeStudyState(latestRaw, snapshot, dirtyKeys) {
    const latest = normalizeState(latestRaw);
    const merged = { ...latest };
    STUDY_STATE_KEYS.forEach((key) => { merged[key] = snapshot[key]; });
    const settings = { ...(latest.settings || {}) };
    dirtyKeys.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(snapshot.settings || {}, key)) settings[key] = snapshot.settings[key];
      else delete settings[key];
    });
    merged.settings = settings;
    return merged;
  }

  function markSettingDirty(key) {
    dirtySettings.add(key);
  }

  async function readState() {
    if (storageKind === 'chrome') {
      const raw = await chromeGet(STORE_KEY);
      return normalizeState(raw && raw[STORE_KEY]);
    }
    try {
      return normalizeState(JSON.parse(localStorage.getItem(STORE_KEY) || 'null'));
    } catch (e) {
      return normalizeState(null);
    }
  }

  function persistStudyState() {
    const snapshot = copyState(state);
    const dirty = new Set(dirtySettings);
    const releaseDirty = () => {
      dirty.forEach((key) => {
        if (JSON.stringify(state.settings[key]) === JSON.stringify(snapshot.settings[key])) dirtySettings.delete(key);
      });
    };
    const announce = (merged) => {
      try { document.dispatchEvent(new CustomEvent('sce:state-updated', { detail: { state: merged } })); } catch (e) { /* noop */ }
    };
    if (storageKind === 'chrome') {
      stateWriteQueue = stateWriteQueue.catch(() => {}).then(async () => {
        const stored = await chromeGet(STORE_KEY);
        const latestRaw = stored && stored[STORE_KEY] ? stored[STORE_KEY] : {};
        const merged = mergeStudyState(latestRaw, snapshot, dirty);
        const ok = await chromeSet({ [STORE_KEY]: merged });
        if (ok) {
          releaseDirty();
          announce(merged);
        }
      });
      return stateWriteQueue;
    }
    try {
      let latestRaw = {};
      try { latestRaw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { /* fresh state */ }
      const merged = mergeStudyState(latestRaw, snapshot, dirty);
      localStorage.setItem(STORE_KEY, JSON.stringify(merged));
      releaseDirty();
      announce(merged);
    } catch (e) { /* quota */ }
    return undefined;
  }

  const saveState = debounce(persistStudyState, 120);
  const saveStateNow = persistStudyState;

  /* De statusmodus is een instelling geworden (Instellingen → Studiewijzer).
     Oudere versies bewaarden hem als `checkMode: 'status'`; die waarde telt
     nog steeds mee, zodat niemand zijn keuze kwijt is. */
  const mode = () =>
    state.settings.swStatus === true || state.settings.checkMode === 'status' ? 'status' : 'normaal';

  /* Instellingen: alles staat in hetzelfde settings-blok als de rest van de
     extensie (zie settings.js). Ontbreekt een sleutel, dan staat hij aan. */
  const setting = (key, fallback = true) =>
    state.settings && typeof state.settings[key] === 'boolean' ? state.settings[key] : fallback;
  const noteFor = (id) => (state.notes[id] || '').trim();
  const statusFor = (id) => state.statuses[id] || '';

  /* ------------------------------------------------------------------ */
  /* subtaken                                                           */
  /* ------------------------------------------------------------------ */

  const SUBTASK_MAX = 30;
  /* concept-tekst per taak: wat je typt gaat niet verloren als SOMtoday zijn
     detail opnieuw opbouwt */
  const drafts = new Map();

  const subtasksFor = (id) => (Array.isArray(state.subtasks[id]) ? state.subtasks[id] : []);
  const subtaskCount = (id) => subtasksFor(id).length;

  function addSubtask(id, text) {
    const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!clean) return null;
    const lijst = subtasksFor(id).slice();
    if (lijst.length >= SUBTASK_MAX) return null;
    const item = { id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, text: clean.slice(0, 120), done: false };
    lijst.push(item);
    state.subtasks[id] = lijst;
    saveStateNow();
    return item;
  }

  function removeSubtask(id, subId) {
    const lijst = subtasksFor(id).filter((s) => s.id !== subId);
    if (lijst.length) state.subtasks[id] = lijst;
    else delete state.subtasks[id];
    saveStateNow();
  }

  /* Een subtaak afvinken. Zijn álle subtaken klaar en staat de instelling
     "Alle subtaken af = taak af" aan, dan is de taak zelf ook klaar. Staat
     die uit (de standaard), dan blijft de taak open tot je hem zelf afvinkt —
     een gemiste stapje mag je nooit je huiswerk laten afvinken. */
  function setSubtaskDone(id, subId, done) {
    const lijst = subtasksFor(id).map((s) => (s.id === subId ? { ...s, done: !!done } : s));
    state.subtasks[id] = lijst;
    saveStateNow();
    const rec = recById(id);
    const alleKlaar = lijst.length > 0 && lijst.every((s) => s.done);
    if (rec && alleKlaar && setting('swSubtasksDone', false) && !rec.done) {
      applyDone(rec, true);
      saveStateNow();
      renderAll();
      if (roosterStarted) paintRoosterStacks();
    }
    return lijst;
  }

  /* De taak is klaar (of weer open): dan gaan de subtaken mee. Afvinken vinkt
     alles af; weer openzetten laat ze staan zoals ze stonden — je hoeft je
     werk niet opnieuw te doen omdat je de taak even terugzette. */
  function syncSubtasksDone(id, done) {
    if (!done) return;
    const lijst = subtasksFor(id);
    if (!lijst.length || lijst.every((s) => s.done)) return;
    state.subtasks[id] = lijst.map((s) => ({ ...s, done: true }));
    saveStateNow();
  }

  /* ------------------------------------------------------------------ */
  /* reading tasks                                                      */
  /* ------------------------------------------------------------------ */

  function dayLabel(item) {
    const dag = item.closest('sl-studiewijzer-dag');
    if (!dag) return 'Weektaken';
    const header = dag.querySelector('.dag-header');
    const raw = header ? header.getAttribute('aria-label') || norm(header.textContent) : '';
    // "Maandag 26 oktober 2 van 2 items afgevinkt" → "Maandag 26 oktober"
    const cleaned = norm(raw).replace(/\s*\d+\s*van\s*\d+\s*items?\s*afgevinkt.*$/i, '').trim();
    if (cleaned) return cleaned;
    const num = header && header.querySelector('.datum');
    return num ? norm(num.textContent) : 'Dagtaak';
  }

  function readItem(item) {
    const info = item.querySelector('.info');
    const label = (info && info.getAttribute('aria-label')) || '';
    const m = label.match(/^([^,]*),\s*([^,]*),\s*([^,]*),\s*([^,]*),\s*([\s\S]*)$/);

    const typeIcon = item.querySelector('.type');
    const iconName = typeIcon ? typeIcon.getAttribute('icon') || '' : '';
    const titelEl = item.querySelector('.titel');
    const omschrEl = item.querySelector('.omschrijving');

    const kind = m ? norm(m[1]) : '';
    const type = m ? norm(m[2]) : TYPE_LABELS[iconName] || '';
    const titleText = titelEl
      ? norm(
          [...titelEl.childNodes]
            .map((node) => node.textContent)
            .join('')
        )
      : '';
    const subject = m && norm(m[3]) ? norm(m[3]) : titleText;
    /* let op: "niet afgevinkt" bevat óók het woord "afgevinkt" */
    const done = m
      ? /afgevinkt/i.test(m[4]) && !/niet\s+afgevinkt/i.test(m[4])
      : item.classList.contains('afgevinkt');
    const text = m && norm(m[5])
      ? norm(m[5])
      : omschrEl
        ? norm(
            [...omschrEl.childNodes]
              .filter((node) => !(node.nodeType === 1 && node.classList && node.classList.contains('sce-test-pill')))
              .map((node) => node.textContent)
              .join('')
          )
        : '';

    const week = item.closest('sl-studiewijzer-week');
    const weekRaw = week ? week.getAttribute('data-week') || '' : '';
    const weekNum = weekRaw.includes('~') ? weekRaw.split('~')[1] : weekRaw;
    const day = dayLabel(item);

    // identical tasks can appear twice in one day, so add the occurrence
    const base = djb2(`${kind}|${type}|${subject}|${text}`);
    let occurrence = 0;
    const siblings = item.parentElement
      ? [...item.parentElement.querySelectorAll(':scope > sl-studiewijzer-item')]
      : [];
    for (const sib of siblings) {
      if (sib === item) break;
      const info = sib.querySelector('.info');
      const l = (info && info.getAttribute('aria-label')) || '';
      const mm = l.match(/^([^,]*),\s*([^,]*),\s*([^,]*),\s*([^,]*),\s*([\s\S]*)$/);
      const h = djb2(`${mm ? norm(mm[1]) : ''}|${mm ? norm(mm[2]) : ''}|${mm ? norm(mm[3]) : ''}|${mm ? norm(mm[5]) : ''}`);
      if (h === base) occurrence += 1;
    }

    const id = `${weekRaw || 'w'}|${day}|${base}-${occurrence}`;

    return {
      el: item,
      id,
      kind: kind || (item.closest('sl-studiewijzer-dag') ? 'DAGtaak' : 'WEEKtaak'),
      type: type || 'huiswerk',
      typeLabel: TYPE_LABELS[iconName] || TYPE_LABELS[type] || (type ? type : 'Taak'),
      subject: subject || 'Taak',
      text,
      /* zonder het "Toets"-etiketje dat wij er zelf in zetten, anders wordt
         dat deel van de titel (en van de toetsenlijst) */
      summary: omschrEl
        ? norm(
            [...omschrEl.childNodes]
              .filter((node) => !(node.nodeType === 1 && node.classList && node.classList.contains('sce-test-pill')))
              .map((node) => node.textContent)
              .join('')
          )
        : '',
      overview: state.overview[id] || '',
      done,
      week: weekNum ? `Week ${weekNum}` : '',
      day,
      deadline: state.deadlines[id] || '',
    };
  }

  function allItems() {
    return [...document.querySelectorAll('sl-studiewijzer-item')];
  }

  function itemFor(el) {
    return el && el.closest ? el.closest('sl-studiewijzer-item') : null;
  }

  /* ------------------------------------------------------------------ */
  /* rendering the status on a task                                     */
  /* ------------------------------------------------------------------ */

  function decorate(item, rec) {
    // staat "Statuskleuren" uit, dan blijft de lijst zoals SOMtoday hem maakt
    if (!setting('swColors')) {
      item.classList.remove('sce-status', ...STATUSES.map((st) => `sce-status-${st.id}`));
      item.removeAttribute('data-sce-status');
      delete item.dataset.sceStatus;
      const oldDot = item.querySelector('.sce-status-dot');
      if (oldDot) oldDot.remove();
      const oldIcon = item.querySelector('.sce-note-icon');
      if (oldIcon) oldIcon.remove();
      return;
    }

    const status = statusFor(rec.id);
    const note = noteFor(rec.id);

    item.classList.remove('sce-status', 'sce-status-rood', 'sce-status-oranje', 'sce-status-geel', 'sce-status-groen');
    if (status) {
      item.dataset.sceStatus = status;
      item.setAttribute('data-sce-status', status);
      item.classList.add('sce-status', `sce-status-${status}`);
      // green means done, so the row looks exactly like a normally checked
      // task; any other colour replaces SOMtoday's "done" tint
      if (status === 'groen') item.classList.add('afgevinkt');
      else item.classList.remove('afgevinkt');
    } else {
      delete item.dataset.sceStatus;
      item.removeAttribute('data-sce-status');
    }

    const titel = item.querySelector('.titel');

    // coloured dot in front of the subject
    let dot = item.querySelector('.sce-status-dot');
    if (status) {
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'sce-status-dot';
        dot.setAttribute('data-sce-sw', '1');
      }
      dot.dataset.status = status;
      dot.title = `Status: ${STATUS_BY_ID[status].label}`;
      dot.setAttribute('aria-label', `Status: ${STATUS_BY_ID[status].label}`);
      dot.setAttribute('role', 'img');
      if (titel && titel.firstElementChild !== dot) titel.insertBefore(dot, titel.firstChild);
    } else if (dot) {
      dot.remove();
      dot = null;
    }

    // een taak met een notitie krijgt een klein potloodje achter de titel,
    // zodat je hem in de lijst terugvindt (de notitie zelf staat rechts)
    const icon = item.querySelector('.sce-note-icon');
    if (note && titel && setting('swNotes')) {
      let pen = icon;
      if (!pen) {
        pen = document.createElement('span');
        pen.className = 'sce-note-icon';
        pen.setAttribute('data-sce-sw', '1');
      }
      const html = ICONS.note;
      if (pen.innerHTML !== html) pen.innerHTML = html;
      pen.title = 'Deze taak heeft een notitie';
      pen.setAttribute('aria-label', 'Heeft een notitie');
      pen.setAttribute('role', 'img');
      if (titel.lastElementChild !== pen) titel.appendChild(pen);
    } else if (icon) {
      icon.remove();
    }

    const checkbox = item.querySelector('hmy-checkbox');
    if (checkbox) {
      checkbox.classList.toggle('sce-has-status', !!status);
      if (status) {
        const s = STATUS_BY_ID[status];
        checkbox.style.setProperty('--sce-status-color', `var(--sce-c-${s.id})`);
        checkbox.setAttribute('title', `Status: ${s.label}`);
      } else {
        checkbox.style.removeProperty('--sce-status-color');
        checkbox.removeAttribute('title');
      }
    }
  }

  /* Een toets valt op: een klein rood etiket in de rij, en het toets-icoon
     kleurt mee. Geldt voor "toets" én "grote toets" — je wilt ze allebei in
     één oogopslag zien. */
  function markTest(item, rec) {
    const on = setting('swTests') && isTest(rec);
    const titel = item.querySelector('.titel');
    let pill = item.querySelector('.sce-test-pill');

    if (!on) {
      if (pill) pill.remove();
      item.classList.remove('sce-test');
      return;
    }

    item.classList.add('sce-test');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'sce-test-pill';
      pill.setAttribute('data-sce-sw', '1');
    }
    // de tweede regel is vrij: daar past het etiket zonder dat het de titel
    // (en het potloodje van een notitie) wegdrukt
    const line = item.querySelector('.omschrijving') || titel || item.querySelector('.info');
    // niet elke ronde opnieuw invoegen: dat lokt een mutatie (en dus een
    // nieuwe ronde) uit zonder dat er iets verandert
    if (line && pill.parentElement !== line) line.insertBefore(pill, line.firstChild);
    const big = rec.type === 'toetsGroot' || /grote/i.test(rec.typeLabel || '') || /grote\s*toets/i.test(rec.type || '');
    const label = big ? 'Grote toets' : 'Toets';
    if (pill.textContent !== label) pill.textContent = label;
    pill.title = `${label} — hier moet je voor leren`;
  }

  /* Kleine teller bij de week en bij elke dag: "3/8". Klein genoeg om niet in
     de weg te zitten, groot genoeg om te zien of je bij bent. */
  function paintCounters() {
    if (!setting('swCounters')) {
      document.querySelectorAll('.sce-count').forEach((n) => n.remove());
      return 0;
    }
    let painted = 0;

    const count = (list) => {
      const items = list ? [...list.querySelectorAll(':scope > sl-studiewijzer-item')] : [];
      const done = items.filter((i) => i.classList.contains('afgevinkt')).length;
      return { total: items.length, done };
    };

    document.querySelectorAll('sl-studiewijzer-week').forEach((week) => {
      const list = week.querySelector(':scope > .week sl-studiewijzer-items, :scope > sl-studiewijzer-items');
      const head = week.querySelector(':scope > .week > .header, :scope > .header');
      if (!head) return;
      const { total, done } = count(list);
      let chip = head.querySelector('.sce-count');
      if (!total) {
        if (chip) chip.remove();
        return;
      }
      if (!chip) {
        chip = document.createElement('span');
        chip.className = 'sce-count';
        chip.setAttribute('data-sce-sw', '1');
        // tussen de titel en "Week 44", zodat de kop blijft staan waar hij stond
        const sub = head.querySelector(':scope > .sub-title');
        if (sub) head.insertBefore(chip, sub);
        else head.appendChild(chip);
      }
      head.classList.add('sce-has-count');
      const label = `${done}/${total}`;
      const doneNow = done === total ? 'ja' : 'nee';
      if (chip.textContent !== label) chip.textContent = label;
      const hint = `${done} van ${total} weektaken afgevinkt`;
      if (chip.title !== hint) chip.title = hint;
      if (chip.dataset.done !== doneNow) chip.dataset.done = doneNow;
      painted += 1;
    });

    document.querySelectorAll('sl-studiewijzer-dag').forEach((dag) => {
      const list = dag.querySelector(':scope > sl-studiewijzer-items');
      const head = dag.querySelector(':scope > .dag-header');
      if (!head) return;
      const { total, done } = count(list);
      let chip = head.querySelector('.sce-count');
      if (!total) {
        if (chip) chip.remove();
        return;
      }
      if (!chip) {
        chip = document.createElement('span');
        chip.className = 'sce-count sce-count--dag';
        chip.setAttribute('data-sce-sw', '1');
        head.appendChild(chip);
      }
      const label = `${done}/${total}`;
      const doneNow = done === total ? 'ja' : 'nee';
      if (chip.textContent !== label) chip.textContent = label;
      const hint = `${done} van ${total} taken afgevinkt`;
      if (chip.title !== hint) chip.title = hint;
      if (chip.dataset.done !== doneNow) chip.dataset.done = doneNow;
      painted += 1;
    });

    document.documentElement.dataset.sceSwCounters = String(painted);
    return painted;
  }

  function renderAll() {
    const items = allItems();
    items.forEach((item) => {
      try {
        const rec = readItem(item);
        item.dataset.sceSwId = rec.id;
        decorate(item, rec);
        markTest(item, rec);
      } catch (err) {
        /* never break the page */
      }
    });
    paintCounters();
    updateModeButton();
    document.documentElement.dataset.sceSwItems = String(items.length);
    rememberTests(items);
    rememberTasks(items);
  }

  /* ------------------------------------------- de toetsen onthouden --- */

  const MONTH_INDEX = {
    januari: 0, februari: 1, maart: 2, april: 3, mei: 4, juni: 5,
    juli: 6, augustus: 7, september: 8, oktober: 9, november: 10, december: 11,
  };

  /* de maandag van een ISO-week (voor een weektaak zonder eigen dag) */
  function isoOfWeek(year, week) {
    const y = Number(year);
    const w = Number(week);
    if (!Number.isFinite(y) || !Number.isFinite(w) || w < 1 || w > 53) return '';
    const jan4 = new Date(Date.UTC(y, 0, 4));
    const day = (jan4.getUTCDay() + 6) % 7; // maandag = 0
    const monday = new Date(jan4.getTime() - day * 86400000 + (w - 1) * 7 * 86400000);
    const pad2 = (n) => String(n).padStart(2, '0');
    return `${monday.getUTCFullYear()}-${pad2(monday.getUTCMonth() + 1)}-${pad2(monday.getUTCDate())}`;
  }

  /* "Maandag 26 oktober" + het jaar uit `data-week="2026~44"` → 2026-10-26 */
  function isoOfDay(dayText, year) {
    const m = String(dayText || '').match(/(\d{1,2})\s+([a-z]+)/i);
    if (!m) return '';
    const num = Number(m[1]);
    const month = MONTH_INDEX[String(m[2]).toLowerCase()];
    if (!Number.isFinite(num) || month == null || !year) return '';
    const pad2 = (n) => String(n).padStart(2, '0');
    return `${year}-${pad2(month + 1)}-${pad2(num)}`;
  }

  /* Voor de startpagina: van elke toets het vak, het soort en de dag. Alleen
     de eerstvolgende twintig, zodat de opslag klein blijft. */
  function rememberTests(items) {
    const out = [];
    items.forEach((item) => {
      try {
        const rec = readItem(item);
        if (!isTest(rec)) return;
        if (rec.done) return;
        const week = item.closest('sl-studiewijzer-week');
        const raw = week ? week.getAttribute('data-week') || '' : '';
        const year = raw.includes('~') ? raw.split('~')[0] : '';
        const weekNo = raw.includes('~') ? raw.split('~')[1] : '';
        /* een dagtaak heeft een echte dag; een weektaak geldt voor de hele
           week, dus dan nemen we de maandag van die week */
        const exact = !!isoOfDay(rec.day, year);
        const iso = exact ? isoOfDay(rec.day, year) : isoOfWeek(year, weekNo);
        if (!iso) return;
        out.push({
          id: rec.id,
          subject: rec.subject,
          title: rec.summary || rec.text || '',
          type: rec.typeLabel || 'Toets',
          big: /grote/i.test(rec.type || rec.typeLabel || ''),
          day: rec.day,
          week: rec.week,
          exact,
          iso,
        });
      } catch (e) {
        /* één rare rij mag de rest niet tegenhouden */
      }
    });
    out.sort((a, b) => (a.iso === b.iso ? 0 : a.iso < b.iso ? -1 : 1));
    const list = out.slice(0, 20);
    const sig = JSON.stringify(list);
    if (state.tests && state.tests.signature === sig) return list;
    state.tests = { items: list, signature: sig, savedAt: Date.now() };
    saveState();
    return list;
  }

  /* Voor het rooster: welke taken staan er open? De huiswerkmodus op de
     roosterpagina laat ze zien als strookjes die je naar een uur sleept — en
     daar is de studiewijzer zelf niet geladen, dus bewaren we ze hier. Alleen
     wat je nog moet doen, met het vak, de titel en de week erbij. */
  function rememberTasks(items) {
    const out = [];
    items.forEach((item) => {
      try {
        const rec = readItem(item);
        if (rec.done) return;
        const weekEl = item.closest('sl-studiewijzer-week');
        const raw = weekEl ? weekEl.getAttribute('data-week') || '' : '';
        const year = raw.includes('~') ? raw.split('~')[0] : '';
        const weekNo = raw.includes('~') ? raw.split('~')[1] : '';
        const iso = isoOfDay(rec.day, year) || isoOfWeek(year, weekNo);
        out.push({
          id: rec.id,
          subject: rec.subject || 'School',
          title: norm(rec.summary || rec.text || '').slice(0, 120),
          day: rec.day || '',
          week: weekNo ? `Week ${weekNo}` : '',
          iso,
          deadline: state.deadlines[rec.id] || '',
          test: isTest(rec),
          kind: /inlever/i.test(rec.type || '') ? 'inlever' : 'huiswerk',
        });
      } catch (e) {
        /* één rare rij mag de rest niet tegenhouden */
      }
    });
    /* de eerstvolgende eerst; zonder datum achteraan */
    out.sort((a, b) => {
      if (a.iso && b.iso) return a.iso === b.iso ? 0 : a.iso < b.iso ? -1 : 1;
      return a.iso ? -1 : b.iso ? 1 : 0;
    });
    const nativeList = out.slice(0, 60);
    /* Migreer eigen taken die een oudere task-adder in de native cache zette.
       De DOM-scan mag die user data niet weggooien; voortaan staat die apart. */
    let migratedOwnTasks = false;
    const legacyOwn = state.tasks && Array.isArray(state.tasks.items)
      ? state.tasks.items.filter((task) => task && (task.custom === true || String(task.id || '').startsWith('sce-task-')))
      : [];
    if (legacyOwn.length) {
      const ownById = new Map(
        (Array.isArray(state.customTasks) ? state.customTasks : [])
          .filter((task) => task && task.id)
          .map((task) => [task.id, task])
      );
      legacyOwn.forEach((task) => {
        if (!ownById.has(task.id)) ownById.set(task.id, task);
      });
      state.customTasks = [...ownById.values()];
      migratedOwnTasks = true;
    }

    const sig = JSON.stringify(nativeList);
    if (state.tasks && state.tasks.signature === sig) {
      if (migratedOwnTasks) saveState();
      return nativeList;
    }
    state.tasks = { items: nativeList, signature: sig, savedAt: Date.now() };
    saveState();
    return nativeList;
  }

  /* de roosterpagina leest state.tasks; hier houdt de API hem ook actueel */
  const renderSoon = debounce(renderAll, 120);

  /* ------------------------------------------------------------------ */
  /* the "Modus" switch next to Inleveropdrachten                        */
  /* ------------------------------------------------------------------ */

  function modeHost() {
    return (
      document.querySelector('sl-studiewijzer-weken-header .container.rechts') ||
      document.querySelector('.actiepanel .container.rechts')
    );
  }

  /* De modus staat op <html>, zodat de CSS ook op het rooster weet waar hij
     aan toe is — daar staat de modusknoppenbalk van de studiewijzer niet. */
  function syncModeAttribute() {
    document.documentElement.dataset.sceSwMode = mode() === 'status' ? 'status' : 'normaal';
    // "Taken op het rooster" uit: de takenbalk van elke dag gaat weg (de CSS
    // doet het echte werk, zodat het ook meteen gebeurt)
    const taken = setting('roosterTaken') ? '1' : '0';
    if (document.documentElement.dataset.sceRoosterTaken !== taken) {
      document.documentElement.dataset.sceRoosterTaken = taken;
      if (taken === '0') closeRoosterTasks();
    }
    // de checkboxen in het takenlijstje gaan weg in statusmodus — tenzij je
    // ze in de instellingen terugzet
    document.documentElement.dataset.sceSwHideCb =
      mode() === 'status' && setting('roosterListCheckbox') ? '1' : '0';
    /* Kleine weergave: de beschrijvingen van SOMtoday's eigen lijst gaan weg
       (in de nieuwe weergave doet de CSS van die kaartjes hetzelfde). */
    document.documentElement.dataset.sceSwKlein = klein() ? '1' : '0';
  }

  /* dezelfde schakelaar als de knop in onze eigen balk: swCompact */
  const klein = () => state.settings.swCompact === true;

  /* De knop "Modus" in de balk: direct links van "+ Inleveropdrachten".
     Hij schakelt tussen normaal aanvinken en de vier statussen en licht op
     als de statusmodus aan staat. */
  function buildModeButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sce-btn sce-btn--tertiary sce-sw-mode';
    btn.innerHTML =
      `${ICONS.mode}<span class="sce-sw-mode-label">Modus</span>` +
      `<span class="sce-sw-mode-state"></span>`;
    btn.addEventListener('click', () => {
      const next = mode() !== 'status';
      state.settings.swStatus = next;
      state.settings.checkMode = next ? 'status' : 'normaal';
      markSettingDirty('swStatus');
      markSettingDirty('checkMode');
      saveStateNow();
      syncModeAttribute();
      updateModeButton();
      if (started) renderAll();
      if (roosterStarted) paintRoosterStacks();
      toast(next ? 'Modus: status — kies een kleur bij elke taak' : 'Modus: normaal — het vakje vinkt weer aan');
    });
    return btn;
  }

  /* Kleine weergave wordt via Instellingen → Studiewijzer geregeld; de
     actiebalk bevat alleen de functies die bij de lijst zelf horen. */
  function updateModeButton() {
    syncModeAttribute();
    const host = modeHost();
    if (!host) return;
    host.querySelectorAll('.sce-sw-klein').forEach((btn) => btn.remove());
    let btn = host.querySelector('.sce-sw-mode');
    if (!btn) {
      btn = buildModeButton();
      /* precies de plek van de knop in deze build: vóór Inleveropdrachten */
      const inlever = host.querySelector('.inleveropdrachten-btn');
      if (inlever && inlever.parentElement === host) host.insertBefore(btn, inlever);
      else host.appendChild(btn);
    }
    const on = mode() === 'status';
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
    /* alleen schrijven als het echt anders is: elke tekstwijziging is een
       DOM-mutatie, en die zet de waarnemer weer aan het werk (eindeloos
       heen en weer schilderen) */
    const tekst = on ? ': status' : ': normaal';
    const stateEl = btn.querySelector('.sce-sw-mode-state');
    if (stateEl && stateEl.textContent !== tekst) stateEl.textContent = tekst;
    const titel = on
      ? 'Modus: status — een klik op het vakje opent de vier kleuren'
      : 'Modus: normaal — het vakje vinkt aan en af, zoals altijd';
    if (btn.title !== titel) btn.title = titel;
    if (btn.getAttribute('aria-label') !== titel) btn.setAttribute('aria-label', titel);
  }

  /* ------------------------------------------------------------------ */
  /* status menu                                                        */
  /* ------------------------------------------------------------------ */

  let menu = null;
  let menuItem = null;
  let menuAnchor = null;
  /* net geopend: een scroll die daar meteen achteraan komt is de klik zelf
     (de browser scrolt de rij nog even in beeld) en mag het menu niet sluiten */
  let menuOpenedAt = 0;

  function closeMenu() {
    if (menu) menu.remove();
    menu = null;
    menuItem = null;
    if (menuAnchor) {
      menuAnchor.setAttribute('aria-expanded', 'false');
      menuAnchor = null;
    }
  }

  function buildMenu(rec) {
    const wrap = document.createElement('div');
    wrap.className = 'sce-status-menu';
    wrap.setAttribute('role', 'menu');
    wrap.setAttribute('aria-label', 'Status van deze taak');

    const head = document.createElement('p');
    head.className = 'sce-status-menu-head';
    head.textContent = 'Status';
    wrap.appendChild(head);

    const active = statusFor(rec.id);

    STATUSES.forEach((s) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'sce-status-option';
      row.dataset.status = s.id;
      row.setAttribute('role', 'menuitemradio');
      row.setAttribute('aria-checked', String(active === s.id));
      row.innerHTML = `
        <span class="sce-status-swatch" data-status="${s.id}" aria-hidden="true">${ICONS.check}</span>
        <span class="sce-status-text">
          <span class="sce-status-label">${s.label}</span>
          <span class="sce-status-hint">${s.hint}</span>
        </span>
        <span class="sce-status-tick" aria-hidden="true">${ICONS.check}</span>`;
      row.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        /* "Klaar" op een taak die al klaar is: weer open. Zo kun je met één
           knop zowel afvinken als terugzetten (de nieuwe weergave heeft geen
           los vinkje meer). */
        if (s.id === 'groen' && rec.done) {
          if (rec.custom) chooseStatus(rec, '');
          else reopenTask(rec);
          closeMenu();
          return;
        }
        chooseStatus(rec, active === s.id ? '' : s.id);
        closeMenu();
      });
      wrap.appendChild(row);
    });

    const foot = document.createElement('button');
    foot.type = 'button';
    foot.className = 'sce-status-clear';
    foot.setAttribute('role', 'menuitem');
    foot.textContent = active ? 'Status wissen' : 'Sluiten';
    foot.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (active) chooseStatus(rec, '');
      closeMenu();
    });
    wrap.appendChild(foot);

    wrap.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closeMenu();
        return;
      }
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      ev.preventDefault();
      const rows = [...wrap.querySelectorAll('.sce-status-option, .sce-status-clear')];
      const i = rows.indexOf(document.activeElement);
      const next = ev.key === 'ArrowDown' ? rows[(i + 1) % rows.length] : rows[(i - 1 + rows.length) % rows.length];
      next.focus();
    });

    return wrap;
  }

  function openMenuForRecord(anchor, rec, item, ev) {
    closeMenu();
    menuItem = item || null;
    menuAnchor = anchor;
    menu = buildMenu(rec);
    document.body.appendChild(menu);
    menuOpenedAt = Date.now();

    // anchor to the status button, but keep it inside the viewport
    const rect = anchor.getBoundingClientRect();
    const box = menu.getBoundingClientRect();
    const pad = 8;
    let left = Math.min(Math.max(pad, rect.right - box.width), window.innerWidth - box.width - pad);
    let top = rect.bottom + 6;
    if (top + box.height > window.innerHeight - pad) top = rect.top - box.height - 6;
    if (top < pad) top = Math.min(window.innerHeight - box.height - pad, rect.bottom + 6);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(Math.max(pad, top))}px`;

    anchor.setAttribute('aria-expanded', 'true');
    const first = menu.querySelector('.sce-status-option[aria-checked="true"]') || menu.querySelector('.sce-status-option');
    if (first) first.focus({ preventScroll: true });
    if (ev) ev.stopPropagation();
  }

  function openMenu(anchor, item, ev) {
    openMenuForRecord(anchor, readItem(item), item, ev);
  }

  /* Afvinken doet SOMtoday zelf. We zetten niet alleen `checked` en gooien
     een event: we **klikken** het echte vinkje aan, precies zoals een
     leerling dat doet. SOMtoday's eigen component hoort die klik, stuurt de
     wijziging naar de server en dan staat de taak ook op je telefoon en je
     iPad afgevinkt — niet alleen hier in de extensie. Lukt de klik niet
     (ander component of een uitgezet vinkje), dan zetten we het vinkje alsnog
     rechtstreeks en laten we SOMtoday het via input/change weten. */
  const doneLog = { clicks: 0, fallback: 0, last: '', at: 0 };
  /* Onze eigen klik op het vinkje mag niet als "klik van de leerling" worden
     opgevat: in statusmodus zou ons statusmenu dan opengaan in plaats van dat
     het vinkje omzet. Deze teller zegt tegen de klikafhandeling: dit is van
     ons, laat SOMtoday het gewoon doen. */
  let nativeSyncDepth = 0;

  function setNativeChecked(item, checked) {
    const input = item.querySelector('hmy-checkbox input[type="checkbox"]');
    if (!input) return doneLog;

    if (input.checked !== checked && !input.disabled) {
      try {
        nativeSyncDepth += 1;
        input.click(); // dezelfde weg als de leerling: SOMtoday doet de rest
        nativeSyncDepth -= 1;
        if (input.checked === checked) {
          doneLog.clicks += 1;
          doneLog.last = checked ? 'aan' : 'uit';
          doneLog.at = Date.now();
        }
      } catch (e) {
        /* dan hieronder rechtstreeks */
      } finally {
        nativeSyncDepth = Math.max(0, nativeSyncDepth - 1);
      }
    }

    if (input.checked !== checked) {
      input.checked = checked;
      doneLog.fallback += 1;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      doneLog.last = checked ? 'aan (fallback)' : 'uit (fallback)';
      doneLog.at = Date.now();
    }

    // the tick lives on the sibling div (Angular class binding), keep it in sync
    const mark = item.querySelector('hmy-checkbox .checkmark');
    if (mark) {
      mark.classList.toggle('checked', checked);
      mark.classList.toggle('indeterminate', false);
    }
    return doneLog;
  }

  /* het echte vinkje, de aria-label en de "afgevinkt"-look van SOMtoday
     gelijkzetten — zonder aan de opgeslagen kleur te komen */
  function syncDoneLook(rec, done) {
    setNativeChecked(rec.el, !!done);
    const info = rec.el.querySelector('.info');
    if (info) {
      const label = info.getAttribute('aria-label') || '';
      const next = done
        ? label.replace(/niet\s+afgevinkt/i, 'afgevinkt')
        : /niet\s+afgevinkt/i.test(label)
          ? label
          : label.replace(/afgevinkt/i, 'niet afgevinkt');
      if (next !== label) info.setAttribute('aria-label', next);
    }
    rec.el.classList.toggle('afgevinkt', !!done);
  }

  /* afvinken of weer openzetten, inclusief de kleur */
  function applyDone(rec, done) {
    if (done) state.statuses[rec.id] = 'groen';
    else delete state.statuses[rec.id];
    syncDoneLook(rec, done);
    /* vink je de taak af, dan gaan alle subtaken mee */
    syncSubtasksDone(rec.id, !!done);
  }

  /* de taak weer openzetten (hetzelfde als het vinkje uitzetten) */
  function reopenTask(rec) {
    applyDone(rec, false);
    saveStateNow();
    try {
      document.dispatchEvent(new CustomEvent('sce:status', { detail: { id: rec.id, status: '' } }));
    } catch (e) {
      /* geen CustomEvent: dan niet */
    }
    renderAll();
    toast('Weer open');
  }

  function chooseStatus(rec, status) {
    if (status) state.statuses[rec.id] = status;
    else delete state.statuses[rec.id];
    saveStateNow();
    /* de nieuwe weergave (studiewijzer-ui.js) tekent mee */
    try {
      document.dispatchEvent(
        new CustomEvent('sce:status', { detail: { id: rec.id, status: status || '' } })
      );
    } catch (e) {
      /* geen CustomEvent: dan niet */
    }

    // Native rows also synchronize SOMtoday's own checkbox. Custom tasks only
    // live in local state and are rendered by studiewijzer-ui.js.
    if (rec.el) syncDoneLook(rec, status === 'groen');

    renderAll();
    toast(status ? `Status: ${STATUS_BY_ID[status].label}` : 'Status gewist');
  }

  /* ------------------------------------------------------------------ */
  /* detail: tekst, status, studieplanning en notities                   */
  /* ------------------------------------------------------------------ */
  /* SOMtoday opent bij een klik op een taak zijn eigen paneel aan de
     rechterkant. Dat paneel laten we met rust en we hangen ons blok er
     onderaan in. Lukt dat niet (andere versie of thema), dan schuift onze
     eigen lade van rechts in — nooit meer een venster midden op het scherm. */

  const DAY_KEYS = [
    ['ma', 'Maandag'],
    ['di', 'Dinsdag'],
    ['wo', 'Woensdag'],
    ['do', 'Donderdag'],
    ['vr', 'Vrijdag'],
  ];

  /* dezelfde lesuren als het rooster — tot en met het 9e uur, zodat je een
     studiemoment ook in het 8e of 9e uur kunt plannen … */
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

  /* … en de avond erachter: in de nieuwe weergave plan je tot 22:00 */
  const EVENING_TIMES = [
    [17 * 60, 18 * 60],
    [18 * 60, 19 * 60],
    [19 * 60, 20 * 60],
    [20 * 60, 21 * 60],
    [21 * 60, 22 * 60],
  ];

  const SLOT_TIMES = [...LESSON_TIMES, ...EVENING_TIMES];
  const isEveningSlot = (slot) => Number(slot) > LESSON_TIMES.length;

  const fmtShort = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
  const uid = () => Math.random().toString(36).slice(2, 8);

  /* Een toets of grote toets is iets om voor te leren. Op de echte pagina
     staat het soort niet altijd in het veld dat wij "type" noemen (de
     aria-label is daar anders opgebouwd), dus kijken we naar alles wat de rij
     over zichzelf zegt — anders verdwijnen de studie-knoppen. */
  const TEST_WORDS = /(toets|proefwerk|repetitie|examen|mondeling|practicum)/i;

  function testSignal(rec) {
    const el = rec.el;
    let label = '';
    let icon = '';
    if (el && el.querySelector) {
      const info = el.querySelector('.info');
      if (info) label = info.getAttribute('aria-label') || '';
      const typeIcon = el.querySelector('.type');
      if (typeIcon) icon = typeIcon.getAttribute('icon') || '';
    }
    return norm([rec.kind, rec.type, rec.typeLabel, rec.subject, rec.text, label, icon].join(' '));
  }

  function typeSaysTest(rec) {
    return [rec.kind, rec.type, rec.typeLabel].some((v) => v && TEST_WORDS.test(v));
  }

  /* weten we het soort? (een icoon of een gevuld typeveld) */
  function typeIsKnown(rec) {
    const el = rec.el;
    const icon = el && el.querySelector ? el.querySelector('.type') : null;
    const iconName = icon ? icon.getAttribute('icon') || '' : '';
    if (iconName) return true;
    return !!(rec.type && rec.type !== 'Taak');
  }

  const isTest = (rec) => {
    if (/inlever/i.test(rec.type || '')) return false;
    if (typeSaysTest(rec)) return true;
    // Het soort is bekend en zegt "geen toets": dan is het geen toets, ook al
    // staat het woord "toets" ergens in de opdrachttekst (bijv. "AK-P1-Toets").
    if (typeIsKnown(rec)) return false;
    // Geen bruikbaar soort: dan naar alles kijken wat de rij over zichzelf zegt.
    return TEST_WORDS.test(testSignal(rec));
  };

  const isHomework = (rec) =>
    /huiswerk/i.test(`${rec.type || ''} ${rec.typeLabel || ''}`) && !isTest(rec);

  let detail = null;
  let detailWatch = 0;
  let noteTimer = 0;
  let overviewTimer = 0;

  const NOTE_SAVE_LABEL = 'Opgeslagen';

  function studyFor(id) {
    if (!state.study[id] || typeof state.study[id] !== 'object') {
      state.study[id] = { perWeek: 0, moments: [] };
    }
    const study = state.study[id];
    if (!Array.isArray(study.moments)) study.moments = [];
    if (typeof study.perWeek !== 'number') study.perWeek = 0;
    return study;
  }

  function planMinutes() {
    const value = Number(state.settings && state.settings.swPlanuren);
    return [30, 45, 60].includes(value) ? value : 60;
  }

  function momentMinutes(moment) {
    const value = Number(moment && moment.minutes);
    return [30, 45, 60].includes(value) ? value : planMinutes();
  }

  function momentLabel(moment, index) {
    if (!moment.day) return `Studiemoment ${index + 1} · ${momentMinutes(moment)} min`;
    const name = (DAY_KEYS.find(([k]) => k === moment.day) || [, moment.day])[1];
    const times = SLOT_TIMES[(moment.slot || 1) - 1] || SLOT_TIMES[0];
    const week = moment.weekLabel || weekInfo(moment.week).label;
    const head = week ? `${week} · ` : '';
    const when = isEveningSlot(moment.slot) ? `avond · ${fmtShort(times[0])}` : `${moment.slot}e uur · ${fmtShort(times[0])}`;
    return `${head}${name} ${when} · ${momentMinutes(moment)} min`;
  }

  const weekKeyOf = (rec) => {
    const key = String(rec.id).split('|')[0] || '';
    return /^\d{4}~\d{1,2}$/.test(key) ? key : '';
  };

  /* ---------------------------------------------------------------- */
  /* weken: plannen kan tot drie weken vooruit, tot de toetsweek        */
  /* ---------------------------------------------------------------- */

  function isoWeekKey(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}~${week}`;
  }

  const sortKey = (key) => {
    const [y, w] = String(key || '').split('~').map(Number);
    return (y || 0) * 100 + (w || 0);
  };

  const weekInfo = (key) => {
    const week = String(key || '').split('~')[1] || '';
    return { week, label: week ? `Week ${week}` : '' };
  };

  // standaard de week van de toets zelf; die week staat altijd in de lijst
  function defaultWeekKey(rec) {
    const choices = weekChoices(rec);
    const task = weekKeyOf(rec);
    const hit = choices.find((c) => c.key === task);
    if (hit) return hit.key;
    return choices[0] ? choices[0].key : task;
  }

  function currentWeekKey() {
    const iso = isoWeekKey(new Date());
    // SOMtoday zet alle weken in de pagina; kijk welke er echt in beeld staat
    const shown = [...document.querySelectorAll('sl-studiewijzer-week[data-week]')]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.right > 8 && rect.left < window.innerWidth - 8;
      })
      .map((el) => el.getAttribute('data-week'))
      .filter(Boolean);
    // alleen geloven als die week in de buurt van vandaag ligt
    const near = shown.find((key) => Math.abs(sortKey(key) - sortKey(iso)) <= 2);
    return near || iso;
  }

  /* De weken waarin je een studiemoment kunt zetten: de week van nu en de
     drie weken daarna — en nooit verder dan de toets zelf. Ligt de toets
     verder weg, dan doet die week zelf ook mee (als vierde knop). */
  const PLAN_WEEKS = 4;

  function weekChoices(rec) {
    const taskWeek = weekKeyOf(rec);
    const now = currentWeekKey();
    const all = [...new Set(
      [...document.querySelectorAll('sl-studiewijzer-week[data-week]')]
        .map((el) => el.getAttribute('data-week'))
        .filter((k) => /^\d{4}~\d{1,2}$/.test(k))
        .concat([now, taskWeek].filter(Boolean))
    )].sort((a, b) => sortKey(a) - sortKey(b));

    const from = Math.max(0, all.indexOf(now));
    let list = all.slice(from, from + PLAN_WEEKS);
    if (taskWeek && sortKey(taskWeek) >= sortKey(now)) {
      if (list.includes(taskWeek)) {
        // niet verder plannen dan de toets zelf
        list = list.filter((key) => sortKey(key) <= sortKey(taskWeek));
      } else {
        // de toets ligt verder weg dan drie weken: die week doet alsnog mee
        list = [...list.slice(0, PLAN_WEEKS - 1), taskWeek].sort((a, b) => sortKey(a) - sortKey(b));
      }
    }
    return list.map((key) => ({
      key,
      week: weekInfo(key).week,
      label: weekInfo(key).label,
      now: key === now,
      task: key === taskWeek,
    }));
  }

  function timerOpen() {
    return !!(window.__SCE_TIMER__ && window.__SCE_TIMER__.open);
  }

  /* ---------------------------------------------------------- overzicht -- */

  /* SOMtoday's eigen beschrijving in het paneel terugzetten (na een taak met
     een eigen notitie kan het paneel zijn weggeweest en opnieuw opgebouwd) */
  function restoreNativeText() {
    document.querySelectorAll('[data-sce-sw-desc-hidden]').forEach((node) => {
      delete node.dataset.sceSwDescHidden;
      node.style.display = '';
    });
  }

  /* de elementen in het paneel van SOMtoday die de lange beschrijving van
     deze taak tonen — nooit ons eigen blok en nooit een ouder die de rest
     van het paneel meeneemt */
  function nativeTextNodes(rec) {
    const host = detail && detail.host;
    const own = detail && detail.el;
    if (!host || !own) return [];
    const needle = String(rec.text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
      .slice(0, 40);
    if (needle.length < 8) return [];
    const found = [];
    host.querySelectorAll('p, .omschrijving, .tekst, section, div').forEach((node) => {
      if (!node || node === own || own.contains(node) || node.contains(own)) return;
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (text && text.includes(needle)) found.push(node);
    });
    /* alleen het diepste element verbergen: een ouder zou de rest van het
       paneel meenemen */
    return found.filter((node) => !found.some((other) => other !== node && node.contains(other)));
  }

  /* Staat er een overzichtsnotitie, dan is díe de beschrijving: de lange tekst
     van SOMtoday verdwijnt (in ons blok én in het paneel eromheen) en jouw
     notitie komt ervoor in de plaats. Met de knop eronder haal je het origineel
     terug; die keuze onthouden we per taak zolang je op de pagina bent. */
  function applyOverview() {
    if (!detail || !detail.el) return;
    const rec = detail.rec;
    const box = detail.el;
    const own = String(state.overview[rec.id] || '').trim();
    const showOrig = !!(detail.showOrig && detail.showOrig[rec.id]);
    const hideText = !!own && !showOrig;

    /* met een eigen notitie is dit blok juist wél de plek waar de
       beschrijving staat — ook als SOMtoday hem zelf al toont */
    box.classList.toggle('sce-sw-ownnote-on', !!own);

    const ownBox = box.querySelector('[data-role="ownnote"]');
    const ownText = box.querySelector('[data-role="ownnote-text"]');
    const textEl = box.querySelector('[data-role="text"]');
    const empty = box.querySelector('[data-role="empty"]');
    const toggle = box.querySelector('[data-act="orig"]');

    const natives = nativeTextNodes(rec);
    /* SOMtoday's paneel laat de tekst zelf al zien? Dan zetten we hem niet
       nog een keer in ons blok — dubbel staat slordig */
    const nativeShowsText = natives.length > 0;

    if (ownText) ownText.textContent = own;
    if (ownBox) ownBox.hidden = !own;
    if (textEl) textEl.hidden = hideText || !rec.text || nativeShowsText;
    if (empty) empty.hidden = !!(own || rec.text);
    if (toggle) {
      toggle.hidden = !own || !rec.text;
      toggle.textContent = showOrig
        ? 'Verberg de beschrijving van SOMtoday'
        : 'Toon de beschrijving van SOMtoday';
      toggle.setAttribute('aria-expanded', String(showOrig));
    }

    restoreNativeText();
    if (hideText) {
      natives.forEach((node) => {
        node.dataset.sceSwDescHidden = '1';
        node.style.display = 'none';
      });
    }
  }

  /* ------------------------------------------------------------ bouwen -- */

  function buildDetailBlock() {
    const rec = detail.rec;
    const box = document.createElement('section');
    box.className = 'sce-sw-detail';
    box.setAttribute('data-sce-sw', '1');
    box.innerHTML = `
      <header class="sce-sw-head">
        <div class="sce-sw-headtext">
          <span class="sce-sw-type" data-role="type"></span>
          <h2 class="sce-sw-title" data-role="title"></h2>
          <p class="sce-sw-sub" data-role="sub"></p>
        </div>
        <button type="button" class="sce-sw-iconbtn" data-act="close" aria-label="Sluiten">${ICONS.close}</button>
      </header>
      <div class="sce-sw-body">
        <section class="sce-sw-section sce-sw-textsection">
          <div class="sce-sw-ownnote" data-role="ownnote" hidden>
            <span class="sce-sw-ownnote-tag">eigen notitie</span>
            <p class="sce-sw-ownnote-text" data-role="ownnote-text"></p>
          </div>
          <p class="sce-sw-text" data-role="text"></p>
          <p class="sce-sw-empty" data-role="empty" hidden>Bij deze taak hoort geen extra tekst.</p>
          <button type="button" class="sce-sw-linkbtn" data-act="orig" hidden></button>
        </section>
        <section class="sce-sw-section">
          <h3 class="sce-sw-label">Status</h3>
          <div class="sce-sw-statusrow" data-role="status"></div>
        </section>
        <section class="sce-sw-section sce-sw-deadline" data-role="deadline-section" hidden>
          <h3 class="sce-sw-label">Deadline voor huiswerk</h3>
          <div class="sce-sw-deadline-row">
            <input type="date" class="sce-sw-deadline-input" data-role="deadline-input" aria-label="Deadline voor dit huiswerk">
            <button type="button" class="sce-btn sce-btn--primary" data-act="deadline-save">Opslaan</button>
            <button type="button" class="sce-btn sce-btn--tertiary" data-act="deadline-clear" hidden>Wissen</button>
          </div>
          <p class="sce-sw-saved" data-role="deadline-saved" hidden>Opgeslagen</p>
        </section>
        <section class="sce-sw-section sce-sw-subtasks" data-role="subtasks">
          <div class="sce-sw-subtask-head">
            <h3 class="sce-sw-label">Subtaken</h3>
            <span class="sce-sw-subtask-count" data-role="subtask-count"></span>
          </div>
          <p class="sce-sw-subtask-hint" data-role="subtask-hint">Splits de taak in kleine stapjes. Vink je ze één voor één af.</p>
          <ul class="sce-sw-subtask-list" data-role="subtask-list"></ul>
          <!-- De invoer staat er altijd, ook als je niet eerst op de knop klikt:
               dat is precies wat er misging — je klikte, er leek niets te
               gebeuren en dan kon je niets typen. -->
          <form class="sce-sw-subtask-form" data-role="subtask-form" novalidate>
            <input type="text" class="sce-sw-subtask-input" data-role="subtask-input" maxlength="120"
              placeholder="Typ hier een subtaak" aria-label="Naam van de subtaak" autocomplete="off"
              spellcheck="false" enterkeyhint="done">
            <button type="submit" class="sce-btn sce-btn--primary sce-btn--small" data-act="subtask-save">Toevoegen</button>
          </form>
        </section>
        <section class="sce-sw-section sce-sw-study" data-role="study" hidden>
          <h3 class="sce-sw-label">Studie</h3>
          <div class="sce-sw-studyrow">
            <button type="button" class="sce-btn sce-btn--primary" data-act="study">Studeren</button>
            <button type="button" class="sce-btn sce-btn--tertiary" data-act="plan" aria-expanded="false">Plan studie</button>
          </div>
          <p class="sce-sw-studyhint" data-role="studysum"></p>
          <div class="sce-sw-plan" data-role="plan" hidden>
            <div class="sce-sw-planmodes" role="radiogroup" aria-label="Manier van inplannen">
              <button type="button" class="sce-sw-modebtn" data-planmode="slot" aria-checked="true">In het rooster</button>
              <button type="button" class="sce-sw-modebtn" data-planmode="perweek" aria-checked="false">Aantal per week</button>
            </div>
            <div class="sce-sw-planslot" data-role="planslot">
              <p class="sce-sw-planhint">In welke week?</p>
              <div class="sce-choice sce-choice--weeks" data-role="weeks"></div>
              <div class="sce-choice sce-choice--days" data-role="days"></div>
              <div class="sce-choice sce-choice--slots" data-role="slots"></div>
              <button type="button" class="sce-btn sce-btn--secondary" data-act="addslot">Moment toevoegen</button>
            </div>
            <div class="sce-sw-planweek" data-role="planweek" hidden>
              <div class="sce-choice sce-choice--nums" data-role="nums"></div>
            </div>
          </div>
          <ul class="sce-sw-moments" data-role="moments"></ul>
        </section>
        <section class="sce-sw-section sce-sw-overview" data-role="overview">
          <label class="sce-sw-label" for="sce-sw-overview">Overzichtsnotitie</label>
          <p class="sce-sw-overview-hint">Kort voor jezelf wat je moet doen. Deze tekst komt in de nieuwe weergave onder de taak te staan, in plaats van de beschrijving van SOMtoday.</p>
          <textarea class="sce-sw-note" id="sce-sw-overview" rows="3" spellcheck="true"
            placeholder="Bijv. par. 1.5 en 1.6 maken, daarna nakijken"></textarea>
          <p class="sce-sw-saved" data-role="overview-saved" hidden>${NOTE_SAVE_LABEL}</p>
        </section>
        <section class="sce-sw-section sce-sw-notes" data-role="notes">
          <label class="sce-sw-label" for="sce-sw-note">Notities</label>
          <textarea class="sce-sw-note" id="sce-sw-note" rows="4" spellcheck="true"
            placeholder="Bijv. ook volgende week maken — handig als de docent het vergeet"></textarea>
          <p class="sce-sw-saved" data-role="saved" hidden>${NOTE_SAVE_LABEL}</p>
        </section>
      </div>
      <footer class="sce-sw-foot">
        <button type="button" class="sce-btn sce-btn--tertiary" data-act="native">Openen in SOMtoday</button>
      </footer>`;

    /* ---- vaste velden ---- */
    box.querySelector('[data-role="type"]').textContent = rec.typeLabel;
    box.querySelector('[data-role="type"]').dataset.type = rec.type;
    box.querySelector('[data-role="title"]').textContent = rec.subject;
    box.querySelector('[data-role="sub"]').textContent = [rec.kind, rec.week, rec.day].filter(Boolean).join(' · ');
    const textEl = box.querySelector('[data-role="text"]');
    textEl.textContent = rec.text || '';
    /* de overzichtsnotitie is de beschrijving: staat er een, dan komt die in
       de plaats van de lange tekst van SOMtoday (met een knop om het origineel
       alsnog te zien) — ook in het paneel van SOMtoday zelf */
    applyOverview();

    /* ---- status ---- */
    box.querySelector('[data-role="status"]').addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-status]');
      if (!btn) return;
      ev.preventDefault();
      const current = statusFor(rec.id);
      chooseStatus(rec, current === btn.dataset.status ? '' : btn.dataset.status);
      renderDetail();
    });

    /* ---- deadline huiswerk ---- */
    const deadlineInput = box.querySelector('[data-role="deadline-input"]');
    const deadlineClear = box.querySelector('[data-act="deadline-clear"]');
    const deadlineSaved = box.querySelector('[data-role="deadline-saved"]');
    const commitDeadline = (value) => {
      if (value && !parseIsoDate(value)) {
        deadlineInput.setCustomValidity('Kies een geldige datum.');
        deadlineInput.reportValidity();
        return false;
      }
      deadlineInput.setCustomValidity('');
      if (value) state.deadlines[rec.id] = value;
      else delete state.deadlines[rec.id];
      rec.deadline = value || '';
      saveStateNow();
      renderAll();
      deadlineClear.hidden = !value;
      deadlineSaved.hidden = false;
      clearTimeout(deadlineSaved.timer);
      deadlineSaved.timer = setTimeout(() => {
        if (deadlineSaved.isConnected) deadlineSaved.hidden = true;
      }, 1800);
      document.dispatchEvent(new CustomEvent('sce:deadline', { detail: { id: rec.id, deadline: value || '' } }));
      return true;
    };
    box.querySelector('[data-act="deadline-save"]').addEventListener('click', () => {
      commitDeadline(deadlineInput.value);
    });
    deadlineClear.addEventListener('click', () => {
      deadlineInput.value = '';
      commitDeadline('');
    });

    /* ---- subtaken ---- */
    const subSection = box.querySelector('[data-role="subtasks"]');
    const subList = box.querySelector('[data-role="subtask-list"]');
    const subForm = box.querySelector('[data-role="subtask-form"]');
    const subInput = box.querySelector('[data-role="subtask-input"]');
    const subAdd = box.querySelector('[data-act="subtask-add"]');
    const subCount = box.querySelector('[data-role="subtask-count"]');
    const subHint = box.querySelector('[data-role="subtask-hint"]');

    function paintSubtasks() {
      subList.innerHTML = '';
      const lijst = subtasksFor(rec.id);
      lijst.forEach((sub) => {
        const li = document.createElement('li');
        li.className = 'sce-sw-subtask' + (sub.done ? ' is-done' : '');
        li.dataset.subtask = sub.id;
        /* hardcoded kleuren zodat subtaken altijd leesbaar zijn, ongeacht
           SOMtoday's thema of CSS variabelen */
        const root = document.documentElement;
        const isDark = root.dataset.sceNight === '1' ||
                       root.dataset.sceDark === '1' ||
                       root.dataset.sceSchema === 'dark' ||
                       root.classList.contains('dark') ||
                       root.classList.contains('night');
        li.style.backgroundColor = isDark ? '#2a3137' : '#e8edf1';
        li.style.color = isDark ? '#e2e6e9' : '#1f2a33';
        li.style.borderColor = isDark ? '#454f59' : '#c9d2d9';
        li.innerHTML = `
          <label class="sce-sw-subtask-pick">
            <input type="checkbox" class="sce-sw-subtask-check" data-role="subtask-check"${sub.done ? ' checked' : ''}
              aria-label="${sub.text.replace(/"/g, '&quot;')}">
            <span class="sce-sw-subtask-box" aria-hidden="true">${ICONS.check}</span>
            <span class="sce-sw-subtask-text">${sub.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>
          </label>
          <button type="button" class="sce-sw-subtask-x" data-act="subtask-del" aria-label="Subtaak verwijderen: ${sub.text.replace(/"/g, '&quot;')}">${ICONS.close}</button>`;
        li.querySelector('[data-role="subtask-check"]').addEventListener('change', (ev) => {
          const klaar = ev.target.checked;
          const nu = setSubtaskDone(rec.id, sub.id, klaar);
          const verse = recById(rec.id);
          /* alle stapjes klaar én de instelling staat aan: dan is de taak zelf
             ook klaar, en dat laten we meteen zien */
          if (verse && verse.done && !rec.done && setting('swSubtasksDone', false)) {
            renderAll();
            renderDetail();
            return;
          }
          if (nu) paintSubtasks();
        });
        li.querySelector('[data-act="subtask-del"]').addEventListener('click', () => {
          removeSubtask(rec.id, sub.id);
          paintSubtasks();
          renderAll();
        });
        subList.appendChild(li);
      });

      const klaar = lijst.filter((x) => x.done).length;
      subCount.textContent = lijst.length ? `${klaar}/${lijst.length} klaar` : '';
      const vol = lijst.length >= SUBTASK_MAX;
      if (subAdd) {
        subAdd.hidden = vol;
        subAdd.disabled = vol;
      }
      if (vol) {
        subHint.textContent = `Dat is het maximum van ${SUBTASK_MAX} subtaken voor één taak.`;
        subHint.dataset.full = '1';
      } else if (!lijst.length) {
        subHint.textContent = 'Splits de taak in kleine stapjes. Vink je ze één voor één af.';
        delete subHint.dataset.full;
      } else {
        subHint.textContent = 'Vink je ze één voor één af.';
        delete subHint.dataset.full;
      }
      /* de invoer blijft altijd staan; alleen bij het maximum gaat hij weg */
      subForm.hidden = vol;
      paintSend();
    }

    /* De knop "Toevoegen" is alleen klikbaar als er iets staat — zo zie je
       meteen dat je kunt typen. */
    function paintSend() {
      const send = subForm.querySelector('[data-act="subtask-save"]');
      if (!send) return;
      const leeg = !subInput.value.trim();
      send.disabled = leeg;
      send.setAttribute('aria-disabled', String(leeg));
    }

    /* tekst die je al typte blijft bewaard, ook als het paneel opnieuw wordt
       opgebouwd (SOMtoday hertekent zijn detail nog weleens) */
    const bewaarDraft = () => {
      if (subInput.value) drafts.set(rec.id, subInput.value);
      else drafts.delete(rec.id);
    };
    if (drafts.has(rec.id) && !subInput.value) subInput.value = drafts.get(rec.id);

    function closeSubForm() {
      subInput.value = '';
      drafts.delete(rec.id);
      paintSend();
    }

    if (setting('swSubtasks', true)) {
      paintSubtasks();
      const voegToe = () => {
        const made = addSubtask(rec.id, subInput.value);
        if (!made) {
          subInput.focus();
          return false;
        }
        subInput.value = '';
        drafts.delete(rec.id);
        paintSubtasks();
        /* je kunt meteen doortypen voor de volgende stap */
        if (subtasksFor(rec.id).length >= SUBTASK_MAX) closeSubForm();
        else subInput.focus({ preventScroll: true });
        renderAll();
        return true;
      };
      subForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        voegToe();
      });
      /* Enter doet hetzelfde als de knop, ook als je browser het formulier
         niet zelf verstuurt */
      subInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          closeSubForm();
          return;
        }
        if (ev.key === 'Enter' && !ev.isComposing) {
          ev.preventDefault();
          ev.stopPropagation();
          voegToe();
        }
      });
      subInput.addEventListener('input', () => {
        paintSend();
        bewaarDraft();
      });
      /* de knop werkt ook als het formulier per ongeluk niet verstuurt */
      subForm.querySelector('[data-act="subtask-save"]').addEventListener('click', (ev) => {
        ev.preventDefault();
        voegToe();
      });
    } else {
      subSection.hidden = true;
    }

    /* ---- overzichtsnotitie: jouw samenvatting boven de beschrijving ---- */
    const overview = box.querySelector('#sce-sw-overview');
    if (overview) {
      overview.value = state.overview[rec.id] || '';
      overview.addEventListener('input', () => {
        state.overview[rec.id] = overview.value;
        /* meteen te zien: de notitie vervangt de beschrijving en de lijst
           tekent meteen mee (opslaan gaat pas na 350 ms stilte) */
        applyOverview();
        try {
          document.dispatchEvent(
            new CustomEvent('sce:overview', { detail: { id: rec.id, text: overview.value } })
          );
        } catch (e) {
          /* geen CustomEvent: dan niet */
        }
        clearTimeout(overviewTimer);
        overviewTimer = setTimeout(() => {
          saveStateNow();
          const saved = detail && detail.el ? detail.el.querySelector('[data-role="overview-saved"]') : null;
          if (saved) {
            saved.hidden = false;
            clearTimeout(saved.timer);
            saved.timer = setTimeout(() => {
              if (saved.isConnected) saved.hidden = true;
            }, 1800);
          }
          renderAll();
          try {
            document.dispatchEvent(
              new CustomEvent('sce:overview', { detail: { id: rec.id, text: state.overview[rec.id] || '' } })
            );
          } catch (e) {
            /* geen CustomEvent: dan niet */
          }
        }, 350);
      });
    }

    /* ---- notities (onderaan) ---- */
    const note = box.querySelector('#sce-sw-note');
    note.value = state.notes[rec.id] || '';
    note.addEventListener('input', () => {
      state.notes[rec.id] = note.value;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        saveStateNow();
        const saved = detail && detail.el ? detail.el.querySelector('[data-role="saved"]') : null;
        if (saved) {
          saved.hidden = false;
          clearTimeout(saved.timer);
          saved.timer = setTimeout(() => {
            if (saved.isConnected) saved.hidden = true;
          }, 1800);
        }
        renderAll();
      }, 350);
    });

    /* ---- studie ---- */
    box.querySelector('[data-act="study"]').addEventListener('click', () => {
      const label = `${rec.subject} · ${rec.typeLabel}`;
      if (timerOpen()) {
        window.__SCE_TIMER__.open({ label, minutes: 25 });
        return;
      }
      toast('De leertimer is niet geladen');
    });

    box.querySelector('[data-act="plan"]').addEventListener('click', (ev) => {
      const plan = box.querySelector('[data-role="plan"]');
      const open = plan.hidden;
      plan.hidden = !open;
      ev.currentTarget.setAttribute('aria-expanded', String(open));
      if (open) renderPlan();
    });

    box.querySelector('[data-role="plan"]').addEventListener('click', (ev) => {
      const modeBtn = ev.target.closest('[data-planmode]');
      if (modeBtn) {
        detail.planMode = modeBtn.dataset.planmode;
        renderPlan();
        return;
      }
      const dayBtn = ev.target.closest('[data-day]');
      if (dayBtn) {
        detail.day = dayBtn.dataset.day;
        renderPlan();
        return;
      }
      const slotBtn = ev.target.closest('[data-slot]');
      if (slotBtn) {
        detail.slot = Number(slotBtn.dataset.slot);
        renderPlan();
        return;
      }
      const numBtn = ev.target.closest('[data-num]');
      if (numBtn) {
        setPerWeek(Number(numBtn.dataset.num));
        return;
      }
      const weekBtn = ev.target.closest('[data-week-key]');
      if (weekBtn) {
        detail.week = weekBtn.dataset.weekKey;
        detail.weekLabel = weekInfo(detail.week).label;
        renderPlan();
        return;
      }
      if (ev.target.closest('[data-act="addslot"]')) addSlotMoment();
    });

    box.querySelector('[data-role="moments"]').addEventListener('click', (ev) => {
      const del = ev.target.closest('[data-del]');
      if (!del) return;
      const study = studyFor(rec.id);
      study.moments.splice(Number(del.dataset.del), 1);
      saveStateNow();
      renderDetail();
    });
    box.querySelector('[data-role="moments"]').addEventListener('change', (ev) => {
      const box2 = ev.target.closest('[data-moment]');
      if (!box2) return;
      const study = studyFor(rec.id);
      const moment = study.moments[Number(box2.dataset.moment)];
      if (!moment) return;
      moment.done = ev.target.checked;
      box2.classList.toggle('sce-sw-moment--done', moment.done);
      saveStateNow();
      renderStudySummary();
    });

    box.querySelector('[data-act="close"]').addEventListener('click', (ev) => {
      ev.preventDefault();
      closeDetail();
    });
    const origBtn = box.querySelector('[data-act="orig"]');
    if (origBtn) {
      origBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        detail.showOrig = detail.showOrig || {};
        detail.showOrig[rec.id] = !detail.showOrig[rec.id];
        applyOverview();
      });
    }
    box.querySelector('[data-act="native"]').addEventListener('click', () => {
      const item = rec.el;
      closeDetail(true);
      if (!item) return;
      bypasNextClick = true;
      item.click();
      bypasNextClick = false;
    });

    return box;
  }

  /* ------------------------------------------------------------ vullen -- */

  function renderDetail() {
    if (!detail || !detail.el) return;
    const rec = detail.rec;
    const box = detail.el;

    const active = statusFor(rec.id);
    const row = box.querySelector('[data-role="status"]');
    row.innerHTML = '';
    STATUSES.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sce-sw-statusbtn';
      btn.dataset.status = s.id;
      btn.setAttribute('aria-pressed', String(active === s.id));
      btn.innerHTML = `<span class="sce-status-swatch" data-status="${s.id}" aria-hidden="true">${ICONS.check}</span><span>${s.label}</span>`;
      row.appendChild(btn);
    });

    const notesSection = box.querySelector('[data-role="notes"]');
    if (notesSection) notesSection.hidden = !setting('swNotes');
    /* subtaken: de hele kolom aan of uit (Instellingen → Studiewijzer) */
    const subSection = box.querySelector('[data-role="subtasks"]');
    if (subSection) subSection.hidden = !setting('swSubtasks', true);
    /* de overzichtsnotitie is de beschrijving in de nieuwe weergave: die
       blijft staan, ook als het gewone notitieveld uit staat */
    const overviewSection = box.querySelector('[data-role="overview"]');
    if (overviewSection) overviewSection.hidden = false;

    const deadlineSection = box.querySelector('[data-role="deadline-section"]');
    const deadlineInput = box.querySelector('[data-role="deadline-input"]');
    const deadlineClear = box.querySelector('[data-act="deadline-clear"]');
    if (deadlineSection) deadlineSection.hidden = !isHomework(rec);
    if (deadlineInput) deadlineInput.value = state.deadlines[rec.id] || rec.deadline || '';
    if (deadlineClear) deadlineClear.hidden = !(deadlineInput && deadlineInput.value);

    const studySection = box.querySelector('[data-role="study"]');
    studySection.hidden = !(setting('swStudy') && isTest(rec));
    if (isTest(rec)) {
      renderPlan();
      renderMoments();
      renderStudySummary();
    }
  }

  function renderStudySummary() {
    if (!detail || !detail.el) return;
    const rec = detail.rec;
    const study = studyFor(rec.id);
    const el = detail.el.querySelector('[data-role="studysum"]');
    const done = study.moments.filter((m) => m.done).length;
    if (!study.moments.length) {
      el.textContent = `Nog niets ingepland${
        rec.week ? ` voor ${rec.week.toLowerCase()}` : ''
      }. Kies een week, dag en lesuur — of een aantal keer per week.`;
      return;
    }
    const plannedMoments = study.moments.filter((m) => m.day);
    const planned = plannedMoments.length;
    const totaalMinuten = study.moments.reduce((sum, moment) => sum + momentMinutes(moment), 0);
    const parts = [`${done}/${study.moments.length} studiedelen afgerond`, `${totaalMinuten} minuten gepland`];
    if (planned) parts.push(`${planned} in je rooster`);
    if (study.perWeek) parts.push(`${study.perWeek}× per week`);
    el.textContent = parts.join(' · ');
  }

  function renderPlan() {
    if (!detail || !detail.el) return;
    const box = detail.el;
    const plan = box.querySelector('[data-role="plan"]');
    if (!plan || plan.hidden) {
      renderMoments();
      return;
    }
    const mode = detail.planMode || 'slot';
    plan.querySelectorAll('[data-planmode]').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.planmode === mode));
    });
    plan.querySelector('[data-role="planslot"]').hidden = mode !== 'slot';
    plan.querySelector('[data-role="planweek"]').hidden = mode !== 'perweek';

    if (mode === 'slot') {
      const weeks = plan.querySelector('[data-role="weeks"]');
      const choices = weekChoices(detail.rec);
      if (!detail.week || !choices.some((c) => c.key === detail.week)) {
        detail.week = defaultWeekKey(detail.rec);
        detail.weekLabel = weekInfo(detail.week).label;
      }
      weeks.innerHTML = '';
      choices.forEach((choice) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sce-choice-btn sce-choice-btn--week';
        btn.dataset.weekKey = choice.key;
        btn.setAttribute('aria-checked', String(detail.week === choice.key));
        btn.setAttribute('aria-label', `${choice.label}${choice.now ? ' (deze week)' : choice.task ? ' (week van de toets)' : ''}`);
        btn.innerHTML = `<span class="sce-choice-main">${choice.week}</span><span class="sce-choice-time">${
          choice.task ? 'toets' : choice.now ? 'nu' : 'week'
        }</span>`;
        weeks.appendChild(btn);
      });

      const days = plan.querySelector('[data-role="days"]');
      days.innerHTML = '';
      DAY_KEYS.forEach(([key, name]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sce-choice-btn';
        btn.dataset.day = key;
        btn.setAttribute('aria-checked', String(detail.day === key));
        btn.innerHTML = `<span class="sce-choice-main">${name.slice(0, 2)}</span>`;
        days.appendChild(btn);
      });
      const slots = plan.querySelector('[data-role="slots"]');
      slots.innerHTML = '';
      SLOT_TIMES.forEach(([start], i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sce-choice-btn';
        btn.dataset.slot = String(i + 1);
        btn.setAttribute('aria-checked', String(detail.slot === i + 1));
        btn.innerHTML = isEveningSlot(i + 1)
          ? `<span class="sce-choice-main">${fmtShort(start)}</span><span class="sce-choice-time">avond</span>`
          : `<span class="sce-choice-main">${i + 1}e</span><span class="sce-choice-time">${fmtShort(start)}</span>`;
        slots.appendChild(btn);
      });
    } else {
      const nums = plan.querySelector('[data-role="nums"]');
      nums.innerHTML = '';
      const study = studyFor(detail.rec.id);
      for (let n = 1; n <= 5; n += 1) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sce-choice-btn';
        btn.dataset.num = String(n);
        btn.setAttribute('aria-checked', String(study.perWeek === n));
        btn.innerHTML = `<span class="sce-choice-main">${n}×</span>`;
        nums.appendChild(btn);
      }
    }
    renderMoments();
  }

  function renderMoments() {
    if (!detail || !detail.el) return;
    const rec = detail.rec;
    const study = studyFor(rec.id);
    const list = detail.el.querySelector('[data-role="moments"]');
    if (!list) return;
    list.innerHTML = '';
    const taskWeek = weekKeyOf(rec);
    const entries = study.moments.map((moment, i) => ({ moment, i }));
    entries.sort((a, b) => {
      const aw = a.moment.day ? sortKey(a.moment.week || taskWeek) : 999999;
      const bw = b.moment.day ? sortKey(b.moment.week || taskWeek) : 999999;
      if (aw !== bw) return aw - bw;
      const ad = DAY_KEYS.findIndex(([k]) => k === a.moment.day);
      const bd = DAY_KEYS.findIndex(([k]) => k === b.moment.day);
      if (ad !== bd) return ad - bd;
      return (a.moment.slot || 0) - (b.moment.slot || 0);
    });
    entries.forEach(({ moment, i }) => {
      const li = document.createElement('li');
      li.className = 'sce-sw-moment';
      li.dataset.moment = String(i);
      if (moment.done) li.classList.add('sce-sw-moment--done');
      li.innerHTML = `
        <label class="sce-sw-moment-main">
          <input type="checkbox" ${moment.done ? 'checked' : ''}>
          <span class="sce-sw-moment-label">${momentLabel(moment, i)}</span>
        </label>
        <button type="button" class="sce-sw-moment-del" data-del="${i}" aria-label="Dit studiedeel weghalen">${ICONS.close}</button>`;
      list.appendChild(li);
    });
  }

  /* ------------------------------------------------------- plan-acties -- */

  function addSlotMoment() {
    if (!detail) return;
    const study = studyFor(detail.rec.id);
    const week = detail.week || weekKeyOf(detail.rec);
    study.moments.push({
      id: uid(),
      week,
      weekLabel: detail.weekLabel || weekInfo(week).label || detail.rec.week,
      day: detail.day,
      slot: detail.slot,
      minutes: planMinutes(),
      done: false,
    });
    saveStateNow();
    renderDetail();
    toast(`Ingepland: ${momentLabel(study.moments[study.moments.length - 1], study.moments.length - 1)}`);
  }

  function setPerWeek(n) {
    if (!detail) return;
    const study = studyFor(detail.rec.id);
    study.perWeek = n;
    const loose = study.moments.filter((m) => !m.day);
    if (loose.length > n) {
      let extra = loose.length - n;
      study.moments = study.moments.filter((m) => {
        if (m.day || extra <= 0) return true;
        extra -= 1;
        return false;
      });
    }
    while (study.moments.filter((m) => !m.day).length < n) {
      study.moments.push({ id: uid(), perWeek: true, minutes: planMinutes(), done: false });
    }
    saveStateNow();
    renderDetail();
  }

  /* ------------------------------------------------------------ openen -- */

  const PANEL_SELECTOR = [
    '[role="dialog"]',
    'aside',
    '[class*="detail"]',
    '[class*="Detail"]',
    '[class*="drawer"]',
    '[class*="Drawer"]',
    '[class*="panel"]',
    '[class*="Panel"]',
    '[class*="zijpaneel"]',
    '[class*="cdk-overlay"] > *',
  ].join(',');

  function looksLikePanel(node, rec) {
    if (!node || node.closest('.sce-sw-detail, .sce-sw-drawer, .sce-timer')) return false;
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.35) return false;
    if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
    const rect = node.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.width < 260 || rect.width > Math.max(560, vw * 0.7)) return false;
    if (rect.height < vh * 0.45) return false;
    if (rect.left < vw * 0.28) return false;
    if (rect.right > vw + 8) return false;
    const text = norm(node.textContent);
    if (!text) return false;
    return text.includes(rec.subject) || (rec.text && text.includes(rec.text.slice(0, 22)));
  }

  /* ---------------------------------------------------------------- *
   * Het paneel van SOMtoday opzoeken                                  *
   *                                                                   *
   * Klassennamen en posities veranderen per SOMtoday-versie (en het    *
   * paneel staat lang niet altijd op `position: fixed`). Wat wél       *
   * klopt: het is het vlak dat rechts in beeld *bovenop* de pagina     *
   * ligt. Daarom vragen we aan de browser welke elementen er op een    *
   * paar punten in de rechterhelft liggen — dat werkt ook door een     *
   * shadow root heen — en kiezen we daaruit het paneel.                *
   * ---------------------------------------------------------------- */

  const isOurs = (node) =>
    !node || !node.closest
      ? false
      : !!node.closest('.sce-sw-detail, .sce-sw-drawer, .sce-timer, .sce-status-menu, .sce-toast');

  function stackOnTheRight() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const points = [
      [vw * 0.78, vh * 0.5],
      [vw * 0.88, vh * 0.25],
      [vw * 0.72, vh * 0.75],
      [vw * 0.62, vh * 0.5],
    ];
    const seen = new Set();
    const out = [];
    points.forEach(([x, y]) => {
      (document.elementsFromPoint(x, y) || []).forEach((node) => {
        if (!node || node.nodeType !== 1 || seen.has(node)) return;
        seen.add(node);
        out.push(node);
      });
    });
    return out;
  }

  /* de pagina zelf (weekkolommen, rooster) is geen detailpaneel */
  const PAGE_ZONES = 'sl-studiewijzer, sl-rooster-week, sl-rooster-dag, sl-rooster-weken, sl-studiewijzer-week';

  function panelFromStack(rec, before) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cands = [];
    stackOnTheRight().forEach((el) => {
      if (isOurs(el)) return;
      let node = el;
      for (let depth = 0; node && depth < 10; depth += 1, node = node.parentElement) {
        if (isOurs(node)) return;
        if (node.closest && node.closest(PAGE_ZONES)) return;
        const rect = node.getBoundingClientRect();
        const fits =
          rect.width >= 240 &&
          rect.width <= Math.max(560, vw * 0.78) &&
          rect.height >= vh * 0.35 &&
          rect.left >= vw * 0.4 &&
          rect.right <= vw + 8 &&
          rect.right >= vw * 0.62;
        if (fits) {
          cands.push(node);
          break;
        }
      }
    });
    if (!cands.length) return null;

    const mentions = (node) => {
      const text = norm(node.textContent);
      if (!text) return false;
      if (rec.subject && text.includes(rec.subject)) return true;
      if (rec.text && text.includes(rec.text.slice(0, 18))) return true;
      return false;
    };
    const unique = [...new Set(cands)];
    // Een paneel dat net verscheen (na de klik) is het paneel; iets dat er al
    // stond alleen als het de taak ook echt noemt.
    const fresh = before ? unique.filter((n) => !before.has(n)) : unique;
    const withText = unique.filter(mentions);
    let pool = withText.length ? withText : unique;
    if (fresh.length) {
      const freshText = fresh.filter(mentions);
      pool = freshText.length ? freshText : fresh;
    }
    // het diepste/smalste vlak is het detailpaneel, niet de hele kolom
    return pool.sort((a, b) => {
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      return ar.width - br.width;
    })[0];
  }

  function looksLikePanel(node, rec) {
    if (!node || isOurs(node)) return false;
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.35) return false;
    const rect = node.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.width < 260 || rect.width > Math.max(560, vw * 0.78)) return false;
    if (rect.height < vh * 0.45) return false;
    if (rect.left < vw * 0.28) return false;
    if (rect.right > vw + 8) return false;
    const text = norm(node.textContent);
    if (!text) return false;
    return text.includes(rec.subject) || (rec.text && text.includes(rec.text.slice(0, 22)));
  }

  function findNativePanel(rec, before) {
    // 1. het vlak dat rechts bovenop ligt (werkt met elke position-waarde)
    const byStack = panelFromStack(rec, before);
    if (byStack) return byStack;

    // 2. terugval: breed zoeken en het smalste kloppende vlak nemen
    const pool = new Set();
    document.querySelectorAll(PANEL_SELECTOR).forEach((n) => pool.add(n));
    [...document.body.children].forEach((n) => pool.add(n));
    const found = [...pool].filter((n) => looksLikePanel(n, rec));
    return found.sort((a, b) => a.getBoundingClientRect().width - b.getBoundingClientRect().width)[0] || null;
  }

  function deepestScroller(panel) {
    const all = [...panel.querySelectorAll('*')].filter((n) => {
      const cs = getComputedStyle(n);
      return /(auto|scroll)/.test(cs.overflowY) && n.clientHeight > 140;
    });
    const scrollsNow = all.filter((n) => n.scrollHeight > n.clientHeight + 8);
    const pool = scrollsNow.length ? scrollsNow : all;
    return pool.sort((a, b) => b.clientHeight - a.clientHeight)[0] || null;
  }

  /* SOMtoday opent een taak niet in een modal maar in zijn eigen zijpaneel:
     <sl-sidebar> → <sl-studiewijzer-item-detail>, buiten <sl-root>. Dat paneel
     wordt bij elke klik opnieuw opgebouwd en staat er ook al als je de pagina
     met ?swi=… opent. Daarom hangen we ons blok niet één keer op: we kijken
     telkens opnieuw of het paneel er is en of ons blok er nog in zit. */
  function nativeDetailPanel() {
    const panel = document.querySelector('sl-studiewijzer-item-detail');
    return panel && panel.isConnected ? panel : null;
  }

  function urlWeekKey() {
    let raw = '';
    try {
      raw = new URLSearchParams(location.search).get('swijaarweek') || '';
    } catch (err) {
      raw = '';
    }
    return /^\d{4}~\d{1,2}$/.test(raw) ? raw : '';
  }

  function readText(root, sel) {
    const el = root.querySelector(sel);
    return el ? norm(el.textContent) : '';
  }

  /* hoort dit paneel bij een taak uit de lijst? dan gebruiken we de id van die
     taak, zodat status en notities hetzelfde blijven als in de lijst */
  function matchDetailItem(info) {
    if (!info.subject) return null;
    const items = allItems();
    const same = (a, b) => !!a && !!b && norm(a) === norm(b);
    const needle = info.text ? norm(info.text).slice(0, 40) : '';
    return (
      (needle &&
        items.find((el) => {
          const rec = readItem(el);
          return same(rec.subject, info.subject) && norm(rec.text).includes(needle);
        })) ||
      items.find((el) => {
        const rec = readItem(el);
        return same(rec.subject, info.subject) && same(rec.type, info.type);
      }) ||
      null
    );
  }

  function recFromNativePanel(panel) {
    const subject = readText(panel, '.header .titel') || readText(panel, '.titel');
    const type = readText(panel, '.row.type .omschrijving');
    const text = readText(panel, '.onderwerp');
    // het paneel vult zich in stappen; wachten tot het soort er staat
    if (!panel.querySelector('.row.type')) return null;
    if (!subject && !type && !text) return null;

    const item = matchDetailItem({ subject, type, text });
    if (item) return readItem(item);

    const week = urlWeekKey() || currentWeekKey();
    const id = `${week || 'detail'}|detail|${djb2(`${type}|${subject}|${text}`)}-0`;
    return {
      el: null,
      id,
      kind: 'WEEKtaak',
      type: type || 'huiswerk',
      typeLabel: type || 'Taak',
      subject: subject || 'Taak',
      text,
      summary: '',
      done: false,
      week: week ? weekInfo(week).label : '',
      day: '',
    };
  }

  let nativeBusy = false;

  /* wat de laatste ronde besloot — handy bij het zoeken op de echte site */
  const nativeLog = { calls: 0, step: 'start', panel: false, rec: '', id: '', at: 0 };

  function syncNative() {
    nativeLog.calls += 1;
    nativeLog.at = Date.now();
    if (nativeBusy) {
      nativeLog.step = 'bezig';
      return;
    }
    nativeBusy = true;
    try {
      const panel = nativeDetailPanel();
      nativeLog.panel = !!panel;
      if (!panel) {
        nativeLog.step = detail && detail.native ? 'paneel weg → sluiten' : 'geen paneel';
        if (detail && detail.native) closeDetail(true);
        return;
      }
      const rec = recFromNativePanel(panel);
      nativeLog.rec = rec ? `${rec.subject} / ${rec.type}` : '';
      nativeLog.id = rec ? rec.id : '';
      if (!rec) {
        nativeLog.step = 'paneel nog leeg';
        return;
      }

      const mounted =
        !!detail && !!detail.native && detail.host === panel && !!detail.el && panel.contains(detail.el);
      if (mounted && detail.rec && detail.rec.id === rec.id) {
        nativeLog.step = 'staat er al';
        return;
      }
      if (mounted && detail.rec && norm(detail.rec.subject) === norm(rec.subject) && norm(detail.rec.type) === norm(rec.type)) {
        // alleen de tekst is nageladen: bijwerken zonder het blok (en je
        // notitie) opnieuw op te bouwen
        nativeLog.step = 'tekst bijgewerkt';
        detail.rec = rec;
        renderDetail();
        return;
      }
      nativeLog.step = 'opnieuw ophangen';
      if (detail) closeDetail(true);
      detail = {
        rec,
        el: null,
        host: null,
        drawer: null,
        native: true,
        planMode: 'slot',
        day: 'di',
        slot: 3,
        week: defaultWeekKey(rec),
        weekLabel: weekInfo(defaultWeekKey(rec)).label,
        fallback: 0,
        before: new Set(),
      };
      mountInPanel(panel);
      nativeLog.step = 'opgehangen';
    } finally {
      nativeBusy = false;
    }
  }

  const syncSoon = debounce(syncNative, 160);

  /* `scrollIntoView({block:'nearest'})` zet bij een blok dat hoger is dan het
     scherm de *onderkant* in beeld — dan sta je ineens onderaan de pagina.
     Deze variant laat het blok bovenaan beginnen en scrolt nooit verder dan
     nodig. */
  function showBlock(node) {
    const rect = node.getBoundingClientRect();
    const vh = window.innerHeight || 0;
    if (rect.top >= 8 && rect.bottom <= vh - 8) return;
    let y = window.scrollY;
    if (rect.top < 8) y = window.scrollY + rect.top - 8;
    else if (rect.height < vh - 24) y = window.scrollY + rect.bottom - vh + 8;
    else y = window.scrollY + rect.top - 8; // hoger dan het scherm: bovenkant
    y = Math.max(0, Math.round(y));
    try {
      window.scrollTo({ top: y, behavior: 'auto' });
    } catch (e) {
      window.scrollTo(0, y);
    }
  }

  function openDetail(item) {
    const rec = readItem(item);
    closeDetail(true);
    detail = {
      rec,
      el: null,
      host: null,
      drawer: null,
      planMode: 'slot',
      day: 'di',
      slot: 3,
      week: defaultWeekKey(rec),
      weekLabel: weekInfo(defaultWeekKey(rec)).label,
      fallback: 0,
      // welke vlakken lagen er rechts al vóór de klik? wat daarna komt is het
      // paneel van SOMtoday
      before: new Set(stackOnTheRight()),
    };

    // eerst kijken of SOMtoday's paneel er al is (soms opent het direct)
    const panel = nativeDetailPanel() || findNativePanel(rec, detail.before);
    if (panel) {
      mountInPanel(panel);
      return;
    }

    // De klik gaat gewoon door naar SOMtoday; zodra het paneel verschijnt
    // hangen we ons blok eronder. SOMtoday heeft soms een paar seconden nodig
    // (het detail wordt pas opgehaald als je erop klikt), dus we blijven een
    // tijdje kijken. Komt het paneel alsnog nadat onze eigen lade al openstond,
    // dan gaat de lade weg en verhuist het blok naar het paneel.
    let tries = 0;
    const look = () => {
      if (!detail) return;
      if (!detail.host) {
        // het paneel van SOMtoday zelf gaat voor
        syncNative();
        if (detail && detail.host) return;
        const found = findNativePanel(detail.rec, detail.before);
        if (found) {
          if (detail.drawer) dropDrawer();
          mountInPanel(found);
          return;
        }
      }
      if (detail.host) return;
      tries += 1;
      // snel kijken in de eerste seconden, daarna rustiger — maar we blijven
      // kijken: komt SOMtoday's paneel later alsnog, dan gaat onze lade weg
      const delay = tries < 40 ? 110 : 400;
      if (tries < 80) detailWatch = setTimeout(look, delay);
    };
    look();

    // Pas als SOMtoday's eigen paneel écht niet komt, schuift onze lade in.
    // Twee panelen over elkaar (het oranje van SOMtoday met het onze erop)
    // was precies wat je zag: daarom wachten we langer en ruimen we de lade
    // meteen op zodra het paneel er is.
    detail.fallback = setTimeout(() => {
      if (!detail || detail.host) return;
      openDrawer();
    }, 2600);
  }

  function mountInPanel(panel) {
    if (!detail) return;
    clearTimeout(detail.fallback);
    clearTimeout(detailWatch);
    /* het paneel van SOMtoday wint altijd: onze lade mag er nooit bovenop */
    if (detail.drawer) dropDrawer();
    // SOMtoday's paneel laat de taak zelf al zien; alleen wat er nog niet
    // staat (status, studie, notities) voegen we toe — geen dubbele kop
    const panelText = norm(panel.textContent);
    const block = buildDetailBlock();
    block.classList.add('sce-sw-detail--embedded');
    if (!detail.rec.text || panelText.includes(detail.rec.text.slice(0, 22))) {
      block.classList.add('sce-sw-detail--notext');
    }
    // Het detailpaneel is een flex-kolom waarin het instructieblok de ruimte
    // opvult (flex: 1). Hang ons blok dáár in, direct onder de datum — anders
    // zakt het naar de onderkant van het paneel met een gat erboven.
    const instr = panel.querySelector('sl-studiewijzer-item-instructie');
    const host = instr || deepestScroller(panel) || panel;
    host.appendChild(block);
    panel.classList.add('sce-sw-host');

    // hangt het detail in een scrollvlak zonder kantlijn? dan nemen wij hem over
    try {
      const pad = parseFloat(getComputedStyle(host).paddingLeft) || 0;
      if (pad < 8) block.classList.add('sce-sw-detail--flush');
    } catch (err) {
      /* niets aan de hand: dan gewoon zonder extra kantlijn */
    }
    detail.el = block;
    detail.host = panel;
    renderDetail();
    applyOverview();

    // Het echte paneel van SOMtoday staat er en scrollt zelf: ons blok hoort
    // er gewoon in. Alleen als het buiten beeld valt, schenken we het bij.
    if (detail.native) {
      block.classList.add('sce-sw-detail--in');
      setTimeout(() => {
        if (!detail || detail.el !== block || !block.isConnected) return;
        const rect = block.getBoundingClientRect();
        // valt het blok (deels) buiten beeld? schenk het bij — niet meer dan
        // nodig, zodat de taaktekst erboven blijft staan
        if (rect.top < 64 || rect.bottom > window.innerHeight - 16) {
          showBlock(block);
        }
      }, 160);
      return;
    }

    // SOMtoday's paneel bouwt soms nog na (en knipt met overflow: hidden).
    // Pas als het blok echt zichtbaar is, vinden we het goed; anders nemen we
    // onze eigen lade — de knoppen mogen nooit "gewoon niet bestaan".
    let checks = 0;
    const confirm = () => {
      if (!detail || detail.el !== block || !block.isConnected) return;
      const rect = block.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.max(rect.left, 0);
      const right = Math.min(rect.right, vw);
      const top = Math.max(rect.top, 0);
      const bottom = Math.min(rect.bottom, vh);
      const fits = rect.width > 120 && rect.height > 40;
      const onScreen = right - left > 120 && bottom - top > 40;

      // Staat het blok er ook echt? Het paneel kan ons wegknippen
      // (overflow: hidden) of er kan iets anders bovenop liggen.
      let covered = false;
      if (fits && onScreen) {
        const hit = document.elementFromPoint(
          Math.round((left + right) / 2),
          Math.round(Math.min(bottom - 10, top + 30))
        );
        covered = !(hit && (hit === block || block.contains(hit)));
      }

      if (fits && onScreen && !covered) {
        block.classList.add('sce-sw-detail--in');
        showBlock(block);
        return;
      }
      checks += 1;
      if (checks < 6) {
        setTimeout(confirm, 150);
        return;
      }
      // Ons blok is niet te zien: dan eigen lade van rechts, zelfde inhoud.
      block.remove();
      detail.host = null;
      detail.el = null;
      openDrawer();
    };
    setTimeout(confirm, 80);
  }

  function openDrawer() {
    if (!detail || detail.drawer) return;
    clearTimeout(detailWatch);
    const wrap = document.createElement('div');
    wrap.className = 'sce-sw-drawer';
    wrap.innerHTML = `
      <div class="sce-sw-drawer-backdrop" data-act="backdrop"></div>
      <aside class="sce-sw-drawer-panel" role="dialog" aria-modal="true" aria-label="Taak">
        <div class="sce-sw-drawer-body"></div>
      </aside>`;
    document.body.appendChild(wrap);
    document.documentElement.classList.add('sce-sw-drawer-open');

    const block = buildDetailBlock();
    wrap.querySelector('.sce-sw-drawer-body').appendChild(block);

    wrap.addEventListener('mousedown', (ev) => {
      if (ev.target.dataset.act === 'backdrop') closeDetail();
    });
    wrap.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closeDetail();
      }
    });

    detail.el = block;
    detail.drawer = wrap;
    renderDetail();
    requestAnimationFrame(() => wrap.classList.add('sce-sw-drawer--open'));
    const note = block.querySelector('#sce-sw-note');
    if (note && window.matchMedia('(pointer: fine)').matches) {
      setTimeout(() => note.focus({ preventScroll: true }), 180);
    }
  }

  /* de eigen lade weghalen zonder de detailstatus te verliezen (het blok
     verhuist naar SOMtoday's paneel) */
  function dropDrawer() {
    if (!detail || !detail.drawer) return;
    const wrap = detail.drawer;
    detail.drawer = null;
    detail.el = null;
    wrap.classList.remove('sce-sw-drawer--open');
    document.documentElement.classList.remove('sce-sw-drawer-open');
    setTimeout(() => wrap.remove(), 240);
  }

  function closeDetail(silent) {
    clearTimeout(detailWatch);
    if (!detail) return;
    const current = detail;
    detail = null;
    clearTimeout(current.fallback);
    if (current.el) current.el.remove();
    if (current.host) current.host.classList.remove('sce-sw-host');
    if (current.drawer) {
      current.drawer.classList.remove('sce-sw-drawer--open');
      document.documentElement.classList.remove('sce-sw-drawer-open');
      const node = current.drawer;
      setTimeout(() => node.remove(), 220);
    }
    saveStateNow();
    /* de beschrijving die we voor een eigen notitie verborgen hielden, komt
       terug zodra het paneel dicht is */
    restoreNativeText();
    if (!silent) renderAll();
  }

  /* ------------------------------------------------------------------ */
  /* toast                                                              */
  /* ------------------------------------------------------------------ */

  let toastTimer = 0;

  function toast(message) {
    document.querySelectorAll('.sce-toast').forEach((n) => n.remove());
    clearTimeout(toastTimer);
    const el = document.createElement('div');
    el.className = 'sce-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.textContent = message;
    document.body.appendChild(el);
    toastTimer = setTimeout(() => el.remove(), 4200);
  }

  /* ------------------------------------------------------------------ */
  /* click handling                                                     */
  /* ------------------------------------------------------------------ */

  let bypasNextClick = false;
  /* laatste klik, zodat je in de console kunt zien of de klik ons überhaupt
     bereikte (__SCE_SW__.panel()) */
  let lastClick = null;

  function onCheckboxClick(ev, item, checkbox) {
    /* wij klikken zelf (Klaar / weer open): SOMtoday's vinkje mag gewoon
       omklappen, zonder dat er een statusmenu opengaat */
    if (nativeSyncDepth) return;
    if (mode() === 'status') {
      ev.preventDefault();
      ev.stopPropagation();
      openMenu(checkbox, item, ev);
      return;
    }
    // normal mode: SOMtoday keeps doing the work, we only remember the colour
    const rec = readItem(item);
    if (rec.done) delete state.statuses[rec.id];
    else state.statuses[rec.id] = 'groen';
    saveStateSoon();
    setTimeout(renderAll, 60);
  }

  const saveStateSoon = debounce(() => {
    saveStateNow();
    renderAll();
  }, 200);

  function onClick(ev) {
    if (isOurNode(ev.target)) return;

    const checkbox = ev.target.closest && ev.target.closest('hmy-checkbox');
    const item = itemFor(ev.target);
    const inRoosterList = ev.target.closest && ev.target.closest(ROOSTER_LIST);
    if (inRoosterList) {
      /* In het rooster-popupmenu blijft de native rij van SOMtoday staan,
         maar een klik op het vinkje wordt ook onder dezelfde stabiele taak-ID
         opgeslagen als in de Studiewijzer. */
      if (checkbox && item) {
        const row = item.closest(POPUP_ROW);
        const rec = taskForPopupRow(row);
        if (rec) {
          ev.preventDefault();
          ev.stopPropagation();
          if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
          applyDone(rec, !rec.done);
          saveStateNow();
          try {
            document.dispatchEvent(new CustomEvent('sce:status', { detail: { id: rec.id, status: rec.done ? '' : 'groen' } }));
          } catch (e) {
            /* geen CustomEvent: opslag en native checkbox zijn al bijgewerkt */
          }
          renderAll();
          if (roosterStarted) paintRoosterStacks();
          return;
        }
      }
      // Verder hangt SOMtoday's eigen rijgedrag aan het popup-lijstje.
      return;
    }
    lastClick = {
      tag: (ev.target && ev.target.tagName ? ev.target.tagName : '?').toLowerCase(),
      item: !!item,
      when: Date.now(),
    };

    if (checkbox && item) {
      onCheckboxClick(ev, item, checkbox);
      return;
    }

    if (!item || bypasNextClick) return;

    // De klik gaat gewoon door: SOMtoday opent zijn eigen paneel rechts.
    // Zodra dat er staat, hangen we ons blok (status, studie, notities)
    // onderaan dat paneel.
    openDetail(item);
  }

  function onKeydown(ev) {
    if (ev.target.closest && ev.target.closest(ROOSTER_LIST)) return;
    if (ev.key === 'Escape') {
      if (menu) {
        ev.preventDefault();
        closeMenu();
        return;
      }
      if (detail) {
        ev.preventDefault();
        closeDetail();
      }
      return;
    }

    const item = itemFor(ev.target);
    if (!item) return;
    const checkbox = ev.target.closest && ev.target.closest('hmy-checkbox');

    if (checkbox && (ev.key === ' ' || ev.key === 'Enter') && mode() === 'status') {
      ev.preventDefault();
      ev.stopPropagation();
      openMenu(checkbox, item, ev);
      return;
    }
    if ((ev.key === ' ' || ev.key === 'Enter') && ev.target === item) {
      ev.preventDefault();
      openDetail(item);
    }
  }

  function onDocMouseDown(ev) {
    if (menu && !isOurNode(ev.target) && !(ev.target.closest && ev.target.closest('hmy-checkbox'))) {
      closeMenu();
    }
  }

  function onScrollOrResize(ev) {
    if (!menu) return;
    if (ev && ev.type === 'scroll' && Date.now() - menuOpenedAt < 350) return;
    closeMenu();
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                               */
  /* ------------------------------------------------------------------ */

  let started = false;

  function start() {
    if (started) return;
    if (!document.querySelector('sl-studiewijzer')) return;
    started = true;

    renderAll();

    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('mousedown', onDocMouseDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    // SOMtoday renders/refreshes the weeks asynchronously
    const mo = new MutationObserver((mutations) => {
      if (!mutations.some((m) => !isOurNode(m.target))) return;
      renderSoon();
      // SOMtoday bouwt het detailpaneel opnieuw op: ons blok moet mee
      syncSoon();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    document.documentElement.dataset.sceSw = 'ready';

    // staat er al een taak open (bijv. een link met ?swi=…)? hang er meteen aan
    syncNative();
  }

  /* ------------------------------------------------------------------ */
  /* zonder reload van pagina wisselen (SPA)                            */
  /* ------------------------------------------------------------------ */

  let pageKey = '';
  let routeTimer = 0;

  /* Het openen van een taak zet ?swi=… in de adresbalk: dat is geen andere
     pagina maar het paneel van SOMtoday zelf. Wie daar een paginawissel van
     maakt, gooit precies het blok weg dat net geopend werd. */
  function pageNow() {
    let url;
    try {
      url = new URL(location.href);
    } catch (err) {
      return location.pathname + location.search;
    }
    url.searchParams.delete('swi');
    url.searchParams.delete('swijaarweek');
    const rest = url.searchParams.toString();
    return url.pathname + (rest ? `?${rest}` : '');
  }

  /* De twee pagina's (studiewijzer en rooster) kunnen zonder reload in
     elkaar overlopen. De waarnemer blijft daarom staan: zodra een van beide
     oppervlakken opduikt, hangen we ons eraan — ook als we al eens eerder op
     de andere pagina zijn begonnen. */
  function watch() {
    pageKey = pageNow();
    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    if (!routeTimer) routeTimer = window.setInterval(checkRoute, 400);

    const mo = new MutationObserver(() => {
      if (!started && document.querySelector('sl-studiewijzer')) start();
      if (!roosterStarted && document.querySelector('sl-rooster-huiswerk-stack')) startRooster();
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function checkRoute() {
    const key = pageNow();
    if (key === pageKey) return;
    pageKey = key;
    if (detail) closeDetail(true);
    syncSoon();
    // opnieuw lezen: in een andere tab kan intussen iets veranderd zijn
    readState().then((loaded) => {
      state = loaded;
      if (document.querySelector('sl-studiewijzer')) {
        if (!started) start();
        else renderAll();
      }
      if (document.querySelector('sl-rooster-huiswerk-stack')) {
        if (!roosterStarted) startRooster();
        else paintRoosterStacks();
      }
    });
  }

  /* De instellingen (settings.js) en de andere tabbladen schrijven in dezelfde
     opslag. Eén plek die alles opnieuw leest en schildert — op de studiewijzer
     én op het rooster, want daar staan dezelfde kleuren. */
  function syncEverything() {
    readState().then((loaded) => {
      state = loaded;
      syncModeAttribute();
      if (started) renderAll();
      if (roosterStarted) paintRoosterStacks();
      if (detail) renderDetail();
    });
  }

  function boot() {
    readState().then((loaded) => {
      state = loaded;
      document.documentElement.dataset.sceStorage = storageKind;
      syncModeAttribute();

      document.addEventListener('sce:settings', syncEverything);
      if (storageKind === 'chrome' && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area !== 'local' || !changes[STORE_KEY]) return;
          syncEverything();
        });
      }

      if (document.querySelector('sl-studiewijzer')) start();
      if (document.querySelector('sl-rooster-huiswerk-stack')) startRooster();
      watch();
    });
  }

  /* ------------------------------------------------------------------ */
  /* rooster page: the colours also on the per-day "taken" buttons       */
  /* ------------------------------------------------------------------ */

  /* Above each day of the rooster SOMtoday shows sl-rooster-huiswerk-stack
     ("6/8 taken"). Those tasks are homework too, so the day gets the colour
     of the most urgent status you gave it in the studiewijzer. */
  const SEVERITY = { rood: 4, oranje: 3, geel: 2, groen: 1 };

  let popupTouched = Date.now();

  /* het uitklap-lijstje hoort bij SOMtoday: geen eigen menu's of panelen */
  const ROOSTER_LIST = 'sl-rooster-huiswerk-maatregel-detail, sl-rooster-huiswerk-dropdown-items';
  let roosterStarted = false;
  let stackCount = 0;

  function roosterWeekNumber() {
    const el = document.querySelector('sl-rooster-week-header .weeknummer, .weeknummer');
    const raw = el ? el.getAttribute('aria-label') || el.textContent || '' : '';
    const m = String(raw).match(/(\d{1,2})/);
    return m ? String(Number(m[1])) : '';
  }

  function stackDayKey(stack) {
    const holder = stack.closest('.dag');
    const p = holder && holder.querySelector('p[aria-label], p');
    const raw = (p && (p.getAttribute('aria-label') || p.textContent)) || '';
    return norm(raw).split(' ')[0].toLowerCase();
  }

  /* De balk van een dag hoort bij de lijst die je openklapt — en daarin staan
     ook de weektaken. Die tellen dus mee; een weektaak met rood maakt elke dag
     van die week rood, precies zoals hij in elke daglijst staat. */
  function statusesPerDay() {
    const out = new Map();
    const week = roosterWeekNumber();
    if (!week) return out;
    Object.entries(state.statuses).forEach(([key, status]) => {
      const [weekPart, dayPart] = String(key).split('|');
      if (!weekPart || !dayPart) return;
      const num = weekPart.includes('~') ? weekPart.split('~').pop() : weekPart.replace(/\D/g, '');
      if (String(Number(num)) !== week) return;
      const day = norm(dayPart).split(' ')[0].toLowerCase();
      if (!day) return;
      if (!out.has(day)) out.set(day, []);
      out.get(day).push(status);
    });

    /* De weektaken staan in elke daglijst, maar ze zouden dan elke dag
       dezelfde kleur geven. Daarom tellen ze pas mee als die dag zelf geen
       taak met een kleur heeft: eerst de dag, anders de week. */
    const weekTasks = out.get('weektaken') || [];
    if (weekTasks.length) {
      const names = new Set();
      document.querySelectorAll('sl-rooster-huiswerk-stack').forEach((stack) => {
        const name = stackDayKey(stack);
        if (name) names.add(name);
      });
      names.forEach((name) => {
        const own = out.get(name) || [];
        if (!own.length) out.set(name, weekTasks.slice());
      });
    }
    return out;
  }

  /* Staat er nog een "Taken"-lijstje open terwijl je de taken uitzet, dan
     klappen we het dicht: SOMtoday sluit het als je op de balk klikt. */
  function closeRoosterTasks() {
    const open = document.querySelector('sl-rooster-huiswerk-stack.popup-open');
    if (!open) return;
    const trigger = open.querySelector('.card .content, .content, button, [role="button"]');
    if (trigger) trigger.click();
  }

  /* Alles wat de extensie op het rooster schilderde weer weghalen: de kleuren,
     de balkjes en de bolletjes. SOMtoday zelf blijft precies zoals het is. */
  function clearRoosterPaint() {
    [...document.querySelectorAll('sl-rooster-huiswerk-stack')].forEach((stack) => {
      STATUSES.forEach((st) => stack.classList.remove(`sce-stack-${st.id}`));
      stack.classList.remove('sce-stack-status');
      stack.removeAttribute('data-sce-day');
      stack.removeAttribute('title');
      const dot = stack.querySelector('.sce-stack-dot');
      if (dot) dot.remove();
    });
    [...document.querySelectorAll(POPUP_ROW)].forEach((row) => {
      STATUSES.forEach((st) => row.classList.remove(`sce-status-${st.id}`));
      row.classList.remove('sce-status');
      row.removeAttribute('data-sce-status');
      row.removeAttribute('data-sce-sw-id');
      row.removeAttribute('data-sce-sw-day');
      const dot = row.querySelector('.sce-status-dot');
      if (dot) dot.remove();
    });
  }

  function paintRoosterStacks() {
    const stacks = [...document.querySelectorAll('sl-rooster-huiswerk-stack')];

    /* "Taken op het rooster" uit: geen balk, geen lijstje, geen kleuren. De
       CSS verbergt de balk en het lijstje; hier ruimen we onze eigen verf op
       zodat er niets blijft hangen als je de schakelaar weer aanzet. */
    if (!setting('roosterTaken')) {
      clearRoosterPaint();
      stackCount = stacks.length;
      document.documentElement.dataset.sceSwStacks = String(stacks.length);
      document.documentElement.dataset.sceSwPopupPainted = '0';
      return stacks.length;
    }

    // "Kleur op de taken-balk" uit: alles terug naar SOMtoday's eigen look
    if (!setting('roosterStacks')) {
      stacks.forEach((stack) => {
        stack.classList.remove('sce-stack-status', ...STATUSES.map((st) => `sce-stack-${st.id}`));
        stack.removeAttribute('data-sce-day');
        stack.removeAttribute('title');
        const dot = stack.querySelector('.sce-stack-dot');
        if (dot) dot.remove();
      });
      stackCount = stacks.length;
      document.documentElement.dataset.sceSwStacks = String(stacks.length);
      paintPopupRows();
      return stacks.length;
    }

    if (!stacks.length) {
      paintPopupRows();
      return 0;
    }
    const byDay = statusesPerDay();

    stacks.forEach((stack) => {
      const dayKey = stackDayKey(stack);
      const wantedList = byDay.get(dayKey) || [];
      // de dag van deze balk is even niet te lezen (SOMtoday is aan het
      // herschilderen): laat de kleur staan in plaats van hem weg te halen
      if (!dayKey && stack.getAttribute('data-sce-day')) {
        stackCount = stacks.length;
        return;
      }
      const wantStatus = wantedList.length
        ? wantedList.slice().sort((a, b) => (SEVERITY[b] || 0) - (SEVERITY[a] || 0))[0]
        : '';
      // niets veranderd? dan ook niets schrijven (SOMtoday bouwt de balk
      // steeds opnieuw op; elke schrijfactie lokt weer een ronde uit)
      const dotNow = stack.querySelector('.sce-stack-dot');
      const already =
        (stack.getAttribute('data-sce-day') || '') === wantStatus &&
        stack.classList.contains('sce-stack-status') === !!wantStatus &&
        (!wantStatus || stack.classList.contains(`sce-stack-${wantStatus}`)) &&
        (!wantStatus || (dotNow && dotNow.dataset.status === wantStatus));
      if (already) {
        stackCount = stacks.length;
        return;
      }

      STATUSES.forEach((st) => stack.classList.remove(`sce-stack-${st.id}`));
      const list = byDay.get(stackDayKey(stack)) || [];
      if (!list.length) {
        stack.classList.remove('sce-stack-status');
        delete stack.dataset.sceDay;
        stack.removeAttribute('data-sce-day');
        stack.removeAttribute('title');
        const old = stack.querySelector('.sce-stack-dot');
        if (old) old.remove();
        return;
      }
      const worst = list.slice().sort((a, b) => (SEVERITY[b] || 0) - (SEVERITY[a] || 0))[0];
      stack.classList.add('sce-stack-status', `sce-stack-${worst}`);
      stack.dataset.sceDay = worst;
      stack.setAttribute('data-sce-day', worst);
      const hint = `${list.length} taak${list.length === 1 ? '' : 'en'} met een status · ${STATUS_BY_ID[worst].label}`;
      if (stack.title !== hint) stack.title = hint;

      const text = stack.querySelector('.content .text') || stack.querySelector('.text');
      if (text && !text.querySelector('.sce-stack-dot')) {
        const dot = document.createElement('span');
        dot.className = 'sce-stack-dot';
        dot.setAttribute('data-sce-sw', '1');
        text.prepend(dot);
      }
      const dot = stack.querySelector('.sce-stack-dot');
      if (dot) dot.dataset.status = worst;
    });

    stackCount = stacks.length;
    document.documentElement.dataset.sceSwStacks = String(stacks.length);
    paintPopupRows();
    return stacks.length;
  }

  /* ------------------------------------------------------------------ */
  /* rooster page: the tasks inside the per-day "Taken" dropdown         */
  /* ------------------------------------------------------------------ */

  /* Klap je op het rooster de balk van een dag open, dan zie je daar
     hetzelfde huiswerk als in de studiewijzer — maar dan in SOMtoday's eigen
     grijze lijst. Dezelfde kleur en hetzelfde bolletje horen daar ook te
     staan. Alleen kleur: kiezen en afvinken blijft op de studiewijzer. */
  const POPUP_ROW = 'sl-rooster-huiswerk-maatregel-detail sl-studiewijzer-item';

  function popupOpenStack() {
    const open = document.querySelector('sl-rooster-huiswerk-stack .popup-open');
    if (open) return open.closest('sl-rooster-huiswerk-stack');

    // soms opent SOMtoday het lijstje zonder de klasse: dan is de balk die
    // er het dichtst bij staat de juiste
    const popup = document.querySelector('sl-popup sl-rooster-huiswerk-maatregel-detail');
    if (!popup) return null;
    const box = popup.getBoundingClientRect();
    let best = null;
    let bestDist = Infinity;
    document.querySelectorAll('sl-rooster-huiswerk-stack').forEach((stack) => {
      const r = stack.getBoundingClientRect();
      const dist = Math.abs(r.left - box.left) + Math.abs(r.bottom - box.top);
      if (dist < bestDist) {
        bestDist = dist;
        best = stack;
      }
    });
    return best;
  }

  /* "maandag 26-oktober" → "Maandag 26 oktober", precies zoals de
     studiewijzer de dag in zijn sleutel zet */
  function stackDayLabel(stack) {
    const holder = stack.closest('.dag');
    const p = holder ? holder.querySelector('p[aria-label], p') : null;
    const raw = p ? p.getAttribute('aria-label') || p.textContent || '' : '';
    const bits = norm(raw).split(' ');
    const day = bits[0] ? bits[0].charAt(0).toUpperCase() + bits[0].slice(1) : '';
    const date = bits[1] && /\d/.test(bits[1]) ? bits[1].replace(/-/g, ' ') : '';
    return norm(`${day} ${date}`).trim();
  }

  /* De sleutel van een taak is week|dag|<hash>. In de studiewijzer staan de
     weektaken onder de kop "Weektaken" — niet onder "Maandag 26 oktober" —
     terwijl SOMtoday ze in het rooster juist bij elke dag laat zien. Zoeken we
     alleen op de dag, dan vindt geen enkele weektaak zijn kleur. Daarom
     sorteren we per week voor op dag én op hash, en proberen we het in deze
     volgorde: de dag zelf → "Weektaken" → de enige taak in die week met
     dezelfde hash. */
  function statusIndexForWeek(week) {
    const byDay = new Map();
    const anywhere = new Map();
    if (!week) return { byDay, anywhere };

    Object.entries(state.statuses).forEach(([key, status]) => {
      const [weekPart, dayPart, idPart] = String(key).split('|');
      if (!weekPart || !dayPart || !idPart) return;
      const num = weekPart.includes('~') ? weekPart.split('~').pop() : weekPart.replace(/\D/g, '');
      if (String(Number(num)) !== String(Number(week))) return;
      const day = norm(dayPart).toLowerCase();
      if (!byDay.has(day)) byDay.set(day, new Map());
      byDay.get(day).set(idPart, status);
      if (!anywhere.has(idPart)) anywhere.set(idPart, []);
      anywhere.get(idPart).push(status);
    });

    return { byDay, anywhere };
  }

  function statusForRow(index, kind, day, idPart) {
    if (!idPart) return '';
    const dayMap = index.byDay.get(norm(day).toLowerCase());
    const dayStatus = dayMap ? dayMap.get(idPart) : '';
    const weekStatus = (index.byDay.get('weektaken') || new Map()).get(idPart) || '';

    if (kind === 'WEEKtaak') return weekStatus || dayStatus || '';
    if (kind === 'DAGtaak') return dayStatus || weekStatus || '';

    if (dayStatus) return dayStatus;
    if (weekStatus) return weekStatus;
    const all = index.anywhere.get(idPart) || [];
    return all.length === 1 ? all[0] : '';
  }

  function popupRowInfo(row) {
    const info = row.querySelector('.info');
    const label = (info && info.getAttribute('aria-label')) || '';
    const m = label.match(/^([^,]*),\s*([^,]*),\s*([^,]*),\s*([^,]*),\s*([\s\S]*)$/);
    const titel = row.querySelector('.titel');
    const omschr = row.querySelector('.omschrijving');
    const kind = m ? norm(m[1]) : '';
    const type = m ? norm(m[2]) : '';
    const subject = m && norm(m[3]) ? norm(m[3]) : titel ? norm(titel.textContent) : '';
    const text = m && norm(m[5]) ? norm(m[5]) : omschr ? norm(omschr.textContent) : '';
    return { kind, type, subject, text, hash: djb2(`${kind}|${type}|${subject}|${text}`) };
  }

  const popupRowHash = (row) => popupRowInfo(row).hash;

  function popupRowIdPart(row) {
    const info = popupRowInfo(row);
    const bucket = `${info.kind}|${info.hash}`;
    let occurrence = 0;
    for (const sibling of document.querySelectorAll(POPUP_ROW)) {
      if (sibling === row) break;
      const prior = popupRowInfo(sibling);
      if (`${prior.kind}|${prior.hash}` === bucket) occurrence += 1;
    }
    return `${info.hash}-${occurrence}`;
  }

  function roosterIsoWeekKey() {
    const week = Number(roosterWeekNumber());
    if (!week) return '';
    const today = new Date();
    const years = [today.getFullYear(), today.getFullYear() - 1, today.getFullYear() + 1];
    const stack = popupOpenStack();
    const label = stack ? stackDayLabel(stack) : '';
    const parts = label.match(/^(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)\s+(\d{1,2})\s+([a-z]+)/i);
    const weekday = parts ? ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'].indexOf(parts[1].toLowerCase()) : -1;
    const months = { januari: 0, februari: 1, maart: 2, april: 3, mei: 4, juni: 5, juli: 6, augustus: 7, september: 8, oktober: 9, november: 10, december: 11 };
    for (const year of years) {
      const jan4 = new Date(year, 0, 4);
      const jan4Day = jan4.getDay() || 7;
      const monday = new Date(year, 0, 4 - jan4Day + 1 + (week - 1) * 7);
      const key = isoWeekKey(monday);
      if (Number(key.split('~')[1]) !== week) continue;
      if (parts && weekday >= 0 && months[parts[3].toLowerCase()] != null) {
        const day = new Date(monday);
        day.setDate(day.getDate() + weekday - 1);
        if (day.getDate() !== Number(parts[2]) || day.getMonth() !== months[parts[3].toLowerCase()]) continue;
      }
      return key;
    }
    return '';
  }

  function taskForPopupRow(row) {
    if (!row) return null;
    const visibleWeek = roosterWeekNumber();
    const idPart = row.getAttribute('data-sce-sw-id') || popupRowIdPart(row);
    const suffix = `|${idPart}`;
    const info = popupRowInfo(row);
    const found = allItems().map(readItem).find((rec) => {
      if (!rec.id.endsWith(suffix)) return false;
      const rawWeek = String(rec.id).split('|')[0];
      const num = rawWeek.includes('~') ? rawWeek.split('~').pop() : rawWeek.replace(/\D/g, '');
      if (num && String(Number(num)) !== String(Number(visibleWeek))) return false;
      return djb2(`${rec.kind}|${rec.type}|${rec.subject}|${rec.text}`) === info.hash;
    });
    if (!found) return null;
    const rawWeek = String(found.id).split('|')[0];
    if (/^\d{4}~\d{1,2}$/.test(rawWeek)) return found;
    const stableWeek = roosterIsoWeekKey();
    if (!stableWeek) return found;
    return { ...found, id: `${stableWeek}|${String(found.id).split('|')[1] || 'Weektaken'}|${idPart}` };
  }

  function paintPopupRows() {
    const rows = [...document.querySelectorAll(POPUP_ROW)];
    document.documentElement.dataset.sceSwPopup = String(rows.length);

    // "Taken op het rooster" uit: dan is er ook geen lijstje om te kleuren
    if (!setting('roosterTaken')) {
      rows.forEach((row) => {
        row.classList.remove('sce-status', ...STATUSES.map((st) => `sce-status-${st.id}`));
        row.removeAttribute('data-sce-status');
        row.removeAttribute('data-sce-sw-id');
        row.removeAttribute('data-sce-sw-day');
        const dot = row.querySelector('.sce-status-dot');
        if (dot) dot.remove();
      });
      document.documentElement.dataset.sceSwPopupPainted = '0';
      return 0;
    }

    // "Kleur in de takenlijst" uit
    if (!setting('roosterList')) {
      rows.forEach((row) => {
        row.classList.remove('sce-status', ...STATUSES.map((st) => `sce-status-${st.id}`));
        row.removeAttribute('data-sce-status');
        row.removeAttribute('data-sce-sw-id');
        row.removeAttribute('data-sce-sw-day');
        const dot = row.querySelector('.sce-status-dot');
        if (dot) dot.remove();
      });
      document.documentElement.dataset.sceSwPopupPainted = '0';
      return 0;
    }

    if (!rows.length) {
      document.documentElement.dataset.sceSwPopupPainted = '0';
      return 0;
    }

    const stack = popupOpenStack();
    const day = stack ? stackDayLabel(stack) : '';
    const week = roosterWeekNumber();
    const index = statusIndexForWeek(week);

    // het volgnummer telt per soort: weektaken en dagtaken staan in de
    // studiewijzer in twee verschillende lijsten
    const seen = new Map();
    let painted = 0;

    /* Alleen schrijven als er iets anders is. SOMtoday bouwt zijn lijstje
       steeds opnieuw op (het class-attribuut en de inhoud van een rij worden
       herschreven), dus deze functie draait vaak. Schrijft ze niets, dan lokt
       ze ook geen nieuwe ronde uit. */
    rows.forEach((row) => {
      const info = popupRowInfo(row);
      const bucket = `${info.kind}|${info.hash}`;
      const occurrence = seen.get(bucket) || 0;
      seen.set(bucket, occurrence + 1);
      const idPart = `${info.hash}-${occurrence}`;
      /* Elke rij onthoudt bij welke dag we hem schilderden. Is de dag even
         niet te lezen (SOMtoday is de balk aan het herbouwen), dan zoeken we
         met die onthouden dag verder in plaats van de kleur weg te gooien. */
      const rowDay = (row.getAttribute('data-sce-sw-day') || '').trim();
      let usedDay = day || rowDay;
      let status = statusForRow(index, info.kind, usedDay, idPart);
      if (!status && rowDay && rowDay !== usedDay) {
        // de dag die we zelf onthielden klopt wél (de balk is even zoek)
        const alternatief = statusForRow(index, info.kind, rowDay, idPart);
        if (alternatief) {
          status = alternatief;
          usedDay = rowDay;
        }
      }

      /* Geen kleur gevonden? Dan pas weghalen als het lijstje al even rustig
         is. Zit SOMtoday midden in een her-render (het class-attribuut of de
         inhoud van een rij wordt herschreven), dan weten we niet beter en
         laten we de kleur staan. Eerder werd hij dan weggegooid — dat was de
         flits van één seconde. */
      if (!status) {
        const rustig = Date.now() - popupTouched > 400;
        /* Ook rustig is het nog te vroeg als de sleutel van deze rij opeens
           anders is terwijl de sleutel die we zelf schilderden nog bestaat:
           dan is SOMtoday de rij nog aan het opbouwen en klopt alleen onze
           berekening even niet. Kleur laten staan dus. */
        const vorige = row.getAttribute('data-sce-sw-id') || '';
        const vorigeBestaat = !!vorige && index.anywhere.has(vorige);
        if (!rustig || !usedDay || (vorigeBestaat && vorige !== idPart)) {
          if (row.getAttribute('data-sce-status')) painted += 1;
          return;
        }
      }

      const dot = row.querySelector('.sce-status-dot');
      const hasClasses = row.classList.contains('sce-status') && (!status || row.classList.contains(`sce-status-${status}`));
      const dotOk =
        !status || (dot && dot.dataset.status === status && dot.closest('.titel'));
      const attrOk = (row.getAttribute('data-sce-status') || '') === (status || '');
      const idOk = (row.getAttribute('data-sce-sw-id') || '') === (status ? idPart : '');
      const dayOk = !status || !usedDay || (row.getAttribute('data-sce-sw-day') || '') === usedDay;
      if (hasClasses && dotOk && attrOk && idOk && dayOk) {
        if (status) painted += 1;
        return;
      }

      row.classList.remove('sce-status', ...STATUSES.map((st) => `sce-status-${st.id}`));
      const old = dot;

      if (!status) {
        row.removeAttribute('data-sce-status');
        delete row.dataset.sceStatus;
        row.removeAttribute('data-sce-sw-id');
        row.removeAttribute('data-sce-sw-day');
        if (old) old.remove();
        return;
      }

      row.classList.add('sce-status', `sce-status-${status}`);
      row.setAttribute('data-sce-status', status);
      row.setAttribute('data-sce-sw-id', idPart);
      if (usedDay) row.setAttribute('data-sce-sw-day', usedDay);
      painted += 1;

      let marker = old;
      if (!marker) {
        marker = document.createElement('span');
        marker.className = 'sce-status-dot';
        marker.setAttribute('data-sce-sw', '1');
      }
      marker.dataset.status = status;
      marker.setAttribute('role', 'img');
      marker.setAttribute('aria-label', `Status: ${STATUS_BY_ID[status].label}`);
      marker.title = `Status: ${STATUS_BY_ID[status].label}`;
      const titel = row.querySelector('.titel');
      if (titel && marker.parentElement !== titel) titel.insertBefore(marker, titel.firstChild);
      else if (!titel) row.appendChild(marker);
    });

    document.documentElement.dataset.sceSwPopupPainted = String(painted);
    return painted;
  }

  const paintStacksSoon = debounce(paintRoosterStacks, 150);

  function startRooster() {
    if (roosterStarted) return;
    if (!document.querySelector('sl-rooster-huiswerk-stack')) return;
    roosterStarted = true;
    paintRoosterStacks();
    /* Op een roosterpagina staat soms geen sl-studiewijzer in de DOM, dus
       start() heeft de gedeelde click-handler niet geregistreerd. De
       huiswerk-popup gebruikt die handler voor taakstatus-sync. addEventListener
       dedupliceert dezelfde callback als beide modules op de pagina staan. */
    document.addEventListener('click', onClick, true);

    const mo = new MutationObserver(() => paintStacksSoon());
    const header = document.querySelector('sl-rooster-week-header');
    if (header) mo.observe(header, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', 'class'] });
    const weeks = document.querySelector('sl-rooster-weken');
    if (weeks) mo.observe(weeks, { childList: true, subtree: true });

    // het uitklap-lijstje van een dag bestaat pas nadat je de balk opent
    const popupMo = new MutationObserver((mutations) => {
      const hit = mutations.some((m) =>
        [...m.addedNodes, ...m.removedNodes].some(
          (n) => n.nodeType === 1 && (n.matches?.('sl-popup, sl-studiewijzer-item') || n.querySelector?.('sl-popup, sl-studiewijzer-item'))
        )
      );
      if (hit) paintStacksSoon();
    });
    popupMo.observe(document.body, { childList: true, subtree: true });

    /* SOMtoday zet het lijstje elke keer opnieuw in elkaar: het class-attribuut
       van een rij wordt herschreven en de inhoud (met ons bolletje) vervangen.
       Daardoor flitsten de kleuren even en waren ze daarna weg. We kijken nu
       naar álles wat er in het open lijstje verandert — ook losse tekst en
       class-attributen — en schilderen het meteen opnieuw. */
    let watchedPopup = null;
    /* Wanneer veranderde SOMtoday voor het laatst iets in het lijstje? Zolang
       het daar rommelt (een her-render), halen we nooit een kleur weg — pas als
       het rustig is weten we zeker dat een taak echt geen status meer heeft. */
    popupTouched = Date.now();
    const popupWatch = new MutationObserver(() => {
      popupTouched = Date.now();
      popupSoon();
    });
    const popupSoon = debounce(() => paintPopupRows(), 30);

    function watchOpenPopup() {
      const stack = popupOpenStack();
      /* De rijen zitten in SOMtoday's eigen detailblok; dat hangt soms in de
         balk en soms los aan de body. We zoeken het blok waar de rijen écht
         in staan en kijken daarin mee. */
      const host = document.querySelector('sl-rooster-huiswerk-maatregel-detail') ||
        (stack ? stack.querySelector('sl-rooster-huiswerk-maatregel-detail') || stack.parentElement : null);
      if (host === watchedPopup) return;
      popupWatch.disconnect();
      watchedPopup = host;
      if (host) popupWatch.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }

    // vangnet: zolang er een lijstje open staat, kijken we elk half seconde of
    // de kleuren er nog staan (dit schrijft alleen als er iets mist)
    window.setInterval(() => {
      if (!roosterStarted) return;
      const open = popupOpenStack();
      if (!open) {
        if (watchedPopup) {
          popupWatch.disconnect();
          watchedPopup = null;
        }
        return;
      }
      watchOpenPopup();
      paintPopupRows();
    }, 500);

    document.documentElement.dataset.sceSwRooster = 'ready';
  }

  /* ------------------------------------------------------------------ */
  /* debug hook (tests)                                                 */
  /* ------------------------------------------------------------------ */

  /* een taak opzoeken op zijn sleutel (voor de nieuwe weergave) */
  function recById(id) {
    return allItems().map(readItem).find((r) => r.id === id) || null;
  }

  window.__SCE_SW__ = {
    version: VERSION,
    status: () => ({
      ready: !!started || !!roosterStarted,
      studiewijzer: !!started,
      rooster: !!roosterStarted,
      stacks: stackCount,
      mode: mode(),
      items: allItems().length,
      menuOpen: !!menu,
      detailOpen: !!detail,
      drawer: !!(detail && detail.drawer),
      host: !!(detail && detail.host),
      notes: Object.keys(state.notes).length,
      statuses: Object.keys(state.statuses).length,
      storage: storageKind,
    }),
    items: () => allItems().map(readItem).map(({ el, ...rest }) => rest),
    readItem: (el) => readItem(el),
    weekNow: () => currentWeekKey(),
    /* hoe vaak we het echte vinkje van SOMtoday hebben aangeklikt (tests) */
    done: () => ({ ...doneLog }),
    native: () => ({
      ...nativeLog,
      panel: !!nativeDetailPanel(),
      week: urlWeekKey(),
      detail: detail ? { id: detail.rec.id, subject: detail.rec.subject, native: !!detail.native, host: detail.host ? detail.host.tagName.toLowerCase() : null, inPanel: !!(detail.host && detail.el && detail.host.contains(detail.el)) } : null,
    }),
    /* wat er in het "Taken"-lijstje van het rooster staat en welke kleur
       daarbij hoort (tests en handmatig spelen) */
    popup: () => {
      const stack = popupOpenStack();
      const day = stack ? stackDayLabel(stack) : '';
      const week = roosterWeekNumber();
      const seen = new Map();
      const index = statusIndexForWeek(week);
      const rows = [...document.querySelectorAll(POPUP_ROW)].map((row) => {
        const info = popupRowInfo(row);
        const bucket = `${info.kind}|${info.hash}`;
        const occurrence = seen.get(bucket) || 0;
        seen.set(bucket, occurrence + 1);
        const idPart = `${info.hash}-${occurrence}`;
        const titel = row.querySelector('.titel');
        return {
          key: `${week}|${day}|${idPart}`,
          schrijfKey: `2026~${week}|${info.kind === 'WEEKtaak' ? 'Weektaken' : day}|${idPart}`,
          hash: idPart,
          kind: info.kind,
          subject: titel ? norm(titel.textContent) : '',
          status: row.getAttribute('data-sce-status') || statusForRow(index, info.kind, day, idPart),
          dot: !!row.querySelector('.sce-status-dot'),
          checkbox: !!row.querySelector('hmy-checkbox'),
        };
      });
      return {
        open: !!stack,
        week,
        day,
        rows,
        painted: Number(document.documentElement.dataset.sceSwPopupPainted || 0),
      };
    },
    weeksOf: (el) => {
      const rec = readItem(typeof el === 'string' ? document.querySelector(el) : el);
      return weekChoices(rec);
    },
    /* een schakelaar uit de instellingen omzetten (tests en handmatig spelen) */
    setSetting: (key, value) => {
      if (value === undefined || value === null) delete state.settings[key];
      else state.settings[key] = value;
      markSettingDirty(key);
      saveStateNow();
      syncModeAttribute();
      if (started) renderAll();
      if (roosterStarted) paintRoosterStacks();
      return state.settings[key];
    },
    setMode: (m) => {
      const on = m === 'status';
      state.settings.swStatus = on;
      /* de oude sleutel blijft in de pas lopen */
      state.settings.checkMode = on ? 'status' : 'normaal';
      markSettingDirty('swStatus');
      markSettingDirty('checkMode');
      saveStateNow();
      syncModeAttribute();
      updateModeButton();
      if (started) renderAll();
      return mode();
    },
    tests: () => {
      rememberTests(allItems());
      return state.tests.items.slice();
    },
    chooseStatus: (el, status) => {
      const item = typeof el === 'string' ? document.querySelector(el) : el;
      if (!item) return null;
      chooseStatus(readItem(item), status);
      return statusFor(readItem(item).id);
    },
    openMenu: (el) => {
      const item = typeof el === 'string' ? document.querySelector(el) : el;
      const checkbox = item.querySelector('hmy-checkbox');
      openMenu(checkbox, item);
      return !!menu;
    },
    panel: () => {
      if (!detail) return { open: false, lastClick };
      const node = findNativePanel(detail.rec, detail.before);
      const info = {
        open: true,
        mounted: !!detail.host,
        drawer: !!detail.drawer,
        found: !!node,
        lastClick,
      };
      if (node) {
        const rect = node.getBoundingClientRect();
        info.tag = node.tagName.toLowerCase();
        info.cls = String(node.className || '').slice(0, 90);
        info.position = getComputedStyle(node).position;
        info.rect = {
          w: Math.round(rect.width),
          h: Math.round(rect.height),
          left: Math.round(rect.left),
        };
      }
      return info;
    },
    openDetail: (el) => {
      const item = typeof el === 'string' ? document.querySelector(el) : el;
      if (!item) return false;
      openDetail(item);
      return true;
    },
    detail: () => ({
      open: !!detail,
      embedded: !!(detail && detail.host),
      drawer: !!(detail && detail.drawer),
      task: detail ? detail.rec.subject : null,
      study: detail ? JSON.parse(JSON.stringify(studyFor(detail.rec.id))) : null,
    }),
    addMoment: (day, slot) => {
      if (!detail) return null;
      detail.day = day;
      detail.slot = slot;
      addSlotMoment();
      return studyFor(detail.rec.id).moments;
    },
    setPerWeek: (n) => {
      setPerWeek(n);
      return detail ? studyFor(detail.rec.id).perWeek : 0;
    },
    openTimer: () => {
      if (!detail || !timerOpen()) return false;
      window.__SCE_TIMER__.open({ label: `${detail.rec.subject} · ${detail.rec.typeLabel}`, minutes: 25 });
      return window.__SCE_TIMER__.status().open;
    },
    close: () => {
      closeMenu();
      closeDetail();
    },
    paintStacks: () => paintRoosterStacks(),
    startRooster,
    note: (el) => {
      const item = typeof el === 'string' ? document.querySelector(el) : el;
      return item ? noteFor(readItem(item).id) : null;
    },
    getState: () => JSON.parse(JSON.stringify(state)),
    /* ---- voor de nieuwe weergave (studiewijzer-ui.js) ---- */
    rec: (id) => {
      const r = recById(id);
      if (!r) return null;
      const { el, ...rest } = r;
      return rest;
    },
    /* hetzelfde kleurenmenu als in de gewone lijst, maar dan vanaf een knop
       in de nieuwe weergave */
    openStatusMenu: (id, anchor) => {
      if (!anchor) return false;
      const rec = recById(id);
      if (rec) {
        openMenu(anchor, rec.el, null);
        return true;
      }
      const custom = (Array.isArray(state.customTasks) ? state.customTasks : []).find((task) => task && task.id === id);
      if (!custom) return false;
      openMenuForRecord(anchor, {
        ...custom,
        id: custom.id,
        done: !!custom.done || statusFor(custom.id) === 'groen',
        custom: true,
      }, null, null);
      return true;
    },
    closeStatusMenu: () => {
      closeMenu();
      return true;
    },
    /* het detail (status, studieplanning, notitie, leertimer) openen zonder
       op de echte rij te hoeven klikken */
    openDetailById: (id) => {
      const rec = recById(id);
      if (!rec) return false;
      /* eerst SOMtoday zelf laten klikken, zodat zijn eigen paneel opent */
      const target = rec.el.querySelector('.info') || rec.el.querySelector('.titel') || rec.el;
      try {
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      } catch (e) {
        /* dan alleen ons eigen blok */
      }
      openDetail(rec.el);
      return true;
    },
    /* afvinken zoals SOMtoday het doet: het vinkje in de echte rij, de kleur
       groen erbij en de aria-label bijgewerkt (die is bij ons de bron) */
    setDone: (id, done) => {
      const rec = recById(id);
      if (!rec) return false;
      applyDone(rec, !!done);
      saveStateNow();
      renderAll();
      if (roosterStarted) paintRoosterStacks();
      return true;
    },
    setStatus: (id, status) => {
      if (status && !STATUS_BY_ID[status]) return false;
      const rec = recById(id);
      if (rec) {
        chooseStatus(rec, status || '');
        return true;
      }
      /* geen taak op deze pagina (bijvoorbeeld een rij uit het takenlijstje
         van het rooster): dan alleen de kleur bewaren */
      if (status) state.statuses[id] = status;
      else delete state.statuses[id];
      saveStateNow();
      if (started) renderAll();
      if (roosterStarted) paintRoosterStacks();
      return !!status;
    },
    study: (id) => JSON.parse(JSON.stringify(studyFor(id))),
    addMoment: (id, moment) => {
      const rec = recById(id);
      const custom = !rec && (Array.isArray(state.customTasks) ? state.customTasks : []).find((task) => task && task.id === id);
      if ((!rec && !custom) || !moment || !moment.day || !moment.slot) return null;
      const study = studyFor(id);
      const week = moment.week || (rec ? weekKeyOf(rec) : custom.weekKey || '');
      const weekLabel = rec ? rec.week : custom.week || (week ? weekInfo(week).label : '');
      study.moments.push({
        id: uid(),
        week,
        weekLabel: moment.weekLabel || weekInfo(week).label || weekLabel,
        day: moment.day,
        slot: Number(moment.slot) || 1,
        minutes: [30, 45, 60].includes(Number(moment.minutes)) ? Number(moment.minutes) : planMinutes(),
        done: false,
      });
      saveStateNow();
      renderAll();
      if (roosterStarted) paintRoosterStacks();
      return JSON.parse(JSON.stringify(study.moments));
    },
    removeMoment: (id, momentId) => {
      const study = studyFor(id);
      study.moments = study.moments.filter((m) => m.id !== momentId);
      saveStateNow();
      renderAll();
      if (roosterStarted) paintRoosterStacks();
      return JSON.parse(JSON.stringify(study.moments));
    },
    setMomentDone: (id, momentId, done) => {
      const study = studyFor(id);
      const moment = study.moments.find((m) => m.id === momentId);
      if (!moment) return null;
      moment.done = !!done;
      saveStateNow();
      renderAll();
      return JSON.parse(JSON.stringify(study.moments));
    },
    momentDone: (id) => {
      const r = recById(id);
      return r ? !!r.done : false;
    },
    /* subtaken (Instellingen → Studiewijzer → Subtaken) */
    subtasks: (id) => subtasksFor(id).map((s) => ({ ...s })),
    addSubtask: (id, text) => {
      const made = addSubtask(id, text);
      renderAll();
      renderDetail();
      return made ? { ...made } : null;
    },
    removeSubtask: (id, subId) => {
      removeSubtask(id, subId);
      renderAll();
      renderDetail();
      return true;
    },
    setSubtaskDone: (id, subId, done) => {
      const lijst = setSubtaskDone(id, subId, done);
      renderAll();
      renderDetail();
      return lijst.map((s) => ({ ...s }));
    },
    subtaskMax: () => SUBTASK_MAX,
    removeTask: (id) => {
      const ownTasks = Array.isArray(state.customTasks) ? state.customTasks : [];
      const cachedTasks = state.tasks && Array.isArray(state.tasks.items) ? state.tasks.items : [];
      const isCustom = ownTasks.some((task) => task && task.id === id) ||
        cachedTasks.some((task) => task && task.id === id && (task.custom === true || String(task.id || '').startsWith('sce-task-')));
      if (!isCustom) return false;
      if (detail && detail.rec && detail.rec.id === id) closeDetail(true);
      state.customTasks = ownTasks.filter((task) => task && task.id !== id);
      if (state.tasks && Array.isArray(state.tasks.items)) {
        state.tasks.items = state.tasks.items.filter((task) => task && task.id !== id);
        state.tasks.signature = '';
      }
      ['notes', 'overview', 'statuses', 'deadlines', 'subtasks', 'study'].forEach((key) => {
        if (state[key] && typeof state[key] === 'object') delete state[key][id];
      });
      saveStateNow();
      renderAll();
      renderDetail();
      if (roosterStarted) paintRoosterStacks();
      return true;
    },
    /* een nieuwe taak toevoegen aan de studiewijzer (client-side, lokaal) */
    addTask: (data) => {
      /* data kan een string zijn, of { titel, type, day, deadline, description, todo } */
      const titel = typeof data === 'string' ? data : data.titel;
      const type = typeof data === 'string' ? 'huiswerk' : (data.type || 'huiswerk');
      const day = typeof data === 'string' ? null : data.day;
      const description = typeof data === 'string' ? '' : (data.description || '');
      const todo = typeof data === 'string' ? false : !!data.todo;
      const rawDeadline = typeof data === 'string' ? '' : String(data.deadline || '');

      const typeLabels = { huiswerk: 'Huiswerk', toets: 'Toets', groot: 'Grote toets', dagtaak: 'Dagtaak' };
      const now = new Date();
      const id = 'sce-task-' + Date.now();
      const dayKeys = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

      /* Een huiswerkdeadline is een echte kalenderdatum. Gebruik die datum
         voor zowel de plannerweek als de dagpill; geen week-of-month en geen
         hardcoded jaartal. Controleer hem ook als de API direct wordt gebruikt. */
      let deadline = '';
      let deadlineDate = null;
      const dateMatch = rawDeadline.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (dateMatch) {
        const year = Number(dateMatch[1]);
        const month = Number(dateMatch[2]) - 1;
        const date = Number(dateMatch[3]);
        const parsed = new Date(year, month, date, 12);
        if (parsed.getFullYear() === year && parsed.getMonth() === month && parsed.getDate() === date) {
          deadline = rawDeadline;
          deadlineDate = parsed;
        }
      }

      const weekDate = deadlineDate || now;
      const weekKey = isoWeekKey(weekDate);
      let dayId = '';
      if (deadlineDate) {
        const index = deadlineDate.getDay() || 7;
        dayId = dayKeys[index - 1];
      } else if (day && dayKeys.includes(day)) {
        dayId = day;
      }

      const task = {
        id,
        subject: titel,
        type,
        typeLabel: typeLabels[type] || 'Huiswerk',
        custom: true,
        title: description.slice(0, 120),
        text: description.slice(0, 120),
        week: `Week ${weekKey.split('~')[1] || ''}`,
        iso: deadline,
        test: type === 'toets' || type === 'groot',
        kind: type === 'inleveropdracht' ? 'inlever' : 'huiswerk',
        dayId,
        weekKey,
        deadline,
        done: false,
        status: '',
        moments: [],
        subtasks: {},
        /* De beschrijving is gewone taaktekst, geen compacte-persoonlijke notitie.
           Daardoor verbergt Kleine weergave die zoals bij SOMtoday-taken. */
        overview: '',
        planned: !!todo,
      };
      if (!Array.isArray(state.customTasks)) state.customTasks = [];
      state.customTasks.unshift(task);
      saveStateNow();
      renderAll();
      renderDetail();
      return { ...task };
    },
    refresh: () => {
      renderAll();
      renderDetail();
      if (roosterStarted) paintRoosterStacks();
      return true;
    },
    clear: () => {
      state.notes = {};
      state.overview = {};
      state.statuses = {};
      saveStateNow();
      renderAll();
      if (roosterStarted) paintRoosterStacks();
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
