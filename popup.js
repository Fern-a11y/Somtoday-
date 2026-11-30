/* ============================================================================
 * Som++ — popup.js (v2)
 * Talks to the content script through chrome.tabs.sendMessage:
 *   sce:status      { week, edits, pens, storage }
 *   sce:clear       verwijdert alle lokale wijzigingen van deze week
 *   sce:toggle-pens potloden aan/uit
 * ========================================================================== */
(() => {
  'use strict';

  const ui = {
    status: document.getElementById('status'),
    statusText: document.getElementById('status-text'),
    week: document.getElementById('stat-week'),
    edits: document.getElementById('stat-edits'),
    pens: document.getElementById('toggle-pens'),
    settings: document.getElementById('open-settings'),
    uiterlijk: document.getElementById('open-uiterlijk'),
    export: document.getElementById('open-export'),
    ver: document.getElementById('ver'),
    reset: document.getElementById('reset'),
    foot: document.getElementById('foot'),
    toast: document.getElementById('toast'),
  };

  let tabId = null;
  let connected = false;

  function say(message) {
    ui.toast.textContent = message;
    ui.toast.hidden = !message;
    clearTimeout(say.timer);
    if (message) say.timer = setTimeout(() => { ui.toast.hidden = true; }, 2600);
  }

  function ask(message) {
    return new Promise((resolve) => {
      if (tabId == null) return resolve(null);
      try {
        chrome.tabs.sendMessage(tabId, message, (response) => {
          if (chrome.runtime.lastError) return resolve(null);
          resolve(response || null);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  function setStatus(state, text) {
    ui.status.dataset.state = state;
    ui.statusText.textContent = text;
  }

  /* Fallback for when no rooster tab is answering (popup opened on its own,
     or the tab is still loading): read the saved state directly. */
  async function storageSnapshot() {
    try {
      const res = await chrome.storage.local.get('sceState');
      const st = res && res.sceState;
      if (!st || !st.pages) return null;
      const pages = Object.values(st.pages);
      const edits = pages.reduce(
        (n, p) => n + Object.keys((p && p.overrides) || {}).length + ((p && p.added) || []).length,
        0
      );
      const key = Object.keys(st.pages).find((k) => /::w\d{2}$/.test(k));
      return {
        week: key ? key.slice(key.lastIndexOf('::') + 2) : null,
        edits,
        pens: !st.settings || st.settings.pens !== false,
        editMode: !st.settings || st.settings.pens !== false,
        storage: 'chrome',
        passive: true,
      };
    } catch (e) {
      return null;
    }
  }

  function render(status) {
    connected = !!status;
    if (!status) {
      setStatus('off', 'Geen rooster op deze pagina');
      ui.week.textContent = '—';
      ui.edits.textContent = '0';
      ui.pens.checked = true;
      ui.pens.disabled = true;
      ui.reset.disabled = true;
      ui.foot.textContent = 'Open leerling.somtoday.nl/rooster om te beginnen.';
      return;
    }
    setStatus('on', status.passive ? 'Rooster niet actief — wijzigingen opgeslagen' : 'Verbonden met je rooster');
    ui.week.textContent = status.week ? String(Number(status.week.replace(/\D/g, ''))) : '—';
    ui.edits.textContent = String(status.edits || 0);
    ui.pens.checked = (status.editMode != null ? status.editMode : status.pens) !== false;
    ui.pens.disabled = false;
    ui.reset.disabled = false;
    ui.foot.textContent =
      status.storage === 'local'
        ? 'Opslag: deze pagina (localStorage-testmodus).'
        : 'Alles wordt lokaal in chrome.storage opgeslagen.';
    if (status.editMode === false) ui.foot.textContent = 'Bewerkmodus staat uit — zet hem aan om lessen te bewerken.';
  }

  async function refresh() {
    const live = await ask({ type: 'sce:status' });
    render(live || (await storageSnapshot()));
  }

  async function resolveTab() {
    try {
      const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (active && /somtoday\.nl/.test(active.url || '')) return active.id;
      // the popup can be opened while another tab is focused: find the rooster
      const matches = await chrome.tabs.query({
        url: ['*://leerling.somtoday.nl/*', '*://*.somtoday.nl/*'],
      });
      if (matches.length) return matches[matches.length - 1].id;
      return active ? active.id : null;
    } catch (e) {
      return null;
    }
  }

  async function init() {
    tabId = await resolveTab();
    await refresh();
  }

  ui.pens.addEventListener('change', async () => {
    const res = await ask({ type: 'sce:edit-mode', value: ui.pens.checked });
    if (!res) {
      ui.pens.checked = !ui.pens.checked;
      say('Geen rooster gevonden');
    }
  });

  ui.reset.addEventListener('click', async () => {
    if (ui.reset.dataset.armed !== '1') {
      ui.reset.dataset.armed = '1';
      ui.reset.textContent = 'Klik nogmaals om te wissen';
      clearTimeout(ui.reset.timer);
      ui.reset.timer = setTimeout(() => {
        ui.reset.dataset.armed = '0';
        ui.reset.textContent = 'Alle wijzigingen wissen';
      }, 3000);
      return;
    }
    ui.reset.dataset.armed = '0';
    ui.reset.textContent = 'Alle wijzigingen wissen';
    let res = await ask({ type: 'sce:clear' });
    if (!res) {
      try {
        const stored = await chrome.storage.local.get('sceState');
        const st = stored && stored.sceState;
        if (st && st.pages) {
          Object.values(st.pages).forEach((p) => {
            if (p) {
              p.overrides = {};
              p.added = [];
            }
          });
          await chrome.storage.local.set({ sceState: st });
          res = { ok: true };
        }
      } catch (e) {
        /* ignore */
      }
    }
    if (res) {
      ui.edits.textContent = '0';
      say('Alle wijzigingen gewist');
    } else {
      say('Geen wijzigingen gevonden');
    }
  });

  /* de vier snelkoppelingen naar SOMtoday's eigen pagina's */
  const PAGES = {
    rooster: 'https://leerling.somtoday.nl/rooster',
    start: 'https://leerling.somtoday.nl/start',
    studiewijzer: 'https://leerling.somtoday.nl/studiewijzer',
    cijfers: 'https://leerling.somtoday.nl/cijfers',
  };
  /* Sommy: het knopje in de popup opent de bot op de pagina die je open hebt.
     Staat er geen SOMtoday-tab open, dan gaan we naar het rooster. */
  const sommyBtn = document.querySelector('[data-sommy]');
  if (sommyBtn) {
    sommyBtn.addEventListener('click', () => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = (tabs || [])[0];
        if (tab && /somtoday\.nl/.test(tab.url || '')) {
          chrome.tabs.sendMessage(tab.id, { sceSommy: 'open' }, () => {
            if (chrome.runtime.lastError) chrome.tabs.create({ url: 'https://leerling.somtoday.nl/rooster' });
            else window.close();
          });
          return;
        }
        chrome.tabs.create({ url: 'https://leerling.somtoday.nl/rooster' });
      });
    });
  }

  document.querySelectorAll('[data-go]').forEach((button) => {
    button.addEventListener('click', () => {
      const url = PAGES[button.dataset.go];
      if (!url) return;
      chrome.tabs.query({ url: ['*://leerling.somtoday.nl/*', '*://*.somtoday.nl/*'] }, (tabs) => {
        const hit = (tabs || []).find((tab) => (tab.url || '').startsWith(url));
        if (hit) {
          chrome.tabs.update(hit.id, { active: true });
          window.close();
          return;
        }
        chrome.tabs.create({ url });
      });
    });
  });

  /* versie in de kop */
  if (ui.ver) {
    try {
      const manifest = chrome.runtime.getManifest();
      ui.ver.textContent = `v${manifest.version_name || manifest.version}`;
    } catch (e) {
      ui.ver.textContent = 'v4';
    }
  }

  /* Instellingen: dezelfde tabbladen als in SOMtoday's venster */
  const openSettingsTab = async (tab) => {
    const res = await ask({ type: 'sce:open-settings', tab });
    if (res && res.ok) {
      window.close();
      return;
    }
    // geen SOMtoday-tab open: doe het in een nieuwe en open het paneel daar
    chrome.tabs.create({ url: 'https://leerling.somtoday.nl/studiewijzer' }, (created) => {
      if (!created || created.id == null) return;
      const tryOpen = (attempt) => {
        chrome.tabs.sendMessage(created.id, { type: 'sce:open-settings', tab }, (response) => {
          if (chrome.runtime.lastError || !response) {
            if (attempt < 12) setTimeout(() => tryOpen(attempt + 1), 500);
            return;
          }
          window.close();
        });
      };
      setTimeout(() => tryOpen(0), 1200);
    });
  };

  ui.settings.addEventListener('click', () => openSettingsTab(null));
  if (ui.uiterlijk) ui.uiterlijk.addEventListener('click', () => openSettingsTab('uiterlijk'));
  if (ui.export) ui.export.addEventListener('click', () => openSettingsTab('exporteren'));

  init();
})();
