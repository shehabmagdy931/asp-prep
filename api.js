/* Talks to the hidden backend. Students and trainer never see it.
   Everything goes over GET: POST to Apps Script is blocked on some networks and browsers. */
(function (W) {
  const URL_ = () => (W.APP_CONFIG && W.APP_CONFIG.API_URL || '').trim();
  let lastError = '';
  async function req(params) {
    if (!URL_()) throw new Error('offline');
    const q = new URLSearchParams(params);
    let r;
    try { r = await fetch(URL_() + '?' + q.toString(), { redirect: 'follow', cache: 'no-store' }); }
    catch (e) { lastError = 'No connection to the server (' + (e && e.message || e) + ')'; throw new Error(lastError); }
    let j;
    try { j = await r.json(); } catch (e) { lastError = 'Server sent an unexpected reply (HTTP ' + r.status + '). Check the deployment: Who has access = Anyone.'; throw new Error(lastError); }
    if (!j.ok) { lastError = j.error || 'Server error'; throw new Error(lastError); }
    lastError = '';
    return j.data;
  }
  W.API = {
    get connected() { return !!URL_(); },
    get lastError() { return lastError; },
    get(action, params) { return req(Object.assign({ action }, params || {})); },
    // payload travels as JSON in the "p" parameter
    call(action, payload) { return req({ action, p: JSON.stringify(payload || {}) }); },
  };
})(window);
