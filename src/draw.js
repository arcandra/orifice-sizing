/* Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only */
/* ===== Orifice drawing. One set of primitives, two outputs: SVG on screen, vector lines in the PDF ===== */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function arcandraSvgPen() {
  const o = [], st = s => `fill="${s.fill || 'none'}" stroke="${s.stroke || 'none'}" stroke-width="${s.w || 1}"${s.dash ? ` stroke-dasharray="${s.dash.join(' ')}"` : ''}`;
  const n = v => +v.toFixed(2);
  return {
    out: o,
    line: (a, b, c, d, s) => o.push(`<line x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(d)}" ${st({ w: 1, ...s })}/>`),
    poly: (p, s) => o.push(`<polygon points="${p.map(q => n(q[0]) + ',' + n(q[1])).join(' ')}" ${st(s)}/>`),
    circle: (x, y, r, s) => o.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${st(s)}/>`),
    text: (x, y, t, s = {}) => o.push(`<text x="${n(x)}" y="${n(y)}" font-size="${s.size || 12}" fill="${s.color || '#111'}" text-anchor="${s.a || 'start'}"${s.b ? ' font-weight="700"' : ''}${s.rot ? ` transform="rotate(${s.rot} ${n(x)} ${n(y)})"` : ''}>${esc(t)}</text>`)
  };
}
function arcandraPdfPen(doc, ox, oy, k) {
  const X = x => ox + x * k, Y = y => oy + y * k;
  const set = s => { if (s.fill) doc.setFillColor(s.fill); if (s.stroke) { doc.setDrawColor(s.stroke); doc.setLineWidth((s.w || 1) * k); } doc.setLineDashPattern(s.dash ? s.dash.map(d => d * k) : [], 0); };
  const mode = s => s.fill && s.stroke ? 'FD' : s.fill ? 'F' : 'S';
  return {
    line: (a, b, c, d, s) => { set(s); doc.line(X(a), Y(b), X(c), Y(d)); },
    poly: (p, s) => { set(s); doc.lines(p.slice(1).map((q, i) => [(q[0] - p[i][0]) * k, (q[1] - p[i][1]) * k]), X(p[0][0]), Y(p[0][1]), [1, 1], mode(s), true); },
    circle: (x, y, r, s) => { set(s); doc.circle(X(x), Y(y), r * k, mode(s)); },
    text: (x, y, t, s = {}) => {
      doc.setFont('Sheet', s.b ? 'bold' : 'normal'); doc.setFontSize((s.size || 12) * k * 72 / 25.4); doc.setTextColor(s.color || '#111111');
      const w = doc.getTextWidth(t), f = s.a === 'middle' ? w / 2 : s.a === 'end' ? w : 0;
      if (s.rot === -90) doc.text(t, X(x), Y(y) + f, { angle: 90 }); else doc.text(t, X(x) - f, Y(y));
    }
  };
}
const INK = '#1b2433', DIM = '#0b3d91', STEEL = '#a9b1bb', PLATE = '#eef1f4'; // pipe, and the cut plate in the section
const SHEEN = [[-1, 140], [-.6, 222], [-.32, 186], [0, 244], [.34, 192], [.66, 230], [1, 146]]; // brightness across the plate
function steel(t) {
  let i = 1; while (i < SHEEN.length - 1 && t > SHEEN[i][0]) i++;
  const [a, p] = SHEEN[i - 1], [b, q] = SHEEN[i], g = Math.round(p + (q - p) * Math.max(0, Math.min(1, (t - a) / (b - a))));
  return '#' + [g - 5, g, Math.min(255, g + 5)].map(v => v.toString(16).padStart(2, '0')).join('');
}
const FLUID = { liquid: '#cfe6fa', gas: '#fdf0cc', steam: '#e9e6f2' };
const FLUID2 = { liquid: '#7db8ea', gas: '#f0c75e', steam: '#b7aed6' };
function arrow(P, x, y, dx, dy, c = DIM, s = 6) { P.poly([[x, y], [x - dx * s - dy * s * .38, y - dy * s - dx * s * .38], [x - dx * s + dy * s * .38, y - dy * s + dx * s * .38]], { fill: c }); }
function vdim(P, x, y1, y2, label, side) {
  P.line(x, y1, x, y2, { stroke: DIM, w: .9 }); arrow(P, x, y1, 0, -1); arrow(P, x, y2, 0, 1);
  P.text(x + (side || -5), (y1 + y2) / 2, label, { size: 12, a: 'middle', rot: -90, color: DIM, b: 1 });
}
function hatch(P, x1, y1, x2, y2, c, gap = 6) {
  const h = y2 - y1;
  for (let s = x1 - h + gap / 2; s < x2; s += gap) { // 45 degree lines clipped to the rectangle
    const a = Math.max(s, x1), b = Math.min(s + h, x2); if (b > a) P.line(a, y2 - (a - s), b, y2 - (b - s), { stroke: c, w: .6 });
  }
}
/* m: {D,wall,d,beta,E,e (m), taps, phase, lab:{D,d,E,e,dp,p,t,flow,wall}, ok} ; view 460 x 330 */
function arcandraDrawSection(P, m) {
  const mm = m.D * 1000, H = Math.max(66, Math.min(166, 66 + 100 * Math.log(mm / 40) / Math.log(25))), k = H / m.D;
  const cy = m.ro ? 170 : m.phase === 'gas' ? 190 : 140, px = m.ro === 'thick' ? 200 : 218, L = 46, Rr = 404, r = H / 2, w = Math.max(5, Math.min(24, m.wall * k));
  const E = Math.max(9, Math.min(m.ro === 'thick' ? 60 : 20, m.E * k)), ed = m.ro === 'thick' ? E : Math.max(2.5, E * Math.min(1, m.e / m.E)), rb = r * Math.min(.98, m.beta);
  const top = cy - r, bot = cy + r, fc = FLUID[m.phase], f2 = FLUID2[m.phase];
  const s1 = Math.max(13, Math.min(30, .0254 * k)), ft = m.ro ? 28 : m.taps === 'flange' ? s1 + 13 : 24, fh = w + 24;
  // fluid
  P.poly([[L, top], [Rr, top], [Rr, bot], [L, bot]], { fill: fc });
  // jet with vena contracta
  if (m.d) {
    const v = rb * .8, up = [[L, cy - r * .96]], dn = [[L, cy + r * .96]];
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = px - 70 + 70 * t, y = r * .96 - (r * .96 - rb * .98) * t ** 3; up.push([x, cy - y]); dn.push([x, cy + y]); }
    const x3 = px + E + Math.max(18, r * .8); up.push([x3, cy - v]); dn.push([x3, cy + v]);
    for (let i = 1; i <= 10; i++) { const t = i / 10, x = x3 + (Rr - x3) * t, y = v + (r * .96 - v) * t * t * (3 - 2 * t); up.push([x, cy - y]); dn.push([x, cy + y]); }
    P.poly([...up, ...dn.reverse()], { fill: f2 });
  }
  // pipe walls and flanges
  for (const s of [-1, 1]) {
    const a = s < 0 ? top - w : bot, b = s < 0 ? top : bot + w;
    P.poly([[L, a], [Rr, a], [Rr, b], [L, b]], { fill: STEEL, stroke: INK, w: 1 });
    hatch(P, L, a, px - ft, b, '#7d8794'); hatch(P, px + E + ft, a, Rr, b, '#7d8794');
    const c = s < 0 ? top - fh : bot, d = s < 0 ? top : bot + fh;
    for (const [x1, x2] of [[px - ft - 2, px - 2], [px + E + 2, px + E + ft + 2]]) { P.poly([[x1, c], [x2, c], [x2, d], [x1, d]], { fill: '#b4bcc6', stroke: INK, w: 1.2 }); hatch(P, x1, c, x2, d, '#717c8a', 7); }
    // plate half: square edge upstream, 45 degree bevel downstream
    const o = s < 0 ? c - 5 : d + 5, q = cy + s * rb, bev = Math.min(E - ed, Math.max(0, r - rb));
    const pts = [[px, o], [px + E, o], [px + E, q + s * bev], [px + ed, q], [px, q]];
    P.poly(pts, { fill: PLATE, stroke: INK, w: 1.4 });
    if (m.hole && (s > 0) === m.hole.drain) { const h = Math.max(3.5, m.hole.dk * k), y1 = s < 0 ? top : bot - h; P.poly([[px - .6, y1], [px + E + .6, y1], [px + E + .6, y1 + h], [px - .6, y1 + h]], { fill: '#ffffff' }); P.line(px, y1, px + E, y1, { stroke: INK, w: .9 }); P.line(px, y1 + h, px + E, y1 + h, { stroke: INK, w: .9 }); }
  }
  P.line(L - 8, cy, Rr + 8, cy, { stroke: '#5b6472', w: .7, dash: [10, 3, 2, 3] });
  // taps
  let xu, xd; if (!m.ro) {
  if (m.taps === 'flange') { xu = px - s1; xd = px + E + s1; }
  else if (m.taps === 'corner') { xu = px - 4; xd = px + E + 4; }
  else { xu = Math.max(L + 26, px - H); xd = Math.min(Rr - 30, px + H / 2); }
  // gas taps leave the top, liquid taps the lower side; steam taps sit on the centreline in the far pipe wall
  const up = m.phase === 'gas', side = m.phase === 'steam', ty = up ? 48 : 282, gx = px + E / 2, fy = up ? ty - 14 : ty + 14;
  for (const [x, l] of [[xu, 'HP'], [xd, 'LP']]) {
    if (side) { P.line(x, cy + 4, x, ty, { stroke: INK, w: 1.3, dash: [4, 3] }); P.circle(x, cy, 4, { fill: '#ffffff', stroke: INK, w: 1.4 }); }
    else { const a = up ? ty : bot, b = up ? top : ty; P.poly([[x - 2.5, a], [x + 2.5, a], [x + 2.5, b], [x - 2.5, b]], { fill: f2, stroke: INK, w: .9 }); }
    const sx = l === 'HP' ? -1 : 1;
    P.text(x + sx * 7, up ? (m.taps === 'd' ? 72 : 78) : ty - 5, l, { size: 11, a: sx < 0 ? 'end' : 'start', b: 1 });
  }
  P.line(xu, ty, xd, ty, { stroke: INK, w: 1.4 });
  P.circle(gx, fy, 13, { fill: '#ffffff', stroke: INK, w: 1.3 }); P.text(gx, fy + 4, 'FT', { size: 11, a: 'middle', b: 1 });
  P.text(gx + 20, fy + (up ? -4 : 4), 'ΔP ' + m.lab.dp, { size: 12, b: 1 });
  P.text(gx + 20, fy + (up ? 9 : 17), { flange: 'Flange taps', corner: 'Corner taps', d: 'D and D/2 taps' }[m.taps], { size: 11, color: '#444' });
  }
  if (m.ro) { P.text(px + E / 2, 18, 'P₁ – P₂ = ' + m.lab.dp, { size: 12, b: 1, a: 'middle' }); P.text(px + E / 2, 33, m.ro === 'thick' ? 'Thick, square-edged plate' : 'Thin, sharp-edged plate', { size: 11, a: 'middle', color: '#444' }); P.text(452, 18, m.lab.p2, { size: 11.5, a: 'end' }); }
  P.text(8, 18, m.lab.p, { size: 11.5 }); P.text(8, 33, m.lab.t, { size: 11.5 });
  // flow
  const side = !m.ro && m.phase === 'steam', ay = side ? cy - r * .5 - 5 : cy - 9;
  P.line(L + 12, ay, L + 56, ay, { stroke: INK, w: 2 }); arrow(P, L + 64, ay, 1, 0, INK, 11);
  P.text(L + 12, side ? ay + 16 : cy + 15, m.lab.flow, { size: 11.5, b: 1 });
  // dimensions
  P.line(24, top, L, top, { stroke: DIM, w: .6 }); P.line(24, bot, L, bot, { stroke: DIM, w: .6 });
  vdim(P, 30, top, bot, 'D ' + m.lab.D);
  if (m.d) {
    P.line(px + ed, cy - rb, 436, cy - rb, { stroke: DIM, w: .6, dash: [4, 3] }); P.line(px + ed, cy + rb, 436, cy + rb, { stroke: DIM, w: .6, dash: [4, 3] });
    if (rb > 9) { P.line(430, cy - rb, 430, cy + rb, { stroke: DIM, w: .9 }); arrow(P, 430, cy - rb, 0, -1); arrow(P, 430, cy + rb, 0, 1); }
    else { P.line(430, cy - rb - 16, 430, cy - rb, { stroke: DIM }); arrow(P, 430, cy - rb, 0, 1); P.line(430, cy + rb, 430, cy + rb + 16, { stroke: DIM }); arrow(P, 430, cy + rb, 0, -1); }
    P.text(450, cy, 'd ' + m.lab.d, { size: 12, a: 'middle', rot: -90, color: DIM, b: 1 });
  }
  const up = m.ro || m.phase === 'gas', yb = up ? bot + fh + 5 : top - fh - 5, q = up ? 1 : -1, yl = yb + q * 10; // plate dimensions go opposite the transmitter
  P.line(px, yb + q * 3, px, yb + q * 14, { stroke: DIM, w: .7 }); P.line(px + E, yb + q * 3, px + E, yb + q * 14, { stroke: DIM, w: .7 });
  P.line(px - 16, yl, px, yl, { stroke: DIM, w: .9 }); arrow(P, px, yl, 1, 0); P.line(px + E, yl, px + E + 16, yl, { stroke: DIM, w: .9 }); arrow(P, px + E, yl, -1, 0);
  P.text(px + E + 20, yl + 4, m.ro === 'thick' ? `Plate thickness ${m.lab.E}` : `Plate E ${m.lab.E},  edge e ${m.lab.e}`, { size: 11.5, color: DIM });
  P.text(8, up ? yb + 15 : 322, 'Pipe wall ' + m.lab.wall, { size: 11.5, color: DIM });
}
/* front view from upstream with the stamped tab handle and its enlarged callout, 300 x 330 */
function arcandraDrawFront(P, m) {
  const cx = 108, cy = 205, mm = m.D * 1000, R = Math.max(62, Math.min(90, 62 + 30 * Math.log(mm / 40) / Math.log(25))), rp = R * .74, rb = rp * Math.min(.98, m.beta), hb = cy - R * .9;
  // brushed stainless steel: narrow vertical bands, shared by the disc and the handle so that they join without a seam
  const nk = cy - Math.sqrt(R * R - 25 * 25);
  P.circle(cx, cy, R, { fill: '#b9c0c7', stroke: INK, w: 1.3 });
  for (let x = -R + 1; x < R - 1; x += 2) {
    const a = x, b = Math.min(R - 1, x + 2.3), ya = Math.sqrt(R * R - a * a) - .6, yb = Math.sqrt(R * R - b * b) - .6, f = { fill: steel((x + 1) / R) };
    P.poly([[cx + a, cy - ya], [cx + b, cy - yb], [cx + b, cy + yb], [cx + a, cy + ya]], f);
    if (a >= -25.5 && b <= 26) P.poly([[cx + Math.max(-25, a), 14], [cx + Math.min(25, b), 14], [cx + Math.min(25, b), cy - Math.min(ya, yb) + 2], [cx + Math.max(-25, a), cy - Math.min(ya, yb) + 2]], f);
  }
  for (const q of [-25, 25]) P.line(cx + q, 14, cx + q, nk, { stroke: INK, w: 1.2 }); P.line(cx - 25, 14, cx + 25, 14, { stroke: INK, w: 1.2 });
  P.circle(cx, cy, rp, { stroke: INK, w: .8, dash: [5, 3] });
  if (m.d) {
    P.circle(cx, cy, rb, { fill: '#ffffff', stroke: INK, w: 1.4 });
    const g = Math.SQRT1_2;
    P.line(cx - rb * g, cy + rb * g, cx + rb * g, cy - rb * g, { stroke: DIM, w: .9 }); arrow(P, cx + rb * g, cy - rb * g, g, -g); arrow(P, cx - rb * g, cy + rb * g, -g, g);
  }
  // stamp: small on the handle, enlarged beside it
  const fit = (t, w, z) => Math.min(z, w / (Math.max(4, t.length) * .68)), y0 = 20, y1 = 62;
  m.stamp.forEach((t, i) => P.text(cx, y0 + 8 + i * 7.6, t, { size: fit(t, 42, 5.4), a: 'middle', b: 1 }));
  P.poly([[cx - 23, y0], [cx + 23, y0], [cx + 23, y1], [cx - 23, y1]], { stroke: DIM, w: .8 });
  P.line(cx + 23, y0, 150, 6, { stroke: DIM, w: .8 }); P.line(cx + 23, y1, 150, 106, { stroke: DIM, w: .8 });
  P.poly([[150, 6], [297, 6], [297, 106], [150, 106]], { fill: '#ffffff', stroke: DIM, w: 1.2 });
  P.text(223.5, 19, 'Stamped on upstream side', { size: 9, a: 'middle', color: '#444' });
  m.stamp.forEach((t, i) => P.text(223.5, 36 + i * 16, t, { size: fit(t, 138, 13), a: 'middle', b: 1 }));
  if (m.hole) {
    const q = Math.max(2.6, m.hole.dk / m.D * rp), dn = m.hole.drain, hy = cy + (dn ? 1 : -1) * (rp - q), ly = dn ? cy + R - 6 : 124;
    P.circle(cx, hy, q, { fill: '#ffffff', stroke: INK, w: 1.2 }); P.line(cx + q, hy, 206, ly - 4, { stroke: DIM, w: .8 });
    P.text(209, ly, dn ? 'Drain hole' : 'Vent hole', { size: 11, b: 1, color: DIM }); P.text(209, ly + 13, m.lab.hole, { size: 11, color: DIM });
  }
  P.line(cx - R - 6, cy, cx + R + 6, cy, { stroke: '#5b6472', w: .6, dash: [10, 3, 2, 3] }); P.line(cx, cy - rp - 4, cx, cy + R + 6, { stroke: '#5b6472', w: .6, dash: [10, 3, 2, 3] });
  P.text(cx, 322, m.d ? `β = ${m.beta.toFixed(4)}` : 'β = —', { size: 14, a: 'middle', b: 1, color: m.ok ? DIM : '#b3261e' });
}

/* static pressure along the pipe, W x H. c: {p1, pmin, p2, plate, drop, loss: numbers and labels in the user's unit, pv} */
function arcandraDrawCurve(P, c, W, H) {
  const l = 58, r = W - 12, t = 40, b = H - 48, X = q => l + (q + 2) / 10 * (r - l); // -2 D to 8 D
  P.poly([[l, t], [r, t], [r, b], [l, b]], { fill: '#ffffff', stroke: '#8d96a3', w: .8 });
  const xs = [-2, 0, .5, 6, 8].map(X); P.poly([[xs[1], t], [xs[3], t], [xs[3], b], [xs[1], b]], { fill: '#f3f6fb' });
  P.text(16, (t + b) / 2, 'Static pressure, ' + (c ? c.unit : ''), { size: 11, a: 'middle', rot: -90, color: '#444' });
  for (const q of [-2, 0, 2, 4, 6, 8]) { P.line(X(q), b, X(q), b + 4, { stroke: INK, w: .8 }); P.text(X(q), b + 16, q ? `${q < 0 ? '–' : ''}${Math.abs(q)}D` : '0', { size: 11, a: 'middle' }); }
  P.text((l + r) / 2, b + 33, 'Distance from the plate, in pipe diameters', { size: 11, a: 'middle', color: '#444' });
  const nar = W < 500; for (const [q, a, s] of [[(xs[0] + xs[1]) / 2, 'Before', 'the plate'], [(xs[1] + xs[3]) / 2, 'Pressure', 'recovery'], [(xs[3] + xs[4]) / 2, 'After', 'recovery']]) if (nar) { P.text(q, 19, a, { size: 11, a: 'middle', b: 1 }); P.text(q, 32, s, { size: 11, a: 'middle', b: 1 }); } else P.text(q, 30, a + ' ' + s, { size: 11.5, a: 'middle', b: 1 });
  if (!c) return;
  const span = c.p1 - c.pmin, lo = c.pmin - span * .2, hi = c.p1 + span * .16, Y = p => b - (p - lo) / (hi - lo) * (b - t);
  for (const p of c.ticks.filter(p => p >= lo && p <= hi)) { P.line(l - 4, Y(p), l, Y(p), { stroke: INK, w: .8 }); P.line(l, Y(p), r, Y(p), { stroke: '#dde1e7', w: .6 }); P.text(l - 6, Y(p) + 4, c.tf(p), { size: 10.5, a: 'end' }); }
  P.line(xs[1], t, xs[1], b, { stroke: '#7d8794', w: 3 });
  if (c.pv > lo && c.pv < hi) { P.line(l, Y(c.pv), r, Y(c.pv), { stroke: '#b3261e', w: 1, dash: [6, 3] }); P.text(r - 4, Y(c.pv) - 4, 'Vapour pressure', { size: 10.5, a: 'end', color: '#b3261e' }); }
  // straight before the plate, sharp fall through the bore, slow recovery to about 6 D
  const pt = [[-2, c.p1], [-.04, c.p1], [0, c.p1 - span * .5], [.06, c.p1 - span * .86], [.18, c.p1 - span * .965], [.32, c.p1 - span * .995], [.5, c.pmin]];
  for (let i = 1; i <= 24; i++) { const u = i / 24, s = u ** .75; pt.push([.5 + 5.5 * u, c.pmin + (c.p2 - c.pmin) * s * s * (3 - 2 * s)]); } pt.push([8, c.p2]);
  for (let i = 1; i < pt.length; i++) P.line(X(pt[i - 1][0]), Y(pt[i - 1][1]), X(pt[i][0]), Y(pt[i][1]), { stroke: DIM, w: 2.4 });
  const y1 = Y(c.p1), ym = Y(c.pmin), y2 = Y(c.p2), rec = Math.abs(ym - y2) > 16, xl = X(7.1);
  for (const [x, y] of [[X(-1), y1], [X(.5), ym], [xl, y2]]) P.circle(x, y, 3.4, { fill: '#ffffff', stroke: DIM, w: 1.6 });
  P.text(X(-1), y1 - 8, 'P₁ ' + c.fmt(c.p1), { size: 11.5, a: 'middle', b: 1 });
  P.text(X(.5) + 6, ym + 17, c.p2 - c.pmin > span * 1e-6 ? `Lowest ${c.fmt(c.pmin)}` : nar ? 'No recovery' : 'Lowest pressure is P₂, no recovery', { size: 11.5, b: 1 });
  if (rec || !nar) P.text(X(8) - 4, y2 + (rec ? 17 : -9), 'P₂ ' + c.fmt(c.p2), { size: 11.5, a: 'end', b: 1 });
  // the permanent drop, and the drop to the lowest point
  P.line(xs[1], y1, r, y1, { stroke: '#5b6472', w: .7, dash: [4, 3] });
  const bar = (x, y, tx, a) => { P.line(x, y1, x, y, { stroke: '#8a5300', w: 1 }); arrow(P, x, y1, 0, -1, '#8a5300', 5); arrow(P, x, y, 0, 1, '#8a5300', 5); tx.forEach((q, i) => P.text(x + (a === 'end' ? -5 : 5), (y1 + y) / 2 + 4 + (i - (tx.length - 1) / 2) * 13, q, { size: 11, a, color: '#8a5300', b: 1 })); };
  if (y2 - y1 > 14) bar(xl, y2, nar ? ['Lost', c.loss] : ['Permanent loss', c.loss], 'end');
  if (rec) bar(X(.95), Y(c.pmin) - 0, [c.dropName, c.drop]);
}
