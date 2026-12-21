/* Talks to the hidden backend. Students and trainer never see it. */
(function (W) {
  const URL_ = () => (W.APP_CONFIG && W.APP_CONFIG.API_URL || '').trim();
  async function parse(r) { const j = await r.json(); if (!j.ok) throw new Error(j.error || 'Server error'); return j.data; }
  W.API = {
    get connected() { return !!URL_(); },
    async get(action, params) {
      if (!URL_()) throw new Error('offline');
      const q = new URLSearchParams(Object.assign({ action }, params || {}));
      return parse(await fetch(URL_() + '?' + q.toString(), { redirect: 'follow' }));
    },
    async post(body) {
      if (!URL_()) throw new Error('offline');
      // text/plain keeps it a "simple" request (no CORS preflight), which the backend accepts
      return parse(await fetch(URL_(), { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }));
    },
  };
})(window);
