/* =====================================================================
   SOMtoday — exporteren (content script)

   Wat de extensie op je scherm leest, kan ze ook bewaren. Daarom leest
   deze module de pagina's met dezelfde bronnen als de rest van de
   extensie:

     • cijfers        → `sl-resultaat-item` en de aria-labels daarvan
                        (precies wat het tabblad Gemiddelde leest), plus
                        wat cijfers.js al eerder heeft gezien;
     • studiemateriaal → de taken uit de studiewijzer (`sl-studiewijzer-item`),
                        met vak, soort, week, dag en omschrijving;
     • inleveropdrachten → dezelfde taken, maar alleen de inleveropdrachten;
     • berichten      → de berichtenlijst, met afzender, onderwerp en tekst.

   De oude ExportToday-selectors (`sl-cijfer-overzicht`, `.vak-row`,
   `.periode-header`, `sl-inleveringen-list`) bestaan in deze versie van
   SOMtoday niet meer. Wie daarop wacht, krijgt een lege export — en dat
   is precies wat er misging. Daarom proberen we het hier in stappen:
   eerst de API van onze eigen modules, dan de DOM zoals hij nu is, dan
   wat er in de opslag staat.

   Lukt er niets, dan zeggen we dat — en maken we géén lege ZIP.
   ===================================================================== */
