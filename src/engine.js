/* Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only */
/* ===== Calculation engine. SI base units throughout: Pa (absolute), K, m, kg/m3, Pa.s, kg/s ===== */
const arcandraEngine = (() => {
  const R = 8314.462618, T0 = 273.15, TREF = 293.15, INCH = 0.0254;
  const IF97 = /*IF97*/null;

  // Discharge coefficient, ISO 5167-2 Reader-Harris/Gallagher (1998)
  function cISO(beta, Re, D, taps) {
    const mm = D * 1000, b4 = beta ** 4;
    const L1 = taps === 'corner' ? 0 : taps === 'd' ? 1 : 25.4 / mm;
    const L2 = taps === 'corner' ? 0 : taps === 'd' ? 0.47 : 25.4 / mm;
    const M2 = 2 * L2 / (1 - beta), A = (19000 * beta / Re) ** 0.8;
    let c = 0.5961 + 0.0261 * beta ** 2 - 0.216 * beta ** 8
      + 0.000521 * (1e6 * beta / Re) ** 0.7
      + (0.0188 + 0.0063 * A) * beta ** 3.5 * (1e6 / Re) ** 0.3
      + (0.043 + 0.080 * Math.exp(-10 * L1) - 0.123 * Math.exp(-7 * L1)) * (1 - 0.11 * A) * b4 / (1 - b4)
      - 0.031 * (M2 - 0.8 * M2 ** 1.1) * beta ** 1.3;
    if (mm < 71.12) c += 0.011 * (0.75 - beta) * (2.8 - mm / 25.4);
    return c;
  }
  // Discharge coefficient, AGA 3 / API MPMS 14.3.1 flange taps
  function cAGA(beta, Re, D) {
    const Din = D / INCH, L = 1 / Din, b4 = beta ** 4, B = b4 / (1 - b4);
    const M1 = Math.max(2.8 - Din, 0), M2 = 2 * L / (1 - beta);
    const A = (19000 * beta / Re) ** 0.8, C = (1e6 / Re) ** 0.35;
    const up = (0.0433 + 0.0712 * Math.exp(-8.5 * L) - 0.1145 * Math.exp(-6 * L)) * (1 - 0.23 * A) * B;
    const dn = -0.0116 * (M2 - 0.52 * M2 ** 1.3) * beta ** 1.1 * (1 - 0.14 * A);
    const ci = 0.5961 + 0.0291 * beta ** 2 - 0.2290 * beta ** 8 + 0.003 * (1 - beta) * M1 + up + dn;
    return ci + 0.000511 * (1e6 * beta / Re) ** 0.7 + (0.0210 + 0.0049 * A) * b4 * C;
  }
  const coef = (c, beta, Re) => c.std === 'aga' ? cAGA(beta, Re, c.D) : cISO(beta, Re, c.D, c.taps);

  function eps(c, beta, dp) {
    if (c.phase === 'liquid') return 1;
    const x = dp / c.p1, k = c.k, b4 = beta ** 4;
    if (c.std === 'aga') {
      if (c.yeq === 'buck') return 1 - (0.41 + 0.35 * b4) * x / k;
      return 1 - (0.3625 + 0.1027 * b4 + 1.1320 * b4 * b4) * (1 - (1 - x) ** (1 / k));
    }
    return 1 - (0.351 + 0.256 * b4 + 0.93 * b4 * b4) * (1 - (1 - x) ** (1 / k));
  }

  // Mass flow for a given bore (flowing) and dp. Iterates on Reynolds number.
  function massFlow(c, beta, dp) {
    const d = beta * c.D, e = eps(c, beta, dp), E = 1 / Math.sqrt(1 - beta ** 4);
    const K = E * e * Math.PI / 4 * d * d * Math.sqrt(2 * dp * c.rho);
    let C = 0.6, Re = 0;
    for (let i = 0; i < 60; i++) {
      Re = 4 * C * K / (Math.PI * c.D * c.mu);
      const n = coef(c, beta, Re), done = Math.abs(n - C) < 1e-13;
      C = n; if (done) break;
    }
    const qm = C * K;
    return { qm, C, eps: e, E, Re: 4 * qm / (Math.PI * c.D * c.mu), dp };
  }

  function bisect(f, lo, hi) {
    for (let i = 0; i < 200; i++) {
      const m = (lo + hi) / 2;
      if (m === lo || m === hi) break;
      if (f(m) < 0) lo = m; else hi = m;
    }
    return (lo + hi) / 2;
  }
  const BMIN = 0.02, BMAX = 0.85;
  function solveBeta(c, qm, dp) {
    if (dp >= c.p1) throw Error('The differential pressure is not lower than the upstream absolute pressure.');
    const f = b => massFlow(c, b, dp).qm - qm;
    if (f(BMAX) < 0) throw Error('The flow is too high for this pipe and differential pressure: beta would be above 0.85. Use a larger pipe or a higher differential pressure.');
    if (f(BMIN) > 0) throw Error('The flow is too low for this pipe and differential pressure: beta would be below 0.02. Use a smaller pipe or a lower differential pressure.');
    return bisect(f, BMIN, BMAX);
  }
  function solveDp(c, beta, qm) {
    const f = x => massFlow(c, beta, x).qm - qm;
    const hi = c.phase === 'liquid' ? c.p1 * 0.999999 : c.p1 * 0.5;
    if (f(hi) < 0) throw Error(c.phase === 'liquid'
      ? 'This flow needs a differential pressure above the upstream absolute pressure. Use a larger bore.'
      : 'This flow needs a differential pressure above half of the upstream absolute pressure, far outside the expansion factor limits. Use a larger bore.');
    return bisect(f, hi * 1e-12, hi);
  }
  function finish(c, beta, r) {
    const b4 = beta ** 4, s = Math.sqrt(1 - b4 * (1 - r.C ** 2)), t = r.C * beta ** 2;
    r.loss = (s - t) / (s + t) * r.dp;
    r.v = r.qm / (c.rho * Math.PI / 4 * c.D ** 2);
    r.vd = r.qm / (c.rho * Math.PI / 4 * (beta * c.D) ** 2);
    return r;
  }

  // Drain or vent hole, ISO/TR 15377:2018, 5.1.2, formulas (1) to (9). Returns the equivalent bore d.
  // dm = machined bore, dk = hole, E = plate thickness, th = angle between taps and hole in degrees
  const REFIX = 4e6; // fixed reference Reynolds number: the actual one would make d vary with flow
  function equiv(dm, dk, D, E, th, taps) {
    if (!(dk < 0.25 * dm)) throw Error('The drain or vent hole is too large for this bore. It must not exceed 0.1 of the bore.');
    const bm = dm / D, b46 = bm ** 4.6, L2 = taps === 'corner' ? 0 : taps === 'd' ? 0.47 : 0.0254 / D;
    const a = 0.66 * b46 * Math.exp(-0.15 * L2 * dm / (bm * dk)), n = -0.45 + 7.3 * b46 + 0.117 * dm / dk, ts = 92 - 62 * b46;
    const r = E / dk, C2 = r <= 0.5 ? 1.08 : r < 0.9 ? 0.7675 + 0.625 * r : 1.33, x = 1 + C2 * (dk / dm) ** 2, b2 = bm * Math.sqrt(x);
    const ang = 1 + a * (1 - th / 180) ** n - a * (1 - ts / 180) ** n;
    let d = dm;
    for (let q = 0; q < 50; q++) {
      const C1 = cISO(d / D, REFIX, D, taps) / cISO(b2, REFIX, D, taps);
      const m = dm / ((1 - b2 ** 4) * C1 ** 2 * ang / x ** 2 + bm ** 4) ** 0.25, done = Math.abs(m - d) < 1e-13; d = m; if (done) break;
    }
    return d;
  }
  const machined = (d, dk, D, E, th, taps) => bisect(m => equiv(m, dk, D, E, th, taps) - d, Math.max(0.5 * d, dk * 4.001), d);
  const suggestHole = d => Math.min(0.012, Math.max(0.0005, Math.floor(0.1 * d / 0.0005 + 1e-9) * 0.0005)); // 0.1 d, down to the next 0.5 mm

  /* i: {std,mode,phase,taps,yeq,D20,d20,alphaD,alphad,T,p1,rho,mu,k,dp,flows:{max,norm,min},hole: null | 'auto' | diameter at 20 C, E, th} */
  function solve(i) {
    const fD = 1 + i.alphaD * (i.T - TREF), fd = 1 + i.alphad * (i.T - TREF);
    const c = { ...i, D: i.D20 * fD };
    let beta, max, dk = i.hole || 0, dm; const hx = [i.D20, i.E, i.th, i.std === 'aga' ? 'flange' : i.taps];
    if (i.mode === 'size') {
      beta = solveBeta(c, i.flows.max, i.dp); max = massFlow(c, beta, i.dp);
      const d = beta * c.D / fd; if (dk === 'auto') { dk = suggestHole(d); if (dk > 0.1 * machined(d, dk, ...hx) && dk > 0.0005) dk -= 0.0005; }
      dm = dk ? machined(d, dk, ...hx) : d;
    } else {
      dm = i.d20; if (dk === 'auto') dk = suggestHole(dm);
      beta = (dk ? equiv(dm, dk, ...hx) : dm) * fd / c.D;
      if (!(beta < 0.98)) throw Error('The bore must be smaller than the pipe inside diameter.');
      if (i.mode === 'flow') {
        if (i.dp >= c.p1) throw Error('The differential pressure is not lower than the upstream absolute pressure.');
        max = massFlow(c, beta, i.dp);
      } else max = massFlow(c, beta, solveDp(c, beta, i.flows.max));
    }
    const out = { beta, d: dm * fd, D: c.D, d20: dm, deq20: beta * c.D / fd, D20: i.D20, max: finish(c, beta, max), E: max.E };
    if (dk) { // position: outside the circle D - 0.2 d and inside the pipe; extra uncertainty 2 dk/dm percent, formula (10)
      out.hole = { dk, rmin: i.D20 / 2 - 0.1 * dm + dk / 2, rmax: i.D20 / 2 - dk / 2, u: 2 * dk / dm, th: i.th };
    }
    for (const n of ['norm', 'min']) if (i.flows[n] > 0) {
      try { out[n] = finish(c, beta, massFlow(c, beta, solveDp(c, beta, i.flows[n]))); } catch (e) { out[n] = { error: e.message }; }
    }
    // ISO 5167-2 uncertainty of C and of the expansibility factor, percent
    if (i.std === 'iso') {
      const mm = c.D * 1000;
      let u = beta < 0.2 ? 0.7 - beta : beta <= 0.6 ? 0.5 : 1.667 * beta - 0.5;
      if (mm < 71.12) u += 0.9 * (0.75 - beta) * (2.8 - mm / 25.4);
      if (beta > 0.5 && max.Re < 10000) u += 0.5;
      out.uC = u; out.uE = i.phase === 'liquid' ? 0 : 3.5 * max.dp / (i.k * i.p1);
    }
    return out;
  }

  // ---- Restriction orifice. dP is the permanent drop P1 - P2, not a tap differential.
  // Thin plate: C and loss ratio from ISO 5167-2 (flange taps), expansion factor from ASME down to p2/p1 = 0.63 and Cunningham (1951) below it.
  // Thick plate: liquid from Idelchik's thick-edged orifice, gas from the isentropic nozzle equation with Ward-Smith's Cd = 0.83932.
  const FF = (pv, pc) => 0.96 - (pc > 0 ? 0.28 * Math.sqrt(Math.min(1, pv / pc)) : 0); // IEC 60534-2-1; without Pc the 0.96 limit
  const CDT = 0.83932, rcrit = k => (2 / (k + 1)) ** (k / (k - 1));
  const Ycun = (x, k, b4) => x <= 0.37 ? 1 - (0.41 + 0.35 * b4) * x / k : 1 - (0.41 + 0.35 * b4) * 0.37 / k - (0.49 + 0.45 * b4) * (x - 0.37) / k;
  const lossRatio = (C, beta) => { const b4 = beta ** 4, s = Math.sqrt(1 - b4 * (1 - C * C)), t = C * beta ** 2; return (s - t) / (s + t); };
  function roFlow(c, beta, dP) {
    const b2 = beta ** 2, b4 = b2 * b2, d = beta * c.D, A = Math.PI / 4 * d * d, liq = c.phase === 'liquid', lim = liq ? (c.pv > 0 ? Math.max(0, c.p1 - FF(c.pv, c.pc) * c.pv) : c.p1) : 0;
    const o = { dp: dP, loss: dP, p2: c.p1 - dP, limited: false, sonic: false }, re = q => 4 * q / (Math.PI * c.D * c.mu);
    if (c.plate === 'thin') {
      const E = 1 / Math.sqrt(1 - b4); let xm = 0; o.E = E;
      if (!liq) { const b = (0.49 + 0.45 * b4) / c.k, a = Ycun(0.37, c.k, b4) + 0.37 * b; xm = Math.min(1, a / (3 * b)) * c.p1; } // drop at which the flow stops rising
      let C = 0.6, q = 0, x = 0, Y = 1;
      for (let i = 0; i < 80; i++) {
        x = dP / lossRatio(C, beta); const top = liq ? lim : xm; o.limited = x > top; if (o.limited) x = top;
        Y = liq ? 1 : Ycun(x / c.p1, c.k, b4); q = C * E * Y * A * Math.sqrt(2 * c.rho * x);
        const n = cISO(beta, Math.max(re(q), 100), c.D, 'flange'), done = Math.abs(n - C) < 1e-13; C = n; if (done) break;
      }
      Object.assign(o, { qm: q, C, eps: Y, tap: x, pmin: Math.min(o.p2, c.p1 - x) }); if (!liq) o.sonic = 1 - x / c.p1 <= rcrit(c.k);
    } else {
      const f = b2, l = c.lbar ?? c.E / d, g = 1 - f, ph = 0.25 + 0.535 * l ** 8 / (0.05 + l ** 7), tau = l >= 2.4 ? 0 : (2.4 - l) * 10 ** -ph;
      const inl = 0.5 * g ** 0.75, K = inl + tau * g ** 1.375 + g * g + 0.02 * l, Cc = 1 / (1 + Math.sqrt(inl)), LR = Math.min(1, K / (1 / (Cc * Cc) - b4)); // K on the bore velocity
      o.E = 1; o.l = l;
      if (liq) {
        let x = dP / LR; o.limited = x > lim; if (o.limited) x = lim;
        o.C = 1 / Math.sqrt(K); o.eps = 1; o.qm = o.C * A * Math.sqrt(2 * c.rho * x * LR); o.pmin = Math.min(o.p2, c.p1 - x);
      } else {
        const k = c.k, rc = rcrit(k), r = Math.max(o.p2 / c.p1, rc), x = c.p1 * (1 - r); o.sonic = o.limited = o.p2 / c.p1 <= rc;
        const mf = Math.sqrt(2 * c.p1 * c.rho * k / (k - 1) * (r ** (2 / k) - r ** ((k + 1) / k)));
        o.C = CDT; o.eps = x > 0 ? mf / Math.sqrt(2 * c.rho * x) : 1; o.qm = CDT * A * mf;
        o.pmin = o.sonic ? o.p2 : Math.min(o.p2, Math.max(rc * c.p1, c.p1 - dP / LR));
      }
      o.tap = c.p1 - o.pmin;
    }
    o.Re = re(o.qm); o.v = o.qm / (c.rho * Math.PI / 4 * c.D ** 2); o.vd = o.qm / (c.rho * A);
    o.v2 = liq ? o.v : o.v * c.p1 / o.p2; o.mach = liq ? 0 : o.v2 / Math.sqrt(c.k * c.p1 / c.rho); // downstream, taken at the upstream temperature
    return o;
  }
  /* i: {mode, phase, plate: thin|thick, D20, d20, alphaD, alphad, T, p1, p2, rho, mu, k, pv, pc, flows, E: thickness or null for 1.5 d} */
  function solveRO(i) {
    const fD = 1 + i.alphaD * (i.T - TREF), fd = 1 + i.alphad * (i.T - TREF), c = { ...i, D: i.D20 * fD }, thick = i.plate === 'thick';
    const round = d => Math.ceil(1.5 * d * 1000 - 1e-6) / 1000, LO = 0.003, HI = thick ? 0.9 : 0.85;
    const toP = (b, q) => { const hi = c.p1 * 0.9999, top = roFlow(c, b, hi).qm, w = q > top && q < top * 1.0001 ? top * (1 - 1e-9) : q, f = x => roFlow(c, b, x).qm - w; /* at choked flow: the highest P2 that still gives it */ if (f(hi) < 0) throw Error('This flow is above the most that this bore can pass from the upstream pressure. Use a larger bore.'); return bisect(f, hi * 1e-12, hi); };
    let beta, max;
    if (i.mode !== 'dp') { if (!(i.p2 > 0 && i.p2 < i.p1)) throw Error('The downstream pressure must be lower than the upstream pressure.'); }
    if (i.mode === 'size') {
      const sz = () => { const f = b => roFlow(c, b, i.p1 - i.p2).qm - i.flows.max;
        if (f(HI) < 0) throw Error('The flow is too high for this pipe and pressure drop. Use a larger pipe or a lower downstream pressure.');
        if (f(LO) > 0) throw Error('The flow is too low for this pipe and pressure drop. Use a smaller pipe.'); return bisect(f, LO, HI); };
      if (thick && !i.E) { c.lbar = 1.5; beta = sz(); delete c.lbar; c.E = round(beta * c.D / fd); }
      beta = sz(); max = roFlow(c, beta, i.p1 - i.p2);
    } else {
      beta = i.d20 * fd / c.D; if (!(beta < 0.98)) throw Error('The bore must be smaller than the pipe inside diameter.');
      if (thick && !i.E) c.E = round(i.d20);
      max = roFlow(c, beta, i.mode === 'flow' ? i.p1 - i.p2 : toP(beta, i.flows.max));
    }
    const out = { ro: true, beta, d: beta * c.D, D: c.D, d20: beta * c.D / fd, deq20: beta * c.D / fd, D20: i.D20, max, E: max.E, plateE: c.E };
    for (const n of ['norm', 'min']) if (i.flows[n] > 0) try { out[n] = roFlow(c, beta, toP(beta, i.flows[n])); } catch (e) { out[n] = { error: e.message }; }
    return out;
  }

  // ---- Steam: IAPWS-IF97 region 2 + saturation line, IAPWS 2008 viscosity (no critical enhancement)
  const SN = [0, 1167.0521452767, -724213.16703206, -17.073846940092, 12020.82470247, -3232555.0322333, 14.91510861353, -4823.2657361591, 405113.40542057, -0.23855557567849, 650.17534844798];
  function tsat(pPa) {
    const n = SN, b = (pPa / 1e6) ** 0.25;
    const E = b * b + n[3] * b + n[6], F = n[1] * b * b + n[4] * b + n[7], G = n[2] * b * b + n[5] * b + n[8];
    const D = 2 * G / (-F - Math.sqrt(F * F - 4 * E * G));
    return (n[10] + D - Math.sqrt((n[10] + D) ** 2 - 4 * (n[9] + n[10] * D))) / 2;
  }
  function steam(pPa, T, sat) {
    const P = pPa / 1e6;
    if (P < 0.000611213) throw Error('Steam pressure is below the range of the steam tables.');
    const b23 = t => 348.05185628969 - 1.1671859879975 * t + 0.0010192970039326 * t * t;
    if (sat) {
      if (P > 16.5291) throw Error('Saturated steam above 165.29 bar(a) is outside the built-in steam tables. Set the steam properties to manual.');
      T = tsat(pPa);
    } else {
      if (T > 1073.15 || P > 100) throw Error('Steam conditions are outside the built-in steam tables (800 °C, 1000 bar(a)). Set the steam properties to manual.');
      if (P < 22.064 && T < tsat(pPa) - 1e-6) throw Error(`At this pressure steam condenses below ${(tsat(pPa) - T0).toFixed(1)} °C, so this is liquid water. Raise the temperature, choose Saturated, or choose Liquid.`);
      if (T < 623.15 && P >= 16.5291 || T < 863.15 && T >= 623.15 && P > b23(T)) throw Error('These near-critical conditions are outside the built-in steam tables. Set the steam properties to manual.');
    }
    const t = 540 / T, { Jo, no, I, J, n } = IF97;
    let gt = 0, gtt = 0, rp = 0, rpp = 0, rpt = 0, rtt = 0;
    for (let a = 0; a < no.length; a++) gtt += no[a] * Jo[a] * (Jo[a] - 1) * t ** (Jo[a] - 2);
    for (let a = 0; a < n.length; a++) {
      const q = t - 0.5;
      rp += n[a] * I[a] * P ** (I[a] - 1) * q ** J[a];
      rpp += n[a] * I[a] * (I[a] - 1) * P ** (I[a] - 2) * q ** J[a];
      rpt += n[a] * I[a] * J[a] * P ** (I[a] - 1) * q ** (J[a] - 1);
      rtt += n[a] * P ** I[a] * J[a] * (J[a] - 1) * q ** (J[a] - 2);
    }
    const RT = 461.526 * T, v = P * (1 / P + rp) * RT / pPa, rho = 1 / v;
    const w2 = RT * (1 + P * rp) ** 2 / (1 - P * P * rpp + (1 + P * rp - t * P * rpt) ** 2 / (t * t * (gtt + rtt)));
    return { T, rho, k: w2 * rho / pPa, mu: muSteam(rho, T), tsat: P < 22.064 ? tsat(pPa) : null };
  }
  function muSteam(rho, T) {
    const t = T / 647.096, r = rho / 322;
    const H = [1.67752, 2.20462, 0.6366564, -0.241605];
    const m0 = 100 * Math.sqrt(t) / H.reduce((s, h, i) => s + h / t ** i, 0);
    const li = [0, 1, 2, 3, 0, 1, 2, 3, 5, 0, 1, 2, 3, 4, 0, 1, 0, 3, 4, 3, 5], lj = [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 4, 4, 5, 6, 6];
    const h = [0.520094, 0.0850895, -1.08374, -0.289555, 0.222531, 0.999115, 1.88797, 1.26613, 0.120573, -0.281378, -0.906851, -0.772479, -0.489837, -0.25704, 0.161913, 0.257399, -0.0325372, 0.0698452, 0.00872102, -0.00435673, -0.000593264];
    let s = 0; for (let i = 0; i < h.length; i++) s += h[i] * (1 / t - 1) ** li[i] * (r - 1) ** lj[i];
    return m0 * Math.exp(r * s) * 1e-6;
  }
  const gasRho = (pPa, T, MW, Z) => pPa * MW / (Z * R * T);

  return { cISO, cAGA, eps, massFlow, solve, solveRO, roFlow, rcrit, equiv, steam, tsat, gasRho, T0, TREF };
})();
if (typeof module !== 'undefined') module.exports = arcandraEngine;
