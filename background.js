/* ============================================================================
 * Som++ — background.js (service worker, v2)
 * Two small jobs:
 *   1. create a sane default state on install / update
 *   2. keep the toolbar badge in sync with the number of local changes
 * ========================================================================== */
const STORAGE_KEY = 'sceState';
const BADGE_COLOR = '#3f8541';

function countChanges(state) {
  if (!state || !state.pages) return 0;
  return Object.values(state.pages).reduce((sum, page) => {
    if (!page) return sum;
    const overrides = page.overrides ? Object.keys(page.overrides).length : 0;
    const added = Array.isArray(page.added) ? page.added.length : 0;
    return sum + overrides + added;
  }, 0);
}

async function readState() {
  try {
    const res = await chrome.storage.local.get([STORAGE_KEY]);
    return res[STORAGE_KEY] || null;
  } catch (e) {
    return null;
  }
}

async function updateBadge() {
  const state = await readState();
  const count = countChanges(state);

  try {
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#ffffff' });
    }
    await chrome.action.setBadgeText({ text: count ? String(count) : '' });
  } catch (e) {
    /* action API can be unavailable in tests */
  }
}

chrome.runtime.onInstalled.addListener(async (details = {}) => {
  /* Alleen de basis neerzetten als die er nog niet is — en nooit iets
     weggooien wat er al staat (het thema, de achtergrond, de cijfers). */
  const state = (await readState()) || {};
  /* Een setup hoort bij een verse installatie. Als een oudere installatie de
     welkomstkaart nooit heeft geregistreerd, voorkom dan dat een update hem
     alsnog onverwacht toont. Andere state blijft volledig onaangeraakt. */
  if (details.reason && details.reason !== 'install' && !(state.welcome && state.welcome.seen)) {
    state.welcome = { ...(state.welcome || {}), seen: true, how: 'extension-update' };
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
  }
  if (!state.version) {
    await chrome.storage.local.set({
      [STORAGE_KEY]: {
        ...state,
        version: 2,
        pages: state.pages && typeof state.pages === 'object' ? state.pages : {},
        settings: { pens: true, ...(state.settings || {}) },
      },
    });
  }
  updateBadge();
});

chrome.runtime.onStartup.addListener(updateBadge);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) updateBadge();
});

// keep the badge honest when the popup asks about the current page
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'sce:badge') {
    updateBadge().then(() => sendResponse({ ok: true }));
    return true;
  }

  /* Exporteren: het instellingenpaneel zet de vlag al in de opslag; wij
     openen het tabblad waar de export moet beginnen. Klaar? Dan openen we
     de pagina die de ZIP maakt. */
  if (msg && msg.type === 'sce:export-start' && msg.url) {
    chrome.tabs.create({ url: msg.url, active: true }, () => sendResponse({ ok: true }));
    return true;
  }
  if (msg && msg.type === 'sce:export-done') {
    chrome.tabs.create({ url: chrome.runtime.getURL('export.html') }, () => sendResponse({ ok: true }));
    return true;
  }
  return undefined;
});
