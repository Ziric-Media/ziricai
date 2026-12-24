/**
 * VOX client — lexicon cache + user override helpers (TTS processing is server-side on /voice/speak).
 */
(function () {
  let lexiconCache = null;
  let prefsCache = null;

  async function ensureSarahLive() {
    if (!window.SarahLive?.fetchVoxPronunciationPrefs) {
      return { error: 'Sign in required' };
    }
    return null;
  }

  async function loadLexicon(force = false) {
    if (lexiconCache && !force) return lexiconCache;
    const blocked = await ensureSarahLive();
    if (blocked) return blocked;
    const res = await window.SarahLive.fetchVoxLexicon();
    if (res.error) return res;
    lexiconCache = res.lexicon || res;
    return lexiconCache;
  }

  async function loadPrefs(force = false) {
    if (prefsCache && !force) return prefsCache;
    const blocked = await ensureSarahLive();
    if (blocked) return blocked;
    const res = await window.SarahLive.fetchVoxPronunciationPrefs();
    if (res.error) return res;
    prefsCache = res.vox || res;
    return prefsCache;
  }

  async function saveOverride(word, speakForm) {
    const blocked = await ensureSarahLive();
    if (blocked) return blocked;
    const res = await window.SarahLive.saveVoxPronunciationOverride({ word, speakForm });
    if (res.error) return res;
    prefsCache = res.vox || prefsCache;
    return res;
  }

  function invalidateCache() {
    lexiconCache = null;
    prefsCache = null;
  }

  window.VoxPronunciation = {
    loadLexicon,
    loadPrefs,
    saveOverride,
    invalidateCache,
  };
})();