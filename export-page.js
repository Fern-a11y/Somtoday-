/* =====================================================================
   SOMtoday — de exportpagina

   Leest het resultaat van export.js uit chrome.storage.local en maakt er
   een ZIP van: de JSON met alle gegevens, een leespagina die je in je
   browser opent, een LEESMIJ en de bijlagen.

   Belangrijk: is er niets gevonden, dan maken we géén lege ZIP. Dan legt
   deze pagina uit wat er aan de hand is en wat je kunt doen.
   ===================================================================== */
(() => {
  'use strict';

  const STORE_KEY = 'sceExport';
  const $ = (id) => document.getElementById(id);

  function setProgress(percent, title, detail) {
    const pct = Math.max(0, Math.min(100, Math.round(percent)));
    const ring = $('ring');
    if (ring) ring.style.setProperty('--pct', String(pct));
    if ($('pct')) $('pct').textContent = `${pct}%`;
    if ($('bar')) $('bar').style.width = `${pct}%`;
    if (title && $('title')) $('title').textContent = title;
    if (detail !== undefined && $('detail')) $('detail').textContent = detail;
    document.title = `${pct}% · Exporteren`;
  }

  function markStep(name, state) {
    const li = document.querySelector(`#steps [data-step="${name}"]`);
    if (li) li.dataset.state = state || 'done';
  }

  function failStep(name) {
    markStep(name, 'failed');
  }

  const readStore = () =>
    new Promise((resolve) => {
      try {
        chrome.storage.local.get(STORE_KEY, (value) => resolve((value && value[STORE_KEY]) || {}));
      } catch (e) {
        try {
          resolve(JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {});
        } catch (err) {
          resolve({});
        }
      }
    });

  /* Alles wat in de leespagina komt, moet veilig in een <script> passen. */
  function embed(value) {
    return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  }

  function readme(payload) {
    const lines = [
      'Som++ — export',
      '====================',
      '',
      `Soort:      ${payload.name || payload.type}`,
      `Gemaakt op: ${new Date(payload.at || Date.now()).toLocaleString('nl-NL')}`,
      `Bron:       ${(payload.report && payload.report.source) || 'SOMtoday'}`,
      '',
      'In deze ZIP:',
      '  rapport.html            ← dubbelklik hierop; je leest alles terug',
      `  data/${payload.file}.json  ← dezelfde gegevens als JSON`,
      '',
    ];
    if (payload.attachments && Object.keys(payload.attachments).length) {
      lines.push('  attachments/            ← de bijlagen die SOMtoday toonde', '');
    }
    lines.push(
      'Deze export is gemaakt met Som++ en blijft op je eigen',
      'apparaat. Er is niets naar een server gestuurd.',
      ''
    );
    return lines.join('\n');
  }

  /* waar de knop "Nog een export" je naartoe brengt */
  const PAGES = {
    grades: 'https://leerling.somtoday.nl/cijfers/overzicht',
    messages: 'https://leerling.somtoday.nl/berichten/postvak-in',
    study_materials: 'https://leerling.somtoday.nl/studiewijzer',
    assignments: 'https://leerling.somtoday.nl/studiewijzer',
  };
  let lastType = '';

  async function finish() {
    const store = await readStore();
    const payload = store.finish;

    if (!payload || !payload.type) {
      setProgress(0, 'Nog niets om te exporteren', 'Start een export via Instellingen → Exporteren of via de popup.');
      document.querySelectorAll('#steps li').forEach((li) => (li.dataset.state = 'todo'));
      return;
    }

    const file = payload.file || payload.type;
    lastType = payload.type || '';
    const count = Number(payload.count) || 0;
    markStep('read', 'done');

    /* --- niets gevonden: uitleggen, geen lege ZIP --------------------- */
    if (!count) {
      failStep('json');
      setProgress(0, 'Niets gevonden om te bewaren', (payload.report && payload.report.missing) || 'SOMtoday toonde geen gegevens op deze pagina.');
      showResult({
        title: 'Geen lege ZIP gemaakt',
        text:
          (payload.report && payload.report.missing) ||
          'SOMtoday toonde geen gegevens op deze pagina. Open de pagina, wacht tot alles geladen is en probeer het opnieuw.',
        tips: [
          'Open de pagina in SOMtoday en wacht tot de gegevens er staan (geen laadbalkje meer).',
          'Start de export opnieuw via Instellingen → Exporteren.',
          'Bij cijfers: kies daar eerst het tabblad Cijferoverzicht.',
        ],
        empty: true,
      });
      return;
    }

    /* --- de ZIP ------------------------------------------------------- */
    setProgress(4, 'Bestanden klaarzetten', `${count} gegevens`);
    const blobWriter = new zip.BlobWriter('application/zip');
    const zipWriter = new zip.ZipWriter(blobWriter);

    const data = payload.data == null ? {} : payload.data;
    const json = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    await zipWriter.add(`data/${file}.json`, new zip.TextReader(json));
    markStep('json', 'done');
    setProgress(18, 'Leespagina toevoegen', 'Zodat je alles kunt teruglezen zonder JSON.');

    try {
      const response = await fetch(chrome.runtime.getURL('export-views/rapport.html'));
      let html = await response.text();
      const report = {
        ...payload.report,
        name: payload.name,
        file,
        count,
        generated: new Date(payload.at || Date.now()).toISOString(),
      };
      if (!/const REPORT = null;/.test(html)) throw new Error('de leespagina mist de plaatshouder');
      html = html.replace('const REPORT = null;', `const REPORT = ${embed(report)};`);
      await zipWriter.add('rapport.html', new zip.TextReader(html));
      markStep('view', 'done');
    } catch (e) {
      failStep('view');
    }

    await zipWriter.add('LEESMIJ.txt', new zip.TextReader(readme(payload)));

    /* --- bijlagen (als SOMtoday ze gaf) ------------------------------- */
    const entries = Object.entries(payload.attachments || {});
    setProgress(24, 'Bijlagen ophalen', entries.length ? `0 / ${entries.length}` : 'Geen bijlagen.');
    let index = 0;
    for (const [name, url] of entries) {
      index += 1;
      setProgress(24 + (index / Math.max(1, entries.length)) * 66, 'Bijlagen ophalen', `${index} / ${entries.length} · ${name}`);
      try {
        if (/^https?:\/\//i.test(url) && url.includes('storage.googleapis.com')) {
          const response = await fetch(url);
          await zipWriter.add(`attachments/${name}`, new zip.BlobReader(await response.blob()));
        } else if (/^https?:\/\//i.test(url)) {
          await zipWriter.add(`attachments/${withExt(name, 'txt')}`, new zip.TextReader(url));
        } else {
          await zipWriter.add(`attachments/${withExt(name, 'svg')}`, new zip.TextReader(String(url)));
        }
      } catch (e) {
        /* één bijlage die niet lukt mag de rest niet tegenhouden */
      }
    }
    markStep('files', 'done');

    setProgress(94, 'ZIP afronden', 'Bijna klaar.');
    await zipWriter.close();
    const blob = await blobWriter.getData();
    markStep('zip', 'done');
    setProgress(100, 'Klaar', 'De download begint nu.');

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${file}-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);

    const parts = [`${count} ${count === 1 ? 'gegeven' : 'gegevens'} in data/${file}.json`];
    if (entries.length) parts.push(`${entries.length} bijlagen`);
    showResult({
      title: `${payload.name || payload.type} geëxporteerd`,
      text: `De ZIP is gedownload: ${parts.join(' en ')}.`,
      tips: [
        'Pak de ZIP uit.',
        'Dubbelklik op rapport.html: je leest alles terug, met dezelfde gegevens als in de JSON.',
        `De map data bevat ${file}.json; de map attachments de bijlagen.`,
      ],
    });
  }

  function showResult({ title, text, tips, empty = false }) {
    const result = $('result');
    if (!result) return;
    result.hidden = false;
    result.classList.toggle('is-empty', !!empty);
    $('result-title').textContent = title;
    $('result-text').textContent = text;
    const list = result.querySelector('.sce-ex-tips');
    if (list && tips) list.innerHTML = tips.map((tip) => `<li>${tip}</li>`).join('');
    const stamp = $('stamp');
    if (stamp) stamp.textContent = new Date().toLocaleString('nl-NL');
  }

  function withExt(name, ext) {
    return new RegExp(`\\.${ext}$`, 'i').test(name) ? name : `${name}.${ext}`;
  }

  const again = $('again');
  if (again) {
    again.addEventListener('click', () => {
      window.open(PAGES[lastType] || 'https://leerling.somtoday.nl/cijfers/overzicht', '_blank');
    });
  }

  finish().catch((err) => {
    setProgress(100, 'De export is niet gelukt', String((err && err.message) || err));
  });
})();
