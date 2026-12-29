/* Draws the branded report PDF from a plain description of what to show. It reads no app data, so the same file runs
   inside the Advisory app and on the share page at shiventan.github.io/share/. Keep the two copies identical. */
(function () {
  'use strict';
  const MM = 72 / 25.4, PH = 297 * MM;
  const m = v => v * MM;
  const C = { ink: '#161B18', dark: '#111714', gold: '#C9A24B', goldLt: '#E9C873', green: '#0B5D3B', paper: '#FAF8F3', line: '#E1DDD0', muted: '#5A615C', soft: '#6B736E', mint: '#E6F2EA', cream: '#FBF1CF', grey: '#8C948F', pale: '#D8DDD9', white: '#FFFFFF', red: '#9B2C2C', rose: '#F6E4E1' };
  const THEME = { tech: '#0B5D3B', china: '#C9A24B', gold: '#8A6A1F', health: '#3F8F6B', cash: '#5B7C8D', other: '#7A6FA0', hidden: '#B9BEB9' };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // The built-in PDF fonts cover Western European text only: anything else is dropped so a save never fails on one character.
  const clean = s => String(s == null ? '' : s).replace(/\u2212/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '');

  function pen(page, L) {
    const hex = h => { const n = parseInt(h.slice(1), 16); return L.rgb((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
    const P = {
      hex,
      rect(x, y, w, h, fill, o) { page.drawRectangle({ x, y: PH - y - h, width: w, height: h, color: hex(fill), opacity: o == null ? 1 : o }); },
      rrect(x, y, w, h, r, fill, stroke) {
        const d = 'M ' + r + ',0 H ' + (w - r) + ' Q ' + w + ',0 ' + w + ',' + r + ' V ' + (h - r) + ' Q ' + w + ',' + h + ' ' + (w - r) + ',' + h + ' H ' + r + ' Q 0,' + h + ' 0,' + (h - r) + ' V ' + r + ' Q 0,0 ' + r + ',0 Z';
        const o = { x, y: PH - y }; if (fill) o.color = hex(fill); if (stroke) { o.borderColor = hex(stroke); o.borderWidth = 0.85; }
        page.drawSvgPath(d, o);
      },
      line(x1, y1, x2, y2, c, w) { page.drawLine({ start: { x: x1, y: PH - y1 }, end: { x: x2, y: PH - y2 }, thickness: w || 1, color: hex(c) }); },
      width(s, f, size) { return f.widthOfTextAtSize(clean(s), size); },
      text(s, x, y, f, size, c, al) { s = clean(s); const w = f.widthOfTextAtSize(s, size); page.drawText(s, { x: al === 'r' ? x - w : al === 'c' ? x - w / 2 : x, y: PH - y, size, font: f, color: hex(c) }); return w; },
      spaced(s, x, y, f, size, c, sp, al) {
        s = clean(s); let w = 0; for (const ch of s) w += f.widthOfTextAtSize(ch, size) + sp; w -= sp;
        let xx = al === 'r' ? x - w : x; for (const ch of s) { page.drawText(ch, { x: xx, y: PH - y, size, font: f, color: hex(c) }); xx += f.widthOfTextAtSize(ch, size) + sp; }
        return w;
      },
      wrap(s, f, size, w) {
        const out = []; clean(s).split(/\n/).forEach(par => { let cur = ''; par.split(/\s+/).forEach(wd => { if (!wd) return; const t = cur ? cur + ' ' + wd : wd; if (!cur || f.widthOfTextAtSize(t, size) <= w) cur = t; else { out.push(cur); cur = wd; } }); if (cur) out.push(cur); });
        return out;
      },
      lines(ls, x, y, f, size, c, lh) { ls.forEach((l, i) => P.text(l, x, y + i * lh, f, size, c)); return y + ls.length * lh; },
      fit(s, f, size, w) { s = clean(s); if (f.widthOfTextAtSize(s, size) <= w) return s; while (s.length > 3 && f.widthOfTextAtSize(s + '\u2026', size) > w) s = s.slice(0, -1); return s.replace(/\s+$/, '') + '\u2026'; },
      poly(pts, c, w) { for (let i = 1; i < pts.length; i++) P.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, w); },
      area(pts, c, o) { const d = pts.map((p, i) => (i ? 'L ' : 'M ') + p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ') + ' Z'; page.drawSvgPath(d, { x: 0, y: PH, color: hex(c), opacity: o }); },
      path(d, x, y, o) { page.drawSvgPath(d, Object.assign({ x, y: PH - y }, o || {})); },
      dot(x, y, r, fill, stroke, sw) { const o = { x, y: PH - y, size: r, color: hex(fill) }; if (stroke) { o.borderColor = hex(stroke); o.borderWidth = sw || 1; } page.drawCircle(o); },
      img(im, x, y, w, h) { page.drawImage(im, { x, y: PH - y - h, width: w, height: h }); }
    };
    return P;
  }

  async function build(L, spec, assets) {
    assets = assets || {};
    const doc = await L.PDFDocument.create();
    const F = { h: await doc.embedFont(L.StandardFonts.TimesRomanBold), b: await doc.embedFont(L.StandardFonts.HelveticaBold), r: await doc.embedFont(L.StandardFonts.Helvetica), i: await doc.embedFont(L.StandardFonts.HelveticaOblique) };
    const grab = async u => { try { const r = await fetch(u); if (!r.ok) return null; return await doc.embedPng(await r.arrayBuffer()); } catch (e) { return null; } };
    const photo = assets.photo ? await grab(assets.photo) : null, qr = assets.qr ? await grab(assets.qr) : null;
    const share = !!spec.share, name = String(spec.name || 'Client').trim();
    const money = v => share ? 'S$ \u2022\u2022\u2022\u2022' : 'S$' + Math.round(v).toLocaleString('en-SG');
    const pc = (x, d) => (x < 0 ? '-' : '+') + (Math.abs(x) * 100).toFixed(d || 0) + '%';
    const td = new Date(spec.asAt || Date.now()), asat = td.getDate() + ' ' + MON[td.getMonth()] + ' ' + td.getFullYear();
    const X0 = m(16), W = m(178);
    doc.setTitle(spec.title || 'Portfolio report'); doc.setAuthor('Shiven');
    let pg, P, y, ok = true, spare = 999;

    const head = (P, right1, right2) => {
      P.rect(0, 0, m(210), PH, C.paper); P.rect(0, 0, m(210), m(26), C.dark); P.rect(0, m(26), m(210), m(1.4), C.gold);
      P.spaced('SHIVEN', X0, m(16.5), F.b, 21, C.white, 2); P.spaced('BUILD. PROTECT. SCALE.', X0, m(21.5), F.b, 7.6, C.gold, 2.1);
      P.text(right1, X0 + W, m(15.5), F.b, 11.5, C.white, 'r'); P.text(right2, X0 + W, m(20.5), F.r, 9.5, C.pale, 'r');
    };
    const fine = (P, s) => { const ls = P.wrap(s, F.r, 7.4, W), lh = m(3.55), y0 = m(289) - (ls.length - 1) * lh; P.line(X0, y0 - m(4.4), X0 + W, y0 - m(4.4), C.line, 0.7); P.lines(ls, X0, y0, F.r, 7.4, C.soft, lh); return y0 - m(4.4); };
    const card = (P, y, h) => P.rrect(X0, y, W, h, m(3), C.white, C.line);
    const tag = (P, s, x, y) => P.spaced(s.toUpperCase(), x, y, F.b, 7.8, C.green, 1.25);

    const investPage = G => {
    if (!(G.val > 0) || !(G.paid > 0)) return;
    /* ---------- page 1: the numbers ---------- */
    pg = doc.addPage([m(210), PH]); P = pen(pg, L);
    head(P, 'Portfolio report', 'As at ' + asat);
    P.text(P.fit(name, F.h, 27, W), X0, m(45.5), F.h, 27, C.ink);
    P.text(P.fit([G.plan, 'investing since ' + G.since, G.count].filter(Boolean).join(' \u00b7 '), F.r, 10.5, W), X0, m(52.5), F.r, 10.5, C.muted);

    const gain = G.val + G.out - G.paid, up = gain >= 0;
    const tw = [1, 1, 1.15, 1.55], gap = m(3.5), unit = (W - gap * 3) / tw.reduce((a, b) => a + b, 0), ty = m(58), th = m(25.5);
    const tiles = [
      { k: 'Put in', v: money(G.paid), s: G.count ? '' : '' },
      { k: 'Value today', v: money(G.val), s: G.out ? (share ? 'after a partial withdrawal' : 'after ' + money(G.out) + ' was taken out') : '' },
      { k: up ? 'Made so far' : 'Down so far', v: pc(gain / G.paid), s: share ? (G.out ? 'counting the money taken out' : 'of everything put in') : money(Math.abs(gain)) + (G.out ? (up ? ' gain' : ' loss') + ', counting the money taken out' : (up ? ' above' : ' below') + ' what was put in'), bg: up ? C.mint : C.rose, vc: up ? C.green : C.red },
      G.y && !G.y.early ? { k: 'Yearly return (CAGR)', v: pc(G.y.r, 1) + ' a year', s: 'over ' + G.y.yrs.toFixed(1) + ' years, counting when each premium went in', bg: C.dark, vc: C.goldLt, kc: '#C8CFCA', dark: true }
        : { k: 'Yearly return (CAGR)', v: G.y && G.y.early ? 'Under 1 year' : 'Not available', s: G.y && G.y.early ? 'too early for a yearly figure' : 'no dated premiums on file', bg: C.dark, vc: C.goldLt, kc: '#C8CFCA', dark: true }
    ];
    let tx = X0;
    tiles.forEach((t, i) => {
      const w = unit * tw[i];
      P.rrect(tx, ty, w, th, m(3), t.bg || C.white, t.bg ? null : C.line);
      P.spaced(t.k.toUpperCase(), tx + m(4), ty + m(7), F.b, 7.6, t.kc || C.muted, 0.35);
      let vs = 19; while (vs > 11 && P.width(t.v, F.h, vs) > w - m(8)) vs -= 0.5;
      P.text(t.v, tx + m(4), ty + m(15.3), F.h, vs, t.vc || C.ink);
      if (t.s) P.lines(P.wrap(t.s, F.r, 8, w - m(8)).slice(0, 2), tx + m(4), ty + m(19.6), F.r, 8, t.dark ? '#C8CFCA' : C.muted, m(3.4));
      tx += w + gap;
    });

    // chart card
    const rows = G.funds.length, rowH = m(rows > 6 ? 6.3 : 7.3), holdH = m(22.5) + rows * rowH;
    const cy = m(88.5), fineTop = m(267), ch = Math.min(m(104), fineTop - m(5) - holdH - m(5) - cy);
    card(P, cy, ch);
    P.text('Your money, and what it has become', X0 + m(5.5), cy + m(10), F.h, 15, C.ink);
    const hasLine = G.pts.length >= 3;
    let lx = X0 + m(5.5); const ly = cy + m(15.6);
    P.rect(lx, ly - m(1.6), m(5), m(1), C.green); lx += m(6.5); lx += P.text(hasLine ? 'Account value' : 'Account value today', lx, ly, F.r, 9, C.muted) + m(5);
    P.rect(lx, ly - m(1.6), m(5), m(1), C.grey); lx += m(6.5); P.text('Money put in, premium by premium', lx, ly, F.r, 9, C.muted);
    const gx = X0 + m(6.5), gy = cy + m(20), gw = W - m(13) - m(27), gh = ch - m(20) - m(11);
    const cum = G.fl.reduce((a, x) => a + x[1], 0), top = Math.max(G.val, cum, ...G.pts.map(p => p[1])) * 1.12, span = Math.max(1, G.now - G.t0);
    const X = t => gx + gw * (t - G.t0) / span, Y = v => gy + gh * (1 - v / top);
    for (let yr = new Date(G.t0).getFullYear() + 1; yr <= td.getFullYear(); yr++) { const t = new Date(yr, 0, 1).getTime(); if (t <= G.t0 || t >= G.now) continue; P.line(X(t), gy, X(t), gy + gh, C.line, 0.7); if (X(t) < gx + gw - m(9)) P.text(String(yr), X(t) + 3, gy + gh + m(4.4), F.r, 8.2, C.muted); }
    P.line(gx, gy + gh, gx + gw, gy + gh, C.dark, 0.9);
    let run = 0; const step = [[X(G.t0), Y(0)]];
    G.fl.forEach(f => { step.push([X(f[0]), Y(run)]); run += f[1]; step.push([X(f[0]), Y(run)]); }); step.push([X(G.now), Y(run)]);
    const vl = G.pts.map(p => [X(p[0]), Y(p[1])]);
    if (hasLine) P.area(vl.concat([[X(G.now), Y(0)], [X(G.t0), Y(0)]]), C.green, 0.10);
    P.poly(step, C.grey, 1.5);
    if (hasLine) { P.poly(vl, C.green, 2.4); vl.slice(1).forEach(p => P.dot(p[0], p[1], 3.4, C.green, C.white, 1.5)); } else P.dot(X(G.now), Y(G.val), 3.8, C.green, C.white, 1.5);
    G.outs.forEach(o => { const t = Date.parse(o.d); if (!(t > G.t0 && t < G.now)) return; const x = X(t); for (let yy = gy + 9; yy < gy + gh; yy += 6) P.line(x, yy, x, Math.min(yy + 3, gy + gh), C.gold, 0.9); const dd = new Date(t); P.text('Withdrawal, ' + MON[dd.getMonth()] + ' ' + dd.getFullYear(), x, gy + 5, F.b, 7.6, '#8A6A1F', 'c'); });
    const yv = Y(G.val), yp0 = Y(run), yp = Math.abs(yv - yp0) < 11 ? yv + (yp0 >= yv ? 11 : -11) : yp0;
    P.text(share ? 'Value' : money(G.val), X(G.now) + 7, yv + 3.2, F.b, 9.6, C.green);
    P.text(share || !G.sameTotal ? 'Put in' : money(G.paid), X(G.now) + 7, yp + 3.2, F.b, 9, C.soft);

    // holdings card
    const hy = cy + ch + m(5); card(P, hy, holdH);
    P.text('Where it is invested', X0 + m(5.5), hy + m(10), F.h, 15, C.ink);
    const FT = G.funds.reduce((a, f) => a + f.v, 0), bw = W - m(11); let bx = X0 + m(5.5);
    G.funds.forEach(f => { const w = bw * f.v / FT; P.rect(bx, hy + m(13.6), Math.max(0.5, w - 1.1), m(4.2), THEME[f.t] || '#777777'); bx += w; });
    G.funds.forEach((f, i) => {
      const ry = hy + m(21.5) + i * rowH, base = ry + rowH * 0.66, col = THEME[f.t] || '#777777', th2 = f.n || '';
      P.line(X0 + m(5.5), ry, X0 + W - m(5.5), ry, C.line, 0.7);
      P.dot(X0 + m(6.9), base - 3, 3.6, col);
      const nameW = W - m(11) - m(52), nm2 = P.fit(f.f, F.r, 10.2, nameW), w1 = P.text(nm2, X0 + m(10.6), base, F.r, 10.2, C.ink);
      if (th2 && w1 + P.width(th2, F.r, 8.4) + m(3) < nameW + m(4)) P.text(th2, X0 + m(10.6) + w1 + m(2.4), base, F.r, 8.4, C.muted);
      P.text(Math.round(f.v / FT * 100) + '%', X0 + W - m(31), base, F.r, 10.2, C.ink, 'r');
      P.text(money(f.v), X0 + W - m(5.5), base, F.r, 10.2, C.ink, 'r');
    });
    fine(P, (G.est
      ? 'Figures are estimates worked out from the last statement units, each monthly premium since, and fund prices at the date shown, less plan charges. The account value includes bonus units and is not the surrender value: cashing out early gives less.'
      : 'Figures are read from the insurer\u2019s portal and valued at the latest fund prices, before charges. The value may include bonus units and is not the surrender value: cashing out inside the minimum investment period gives less.')
      + ' Yearly return is money-weighted. Past performance does not predict future returns. Investments can fall as well as rise and you may get back less than you put in. The insurer\u2019s statement is the official record. This report is for the named client and is not advice to anyone else.');

    };

/* ---------- protection pages: the same figures as the app's protection portfolio ---------- */
    const COVER_AS_AT = '12 Dec 2026';
    const coverPages = M0 => {
      const M = M0 || []; if (!M.length) return;
      let na = 0, nc = 0; M.forEach(mb => { mb.show = share ? (mb.role === 'Child' ? 'Child ' + (++nc) : 'Adult ' + (++na)) : mb.label; });
      const km = v => v == null ? '\u2013' : share ? '\u2022\u2022' : v === 0 ? 'None' : v >= 1e6 ? 'S$' + (+(v / 1e6).toFixed(2)) + 'm' : 'S$' + Math.round(v / 1e3) + 'k';
      const dstr = s2 => { if (!s2) return ''; const a = String(s2).split('-'); return (+a[2]) + ' ' + MON[a[1] - 1] + ' ' + a[0]; };
      const KEYS = [['death', 'Death'], ['tpd', 'TPD'], ['eci', 'Early CI'], ['aci', 'Advanced CI']];
      let limit = 0, first = true;
      const page = () => {
        pg = doc.addPage([m(210), PH]); P = pen(pg, L); head(P, first ? 'Protection report' : P.fit(name, F.b, 11.5, m(90)), first ? 'As at ' + asat : 'Protection, continued');
        limit = fine(P, 'Cover and premiums are as recorded on file at the date shown and can change. On term plans, disability and critical illness payouts come out of the death cover, not on top of it. Hospital plan premiums are for the current policy year and rise with age. The policy contract and the insurer\u2019s records are the official record. This report is for the named client and is not advice to anyone else.') - m(4);
        y = m(35); first = false;
      };
      const need = h => { if (y + h > limit) page(); };
      page();
      P.text(P.fit(name, F.h, 27, W), X0, m(45.5), F.h, 27, C.ink);
      P.text('Protection portfolio \u00b7 cover on file as at ' + COVER_AS_AT, X0, m(52.5), F.r, 10.5, C.muted); y = m(58);

      // summary: the family as a building. Each person is a pillar, the family total is the foundation.
      const tot = {};
      KEYS.forEach(k => { const v = M.map(mb => mb.bd[k[0]]).filter(x => x != null); tot[k[0]] = v.length ? v.reduce((a, b) => a + b, 0) : null; });
      const lifeY = M.reduce((a, mb) => a + mb.life.reduce((s2, x) => s2 + (x.yr || 0), 0), 0), hY = M.reduce((a, mb) => a + mb.health.reduce((s2, h) => s2 + (h.prem || 0), 0), 0);
      const LBL = { death: 'Death cover', tpd: 'Total permanent disability', eci: 'Early critical illness', aci: 'Advanced critical illness' };
      const mark = (x, yy, on) => { if (on) { P.dot(x, yy, 3.1, C.green); P.line(x - 1.5, yy + 0.1, x - 0.4, yy + 1.3, C.white, 0.9); P.line(x - 0.4, yy + 1.3, x + 1.7, yy - 1.3, C.white, 0.9); } else P.dot(x, yy, 3.1, '#D9DDD9'); };
      // banner with one figure per person
      const bh = m(30); P.rrect(X0, y, W, bh, m(3), C.green, null);
      P.spaced('FAMILY PROTECTION', X0 + m(6), y + m(8.6), F.b, 7.8, C.goldLt, 1.25);
      P.text(M.length > 1 ? 'Each person is a pillar' : 'Your protection, on one page', X0 + m(6), y + m(17), F.h, 18, C.white);
      P.text(M.length > 1 ? 'When one pillar is short, the whole family carries the gap.' : 'What is covered, for how much, and what it costs.', X0 + m(6), y + m(23.4), F.r, 9.6, '#D7E6DC');
      const figs = M.slice(0, 6), fgap = m(11), fx0 = X0 + W - m(9) - (figs.length - 1) * fgap, fb = y + m(25.5);
      figs.forEach((mb, i) => {
        const hgt = mb.role === 'Child' ? m(11) : m(16.5), bw = hgt * 0.46, hr = hgt * 0.15, cx = fx0 + i * fgap, by0 = fb - hgt + hr * 2 + 1.4, bhh = fb - by0;
        if (i) P.line(cx - fgap + (figs[i - 1].role === 'Child' ? m(11) : m(16.5)) * 0.2, fb - Math.min(bhh, m(7)) * 0.62, cx - bw * 0.42, fb - bhh * 0.62 > fb - m(7) * 0.62 ? fb - bhh * 0.62 : fb - m(7) * 0.62, C.white, 1.3);
        P.dot(cx, fb - hgt + hr, hr, C.white);
        P.path('M ' + (-bw / 2).toFixed(2) + ',' + bhh.toFixed(2) + ' Q ' + (-bw / 2).toFixed(2) + ',0 0,0 Q ' + (bw / 2).toFixed(2) + ',0 ' + (bw / 2).toFixed(2) + ',' + bhh.toFixed(2) + ' Z', cx, by0, { color: P.hex(C.white) });
      });
      y += bh + m(5);
      // roof
      const roofH = m(11);
      P.path('M 0,' + roofH.toFixed(2) + ' L ' + (W / 2).toFixed(2) + ',0 L ' + W.toFixed(2) + ',' + roofH.toFixed(2) + ' Z', X0, y, { color: P.hex('#F1EAD6'), borderColor: P.hex(C.gold), borderWidth: 0.9 });
      P.spaced(M.length > 1 ? 'ONE FAMILY, ONE PLAN' : 'ONE PLAN', X0 + W / 2 - P.width(M.length > 1 ? 'ONE FAMILY, ONE PLAN' : 'ONE PLAN', F.b, 7.2) / 2 - (M.length > 1 ? 14 : 5), y + roofH - m(2.6), F.b, 7.2, '#8A6A1F', 1.5);
      P.rect(X0, y + roofH, W, m(2.6), C.gold); y += roofH + m(2.6) + m(1.6);
      // pillars
      const per = Math.min(4, M.length), cgap = m(3.5), cwid = (W - cgap * (per - 1)) / per, chgt = m(86);
      M.forEach((mb, i) => {
        if (i % per === 0 && i) y += chgt + m(4);
        if (i % per === 0) need(chgt + m(4));
        const x = X0 + (i % per) * (cwid + cgap), lY = mb.life.reduce((s2, q) => s2 + (q.yr || 0), 0), hy = mb.health.reduce((s2, h) => s2 + (h.prem || 0), 0);
        P.rrect(x, y, cwid, chgt, m(2), C.white, C.line); P.rect(x, y, cwid, m(10.5), C.mint); P.rect(x, y + chgt - m(2.2), cwid, m(2.2), C.mint);
        P.text(P.fit(mb.show, F.h, 11.5, cwid - m(6)), x + cwid / 2, y + m(7.2), F.h, 11.5, C.ink, 'c');
        KEYS.forEach((k, r) => { const yy = y + m(18.5) + r * m(10.6), v = mb.bd[k[0]]; P.text(km(v), x + m(3.5), yy, F.b, 11.5, C.ink); P.text(P.fit(per === 4 && k[0] === 'tpd' ? 'Disability (TPD)' : LBL[k[0]], F.r, 7.4, cwid - m(13)), x + m(3.5), yy + m(3.6), F.r, 7.4, C.muted); mark(x + cwid - m(6), yy - 1, v > 0); });
        const hyy = y + m(18.5) + 4 * m(10.6) + m(0.6); P.line(x + m(3.5), hyy - m(5.6), x + cwid - m(3.5), hyy - m(5.6), C.line, 0.7);
        P.text(mb.health.length ? 'Hospital plan' : 'No hospital plan on file', x + m(3.5), hyy, F.b, 9, mb.health.length ? C.ink : C.muted); mark(x + cwid - m(6), hyy - 3, mb.health.length > 0);
        if (mb.health.length) P.lines(P.wrap(mb.health.map(h => h.plan).join(', '), F.r, 7.2, cwid - m(8)).slice(0, 3), x + m(3.5), hyy + m(3.5), F.r, 7.2, C.muted, m(3.1));
        const py2 = y + chgt - m(12); P.line(x + m(3.5), py2 - m(3.4), x + cwid - m(3.5), py2 - m(3.4), C.line, 0.7);
        P.text(per === 4 ? 'Life' : 'Life and term', x + m(3.5), py2 + m(1), F.r, 7.6, C.muted); P.text(lY ? money(lY) + ' a year' : '\u2013', x + cwid - m(3.5), py2 + m(1), F.b, 8.2, C.ink, 'r');
        P.text(per === 4 ? 'Hospital' : 'Hospital and care', x + m(3.5), py2 + m(5.4), F.r, 7.6, C.muted); P.text(hy ? money(hy) + ' a year' : '\u2013', x + cwid - m(3.5), py2 + m(5.4), F.b, 8.2, C.ink, 'r');
      });
      y += chgt + m(1.6);
      // foundation: the family totals
      const multi = M.filter(mb => mb.life.length).length > 1, fH = m(17);
      if (multi) { need(fH + m(4)); P.rrect(X0, y, W, fH, m(2), C.dark, null); P.text('Family', X0 + m(6), y + m(8), F.h, 14, C.white); P.text('total cover', X0 + m(6), y + m(12.4), F.r, 7.8, C.pale); KEYS.forEach((k, i) => { const cx = X0 + m(40) + i * ((W - m(46)) / 4); P.spaced(k[1].toUpperCase(), cx, y + m(6.2), F.b, 7.2, '#C8CFCA', 0.3); P.text(km(tot[k[0]]), cx, y + m(12.6), F.h, 14, C.goldLt); }); y += fH + m(4); } else y += m(3);
      const keyLines = P.wrap('A tick means that cover is on file. Early and advanced critical illness are the early-stage and advanced-stage payouts. A dash means the benefit is not on file for the policy.', F.r, 8.2, W - m(11));
      const gH = m(4) + ((lifeY ? 1 : 0) + (hY ? 1 : 0)) * m(6.2) + keyLines.length * m(3.9) + m(4.5);
      need(gH + m(4)); card(P, y, gH);
      let ry = y + m(2);
      const kv = (k, v) => { P.text(k, X0 + m(5.5), ry + m(4), F.r, 10, C.muted); P.text(v, X0 + W - m(5.5), ry + m(4), F.b, 10, C.ink, 'r'); ry += m(6.2); };
      if (lifeY) kv('Life and term premiums', money(lifeY / 12) + ' a month (' + money(lifeY) + ' a year)');
      if (hY) kv('Hospital and care plans', money(hY) + ' a year');
      P.lines(keyLines, X0 + m(5.5), ry + m(4.4), F.r, 8.2, C.soft, m(3.9));
      y += gH + m(6);

      // each person, policy by policy
      M.forEach(mb => {
        need(m(11) + (mb.life.length ? m(27) : m(17)));
        const role = mb.role === 'Child' ? (share ? 'Child' : mb.sex === 'F' ? 'Daughter' : mb.sex === 'M' ? 'Son' : 'Child') : '';
        const title = more => { const w1 = P.text(P.fit(mb.show, F.h, 14, m(110)), X0, y + m(6), F.h, 14, C.ink); const t2 = [role, more ? 'continued' : ''].filter(Boolean).join(' \u00b7 '); if (t2) tag(P, t2, X0 + w1 + m(3), y + m(5.6)); y += m(9); };
        const room = h => { if (y + h > limit) { page(); title(true); } };
        title(false);
        mb.life.forEach(x => {
          const bits = [x.start ? 'Since ' + dstr(x.start) : '', x.term ? String(x.term).charAt(0).toLowerCase() + String(x.term).slice(1) : '', 'premiums payable: ' + (x.payUntil || 'not on file'), (x.waivers || []).length ? 'premium waiver: ' + x.waivers.join(', ') : '', x.child ? 'a parent pays the premium' : ''].filter(Boolean).join(' \u00b7 ');
          const bl = P.wrap(bits, F.r, 8.6, W - m(10)).slice(0, 3), ex = (bl.length - 1) * m(3.9), hh = m(23.5) + ex; room(hh + m(2.5)); P.rrect(X0, y, W, hh, m(2.4), C.white, C.line);
          const prem = x.basic ? money(x.prem) + ' ' + (x.freq === 'Monthly' ? 'a month' : 'a year') : x.mode === 'M' ? money(x.monthly) + ' a month' : x.mode === 'A' ? money(x.yearly) + ' a year' : money(x.yearly) + ' a year, or ' + money(x.monthly) + ' a month';
          const pw = P.text(prem, X0 + W - m(5), y + m(6.6), F.b, 9.8, C.ink, 'r');
          const n1 = P.text(P.fit(x.plan, F.b, 10.8, W - m(14) - pw - m(30)), X0 + m(5), y + m(6.6), F.b, 10.8, C.ink); P.text(x.firm || 'HSBC Life', X0 + m(5) + n1 + m(2.4), y + m(6.6), F.r, 8.6, C.green);
          P.lines(bl, X0 + m(5), y + m(11.4), F.r, 8.6, C.muted, m(3.9));
          KEYS.forEach((k, i) => { const cx = X0 + m(5) + i * ((W - m(10)) / 4); P.spaced(k[1].toUpperCase(), cx, y + m(16.2) + ex, F.b, 7, C.muted, 0.3); P.text(km((x.bd || {})[k[0]]), cx, y + m(20.8) + ex, F.b, 10.4, C.ink); });
          y += hh + m(2.5);
        });
        mb.health.forEach(h => {
          const bits = ['Hospital and care', h.d1, h.d2, h.renew ? 'renews ' + dstr(h.renew) : ''].filter(Boolean).join(' \u00b7 ');
          const bl = P.wrap(bits, F.r, 8.6, W - m(10)).slice(0, 3), hh = m(13.5) + (bl.length - 1) * m(3.9); room(hh + m(2.5)); P.rrect(X0, y, W, hh, m(2.4), C.white, C.line);
          const pw = P.text(money(h.prem) + ' a year', X0 + W - m(5), y + m(6.2), F.b, 9.8, C.ink, 'r');
          const n1 = P.text(P.fit(h.plan + (h.rider ? ' + ' + h.rider : ''), F.b, 10.4, W - m(14) - pw - m(22)), X0 + m(5), y + m(6.2), F.b, 10.4, C.ink); P.text('Income', X0 + m(5) + n1 + m(2.4), y + m(6.2), F.r, 8.6, C.green);
          P.lines(bl, X0 + m(5), y + m(10.8), F.r, 8.6, C.muted, m(3.9));
          y += hh + m(2.5);
        });
        y += m(3);
      });
    };

    /* ---------- milestone map: the branching paths from the app's life-stage board, with this client marked ---------- */
    const circ = (cx, cy, r) => 'M ' + (cx - r) + ',' + cy + ' A ' + r + ',' + r + ' 0 1,0 ' + (cx + r) + ',' + cy + ' A ' + r + ',' + r + ' 0 1,0 ' + (cx - r) + ',' + cy + ' Z';
    // one small picture per stop: [path, filled?]
    const ICON = {
      study: [['M -5.6,-1.5 L 0,-4.3 L 5.6,-1.5 L 0,1.3 Z M -3.2,-0.2 L -3.2,2.9 C -1.6,4.6 1.6,4.6 3.2,2.9 L 3.2,-0.2']],
      work: [['M -5,-1.9 L 5,-1.9 L 5,4.2 L -5,4.2 Z M -1.9,-1.9 L -1.9,-4.2 L 1.9,-4.2 L 1.9,-1.9 M -5,1 L 5,1']],
      career: [['M -5.2,4.4 L -5.2,1.5 L -1.7,1.5 L -1.7,-1.4 L 1.8,-1.4 L 1.8,-4.3 L 5.2,-4.3']],
      biz: [['M -5.4,-1.4 L -4.1,-4.4 L 4.1,-4.4 L 5.4,-1.4 Z M -4.3,-1.4 L -4.3,4.4 L 4.3,4.4 L 4.3,-1.4 M -1.3,4.4 L -1.3,1.3 L 1.3,1.3 L 1.3,4.4']],
      wealth: [['M -5.4,4.4 L 5.4,4.4 M -3.6,4.4 L -3.6,1.6 M 0,4.4 L 0,-1.2 M 3.6,4.4 L 3.6,-4.2']],
      couple: [['M 0,4.5 C -7.2,-0.4 -3.9,-5.6 0,-2.1 C 3.9,-5.6 7.2,-0.4 0,4.5 Z']],
      married: [[circ(-2.1, 0.3, 3.3)], [circ(2.1, 0.3, 3.3)]],
      kids: [['M -4.6,-1.2 L 4.2,-1.2 C 4.2,3.4 -4.6,3.4 -4.6,-1.2 Z M -4.6,-1.2 L -5.8,-3.6 M 4.2,-1.2 A 4.3,4.3 0 0,0 -0.1,-5.5 L -0.1,-1.2'], [circ(-2.5, 4.4, 1)], [circ(2.1, 4.4, 1)]],
      kidedu: [['M 0,-3 C -2,-4.6 -4.4,-4.6 -5.8,-3.6 L -5.8,3.8 C -4.4,2.8 -2,2.8 0,4.4 C 2,2.8 4.4,2.8 5.8,3.8 L 5.8,-3.6 C 4.4,-4.6 2,-4.6 0,-3 Z M 0,-3 L 0,4.4']],
      single: [[circ(0, -2.4, 2.3)], ['M -4.6,4.8 C -4.6,0.6 4.6,0.6 4.6,4.8']],
      house: [['M -5.6,-0.4 L 0,-5 L 5.6,-0.4 M -4,-1.6 L -4,4.5 L 4,4.5 L 4,-1.6 M -1.2,4.5 L -1.2,1.2 L 1.2,1.2 L 1.2,4.5']],
      reno: [['M -5,-4.6 L 2.8,-4.6 L 2.8,-1.6 L -5,-1.6 Z M 2.8,-3.1 L 5,-3.1 L 5,0.4 L -0.6,0.4 L -0.6,1.8 M -0.6,1.8 L -0.6,5']],
      pr: [['M -5.5,-3.9 L 5.5,-3.9 L 5.5,3.9 L -5.5,3.9 Z M 0.9,-1.4 L 3.8,-1.4 M 0.9,1.1 L 3.8,1.1 M -4.3,2.4 C -4.3,0.6 -0.9,0.6 -0.9,2.4'], [circ(-2.6, -1.1, 1.2)]],
      pawrent: [[circ(-3.7, -1, 1.25), 1], [circ(-1.35, -3.5, 1.3), 1], [circ(1.35, -3.5, 1.3), 1], [circ(3.7, -1, 1.25), 1], ['M 0,-0.6 C 2.5,-0.6 4.1,2.6 3,4.1 C 2,5.3 -2,5.3 -3,4.1 C -4.1,2.6 -2.5,-0.6 0,-0.6 Z', 1]],
      parents: [[circ(-2.7, -2.8, 1.7)], [circ(2.7, -2.8, 1.7)], ['M -5.8,4.6 C -5.8,0.6 0,0.6 0,3.2 C 0,0.6 5.8,0.6 5.8,4.6']],
      estate: [['M -4,-5 L 1.9,-5 L 4.4,-2.5 L 4.4,5 L -4,5 Z M 1.9,-5 L 1.9,-2.5 L 4.4,-2.5 M -1.9,-0.4 L 2.3,-0.4 M -1.9,2.1 L 2.3,2.1']],
      semi: [[circ(0, 0, 5)], ['M 0,-2.9 L 0,0 L 2.3,1.5']],
      retire: [['M -5.5,0 A 5.5,5.5 0 0,1 5.5,0 Z M 0,-5.5 L 0,3.8 C 0,5.4 -2.2,5.4 -2.2,3.8']],
      legacy: [[circ(0, -1.4, 3.7)], ['M 0,-1 L 0,5.2 M -2.2,5.2 L 2.2,5.2 M 0,1.6 L 1.9,-0.2']]
    };
    const cap = L.LineCapStyle ? L.LineCapStyle.Round : undefined;
    const icon = (P, k, x, y2, col, sc) => { (ICON[k] || []).forEach(q => { const o = { scale: sc }; if (q[1]) o.color = P.hex(col); else { o.borderColor = P.hex(col); o.borderWidth = 1.15 / Math.sqrt(sc); if (cap != null) o.borderLineCap = cap; } P.path(q[0], x, y2, o); }); };
    const TCOL = { start: C.green, later: C.green, money: C.green, married: '#B4553D', single: '#2E7C8F', home: '#C77D1A', side: '#6F64A6' };
    const mapPage = () => {
      const mp = spec.map; if (!mp || !Array.isArray(mp.tracks) || !mp.tracks.length) return;
      const marks = (mp.marks || []).filter(k => k && k.k), multi = marks.some(k => k.who), all = [].concat.apply([], mp.tracks.map(tr => tr.stages.map(s => Object.assign({ y: tr.y, tr: tr.id, col: TCOL[tr.id] || C.green }, s))));
      pg = doc.addPage([m(210), PH]); P = pen(pg, L); head(P, P.fit(name, F.b, 11.5, m(90)), 'The milestone map');
      const ft = fine(P, 'The map is a general picture of the stages people pass through. They can come in a different order, more than once, or not at all. It is not a forecast, and it is not advice to anyone other than the named client.');
      P.text(marks.length ? (multi ? 'Where each of you is now' : 'Where you are now') : 'Every path, planned for', X0, m(45.5), F.h, 27, C.ink);
      P.text(marks.length ? 'Paths split and join again. The marked circle' + (marks.length > 1 ? 's are' : ' is') + ' where we are planning from today.' : 'Single or married, employee or owner: the paths split and join again, and each stop has its own plan.', X0, m(52.5), F.r, 10.5, C.muted);
      // the cards under the map are measured first, so the map can take the rest of the page
      const byStage = {}; marks.forEach(q => { (byStage[q.k] = byStage[q.k] || []).push(q.who); });
      const shown = Object.keys(byStage).map(k => all.find(z => z.k === k)).filter(Boolean).slice(0, 3);
      const tx0 = X0 + m(19), cards = shown.map(s => { const dl = P.wrap(s.d || '', F.r, 10.2, W - m(24.5)); return { s, dl, hh: Math.max(m(21), m(13.5) + dl.length * m(4.9) + m(2.5)) }; });
      const close = P.wrap('Whichever path you are on, the plan is built around your next stop, and it changes when your life does.', F.r, 10.4, W);
      const below = cards.reduce((a, q) => a + q.hh + m(3.5), 0) + close.length * m(5) + m(9);
      const cy0 = m(58), ch0 = Math.max(m(116), Math.min(m(158), ft - m(4) - cy0 - m(5) - below)); card(P, cy0, ch0);
      const ox = X0 + m(5), oy = cy0 + m(15), sx = (W - m(10)) / 700, sy = (ch0 - m(29)) / 290, X = v => ox + v * sx, Y = v => oy + (v - 14) * sy;
      const fork = mp.fork || [92, 160], join = mp.join || [530, 160], f2 = n => n.toFixed(2), lp = (x, y2) => f2(x * sx) + ',' + f2((y2 - 14) * sy);
      // which line is which
      let lx = X0 + m(6); const ly = cy0 + m(8.2);
      mp.tracks.filter(tr => tr.id !== 'start' && tr.id !== 'later').forEach(tr => {
        const col = TCOL[tr.id] || C.green, o = { borderColor: P.hex(col), borderWidth: 2.2 }; if (tr.dash) o.borderDashArray = [3, 2.4];
        P.path('M 0,0 L 15,0', lx, ly - 2.6, o); lx += 19; lx += P.text(tr.name, lx, ly, F.b, 8, C.ink) + 13;
      });
      // a faint grid, so it reads as a map
      for (let gx = 30; gx <= 680; gx += 25) for (let gy = 26; gy <= 296; gy += 25) P.dot(X(gx), Y(gy), 0.55, C.line);
      // the branches: a soft wide line under each, then the line itself
      const dOf = tr => { const xs = tr.stages.map(s => s.x), x0 = xs[0], x1 = xs[xs.length - 1]; return (tr.id === 'start' || tr.id === 'later') ? 'M ' + lp(x0, tr.y) + ' L ' + lp(x1, tr.y)
        : 'M ' + lp(fork[0], fork[1]) + ' C ' + lp(fork[0] + 44, fork[1]) + ' ' + lp(x0 - 44, tr.y) + ' ' + lp(x0, tr.y) + ' L ' + lp(x1, tr.y) + ' C ' + lp(x1 + 70, tr.y) + ' ' + lp(join[0] - 60, join[1]) + ' ' + lp(join[0], join[1]); };
      mp.tracks.forEach(tr => { if (!tr.dash) P.path(dOf(tr), ox, oy, { borderColor: P.hex(TCOL[tr.id] || C.green), borderWidth: 8, borderOpacity: 0.1 }); });
      mp.tracks.forEach(tr => { const o = { borderColor: P.hex(TCOL[tr.id] || C.green), borderWidth: tr.dash ? 1.7 : 2.6 }; if (tr.dash) o.borderDashArray = [4, 3.4]; P.path(dOf(tr), ox, oy, o); });
      const flags = Object.keys(byStage).map(k => { const s = all.find(z => z.k === k); if (!s) return null; const x = X(s.x), y2 = Y(s.y), who = byStage[k].filter(Boolean), txt = who.length ? who.join(' and ') : 'You are here';
        const tw = P.width(txt, F.b, 8.8), bw = tw + 14, bh = 16, by = y2 - 15.5 - 9 - bh, bx = Math.max(ox + 2, Math.min(x - bw / 2, ox + 700 * sx - bw - 2)); return { k, x, txt, bx, by, bw, bh }; }).filter(Boolean);
      const hits = (x0, y0, w0, h0) => flags.some(f => x0 < f.bx + f.bw + 2 && x0 + w0 > f.bx - 2 && y0 < f.by + f.bh + 8 && y0 + h0 > f.by - 2);
      // the stops
      const isOn = k => !!byStage[k], laterIx = all.filter(z => z.tr === 'later');
      all.forEach(s => {
        const x = X(s.x), y2 = Y(s.y), on = isOn(s.k), up = s.tr === 'later' && laterIx.indexOf(s) % 2 === 1, R = on ? 15.5 : 9.6;
        if (on) { [[27, 0.1], [21.5, 0.2]].forEach(q => pg.drawCircle({ x, y: PH - y2, size: q[0], color: P.hex(C.gold), opacity: q[1] })); P.dot(x, y2, R, C.white, C.gold, 2.3); P.dot(x, y2, 11.6, s.col); icon(P, s.k, x, y2, C.white, 1.18); }
        else { P.dot(x, y2, R, C.white, s.col, 1.5); icon(P, s.k, x, y2, s.col, 0.94); }
        const f = on ? F.b : F.r, lw3 = P.width(s.s, f, 8.2), up2 = up || (!on && hits(x - lw3 / 2 - 2, y2 + R + 2.9, lw3 + 4, 10)), by2 = up2 ? y2 - R - 5 : y2 + R + 10.5; P.rect(x - lw3 / 2 - 2, by2 - 7.6, lw3 + 4, 10, C.white);
        P.text(s.s, x, by2, f, 8.2, on ? s.col : C.ink, 'c');
      });
      // "you are here" flags
      flags.forEach(f => { P.rrect(f.bx, f.by, f.bw, f.bh, 5, C.dark, null); P.path('M -4.5,0 L 4.5,0 L 0,6.5 Z', f.x, f.by + f.bh - 0.3, { color: P.hex(C.dark) }); P.text(f.txt, f.bx + 7, f.by + 11, F.b, 8.8, C.goldLt); });
      const ay = cy0 + ch0 - m(5.2); P.line(X(24), ay - m(3.6), X(680), ay - m(3.6), C.line, 0.7);
      P.text('20s', X(36), ay, F.r, 8, C.muted); P.text('40s', X(350), ay, F.r, 8, C.muted, 'c'); P.text('70s and beyond', X(664), ay, F.r, 8, C.muted, 'r');
      // what this stop means
      y = cy0 + ch0 + m(5);
      cards.forEach(q => {
        const s = q.s, who = byStage[s.k].filter(Boolean); if (y + q.hh > ft - m(3)) return; card(P, y, q.hh);
        P.dot(X0 + m(10.5), y + q.hh / 2, m(5.6), s.col); icon(P, s.k, X0 + m(10.5), y + q.hh / 2, C.white, 1.75);
        P.spaced((who.length ? who.join(' and ') : 'Your stage now').toUpperCase(), tx0, y + m(7), F.b, 7.8, s.col, 1.25); P.text(s.l || s.s, tx0, y + m(13.2), F.h, 13.5, C.ink);
        P.lines(q.dl, tx0, y + m(18.4), F.r, 10.2, C.ink, m(4.9)); y += q.hh + m(3.5);
      });
      if (y + close.length * m(5) + m(2) < ft - m(3)) P.lines(close, X0, y + m(5), F.r, 10.4, C.muted, m(5));
    };

    /* ---------- last page: the plan, and who to call ---------- */
    const planPage = () => {
    pg = doc.addPage([m(210), PH]); P = pen(pg, L);
    head(P, P.fit(name, F.b, 11.5, m(90)), 'The plan from here');
    y = m(35);
    const cols = [['The whole portfolio', 'Every policy and account is planned together, not one product at a time.'], ['Price before calendar', 'Money is not added blindly at any price. We look for a better price before moving it into growth funds.'], ['Always a reserve', 'Part of the portfolio is held back, so a market fall is a chance to buy and not a call for more of your money.']];
    const cw = (W - m(11) - m(10)) / 3, wr = cols.map(c2 => P.wrap(c2[1], F.r, 10, cw)), ml = Math.max.apply(null, wr.map(a => a.length)), aH = m(27) + ml * m(4.9) + m(11);
    card(P, y, aH); tag(P, 'How I work', X0 + m(5.5), y + m(8)); P.text('What we do differently', X0 + m(5.5), y + m(15.5), F.h, 15, C.ink);
    cols.forEach((c2, i) => { const x = X0 + m(5.5) + i * (cw + m(5)); P.text(c2[0], x, y + m(23.5), F.h, 11.8, C.green); P.lines(wr[i], x, y + m(28.6), F.r, 10, C.ink, m(4.9)); });
    P.text('The aim is to grow your money while taking less risk on the way. No approach removes risk.', X0 + m(5.5), y + m(28.6) + ml * m(4.9) + m(3.6), F.r, 9.4, C.muted);
    y += aH + m(4.5);

    const list = s => String(s || '').split(/\n+/).map(x => x.replace(/^\s*[-\u2022*]\s*/, '').trim()).filter(Boolean).slice(0, 6);
    const notes = [['This year', 'What we did', list(spec.did)], ['Next round', 'What we are planning', list(spec.next)]].filter(n => n[2].length);
    const nw = notes.length === 2 ? (W - m(5)) / 2 : W, tw2 = nw - m(11) - m(4.6);
    const wrapped = notes.map(n => n[2].map(b => P.wrap(b, F.r, 10.4, tw2).slice(0, 4)));
    const nh = notes.length ? Math.max.apply(null, wrapped.map(a => a.reduce((s, l) => s + l.length * m(4.9) + m(2.2), 0))) + m(21) + m(3.5) : 0;
    const PASS = 'Pass them this page. They can scan the code or message me one word on WhatsApp, and I will send them the free 3-step blueprint: Build, Protect, Scale.';
    const FINE2 = 'This page describes one client\u2019s own plan and results. It does not predict any result for another person and is not a recommendation to buy any product. Investments can fall as well as rise.';
    const mh = m(57), passH = m(13.5) + P.wrap(PASS, F.r, 10.6, W - m(11)).length * m(5) + m(3);
    const floor = m(289) - (P.wrap(FINE2, F.r, 7.4, W).length - 1) * m(3.55) - m(4.4) - m(2.5);
    const below = (nh ? nh + m(4.5) : 0) + mh + m(4.5) + passH;

    if (notes.length) {
      notes.forEach((n, i) => {
        const x = X0 + i * (nw + m(5)); P.rrect(x, y, nw, nh, m(3), C.white, C.line); tag(P, n[0], x + m(5.5), y + m(8)); P.text(n[1], x + m(5.5), y + m(15.5), F.h, 15, C.ink);
        let by = y + m(23); wrapped[i].forEach(ls => { P.dot(x + m(6.6), by - 3.2, 1.7, C.gold); P.lines(ls, x + m(10.1), by, F.r, 10.4, C.ink, m(4.9)); by += ls.length * m(4.9) + m(2.2); });
      });
      y += nh + m(4.5);
    }

    P.rrect(X0, y, W, mh, m(3), C.dark, null);
    const lw = m(58), blurb = P.wrap('I help people at every stage\u2014singles, couples, healthcare professionals, and property owners\u2014reach life\u2019s biggest milestones without starting from scratch.', F.r, 9.8, lw);
    const blh = m(4.6), bt = y + (mh - (m(7) + blurb.length * blh + m(7.5))) / 2;   // name, lines and WhatsApp centred in the card whatever the line count
    P.text('Shiven', X0 + m(6), bt + m(5.2), F.h, 17, C.white);
    let ey = P.lines(blurb, X0 + m(6), bt + m(12), F.r, 9.8, C.pale, blh);
    const w0 = P.text('WhatsApp ', X0 + m(6), ey + m(3.4), F.b, 9.8, C.white); P.text('+65 9231 4846', X0 + m(6) + w0, ey + m(3.4), F.b, 9.8, C.gold);
    const pd = m(46), px = X0 + W / 2 - pd / 2, py = y + (mh - pd) / 2;
    if (photo) P.img(photo, px, py, pd, pd); else { P.dot(px + pd / 2, py + pd / 2, pd / 2, '#ECE7DC', C.gold, 2.2); P.text('ST', px + pd / 2, py + pd / 2 + 8, F.h, 24, C.gold, 'c'); }
    const qd = m(30), qx = X0 + W - m(8) - qd, qy = y + m(8);
    P.rrect(qx, qy, qd, qd + m(1), m(2), C.white, null);
    if (qr) P.img(qr, qx + m(1.8), qy + m(1.8), qd - m(3.6), qd - m(3.6)); else P.text('instagram.com/shiventan', qx + qd / 2, qy + qd / 2, F.b, 6.2, C.dark, 'c');
    const iw = P.width('Instagram ', F.b, 9.4) + P.width('@shiventan', F.b, 9.4), ix = qx + qd / 2 - iw / 2;
    const iw0 = P.text('Instagram ', ix, qy + qd + m(7.4), F.b, 9.4, C.white); P.text('@shiventan', ix + iw0, qy + qd + m(7.4), F.b, 9.4, C.gold);
    y += mh + m(4.5);

    const pl = P.wrap(PASS, F.r, 10.6, W - m(11)), ph2 = m(13.5) + pl.length * m(5) + m(3);
    P.rrect(X0, y, W, ph2, m(3), C.cream, null);
    P.text('Know someone who is saving hard and still starting again from zero?', X0 + m(5.5), y + m(8.6), F.h, 13, C.ink);
    P.lines(pl, X0 + m(5.5), y + m(14.6), F.r, 10.6, C.ink, m(5));
    y += ph2;
    const ft = fine(P, FINE2);
    ok = ok && y <= ft - m(2); spare = Math.min(spare, Math.round((ft - y) / MM));
    };

    (spec.inv || []).forEach(investPage);
    coverPages(spec.cov);
    if (doc.getPageCount()) mapPage();
    if (!doc.getPageCount()) throw new Error('There is nothing on file to report for this person.');
    planPage();
    const pw = String(spec.pw || '');
    if (pw) { if (typeof doc.encrypt !== 'function') throw new Error('This device could not add the password.'); const rnd = new Uint8Array(16); crypto.getRandomValues(rnd); doc.encrypt({ userPassword: pw, ownerPassword: Array.from(rnd, b => b.toString(16).padStart(2, '0')).join(''), permissions: { printing: 'highResolution', modifying: false, copying: false, annotating: false, fillingForms: false, contentAccessibility: true, documentAssembly: false } }); }
    const bytes = await doc.save();
    return { bytes, fits: ok, spare, pages: doc.getPageCount() };
  }
  self.ReportCore = { build, version: 1 };
})();
