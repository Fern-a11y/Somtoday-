/* Lokale AI-kern voor de aparte Som++ AI-variant.
 * Gebruikt uitsluitend Chrome's ingebouwde LanguageModel API; er is geen
 * server-endpoint en er worden geen prompts naar een AI-dienst gestuurd.
 * Dit bestand bevat alleen model-aansturing, geen popup-interface.
 */
(() => {
  'use strict';

  if (window.__SCE_LOCAL_MODEL__) return;

  let session = null;
  let creating = null;
  let current = { state: 'checking', progress: null, message: 'Lokale AI controleren…' };

  function emit(state, message, progress = null, diagnostic = {}) {
    current = { state, message, progress, ...diagnostic };
    window.dispatchEvent(new CustomEvent('sce:sommy-ai-status', { detail: { ...current } }));
  }

  function api() {
    return typeof globalThis.LanguageModel !== 'undefined' ? globalThis.LanguageModel : null;
  }

  function browserName() {
    const ua = String(globalThis.navigator?.userAgent || '');
    if (/Edg\//i.test(ua)) return 'Edge';
    if (/Brave/i.test(ua) || globalThis.navigator?.brave) return 'Brave';
    if (/Chrome\//i.test(ua)) return 'Chrome';
    return 'deze browser';
  }

  async function availability() {
    const model = api();
    if (!model || typeof model.availability !== 'function' || typeof model.create !== 'function') {
      const browser = browserName();
      const message = browser === 'Brave'
        ? 'Brave stelt de ingebouwde LanguageModel-API niet beschikbaar. Dit betekent niet dat je apparaat ongeschikt is; Sommy kan het model via deze browser niet controleren.'
        : browser === 'Edge'
          ? 'Edge stelt de ingebouwde LanguageModel-API momenteel niet beschikbaar. Controleer de Edge Prompt API-instelling; dit bewijst niet dat je apparaat ongeschikt is.'
          : `De ingebouwde LanguageModel-API is niet beschikbaar in ${browser}. Dit zegt op zichzelf niets over de geschiktheid van je apparaat.`;
      emit('unsupported', message, null, { reason: 'api-missing', browser });
      return 'unavailable';
    }
    try {
      const status = await model.availability();
      if (status === 'unavailable') {
        const browser = browserName();
        emit('unsupported', `${browser} meldt dat het ingebouwde model niet beschikbaar is. Dit is geen diagnose dat je computer ongeschikt is: browserondersteuning, instellingen, beleid of de modelstatus kunnen dit ook veroorzaken.`, null, { reason: 'model-unavailable', browser, availability: status });
      } else if (status === 'available') emit('available', 'Lokale AI beschikbaar.', null, { reason: 'ready', browser: browserName(), availability: status });
      else emit('downloadable', 'Lokaal model wordt bij het eerste gebruik klaargezet.', null, { reason: 'model-not-downloaded', browser: browserName(), availability: status });
      return status;
    } catch (error) {
      emit('error', `De browser kon de modelstatus niet lezen: ${error.message || 'onbekende API-fout'}`, null, { reason: 'availability-error', browser: browserName() });
      return 'unavailable';
    }
  }

  async function getSession() {
    if (session) return session;
    if (creating) return creating;
    creating = (async () => {
      const model = api();
      if (!model) throw new Error('De ingebouwde LanguageModel API ontbreekt.');
      if (current.state === 'unsupported') throw new Error('Het lokale model is niet beschikbaar op dit apparaat.');
      /* Maak de sessie direct aan vanuit de klik op Verzenden. Chrome kan
         gebruikersactivatie vereisen als het model nog gedownload moet worden. */
      emit('loading', 'Lokale AI starten of downloaden…');
      session = await model.create({
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', (event) => {
            const percent = Math.max(0, Math.min(100, Math.round(Number(event.loaded) * 100)));
            emit('downloading', `Lokaal model downloaden: ${percent}%`, percent);
          });
        },
      });
      emit('ready', 'Lokale AI klaar.');
      return session;
    })();
    try {
      return await creating;
    } catch (error) {
      session = null;
      emit('error', 'Lokale AI kon niet starten. Sommy gebruikt zijn offline noodantwoord.');
      throw error;
    } finally {
      creating = null;
    }
  }

  async function promptStreaming(prompt, onChunk) {
    const active = await getSession();
    emit('generating', 'Sommy denkt lokaal…');
    let answer = '';
    for await (const chunk of active.promptStreaming(String(prompt || ''))) {
      answer += String(chunk || '');
      if (typeof onChunk === 'function') onChunk(String(chunk || ''));
    }
    emit('ready', 'Lokale AI klaar.');
    return answer.trim();
  }

  window.__SCE_LOCAL_MODEL__ = {
    availability,
    prepare: getSession,
    promptStreaming,
    status: () => ({ ...current }),
    close() {
      if (session && typeof session.destroy === 'function') session.destroy();
      session = null;
      emit('idle', 'Lokale AI-sessie gesloten.');
    },
  };

  availability();
})();