(() => {
  'use strict';

  if (window.__SCE_EXPORT__) return;

  const VERSION = '1.2.0';
  const STORE_KEY = 'sceExport';
  const STATE_KEY = 'sceState';
  const ATTACH_EVENT = 'ATTACHMENT_CAPTURED';

  const TYPES = [
    {
      id: 'grades',
      name: 'Cijfers',
      url: 'https://leerling.somtoday.nl/cijfers/overzicht',
      file: 'cijfers',
      hint: 'Alle cijfers met datum, titel en weging, plus het gemiddelde per vak.',
    },
    {
      id: 'messages',
      name: 'Berichten',
      url: 'https://leerling.somtoday.nl/berichten/postvak-in',
      file: 'berichten',
      hint: 'De berichten uit je postvak, met afzender, onderwerp en tekst.',
    },
    {
      id: 'study_materials',
      name: 'Studiemateriaal',
      url: 'https://leerling.somtoday.nl/studiewijzer',
      file: 'studiemateriaal',
      hint: 'Alle taken uit de studiewijzer: huiswerk, toetsen en materiaal.',
    },
    {
      id: 'assignments',
      name: 'Inleveropdrachten',
      url: 'https://leerling.somtoday.nl/studiewijzer',
      file: 'inleveropdrachten',
      hint: 'De inleveropdrachten met hun deadline en omschrijving.',
    },
  ];

  /* ------------------------------------------------------------------ */
  /* opslag                                                             */
  /* ------------------------------------------------------------------ */

  const hasChrome = () => {
    try {
      return !!(window.chrome && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };

  function readKey(key) {
    return new Promise((resolve) => {
      if (hasChrome()) {
        try {
          chrome.storage.local.get(key, (value) => {
            if (chrome.runtime && chrome.runtime.lastError) return resolve({});
            resolve((value && value[key]) || {});
          });
          return;
        } catch (e) {
          resolve({});
          return;
        }
      }
      try {
        resolve(JSON.parse(localStorage.getItem(key) || '{}') || {});
      } catch (e) {
        resolve({});
      }
    });
  }

  function writeKey(key, next) {
    if (hasChrome()) {
      try {
        chrome.storage.local.set({ [key]: next });
      } catch (e) {
        /* niets aan te doen */
      }
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch (e) {
      /* quota */
    }
  }

  const readStore = () => readKey(STORE_KEY);
  const writeStore = (next) => writeKey(STORE_KEY, next);

  /* ------------------------------------------------------------------ */
  /* klein gereedschap                                                  */
  /* ------------------------------------------------------------------ */

  const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  async function waitUntil(check, timeout = 20000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try {
        if (check()) return true;
      } catch (e) {
        /* nog niet */
      }
      await sleep(40);
    }
    return false;
  }

  const norm = (value) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  const textOf = (node) => (node && node.textContent ? norm(node.textContent) : '');
  const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];

  const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

  function toNumber(raw) {
    const m = String(raw || '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    if (!m) return null;
    const n = Number(m[0]);
    return Number.isFinite(n) ? n : null;
  }

  function dateKey(value) {
    const m = norm(value).toLowerCase().match(/(\d{1,2})\s*([a-z]{3})/);
    if (!m) return { sort: 0, label: norm(value) };
    const month = MONTHS.indexOf(m[2]);
    return { sort: (month < 0 ? 0 : month) * 40 + Number(m[1]), label: `${m[1]} ${m[2]}` };
  }

  /* "Wiskunde, 4,8, 26 okt • Rekenbewerkingen (H2), Weging: 2 keer"
     → { subject, grade, weight, date, title }  (dezelfde regel als
     cijfers.js, zodat het tabblad en de export hetzelfde zeggen) */
  function parseGradeLabel(label) {
    const raw = norm(label);
    if (!raw) return null;
    const m = raw.match(/^(.+?),\s*([\d.,]+|—|-|onbekend)\s*,\s*(.*)$/i);
    if (!m) return null;
    if (/gemiddelde/i.test(raw)) return null;
    const grade = toNumber(m[2]);
    if (grade == null || grade < 1 || grade > 10) return null;
    const subject = norm(m[1]);
    if (!subject) return null;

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

    return { subject, grade, weight: weight > 0 ? weight : 0, date: date.label, sort: date.sort, title: title || 'Cijfer' };
  }

  /* "Wiskunde, vakgemiddelde, 6,4" / "Engelse taal, 8,1" */
  const SUBJECT_PATTERNS = [
    /^(.+?)\s*,\s*(?:vak)?gemiddelde\s*[,:=]?\s*([\d.,]+)\s*$/i,
    /^(.+?)\s+([\d.,]+)\s*,?\s*(?:vak)?gemiddelde\s*$/i,
    /^(.+?)\s*,\s*([\d.,]+)\s*$/,
  ];

  function parseSubjectLabel(raw) {
    const label = norm(raw);
    if (!label) return null;
    for (const re of SUBJECT_PATTERNS) {
      const m = label.match(re);
      if (!m) continue;
      const subject = norm(m[1]).replace(/\s+/g, ' ').replace(/[.,;:]$/, '');
      if (!subject || /cijfers|overzicht|gemiddelde/i.test(subject)) continue;
      const value = toNumber(m[2]);
      if (value == null || value < 1 || value > 10) continue;
      return { subject, value };
    }
    return null;
  }

  const gradeKey = (item) => `${item.subject}|${item.date}|${item.title}|${item.grade}`;

  function averageOf(list) {
    if (!list.length) return null;
    let sum = 0;
    let weight = 0;
    list.forEach((item) => {
      const w = item.weight > 0 ? item.weight : 1;
      sum += item.grade * w;
      weight += w;
    });
    return weight ? Math.round((sum / weight) * 10) / 10 : null;
  }

  const fmt = (value) => (value == null || Number.isNaN(value) ? '—' : String(value).replace('.', ','));
  /* cijfers altijd met één decimaal: 7 → 7,0 (zoals SOMtoday ze toont) */
  const fmtGrade = (value) => (typeof value !== 'number' || Number.isNaN(value) ? '—' : value.toFixed(1).replace('.', ','));

  /* ------------------------------------------------------------------ */
  /* de voortgang boven in beeld                                        */
  /* ------------------------------------------------------------------ */

  let overlay = null;
  let stopped = false;

  function showOverlay(title, sub) {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'sce-ex-overlay';
    overlay.dataset.test = 'export-overlay';
    overlay.innerHTML = `
      <div class="sce-ex-card" role="dialog" aria-live="polite" aria-label="Exporteren">
        <div class="sce-ex-head">
          <span class="sce-ex-dot" aria-hidden="true"></span>
          <div>
            <h2 class="sce-ex-title" data-role="title"></h2>
            <p class="sce-ex-sub" data-role="sub"></p>
          </div>
          <span class="sce-ex-pct" data-role="pct">0%</span>
        </div>
        <div class="sce-ex-bar"><span class="sce-ex-fill" data-role="fill"></span></div>
        <p class="sce-ex-hint">Laat dit tabblad openstaan tot de export klaar is. Daarna opent de download vanzelf.</p>
        <div class="sce-ex-actions">
          <button type="button" class="sce-ex-stop" data-role="stop">Stoppen</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    document.documentElement.dataset.sceExporting = '1';
    overlay.querySelector('[data-role="title"]').textContent = title || 'Bezig met exporteren…';
    overlay.querySelector('[data-role="sub"]').textContent = sub || '';
    overlay.querySelector('[data-role="stop"]').addEventListener('click', () => {
      stopped = true;
      hideOverlay();
    });
    return overlay;
  }

  function setProgress(percent, title, sub) {
    if (!overlay) return;
    const pct = Math.max(0, Math.min(100, Math.round(percent)));
    const fill = overlay.querySelector('[data-role="fill"]');
    if (fill) fill.style.width = `${pct}%`;
    const out = overlay.querySelector('[data-role="pct"]');
    if (out) out.textContent = `${pct}%`;
    if (title) overlay.querySelector('[data-role="title"]').textContent = title;
    if (sub !== undefined) overlay.querySelector('[data-role="sub"]').textContent = sub;
    document.title = `${pct}% · ${title || 'Exporteren'}`;
  }

  function hideOverlay() {
    if (overlay) overlay.remove();
    overlay = null;
    delete document.documentElement.dataset.sceExporting;
  }

  /* ------------------------------------------------------------------ */
  /* bijlagen (als SOMtoday ze toont)                                   */
  /* ------------------------------------------------------------------ */

  const attachments = {};
  let pendingResolve = null;

  window.addEventListener(ATTACH_EVENT, (event) => {
    if (pendingResolve) pendingResolve((event.detail && event.detail.url) || '');
  });

  const safeName = (value) =>
    String(value || '')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '_')
      .slice(0, 120);

  /* ------------------------------------------------------------------ */
  /* cijfers                                                            */
  /* ------------------------------------------------------------------ */

  /* het tabblad Gemiddelde leest de rijen; die API gebruiken we als hij er is */
  function gradesFromCijfersAPI() {
    try {
      const api = window.__SCE_CIJFERS__;
      if (!api || api.pending || typeof api.items !== 'function') return null;
      const list = api.items();
      if (!Array.isArray(list)) return null;
      return list
        .filter((item) => item && typeof item.grade === 'number')
        .map((item) => ({
          subject: norm(item.subject),
          grade: item.grade,
          weight: Number(item.weight) || 0,
          date: norm(item.date),
          sort: Number(item.sort) || 0,
          title: norm(item.title) || 'Cijfer',
        }));
    } catch (e) {
      return null;
    }
  }

  /* en anders lezen we ze zelf uit dezelfde aria-labels */
  function gradesFromDOM() {
    const out = [];
    const rows = qsa('sl-resultaat-item, [data-gtm="cijfers-resultaat-item-detail"]');
    rows.forEach((row) => {
      const holder = row.querySelector('[aria-label]') || row;
      const parsed = parseGradeLabel(holder.getAttribute('aria-label') || '');
      if (parsed) out.push(parsed);
    });
    return out;
  }

  function subjectAveragesFromDOM() {
    const out = {};
    qsa('sl-cijfers [aria-label]').forEach((node) => {
      const parsed = parseSubjectLabel(node.getAttribute('aria-label'));
      if (parsed) out[parsed.subject] = parsed.value;
    });
    return out;
  }

  /* wat cijfers.js in eerdere bezoeken al heeft gezien */
  async function gradesFromStorage() {
    const raw = await readKey(STATE_KEY);
    const cache = raw && raw.grades && typeof raw.grades === 'object' ? raw.grades : {};
    const items = cache.items && typeof cache.items === 'object' ? Object.values(cache.items) : [];
    const subjects = cache.subjects && typeof cache.subjects === 'object' ? cache.subjects : {};
    return {
      items: items
        .filter((item) => item && typeof item.grade === 'number')
        .map((item) => ({
          subject: norm(item.subject),
          grade: item.grade,
          weight: Number(item.weight) || 0,
          date: norm(item.date),
          sort: Number(item.sort) || 0,
          title: norm(item.title) || 'Cijfer',
        })),
      subjects,
    };
  }

  /* staan we op "Laatste resultaten" of op het volledige overzicht? */
  async function openFullGradeList() {
    const tabs = qsa('sl-cijfers hmy-switch, sl-cijfers hmy-tab, sl-cijfers .tabs button');
    const target = tabs.find((tab) => {
      const label = `${tab.getAttribute('label') || ''} ${textOf(tab)}`;
      return /cijferoverzicht/i.test(label) && !/laatste/i.test(label);
    });
    if (target && target.getAttribute('aria-selected') !== 'true') {
      target.click();
      await waitUntil(() => qsa('sl-resultaat-item').length > 0, 6000);
      await sleep(400);
    }
    /* periodes openklappen, als die er zijn */
    qsa('.periode-header').forEach((header) => {
      if (!header.classList.contains('open')) header.click();
    });
  }

  async function readGrades() {
    /* wachten tot de pagina zijn rijen heeft, maar niet eindeloos: op een
       pagina zonder cijfers willen we snel "niets gevonden" kunnen zeggen */
    await waitUntil(
      () =>
        qsa('sl-resultaat-item').length > 0 ||
        (window.__SCE_CIJFERS__ && !window.__SCE_CIJFERS__.pending && window.__SCE_CIJFERS__.items().length > 0),
      9000
    );
    await openFullGradeList();

    const seen = new Map();
    const add = (list) => {
      (list || []).forEach((item) => {
        if (!item || typeof item.grade !== 'number' || !item.subject) return;
        const key = gradeKey(item);
        if (!seen.has(key)) seen.set(key, item);
      });
    };

    add(gradesFromCijfersAPI());
    add(gradesFromDOM());
    const stored = await gradesFromStorage();
    add(stored.items);

    const items = [...seen.values()].sort((a, b) => a.subject.localeCompare(b.subject, 'nl') || (b.sort || 0) - (a.sort || 0));
    const site = subjectAveragesFromDOM();

    const groups = new Map();
    items.forEach((item) => {
      if (!groups.has(item.subject)) groups.set(item.subject, []);
      groups.get(item.subject).push(item);
    });

    const subjects = [...groups.entries()]
      .map(([subject, list]) => ({
        subject,
        average: site[subject] != null ? site[subject] : averageOf(list),
        source: site[subject] != null ? 'site' : 'eigen',
        count: list.length,
        items: list.sort((a, b) => (b.sort || 0) - (a.sort || 0)),
      }))
      .sort((a, b) => (b.average || 0) - (a.average || 0) || a.subject.localeCompare(b.subject, 'nl'));

    const raw = {
      at: new Date().toISOString(),
      count: items.length,
      average: averageOf(items),
      subjects,
    };

    const sections = subjects.map((group) => ({
      name: group.subject,
      subtitle: `${group.count} cijfer${group.count === 1 ? '' : 's'} · gemiddelde ${fmtGrade(group.average)}`,
      rows: group.items.map((item) => ({
        main: fmtGrade(item.grade),
        sub: item.date || '',
        extra: item.title,
        note: item.weight > 0 ? `weging ${item.weight}×` : '',
      })),
    }));

    return {
      count: items.length,
      sections,
      raw,
      missing:
        items.length > 0
          ? ''
          : 'SOMtoday toonde op deze pagina geen cijfers. Open Cijfers → Cijferoverzicht en probeer het opnieuw.',
      extra: {
        kind: 'grades',
        average: averageOf(items),
        subjects: subjects.map((group) => ({ name: group.subject, average: group.average, count: group.count })),
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* taken (studiemateriaal en inleveropdrachten)                       */
  /* ------------------------------------------------------------------ */

  function tasksFromStudiewijzerAPI() {
    try {
      const api = window.__SCE_SW__;
      if (!api || typeof api.items !== 'function' || !api.status || !api.status().studiewijzer) return null;
      const list = api.items();
      if (!Array.isArray(list) || !list.length) return null;
      return list.map((item) => ({
        kind: norm(item.kind),
        type: norm(item.type),
        typeLabel: norm(item.typeLabel),
        subject: norm(item.subject),
        title: norm(item.text) || norm(item.subject),
        summary: norm(item.summary),
        done: !!item.done,
        week: norm(item.week),
        day: norm(item.day),
        overview: norm(item.overview),
      }));
    } catch (e) {
      return null;
    }
  }

  const TYPE_WORDS = {
    huiswerk: 'Huiswerk',
    toets: 'Toets',
    toetsgroot: 'Grote toets',
    inleveropdracht: 'Inleveropdracht',
    materiaal: 'Materiaal',
    studiemateriaal: 'Studiemateriaal',
  };

  /* dezelfde aria-label als studiewijzer.js:
     "WEEKtaak, huiswerk, aardrijkskunde, niet afgevinkt, AK P1 WK8 …" */
  function readTaskNode(item) {
    const info = item.querySelector('.info');
    const label = (info && info.getAttribute('aria-label')) || '';
    const m = label.match(/^([^,]*),\s*([^,]*),\s*([^,]*),\s*([^,]*),\s*([\s\S]*)$/);

    const typeIcon = item.querySelector('.type');
    const iconName = typeIcon ? typeIcon.getAttribute('icon') || '' : '';
    const titelEl = item.querySelector('.titel');
    const omschrEl = item.querySelector('.omschrijving');

    const kind = m ? norm(m[1]) : '';
    const type = m ? norm(m[2]) : iconName;
    const subject = m && norm(m[3]) ? norm(m[3]) : titelEl ? norm(titelEl.textContent) : '';
    const done = m ? /afgevinkt/i.test(m[4]) && !/niet\s+afgevinkt/i.test(m[4]) : item.classList.contains('afgevinkt');
    const text = m && norm(m[5]) ? norm(m[5]) : omschrEl ? norm(omschrEl.textContent) : '';

    const dag = item.closest('sl-studiewijzer-dag');
    const header = dag ? dag.querySelector('.dag-header') : null;
    const dayRaw = header ? norm(header.getAttribute('aria-label') || textOf(header)) : '';
    const day = dayRaw.replace(/\s*\d+\s*van\s*\d+\s*items?\s*afgevinkt.*$/i, '').trim() || 'Weektaken';
    const weekNode = item.closest('sl-studiewijzer-week');
    const weekRaw = weekNode ? weekNode.getAttribute('data-week') || '' : '';
    const week = weekRaw ? `Week ${weekRaw.includes('~') ? weekRaw.split('~')[1] : weekRaw}` : '';

    return {
      kind: kind || (dag ? 'DAGtaak' : 'WEEKtaak'),
      type: type || 'huiswerk',
      typeLabel: TYPE_WORDS[String(type).toLowerCase()] || TYPE_WORDS[String(iconName).toLowerCase()] || (type ? type : 'Taak'),
      subject: subject || 'Taak',
      title: text || subject || 'Taak',
      summary: omschrEl ? norm(omschrEl.textContent) : '',
      done,
      week,
      day,
      overview: '',
    };
  }

  function tasksFromDOM() {
    return qsa('sl-studiewijzer-item').map(readTaskNode);
  }

  async function readTasks() {
    await waitUntil(
      () => qsa('sl-studiewijzer-item').length > 0 || (window.__SCE_SW__ && window.__SCE_SW__.status && window.__SCE_SW__.status().studiewijzer),
      9000
    );

    let tasks = tasksFromStudiewijzerAPI();
    if (!tasks || !tasks.length) tasks = tasksFromDOM();

    /* dubbele rijen (dezelfde taak in de weekkolom en bij de dag) één keer */
    const seen = new Map();
    (tasks || []).forEach((task) => {
      if (!task || !task.title) return;
      const key = `${task.subject}|${task.title}|${task.week}|${task.day}`;
      if (!seen.has(key)) seen.set(key, task);
    });
    return [...seen.values()];
  }

  const isAssignment = (task) =>
    /inlever/i.test(task.type || '') || /inlever/i.test(task.typeLabel || '') || /inlever/i.test(task.kind || '');

  /* taak → taken, opdracht → opdrachten (niet "taaken") */
  const countWord = (n, assignments) => {
    const one = assignments ? 'opdracht' : 'taak';
    const many = assignments ? 'opdrachten' : 'taken';
    return n === 1 ? one : many;
  };

  function tasksModel(tasks, { onlyAssignments = false } = {}) {
    const list = onlyAssignments ? tasks.filter(isAssignment) : tasks;
    const groups = new Map();
    list.forEach((task) => {
      if (!groups.has(task.subject)) groups.set(task.subject, []);
      groups.get(task.subject).push(task);
    });

    const subjects = [...groups.entries()]
      .map(([subject, items]) => ({ subject, count: items.length, items }))
      .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject, 'nl'));

    const sections = subjects.map((group) => ({
      name: group.subject,
      subtitle: `${group.count} ${countWord(group.count, onlyAssignments)}`,
      rows: group.items.map((task) => ({
        main: task.title,
        sub: [task.week, task.day].filter(Boolean).join(' · '),
        extra: [
          task.typeLabel || task.type || '',
          task.summary && task.summary !== task.title ? task.summary : '',
        ]
          .filter(Boolean)
          .join(' · '),
        note: task.done ? 'afgevinkt' : '',
      })),
    }));

    const raw = {
      at: new Date().toISOString(),
      count: list.length,
      subjects: subjects.map((group) => ({
        subject: group.subject,
        tasks: group.items.map((task) => ({
          type: task.typeLabel || task.type,
          title: task.title,
          description: task.summary || '',
          week: task.week,
          day: task.day,
          done: task.done,
          note: task.overview || '',
        })),
      })),
    };

    return {
      count: list.length,
      sections,
      raw,
      missing:
        list.length > 0
          ? ''
          : onlyAssignments
            ? 'De studiewijzer toonde geen inleveropdrachten. Open Studiewijzer en kies daar je inleveropdrachten, of probeer het in een week waarin je ze hebt.'
            : 'De studiewijzer toonde geen taken. Open Studiewijzer, kies een week met taken en probeer het opnieuw.',
      extra: { kind: onlyAssignments ? 'assignments' : 'study_materials', subjects: subjects.map((g) => ({ name: g.subject, count: g.count })) },
    };
  }

  /* ------------------------------------------------------------------ */
  /* berichten                                                          */
  /* ------------------------------------------------------------------ */

  /* SOMtoday heeft de berichtenlijst in verschillende versies anders
     opgebouwd; we pakken elke vorm die we kennen en anders niets — nooit
     een verzonnen bericht. */
  const MESSAGE_ROOTS =
    'sl-berichten, sl-berichten-lijst, sl-berichten-overzicht, sl-postvak, sl-bericht, ' +
    '.berichten-lijst, .postvak, .berichten';

  function messageRowsFromDOM() {
    const roots = qsa(MESSAGE_ROOTS);
    const rows = [];
    roots.forEach((root) => {
      qsa('[role="button"], a, li, sl-bericht, sl-bericht-item, .bericht', root).forEach((node) => {
        if (node.querySelector('[role="button"], a, li, sl-bericht, sl-bericht-item, .bericht')) return;
        const label = norm(node.getAttribute('aria-label') || '');
        const title = textOf(node.querySelector('h3, h4, strong, .onderwerp, .titel')) || label;
        const sender = textOf(node.querySelector('.afzender, .sender, .naam'));
        const date = textOf(node.querySelector('time, .datum, .date'));
        const body = textOf(node.querySelector('p, .preview, .tekst'));
        if (!title || title.length < 2) return;
        rows.push({ subject: title, sender: sender || 'SOMtoday', date: date || '', text: body || '', tab: 'Postvak IN' });
      });
    });
    return rows;
  }

  async function readMessages() {
    await waitUntil(() => qsa(MESSAGE_ROOTS).length > 0, 9000);
    await sleep(500);
    const rows = messageRowsFromDOM();

    const tabs = [];
    if (rows.length) {
      const groups = new Map();
      rows.forEach((row) => {
        if (!groups.has(row.tab)) groups.set(row.tab, []);
        groups.get(row.tab).push(row);
      });
      groups.forEach((items, name) => tabs.push({ name, items }));
    }

    const raw = { at: new Date().toISOString(), count: rows.length, tabs };
    return {
      count: rows.length,
      sections: tabs.map((tab) => ({
        name: tab.name,
        subtitle: `${tab.items.length} bericht${tab.items.length === 1 ? '' : 'en'}`,
        rows: tab.items.map((item) => ({ main: item.subject, sub: `${item.sender}${item.date ? ' · ' + item.date : ''}`, extra: item.text, note: '' })),
      })),
      raw,
      missing: rows.length ? '' : 'SOMtoday toonde geen berichten op deze pagina. Open Berichten → Postvak IN en probeer het opnieuw.',
      extra: { kind: 'messages', count: rows.length },
    };
  }

  /* ------------------------------------------------------------------ */
  /* de export zelf                                                     */
  /* ------------------------------------------------------------------ */

  const RUNNERS = {
    grades: async () => {
      const result = await readGrades();
      const total = result.raw.subjects.length;
      if (total) setProgress(100, 'Cijfers gelezen', `${result.count} cijfers uit ${total} vakken`);
      return result;
    },
    messages: async () => {
      const result = await readMessages();
      if (result.count) setProgress(100, 'Berichten gelezen', `${result.count} berichten`);
      return result;
    },
    study_materials: async () => {
      const result = tasksModel(await readTasks());
      if (result.count) setProgress(100, 'Studiemateriaal gelezen', `${result.count} taken`);
      return result;
    },
    assignments: async () => {
      const result = tasksModel(await readTasks(), { onlyAssignments: true });
      if (result.count) setProgress(100, 'Inleveropdrachten gelezen', `${result.count} opdrachten`);
      return result;
    },
  };

  function reset() {
    Object.keys(attachments).forEach((key) => delete attachments[key]);
    stopped = false;
  }

  async function run(type, options = {}) {
    const runner = RUNNERS[type];
    if (!runner) throw new Error(`Onbekende export: ${type}`);
    reset();
    const entry = TYPES.find((t) => t.id === type) || { name: type, file: type, hint: '' };
    if (!options.headless) showOverlay('Bezig met exporteren…', entry.name || type);

    let result;
    try {
      result = await runner();
    } catch (err) {
      if (!options.headless) setProgress(100, 'Er ging iets mis', String((err && err.message) || err));
      throw err;
    }

    const payload = {
      type,
      name: entry.name,
      file: entry.file,
      at: Date.now(),
      finished: !stopped,
      count: result.count,
      report: {
        title: entry.name,
        subtitle: entry.hint || '',
        source: location.href,
        generated: new Date().toISOString(),
        sections: result.sections || [],
        missing: result.missing || '',
        extra: result.extra || {},
      },
      data: result.raw,
      attachments: { ...attachments },
    };
    if (options.headless) return payload;

    const store = await readStore();
    store.start = '';
    store.finish = payload;
    store.history = [
      { type, name: entry.name || type, at: payload.at, count: payload.count },
      ...((store.history || []).filter((row) => row && row.at)).slice(0, 11),
    ];
    writeStore(store);

    /* niets gevonden? dan géén lege ZIP: de exportpagina legt uit waarom */
    setProgress(100, result.count ? 'Klaar' : 'Niets gevonden', result.count ? 'De ZIP wordt gemaakt…' : result.missing);
    await sleep(result.count ? 350 : 1200);
    hideOverlay();

    if (hasChrome() && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage({ type: 'sce:export-done' }, () => void (chrome.runtime && chrome.runtime.lastError));
      } catch (e) {
        /* niets */
      }
    } else {
      window.open('export.html', '_blank');
    }
    return payload;
  }

  async function start(type, url) {
    const entry = TYPES.find((t) => t.id === type);
    if (!entry) return { ok: false, reason: 'type' };
    const target = url || entry.url;
    const store = await readStore();
    store.start = type;
    store.finish = null;
    writeStore(store);
    if (hasChrome() && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage({ type: 'sce:export-start', url: target }, () => void (chrome.runtime && chrome.runtime.lastError));
        return { ok: true };
      } catch (e) {
        /* val terug op window.open */
      }
    }
    window.open(target, '_blank');
    return { ok: true };
  }

  async function boot() {
    const store = await readStore();
    if (!store.start || !RUNNERS[store.start]) return;
    const type = store.start;
    store.start = '';
    writeStore(store);
    document.documentElement.dataset.sceExport = type;
    try {
      await run(type);
    } catch (err) {
      setProgress(100, 'De export is gestopt', String((err && err.message) || err));
      window.setTimeout(hideOverlay, 6000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  window.__SCE_EXPORT__ = {
    version: VERSION,
    types: TYPES,
    start,
    run,
    /* los te gebruiken, zodat een test ze kan nalopen zonder door de
       navigatie heen te hoeven */
    read: {
      grades: readGrades,
      tasks: readTasks,
      messages: readMessages,
      tasksModel,
    },
    parse: { parseGradeLabel, parseSubjectLabel, averageOf },
    async history() {
      const store = await readStore();
      return (store.history || []).filter((row) => row && row.at);
    },
    async last() {
      const store = await readStore();
      return store.finish || null;
    },
    progress: () => (overlay ? overlay.querySelector('[data-role="pct"]').textContent : null),
    overlay: () => overlay,
    safeName,
  };
})();
