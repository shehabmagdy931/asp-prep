/* ASP Exam Prep – shared engine: scoring, answer analysis and dashboards (used by the student and trainer apps) */
(function (W) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const col = p => p == null ? '#9aa3b2' : p >= 75 ? 'var(--ok)' : p >= 60 ? 'var(--mid)' : 'var(--bad)';
  const hex = p => p == null ? '#9aa3b2' : p >= 75 ? '#2e8b57' : p >= 60 ? '#c9971c' : '#c0392b';
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const EXAM = { pre: 'Pre-course exam', final: 'Final exam', check: 'Domain check', quick: 'Quick 10', weak: 'Weak topics', topic: 'Topic practice', domain: 'Domain practice', mock: 'Timed mock' };
  const isExam = m => m === 'pre' || m === 'final' || m === 'check';
  let B = null, QI = {}, TI = {};

  function setBank(b) { B = b; QI = {}; TI = {}; b.questions.forEach(q => { QI[q.id] = q; }); b.topics.forEach(t => { TI[t.t] = t; }); }
  const ref = q => { const t = TI[q.topic]; return q.ref || (t ? [t.msp, t.yates, t.ec].filter(Boolean).join(' · ') : ''); };
  const tref = t => t ? [t.msp, t.yates, t.ec].filter(Boolean).join(' · ') : '';
  const pending = a => a.items.some(it => QI[it.q] && QI[it.q].a < 0); // answer key not received yet
  function score(a) { let c = 0; a.items.forEach(it => { const q = QI[it.q]; if (q && q.a >= 0 && it.c === q.a) c++; }); return { c, n: a.items.length, p: pct(c, a.items.length) }; }
  function split(a) {
    const byD = B.domains.map(() => [0, 0]), byT = {};
    a.items.forEach(it => { const q = QI[it.q]; if (!q || q.a < 0) return; const ok = it.c === q.a ? 1 : 0; byD[q.d][0] += ok; byD[q.d][1]++; (byT[q.topic] = byT[q.topic] || [0, 0])[0] += ok; byT[q.topic][1]++; });
    return { byD, byT };
  }
  function weighted(byD) { let w = 0, s = 0; byD.forEach((v, k) => { if (v[1]) { w += B.domains[k].w; s += B.domains[k].w * v[0] / v[1]; } }); return w ? Math.round(100 * s / w) : null; }
  function stats(atts) {
    const byQ = {}, byT = {}, byD = B.domains.map(() => [0, 0]);
    atts.forEach(a => a.items.forEach(it => { const q = QI[it.q]; if (!q || q.a < 0 || it.c < 0) return; const ok = it.c === q.a ? 1 : 0; (byQ[q.id] = byQ[q.id] || [0, 0])[0] += ok; byQ[q.id][1]++; (byT[q.topic] = byT[q.topic] || [0, 0])[0] += ok; byT[q.topic][1]++; byD[q.d][0] += ok; byD[q.d][1]++; }));
    return { byQ, byT, byD };
  }
  // topics ranked by what they can add: gap to 80% × domain exam weight
  function focusList(byT, minN, k) {
    return Object.entries(byT).filter(([t, v]) => v[1] >= minN).map(([t, v]) => { const tp = TI[t]; const p = pct(v[0], v[1]); return { t, p, n: v[1], tp, d: tp ? tp.d : 0, prio: (80 - p) * (tp ? B.domains[tp.d].w : 5) }; })
      .filter(x => x.p < 80).sort((a, b) => b.prio - a.prio).slice(0, k || 5);
  }
  function bars(rows, marks) {
    return rows.map((r, i) => `<div class="mrow"><span>${r[0]}</span><span class="v" style="color:${col(r[1])}">${r[2] || r[1] + '%'}</span><div class="bar"><i style="width:${r[1]}%;background:${col(r[1])}"></i>${marks && marks[i] != null ? `<em style="left:calc(${marks[i]}% - 1px)" title="Pre-course: ${marks[i]}%"></em>` : ''}</div></div>`).join('');
  }
  function ring(v, label, size) {
    size = size || 132; const r = size / 2 - 12, c = 2 * Math.PI * r, p = v == null ? 0 : v, m = size / 2;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label} ${v == null ? 'no data' : v + '%'}"><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="#e8ecf3" stroke-width="13"/><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="${hex(v)}" stroke-width="13" stroke-dasharray="${c * p / 100} ${c}" transform="rotate(-90 ${m} ${m})" stroke-linecap="round"/><text x="${m}" y="${m + 9}" text-anchor="middle" font-size="${size / 5}" font-weight="800" fill="#14181f">${v == null ? '–' : v + '%'}</text></svg>`;
  }
  function trend(atts) {
    const ex = atts.filter(a => a.items.length >= 5).sort((a, b) => a.date - b.date);
    if (ex.length < 2) return '<p class="mut small" style="margin:8px 0 0">The trend line appears after two attempts.</p>';
    const W = 640, H = 190, px = 34, py = 18, y = v => H - py - (H - 2 * py) * v / 100, pts = ex.map((a, i) => [px + i * (W - 2 * px) / (ex.length - 1), y(score(a).p), a]);
    const grid = [0, 50, 100].map(v => `<line x1="${px}" x2="${W - px}" y1="${y(v)}" y2="${y(v)}" stroke="#e8ecf3"/><text x="${px - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#8a93a5">${v}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Score trend">${grid}<line x1="${px}" x2="${W - px}" y1="${y(75)}" y2="${y(75)}" stroke="#2e8b57" stroke-dasharray="6 5"/><text x="${W - px}" y="${y(75) - 5}" font-size="11" text-anchor="end" fill="#2e8b57">75% target</text><polyline fill="none" stroke="#2e5eaa" stroke-width="3" stroke-linejoin="round" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${isExam(p[2].mode) && p[2].mode !== 'check' ? 7 : 5}" fill="${p[2].mode === 'pre' || p[2].mode === 'final' ? '#f28c28' : '#2e5eaa'}" stroke="#fff" stroke-width="2"><title>${esc(p[2].title)}: ${score(p[2]).p}%</title></circle>`).join('')}</svg><div class="legend"><span><i style="background:#f28c28"></i>Pre / final exam</span><span><i style="background:#2e5eaa"></i>Checks & practice</span></div>`;
  }
  function heat(byT) {
    return B.domains.map((d, k) => { const tps = B.topics.filter(t => t.d === k); if (!tps.length) return ''; return `<div class="small" style="font-weight:800;margin:14px 0 6px">D${k + 1} · ${esc(d.t)}</div><div class="heat">${tps.map(t => { const v = byT[t.t]; const p = v ? pct(v[0], v[1]) : null; return `<div style="background:${hex(p)}"><span>${esc(t.t)}</span><b>${p == null ? 'not tested' : p + '% · ' + v[1] + ' ans.'}</b></div>`; }).join('')}</div>`; }).join('');
  }
  const LEG = '<div class="legend"><span><i style="background:#2e8b57"></i>75%+</span><span><i style="background:#c9971c"></i>60–74%</span><span><i style="background:#c0392b"></i>below 60%</span><span><i style="background:#9aa3b2"></i>not tested</span></div>';

  /* ---------- one attempt: results + review ---------- */
  function attemptHTML(a, all, opt) {
    opt = opt || {};
    const r = score(a), sp = split(a), w = weighted(sp.byD);
    const doms = sp.byD.map((v, k) => v[1] ? [`D${k + 1} ${esc(B.domains[k].t)} <span class="mut small">${v[0]}/${v[1]}</span>`, pct(v[0], v[1])] : null).filter(Boolean);
    const tps = Object.entries(sp.byT).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]).map(([t, v]) => [`${esc(t)} <span class="mut small">${v[0]}/${v[1]}</span>`, pct(v[0], v[1])]);
    const fl = a.items.filter(i => i.f), flOk = fl.filter(i => QI[i.q] && i.c === QI[i.q].a).length;
    const un = a.items.filter(i => i.c < 0).length;
    const avgT = Math.round(a.items.reduce((s, i) => s + (i.t || 0), 0) / Math.max(1, a.items.length));
    let cmp = '';
    const pre = opt.pre;
    if (a.mode === 'final' && pre) {
      const p0 = split(pre), r0 = score(pre);
      cmp = `<div class="sec">Pre-course → final</div><div class="card"><div style="font-size:22px;font-weight:800">${r0.p}% → ${r.p}% <span class="${r.p >= r0.p ? 'ok' : 'bad'}" style="font-size:16px">(${r.p >= r0.p ? '+' : ''}${r.p - r0.p})</span></div>${bars(B.domains.map((d, k) => { const x = p0.byD[k], y = sp.byD[k]; return x[1] && y[1] ? [`D${k + 1} ${esc(d.t)}`, pct(y[0], y[1]), pct(x[0], x[1]) + ' → ' + pct(y[0], y[1]) + '%'] : null; }).filter(Boolean), B.domains.map((d, k) => p0.byD[k][1] && sp.byD[k][1] ? pct(p0.byD[k][0], p0.byD[k][1]) : null).filter((x, k) => p0.byD[k][1] && sp.byD[k][1]))}<p class="small mut" style="margin:8px 0 0">The dark tick on each bar marks the pre-course score.</p></div>`;
    }
    const review = a.items.filter(i => all || !QI[i.q] || i.c !== QI[i.q].a).map(i => { const q = QI[i.q]; if (!q) return ''; const ok = i.c === q.a; return `<li><span class="chip">D${q.d + 1}</span><span class="chip">${esc(q.topic)}</span>${i.f ? '<span class="tag y">flagged</span>' : ''}<p>${esc(q.q)}</p><div class="${ok ? 'ok' : 'bad'}" style="font-weight:700">${ok ? '✓' : '✗'} ${opt.trainer ? 'Answer' : 'Your answer'}: ${i.c < 0 ? 'not answered' : esc(q.o[i.c])}</div>${ok ? '' : `<div class="ok" style="font-weight:700">Correct: ${esc(q.o[q.a])}</div>`}<div class="exp">${esc(q.e)}<div class="small mut" style="margin-top:4px">Study: ${esc(ref(q))} · ${i.t || 0} s</div></div></li>`; }).join('') || '<li class="ok">No wrong answers.</li>';
    return `<div class="kpis"><div class="kpi"><b style="color:${col(r.p)}">${r.p}%</b><span>${r.c} of ${r.n} correct${un ? ' · ' + un + ' blank' : ''}</span></div>${w != null && doms.length > 1 ? `<div class="kpi"><b>${w}%</b><span>Weighted by the exam blueprint</span></div>` : ''}<div class="kpi"><b>${avgT} s</b><span>Per question (exam pace ≈ 90 s)</span></div>${fl.length ? `<div class="kpi"><b>${flOk}/${fl.length}</b><span>Flagged questions answered right</span></div>` : ''}</div>
    ${cmp}${doms.length > 1 ? `<div class="sec">By domain</div><div class="card">${bars(doms)}</div>` : ''}<div class="sec">By topic</div><div class="card">${bars(tps)}</div>
    <div class="sec">${all ? 'All questions' : 'Questions to review'}</div><ul class="rv">${review}</ul>`;
  }

  /* ---------- student dashboard (same view for student and trainer) ---------- */
  function dashboardHTML(atts, opt) {
    opt = opt || {};
    atts = atts.filter(a => !pending(a));
    if (!atts.length) return `<div class="card empty">${opt.trainer ? 'No attempts yet.' : 'Take the pre-course exam or any quiz. Your analysis appears here.'}</div>`;
    const s = stats(atts), ready = weighted(s.byD);
    const answered = atts.reduce((n, a) => n + a.items.filter(i => i.c >= 0).length, 0);
    const coverage = B.domains.filter((d, k) => s.byD[k][1] >= 3).length;
    const verdict = ready == null ? '' : ready >= 75 ? 'On track. Keep practising full timed exams.' : ready >= 60 ? 'Getting close. Work through the weak topics below.' : 'Not ready yet. Follow the study plan below.';
    const ex = atts.filter(a => isExam(a.mode)).flatMap(a => a.items.filter(i => i.t > 0));
    const avgT = ex.length ? Math.round(ex.reduce((x, i) => x + i.t, 0) / ex.length) : null;
    const tT = {}; ex.forEach(i => { const q = QI[i.q]; if (q) { (tT[q.topic] = tT[q.topic] || [0, 0])[0] += i.t; tT[q.topic][1]++; } });
    const slow = Object.entries(tT).filter(x => x[1][1] >= 2).map(([t, v]) => [t, Math.round(v[0] / v[1])]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const fl = atts.flatMap(a => a.items.filter(i => i.f)), flOk = fl.filter(i => QI[i.q] && i.c === QI[i.q].a).length;
    const blank = atts.filter(a => isExam(a.mode)).reduce((n, a) => n + a.items.filter(i => i.c < 0).length, 0);
    const repeat = Object.entries(s.byQ).filter(([id, v]) => v[1] - v[0] >= 2).map(([id]) => QI[id]).filter(Boolean);
    const weak = focusList(s.byT, 2, 5);
    const strong = Object.entries(s.byT).filter(([t, v]) => v[1] >= 2 && v[0] / v[1] >= .8).map(([t]) => t);
    const pre = atts.find(a => a.mode === 'pre'), fin = atts.find(a => a.mode === 'final');
    const domRows = B.domains.map((d, k) => s.byD[k][1] ? [`D${k + 1} ${esc(d.t)} <span class="mut small">${s.byD[k][0]}/${s.byD[k][1]} · ${d.w}% of exam</span>`, pct(s.byD[k][0], s.byD[k][1])] : null).filter(Boolean);
    let pvf = '';
    if (pre) {
      const a0 = split(pre), a1 = fin ? split(fin) : null, r0 = score(pre), r1 = fin ? score(fin) : null;
      const rows = [], marks = [];
      B.domains.forEach((d, k) => { const x = a0.byD[k]; if (!x[1]) return; const p0 = pct(x[0], x[1]); const y = a1 && a1.byD[k]; const p1 = y && y[1] ? pct(y[0], y[1]) : null; rows.push([`D${k + 1} ${esc(d.t)}`, p1 != null ? p1 : p0, p1 != null ? p0 + ' → ' + p1 + '%' : p0 + '%']); marks.push(p1 != null ? p0 : null); });
      pvf = `<div class="sec">${fin ? 'Pre-course → final exam' : 'Pre-course exam'}</div><div class="card"><div style="font-size:20px;font-weight:800">${r0.p}%${r1 ? ' → ' + r1.p + '% <span class="' + (r1.p >= r0.p ? 'ok' : 'bad') + '" style="font-size:15px">(' + (r1.p >= r0.p ? '+' : '') + (r1.p - r0.p) + ' points)</span>' : ''}</div>${bars(rows, marks)}${fin ? '<p class="small mut" style="margin:8px 0 0">Dark tick = pre-course score.</p>' : ''}</div>`;
    }
    const checks = B.domains.map((d, k) => { const a = atts.filter(x => x.mode === 'check' && x.dom === k).slice(-1)[0]; return a ? [`D${k + 1} ${esc(d.t)}`, score(a).p] : null; }).filter(Boolean);
    return `<div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${ring(ready, 'Readiness')}<div style="flex:1;min-width:190px"><div style="font-weight:800;font-size:17px">Practice readiness</div><p class="small" style="margin:4px 0">Accuracy weighted by the ASP11 exam blueprint. ${verdict}</p><p class="small mut" style="margin:0">${answered} answers · ${atts.length} attempts · ${coverage}/9 domains with enough data. Not the official BCSP pass mark.</p></div></div>
    <div class="sec">Score trend</div><div class="card">${trend(atts)}</div>
    <div class="sec">Answer analysis</div><div class="kpis">
      <div class="kpi"><b>${avgT == null ? '–' : avgT + ' s'}</b><span>Average time per exam question (target ≤ 90 s)</span></div>
      <div class="kpi"><b>${fl.length ? pct(flOk, fl.length) + '%' : '–'}</b><span>Right on flagged (unsure) questions${fl.length ? ' · ' + fl.length + ' flagged' : ''}</span></div>
      <div class="kpi"><b>${repeat.length}</b><span>Questions missed twice or more</span></div>
      <div class="kpi"><b>${blank}</b><span>Left blank in exams</span></div></div>
    ${slow.length ? `<p class="small mut" style="margin:10px 2px 0">Slowest topics: ${slow.map(x => esc(x[0]) + ' (' + x[1] + ' s)').join(' · ')}.</p>` : ''}
    ${fl.length >= 3 ? `<p class="small mut" style="margin:6px 2px 0">${pct(flOk, fl.length) >= 50 ? 'First instincts on flagged questions are often right: change an answer only with a clear reason.' : 'Flagged questions are mostly wrong: these are real knowledge gaps, not nerves.'}</p>` : ''}
    <div class="sec">${opt.trainer ? 'Focus topics for this student' : 'Your study plan: weakest topics first'}</div><div class="card">${weak.length ? weak.map((w, i) => `<div class="focus"><span class="n">${i + 1}</span><div class="tx"><b>${esc(w.t)}</b><span class="small mut">D${w.d + 1} ${esc(B.domains[w.d].t)} · ${w.n} answers</span><div class="small">${esc(tref(w.tp))}</div></div><div style="text-align:right"><div style="font-weight:900;color:${col(w.p)}">${w.p}%</div>${opt.trainer ? '' : `<button class="btn sm" data-tp="${esc(w.t)}" style="margin-top:4px">Practise</button>`}</div></div>`).join('') + '<p class="small mut" style="margin:8px 0 0">Ranked by what each topic can add: gap to 80% × the domain\'s exam weight.</p>' : '<p class="mut" style="margin:0">No weak topics yet (a topic needs at least 2 answers).</p>'}</div>
    ${strong.length ? `<p class="small" style="margin:10px 2px 0"><b class="ok">Strong (80%+):</b> ${strong.map(esc).join(' · ')}</p>` : ''}
    ${pvf}${checks.length ? `<div class="sec">Domain checks</div><div class="card">${bars(checks)}</div>` : ''}
    <div class="sec">Mastery by domain (all answers)</div><div class="card">${bars(domRows)}</div>
    <div class="sec">Topic map</div>${LEG}<div class="card">${heat(s.byT)}</div>
    ${repeat.length ? `<div class="sec">Missed more than once</div><ul class="rv">${repeat.slice(0, 10).map(q => `<li><span class="chip">${esc(q.topic)}</span><p>${esc(q.q)}</p><div class="ok" style="font-weight:700">Correct: ${esc(q.o[q.a])}</div><div class="exp">${esc(q.e)}</div></li>`).join('')}</ul>` : ''}`;
  }

  W.CORE = { setBank, pending, get B() { return B; }, get QI() { return QI; }, get TI() { return TI; }, esc, pct, col, hex, shuffle, EXAM, isExam, ref, tref, score, split, weighted, stats, focusList, bars, ring, trend, heat, LEG, attemptHTML, dashboardHTML };
})(window);
