/* Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only */
/* ===== Units ===== */
const G = 9.80665, FT3 = 0.028316846592, PSI = 6894.757293168, ATM = 101325;
const arcandraUnits = {
  p: { 'bar(g)': [1e5, 1], 'bar(a)': [1e5, 0], 'kPa(g)': [1e3, 1], 'kPa(a)': [1e3, 0], 'MPa(g)': [1e6, 1], 'MPa(a)': [1e6, 0], 'kg/cm²(g)': [98066.5, 1], 'kg/cm²(a)': [98066.5, 0], psig: [PSI, 1], psia: [PSI, 0] },
  pa: { 'bar(a)': 1e5, 'kPa(a)': 1e3, 'mbar(a)': 100, psia: PSI, atm: ATM },
  dp: { mbar: 100, Pa: 1, kPa: 1e3, bar: 1e5, 'mmH₂O': G, 'inH₂O (60 °F)': 248.84, 'inH₂O (4 °C)': 249.08891, 'kg/cm²': 98066.5, psi: PSI },
  t: { '°C': 1, '°F': 1, K: 1 },
  l: { mm: 1e-3, in: 0.0254, cm: 1e-2 },
  rho: { 'kg/m³': 1, 'lb/ft³': 0.45359237 / FT3, 'g/cm³': 1000 },
  mu: { cP: 1e-3, 'mPa·s': 1e-3, 'Pa·s': 1, 'µPa·s': 1e-6 },
  muL: { cP: 1e-3, 'mPa·s': 1e-3, 'Pa·s': 1, cSt: 'nu' },
  mw: { 'kg/kmol': 1, 'SG (air = 1)': 28.9625 },
  al: { 'mm/mm·°C': 1, 'in/in·°F': 1.8 },
  none: { '': 1 }
};
const LB = 0.45359237;
const arcandraFlowUnits = {
  'kg/h': ['m', 1 / 3600], 't/h': ['m', 1000 / 3600], 'kg/s': ['m', 1], 'lb/h': ['m', LB / 3600],
  'm³/h': ['a', 1 / 3600], 'L/min': ['a', 1 / 6e4], 'L/s': ['a', 1e-3], 'US gpm': ['a', 0.003785411784 / 60], 'bbl/d': ['a', 0.158987294928 / 86400],
  'm³/h actual': ['a', 1 / 3600], 'ft³/min actual': ['a', FT3 / 60],
  'Nm³/h': ['n', 1 / 3600], 'Sm³/h': ['s', 1 / 3600], MMSCFD: ['s', FT3 * 1e6 / 86400], SCFH: ['s', FT3 / 3600], SCFM: ['s', FT3 / 60]
};
const FLOWBY = {
  liquid: ['kg/h', 't/h', 'kg/s', 'lb/h', 'm³/h', 'L/min', 'L/s', 'US gpm', 'bbl/d'],
  gas: ['kg/h', 't/h', 'kg/s', 'lb/h', 'Nm³/h', 'Sm³/h', 'MMSCFD', 'SCFH', 'SCFM', 'm³/h actual', 'ft³/min actual'],
  steam: ['kg/h', 't/h', 'kg/s', 'lb/h', 'm³/h actual', 'ft³/min actual']
};
const flowFac = (u, c) => { const [t, f] = arcandraFlowUnits[u]; return t === 'm' ? f : f * (t === 'a' ? c.rho : t === 's' ? c.rhob : c.rhon); };
function arcandraToBase(g, u, x, c) {
  if (g === 'flow') return x * flowFac(u, c);
  if (g === 'p') return x * arcandraUnits.p[u][0] + (arcandraUnits.p[u][1] ? c.patm : 0);
  if (g === 't') return u === 'K' ? x : u === '°F' ? (x - 32) / 1.8 + 273.15 : x + 273.15;
  const f = arcandraUnits[g][u]; return x * (f === 'nu' ? 1e-6 * c.rho : f);
}
function arcandraFromBase(g, u, x, c) {
  if (g === 'flow') return x / flowFac(u, c);
  if (g === 'p') return (x - (arcandraUnits.p[u][1] ? c.patm : 0)) / arcandraUnits.p[u][0];
  if (g === 't') return u === 'K' ? x : u === '°F' ? (x - 273.15) * 1.8 + 32 : x - 273.15;
  const f = arcandraUnits[g][u]; return x / (f === 'nu' ? 1e-6 * c.rho : f);
}
// "1,5" and "1.5" both read as one and a half; the box is rewritten on leaving so the reading is visible
function num(s) {
  s = String(s ?? '').trim().replace(/[\s_]/g, ''); if (!s) return NaN;
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? parseFloat(s) : NaN;
}
const sig = (x, n = 5) => { if (!isFinite(x)) return '—'; if (x === 0) return '0'; const a = Math.abs(x); return a >= 1e9 || a < 1e-4 ? x.toExponential(n - 1) : String(+x.toPrecision(Math.max(n, a >= 1 ? Math.floor(Math.log10(a)) + 1 : 0))); };
const fix = (x, n) => isFinite(x) ? x.toFixed(n) : '—';

/* ===== Data ===== */
const arcandraVersion = '1.1.0';
const arcandraPipes = /*PIPES*/[];
// [name, expansion per °C, stamp text]
const arcandraMaterials = { ss: ['316 stainless steel', 16.65e-6, 'SS316'], s3: ['316L stainless steel', 16.65e-6, 'SS316L'], s4: ['304 stainless steel', 16.65e-6, 'SS304'], cs: ['Carbon steel', 11.16e-6, 'CS'], mo: ['Monel 400', 14.31e-6, 'MONEL 400'], cu: ['Other (enter coefficient)', null, ''] };
const TAPN = { flange: 'Flange', corner: 'Corner', d: 'D and D/2' };
const tapsOf = v => v.std === 'aga' ? 'flange' : v.taps;
const isRO = v => (v || arcandraState.v).ot === 'ro', isFE = v => v.ot !== 'ro';
const sel = o => Object.entries(o);
/* field: [id, label, unit group, extra] */
const arcandraForm = {
  basis: [
    ['ot', 'Orifice type', 'radio', { o: [['fe', 'Flow (FE)'], ['ro', 'Restriction (RO)']] }],
    ['std', 'Standard', 'radio', { o: [['iso', 'ISO 5167'], ['aga', 'AGA 3']], show: isFE }],
    ['rp', 'RO plate', 'select', { o: [['thin', 'Thin, sharp edge'], ['thick', 'Thick, square edge']], show: isRO }],
    ['mode', 'Calculate', 'radio', { o: [['size', 'Bore'], ['flow', 'Flow'], ['dp', 'Diff. pressure']] }],
    ['phase', 'Fluid phase', 'radio', { o: [['liquid', 'Liquid'], ['gas', 'Gas / vapour'], ['steam', 'Steam']] }],
    ['taps', 'Pressure taps', 'select', { o: [['flange', 'Flange'], ['corner', 'Corner'], ['d', 'D and D/2']], show: isFE }],
    ['yeq', 'Expansion factor', 'select', { o: [['new', 'API 14.3.1 (2012)'], ['buck', 'Buckingham (1990)']], show: s => isFE(s) && s.std === 'aga' && s.phase !== 'liquid' }]
  ],
  process: [
    ['fluid', 'Fluid name', 'text'],
    ['p', 'Upstream pressure', 'p'], ['p2', 'Downstream pressure', 'p', { show: isRO, calc: 'dp' }], ['t', 'Flowing temperature', 't'], ['patm', 'Atmospheric pressure', 'pa'],
    ['dp', 'Differential pressure', 'dp', { calc: 'dp', ro: isRO, rl: 'Pressure drop' }],
    ['qmax', 'Maximum flow', 'flow', { calc: 'flow' }], ['qnorm', 'Normal flow', 'flow', { opt: 1 }], ['qmin', 'Minimum flow', 'flow', { opt: 1 }]
  ],
  pipe: [
    ['nps', 'Pipe size', 'select', { o: [...arcandraPipes.map(p => [String(p[0]), `NPS ${{ 1.5: '1½', 2.5: '2½' }[p[0]] || p[0]}  (DN ${{ 1.5: 40, 2: 50, 2.5: 65, 3: 80 }[p[0]] || p[0] * 25})`]), ['x', 'Custom inside diameter']] }],
    ['sch', 'Schedule', 'select', { o: [], show: s => s.nps !== 'x' }],
    ['npt', 'Nominal size for stamp', 'text', { show: s => s.nps === 'x' }],
    ['fc', 'Flange class', 'select', { o: ['150', '300', '400', '600', '900', '1500', '2500'].map(c => [c, 'Class ' + c]) }],
    ['id', 'Pipe inside diameter', 'l', { ro: s => s.nps !== 'x' }], ['wall', 'Pipe wall', 'l', { ro: s => s.nps !== 'x' }],
    ['pm', 'Pipe material', 'select', { o: sel(arcandraMaterials).map(([k, v]) => [k, v[0]]) }], ['pa', 'Pipe expansion coeff.', 'al', { show: s => s.pm === 'cu' }],
    ['bore', 'Orifice bore at 20 °C', 'l', { calc: 'size' }],
    ['om', 'Plate material', 'select', { o: sel(arcandraMaterials).map(([k, v]) => [k, v[0]]) }], ['oa', 'Plate expansion coeff.', 'al', { show: s => s.om === 'cu' }],
    ['omn', 'Plate material name', 'text', { show: s => s.om === 'cu' }],
    ['tm', 'Plate dimensions', 'select', { o: [['auto', 'Suggested for pipe size'], ['man', 'Enter manually']] }],
    ['te', 'Plate thickness E', 'l', { ro: s => s.tm === 'auto' }], ['ee', 'Edge thickness e', 'l', { show: s => isFE(s) || s.rp === 'thin', ro: s => s.tm === 'auto' }],
    ['hole', 'Drain / vent hole', 'radio', { o: [['none', 'None'], ['drain', 'Drain'], ['vent', 'Vent']], show: isFE }],
    ['hm', 'Hole size', 'select', { o: [['auto', 'Suggested, up to 0.1 d'], ['man', 'Enter manually']], show: s => isFE(s) && s.hole !== 'none' }],
    ['dk', 'Hole diameter', 'l', { show: s => isFE(s) && s.hole !== 'none', ro: s => s.hm === 'auto' }],
    ['ta', 'Angle, taps to hole', 'select', { o: [['auto', 'Usual for this fluid'], ['90', '90°'], ['135', '135°'], ['180', '180°']], show: s => isFE(s) && s.hole !== 'none' }]
  ],
  fluidp: [
    ['rhoL', 'Density at flowing', 'rho', { ph: 'liquid' }], ['muL', 'Viscosity', 'muL', { ph: 'liquid' }], ['pv', 'Vapour pressure', 'pa', { ph: 'liquid', opt: 1 }], ['pc', 'Critical pressure', 'pa', { ph: 'liquid', opt: 1, show: isRO }],
    ['gm', 'Density from', 'select', { ph: 'gas', o: [['mw', 'Molecular weight and Z'], ['rho', 'Entered densities']] }],
    ['mw', 'Molecular weight', 'mw', { ph: 'gas', show: s => s.gm === 'mw' }], ['z', 'Z at flowing', 'none', { ph: 'gas', show: s => s.gm === 'mw' }], ['zb', 'Z at base', 'none', { ph: 'gas', show: s => s.gm === 'mw' }],
    ['rhoG', 'Density at flowing', 'rho', { ph: 'gas', ro: s => s.gm === 'mw' }], ['rhoB', 'Density at base', 'rho', { ph: 'gas', ro: s => s.gm === 'mw' }],
    ['pb', 'Base pressure', 'pa', { ph: 'gas' }], ['tb', 'Base temperature', 't', { ph: 'gas' }],
    ['kG', 'Isentropic exponent', 'none', { ph: 'gas' }], ['muG', 'Viscosity', 'mu', { ph: 'gas' }],
    ['ss', 'Steam state', 'radio', { ph: 'steam', o: [['sup', 'Superheated'], ['sat', 'Saturated']] }],
    ['sm', 'Properties', 'select', { ph: 'steam', o: [['auto', 'From steam tables (IF97)'], ['man', 'Enter manually']] }],
    ['rhoS', 'Density at flowing', 'rho', { ph: 'steam', ro: s => s.sm === 'auto' }], ['kS', 'Isentropic exponent', 'none', { ph: 'steam', ro: s => s.sm === 'auto' }], ['muS', 'Viscosity', 'mu', { ph: 'steam', ro: s => s.sm === 'auto' }]
  ]
};
const arcandraFields = {}; for (const g of Object.values(arcandraForm)) for (const [id, label, kind, x = {}] of g) arcandraFields[id] = { id, label, kind, ...x };
const HEAD = ['tag', 'service', 'by', 'date', 'notes'];
const isNum = f => !['radio', 'select', 'text'].includes(f.kind);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SI = { p2: 'bar(g)', pc: 'bar(a)', p: 'bar(g)', t: '°C', patm: 'bar(a)', dp: 'mbar', id: 'mm', wall: 'mm', bore: 'mm', te: 'mm', ee: 'mm', dk: 'mm', pa: 'mm/mm·°C', oa: 'mm/mm·°C', rhoL: 'kg/m³', muL: 'cP', pv: 'bar(a)', mw: 'kg/kmol', rhoG: 'kg/m³', rhoB: 'kg/m³', pb: 'bar(a)', tb: '°C', muG: 'cP', rhoS: 'kg/m³', muS: 'cP' };
const US = { p2: 'psig', pc: 'psia', p: 'psig', t: '°F', patm: 'psia', dp: 'inH₂O (60 °F)', id: 'in', wall: 'in', bore: 'in', te: 'in', ee: 'in', dk: 'in', pa: 'in/in·°F', oa: 'in/in·°F', rhoL: 'lb/ft³', muL: 'cP', pv: 'psia', mw: 'SG (air = 1)', rhoG: 'lb/ft³', rhoB: 'lb/ft³', pb: 'psia', tb: '°F', muG: 'cP', rhoS: 'lb/ft³', muS: 'cP' };
const FU = { SI: { liquid: 'm³/h', gas: 'Sm³/h', steam: 'kg/h' }, US: { liquid: 'US gpm', gas: 'MMSCFD', steam: 'lb/h' } };
const arcandraDefaults = { ot: 'fe', rp: 'thin', p2: '', pc: '', std: 'iso', mode: 'size', taps: 'flange', fc: '300', npt: '', omn: '', yeq: 'new', patm: '1.01325', nps: '6', sch: '40', pm: 'cs', om: 'ss', tm: 'auto', hole: 'none', hm: 'auto', ta: 'auto', dk: '', gm: 'mw', pb: '1.01325', tb: '15', ss: 'sup', sm: 'auto', id: '', wall: '', te: '', ee: '', pa: '1.2e-5', oa: '1.2e-5', notes: '', by: '' };
const arcandraSample = {
  gas: { phase: 'gas', tag: 'FE-1001', service: 'Fuel gas to boiler', fluid: 'Natural gas', p: '20', t: '35', dp: '250', qmax: '12000', qnorm: '9000', qmin: '4000', mw: '18.2', z: '0.955', zb: '0.997', kG: '1.29', muG: '0.0115' },
  liquid: { phase: 'liquid', tag: 'FE-1002', service: 'Cooling water supply', fluid: 'Water', p: '5', t: '30', dp: '250', qmax: '150', qnorm: '120', qmin: '50', rhoL: '995.7', muL: '0.797', pv: '0.0425' },
  steam: { phase: 'steam', tag: 'FE-1003', service: 'Steam to header', fluid: 'Steam', p: '15', t: '250', dp: '250', qmax: '10000', qnorm: '8000', qmin: '3500' }
};
const arcandraSampleRO = {
  gas: { tag: 'RO-1001', service: 'Blowdown to flare', p: '20', p2: '5' },
  liquid: { tag: 'RO-1002', service: 'Pump minimum flow', p: '12', p2: '7', qmax: '80', qnorm: '', qmin: '', nps: '4', pc: '220.64' },
  steam: { tag: 'RO-1003', service: 'Steam warm-up bypass', p: '15', p2: '6', qmax: '5000', qnorm: '', qmin: '' }
};
const roDp = u => ({ 'mmH₂O': 'bar', mbar: 'bar', Pa: 'bar', 'inH₂O (60 °F)': 'psi', 'inH₂O (4 °C)': 'psi' })[u] || u;
const lbl = f => isRO() && f.rl || f.label;
const blank = (ph, ro) => ({ v: { ...arcandraDefaults, ...arcandraSample[ph], ...(ro ? { ot: 'ro', ...arcandraSampleRO[ph] } : {}), date: today() }, u: { ...SI, ...(ro ? { dp: 'bar' } : {}), qmax: FU.SI[ph], qnorm: FU.SI[ph], qmin: FU.SI[ph] }, sample: true, rec: null });
let arcandraState = blank('gas'), arcandraResult = null;

/* ===== From the form to the engine ===== */
const unitOf = id => arcandraState.u[id] ?? '';
const allowed = f => f.kind === 'flow' ? FLOWBY[arcandraState.v.phase] : Object.keys(arcandraUnits[f.kind]);
const visible = f => (!f.ph || f.ph === arcandraState.v.phase) && (!f.show || f.show(arcandraState.v));
const isCalc = f => f.calc === arcandraState.v.mode;
const nn = id => num(arcandraState.v[id]);

function suggested(D) { // plate dimensions, m. e = 1 % of D sits inside both standards' limits
  const mm = D * 1000, E = mm < 170 ? 3.175 : mm < 370 ? 6.35 : mm < 600 ? 9.525 : 12.7;
  return { E: E / 1000, e: Math.min(E, Math.max(.5, Math.round(mm * .01 * 10) / 10)) / 1000 };
}
// angle around the pipe between the taps and the hole: gas taps at the top, liquid taps 45° below horizontal, steam taps on the centreline
const tapAngle = v => v.ta !== 'auto' ? +v.ta : v.phase === 'gas' && v.hole === 'drain' ? 180 : v.phase === 'liquid' && v.hole === 'vent' ? 135 : 90;
function arcandraCompute() {
  const v = arcandraState.v, miss = [], out = { auto: {}, ctx: {}, err: null, res: null }, c = out.ctx;
  c.patm = NaN;
  const get = (id, pos = true) => {
    const f = arcandraFields[id], x = nn(id), b = isFinite(x) ? arcandraToBase(f.kind, unitOf(id), x, c) : NaN;
    if (!isFinite(b)) { if (!(f.opt && !String(v[id] ?? '').trim())) miss.push([id, lbl(f)]); return NaN; }
    if (pos && !(b > 0)) { miss.push([id, lbl(f) + ' above zero']); return NaN; }
    return b;
  };
  c.patm = get('patm');
  let p1 = get('p'), T = NaN;
  const steamAuto = v.phase === 'steam' && v.sm === 'auto', sat = steamAuto && v.ss === 'sat';
  if (!sat) T = get('t');
  let serr = null, mu, k = 1, pv = NaN;
  if (v.phase === 'liquid') { c.rho = get('rhoL'); mu = get('muL'); pv = get('pv'); if (isRO()) c.pc = get('pc'); }
  else if (v.phase === 'gas') {
    const pb = get('pb'), tb = get('tb');
    if (v.gm === 'mw') {
      const mw = get('mw'), z = get('z'), zb = get('zb');
      c.rho = arcandraEngine.gasRho(p1, T, mw, z); c.rhob = arcandraEngine.gasRho(pb, tb, mw, zb); out.auto.rhoG = c.rho; out.auto.rhoB = c.rhob;
    } else { c.rho = get('rhoG'); c.rhob = get('rhoB'); }
    c.rhon = c.rhob * (ATM / pb) * (tb / 273.15); k = get('kG'); mu = get('muG');
  } else if (steamAuto) {
    if (p1 > 0 && (sat || T > 0)) try {
      const s = arcandraEngine.steam(p1, T, sat); c.rho = s.rho; k = s.k; mu = s.mu; T = s.T; c.tsat = s.tsat;
      out.auto.rhoS = s.rho; out.auto.kS = k; out.auto.muS = mu; if (sat) out.auto.t = T;
    } catch (e) { serr = e.message; }
  } else { c.rho = get('rhoS'); k = get('kS'); mu = get('muS'); }
  // pipe and plate
  let D, wall;
  if (v.nps !== 'x') {
    const P = arcandraPipes.find(p => String(p[0]) === v.nps), s = P[2].find(q => q[0] === v.sch) || P[2].find(q => q[0] === 'STD');
    wall = s[1] / 1000; D = P[1] / 1000 - 2 * wall; out.auto.id = D; out.auto.wall = wall;
  } else { D = get('id'); wall = get('wall'); }
  const al = (m, a) => arcandraMaterials[m][1] ?? get(a), alphaD = al(v.pm, 'pa'), alphad = al(v.om, 'oa');
  const ro = isRO(), thick = ro && v.rp === 'thick', p2 = ro && v.mode !== 'dp' ? get('p2') : NaN;
  let E, e; if (thick) { if (v.tm !== 'auto') E = get('te'); } else if (v.tm === 'auto') { ({ E, e } = suggested(D || .15)); if (D) { out.auto.te = E; out.auto.ee = e; } } else { E = get('te'); e = get('ee'); }
  if (ro && p1 > p2) out.auto.dp = p1 - p2;
  const dp = ro || v.mode === 'dp' ? NaN : get('dp'), d20 = v.mode === 'size' ? NaN : get('bore');
  const fl = id => arcandraFlowUnits[unitOf(id)][0] === 'm' || c.rho > 0 || !isFinite(nn(id)) ? get(id) : NaN;
  const qmax = v.mode === 'flow' ? NaN : fl('qmax'), qnorm = fl('qnorm'), qmin = fl('qmin');
  const hole = ro || v.hole === 'none' ? null : v.hm === 'auto' ? 'auto' : get('dk');
  Object.assign(out, { D, wall, E, e, T, p1, dp, d20, mu, k, pv, qnorm, qmin, miss });
  if (serr) out.err = serr;
  else if (miss.length) out.err = 'Enter ' + miss.map(m => (m[1][1] === ' ' ? m[1] : m[1].charAt(0).toLowerCase() + m[1].slice(1))).join(', ') + '.';
  else try {
    if (ro) out.res = arcandraEngine.solveRO({ mode: v.mode, phase: v.phase, plate: v.rp, D20: D, d20, alphaD, alphad, T, p1, p2, rho: c.rho, mu, k, pv, pc: c.pc, flows: { max: qmax, norm: qnorm, min: qmin }, E: E || null });
    else out.res = arcandraEngine.solve({ std: v.std, mode: v.mode, phase: v.phase, taps: tapsOf(v), yeq: v.yeq, D20: D, d20, alphaD, alphad, T, p1, rho: c.rho, mu, k, dp, flows: { max: qmax, norm: qnorm, min: qmin }, hole, E, th: tapAngle(v) });
    if (!isFinite(out.res.max.qm)) throw Error('These inputs give no valid result. Check the values.');
    out.auto.bore = out.res.d20; if (hole === 'auto') out.auto.dk = out.res.hole.dk;
    if (thick && v.tm === 'auto') out.E = out.auto.te = out.res.plateE;
    if (ro && !thick && v.tm === 'auto') out.e = out.auto.ee = Math.max(.0003, Math.min(e, Math.floor(out.res.d20 * 1e3 + 1e-6) / 1e4)); // a small bore needs a thinner edge, about 0.1 d
    if (ro && v.mode === 'dp') out.auto.p2 = out.res.max.p2;
    if (v.mode === 'dp') out.auto.dp = out.res.max.dp; if (v.mode === 'flow') out.auto.qmax = out.res.max.qm;
  } catch (x) { out.res = null; out.err = x.message; }
  if (!out.res || v.mode !== 'size') delete out.auto.bore;
  out.checks = out.res ? (ro ? arcandraChecksRO : arcandraChecks)(out) : [];
  out.status = !out.res ? 'none' : out.checks.some(q => q[0] === 'fail') ? 'fail' : out.checks.some(q => q[0] === 'warn') ? 'warn' : 'pass';
  return out;
}
function arcandraChecks(o) {
  const v = arcandraState.v, r = o.res, m = r.max, iso = v.std === 'iso', L = [], mm = r.D * 1000, dmm = r.d * 1000, b = r.beta;
  const add = (ok, t, bad = 'fail') => L.push([ok ? 'pass' : bad, t]);
  const len = x => sig(arcandraFromBase('l', arcandraState.u.id, x), 4) + ' ' + arcandraState.u.id;
  add(b >= .1 && b <= .75, `β = ${b.toFixed(4)}, allowed 0.10 to 0.75`);
  if (iso) {
    add(mm >= 50 && mm <= 1000, `Pipe inside diameter ${len(r.D)}, allowed ${len(.05)} to ${len(1)}`);
    add(dmm >= 12.5, `Bore ${len(r.d)}, minimum ${len(.0125)}`);
  } else {
    add(mm >= 42.8, `Pipe inside diameter ${len(r.D)}, minimum nominal 2 in pipe`);
    add(dmm >= 11.43, `Bore ${len(r.d)}, minimum ${len(.01143)}`);
  }
  const tap = tapsOf(v), Rmin = !iso ? 4000 : tap === 'flange' ? Math.max(5000, 170 * b * b * mm) : b <= .56 ? 5000 : 16000 * b * b;
  add(m.Re >= Rmin, `Pipe Reynolds number ${Math.round(m.Re).toLocaleString('en-US')}, minimum ${Math.round(Rmin).toLocaleString('en-US')}`);
  for (const [n, l] of [['norm', 'normal'], ['min', 'minimum']]) if (r[n]) {
    if (r[n].error) L.push(['fail', `At ${l} flow: ${r[n].error}`]);
    else { if (r[n].Re < Rmin) L.push(['warn', `At ${l} flow the Reynolds number falls to ${Math.round(r[n].Re).toLocaleString('en-US')}, below the minimum`]);
      if (r[n].qm > m.qm * (1 + 1e-9)) L.push(['warn', `The ${l} flow is above the maximum flow`]); }
  }
  if (r.norm && r.min && r.min.qm > r.norm.qm) L.push(['warn', 'The minimum flow is above the normal flow']);
  if (v.phase !== 'liquid') { const x = 1 - m.dp / o.p1, lim = iso ? .75 : .8; add(x >= lim, `Pressure ratio p₂/p₁ = ${x.toFixed(4)}, minimum ${lim.toFixed(2)}`); }
  if (v.phase === 'liquid') {
    if (o.pv > 0) { if (o.pv >= o.p1) L.push(['fail', 'The vapour pressure is above the upstream pressure, so the fluid is not liquid']); else add(o.p1 - m.dp > o.pv, 'Downstream pressure stays above the vapour pressure (local pressure at the jet is lower still)'); }
    else L.push(['info', 'Vapour pressure not entered, so flashing is not checked']);
  }
  const E = o.E, e = o.e, D = r.D20;
  if (iso) {
    add(e >= .005 * D - 1e-6 && e <= .02 * D + 1e-6, `Edge thickness e ${len(e)}, allowed ${len(.005 * D)} to ${len(.02 * D)}`, 'warn');
    const Emax = mm >= 50 && mm <= 64 ? Math.max(.0032, .05 * D) : .05 * D; add(E >= e && E <= Emax + 1e-6, `Plate thickness E ${len(E)}, allowed e to ${len(Emax)}`, 'warn');
    if (b < .2) L.push(['info', 'For β below 0.2, ISO 5167-2:2022 has a revised maximum edge thickness. Confirm e against the standard']);
  } else {
    const lo = Math.max(.01 * r.d20, .000127), hi = Math.min(.02 * D, .125 * r.d20); add(e >= lo - 1e-6 && e <= hi + 1e-6, `Edge thickness e ${len(e)}, allowed ${len(lo)} to ${len(hi)}`, 'warn');
    if (E < e) L.push(['warn', 'Plate thickness E is below the edge thickness e']);
    if (v.phase === 'steam') L.push(['info', 'AGA 3 is written for natural gas and related hydrocarbon fluids. ISO 5167 is the usual basis for steam']);
  }
  if (r.hole) {
    const h = r.hole, drain = v.hole === 'drain', nm = drain ? 'Drain' : 'Vent';
    add(h.dk <= .1 * r.d20 * (1 + 1e-9), `${nm} hole ${len(h.dk)}, maximum 0.1d = ${len(.1 * r.d20)}`);
    if (mm < 100) L.push(['warn', `There is very little test data for a ${nm.toLowerCase()} hole in pipes below ${len(.1)} inside diameter`]);
    if (h.dk < .003) L.push(['info', `${nm} hole is below ${len(.003)} and can block easily`]);
    if (drain && v.phase === 'liquid') L.push(['warn', 'Keep the taps at least 90° from the drain hole. For liquid, put them on the horizontal centreline, not 45° below. A liquid line normally needs a vent hole']);
    if (!drain && v.phase !== 'liquid') L.push(['warn', v.phase === 'gas' ? 'Keep the taps at least 90° from the vent hole. A gas line normally needs a drain hole, with the taps on the top side' : 'A steam line normally needs a drain hole for condensate, not a vent hole']);
    if (!iso) L.push(['warn', 'The hole correction comes from ISO/TR 15377, not from AGA 3. Agree it with all parties before using it for custody transfer']);
  }
  if (tap === 'flange' && v.fc === '150') L.push(['warn', 'ASME B16.36 orifice flanges start at Class 300. Class 150 is selected']);
  const no = [!v.tag.trim() && 'tag number', v.nps === 'x' && !v.npt.trim() && 'NPS', v.om === 'cu' && !v.omn.trim() && 'plate material'].filter(Boolean);
  if (no.length) L.push(['warn', `The tab handle stamp still needs the ${no.join(', ')}`]);
  return L;
}
function arcandraChecksRO(o) {
  const v = arcandraState.v, r = o.res, m = r.max, L = [], thick = v.rp === 'thick', liq = v.phase === 'liquid', b = r.beta, mm = r.D * 1000;
  const add = (ok, t, bad = 'warn') => L.push([ok ? 'pass' : bad, t]), note = t => L.push(['info', t]), len = x => sig(arcandraFromBase('l', arcandraState.u.id, x), 4) + ' ' + arcandraState.u.id, P = x => sig(arcandraFromBase('p', arcandraState.u.p, x, o.ctx), 4) + ' ' + arcandraState.u.p;
  if (liq) {
    if (o.pv > 0) {
      if (o.pv >= o.p1) L.push(['fail', 'The vapour pressure is above the upstream pressure, so the fluid is not liquid']);
      else if (m.p2 <= o.pv) L.push(['fail', 'Flashing: the downstream pressure is at or below the vapour pressure, so vapour stays in the pipe. This single-phase calculation does not cover it']);
      else add(m.pmin > o.pv, m.pmin > o.pv ? 'No cavitation expected: the lowest pressure stays above the vapour pressure' : 'Cavitation expected: the lowest pressure falls below the vapour pressure. Consider several stages');
      if (m.limited) L.push(['warn', 'Choked liquid flow: a lower downstream pressure gives no more flow. The bore is based on the choked limit']);
      if (!(o.ctx.pc > 0)) note('Critical pressure not entered, so the choked limit uses the factor 0.96');
    } else note('Vapour pressure not entered, so cavitation and choked flow are not checked');
  } else {
    const x = m.p2 / o.p1, xs = x.toFixed(3), rc = arcandraEngine.rcrit(o.k).toFixed(3);
    if (thick) add(m.sonic, m.sonic ? `Choked flow: P₂/P₁ = ${xs} is below the critical ratio ${rc}. A lower P₂ does not change the flow` : `Not choked: P₂/P₁ = ${xs} is above the critical ratio ${rc}. The thick plate coefficient 0.839 is for choked flow, so the real flow can be about 10 % lower. A thin plate suits this case better`);
    else if (m.limited) L.push(['info', `Maximum flow reached at P₂/P₁ = ${xs}. A lower downstream pressure gives no more flow`]);
    else if (m.sonic) note(`Sonic jet at P₂/P₁ = ${xs}. A thin plate does not choke fully, so the flow still rises slightly as P₂ falls`);
    else add(true, `P₂/P₁ = ${xs}: the jet stays below sonic velocity`);
    if (m.sonic) L.push(['warn', 'Sonic flow can cause high noise and vibration. Noise is not calculated']);
    add(m.mach <= .3, `Downstream pipe velocity is Mach ${m.mach.toFixed(2)}, usual limit about 0.3`, m.mach >= 1 ? 'fail' : 'warn');
  }
  if (v.mode === 'dp' && arcandraEngine.roFlow({ phase: v.phase, plate: v.rp, D: r.D, E: o.E, p1: o.p1, rho: o.ctx.rho, mu: o.mu, k: o.k, pv: o.pv, pc: o.ctx.pc }, b, o.p1 * .9999).qm < m.qm * 1.0002) note('This is the choked flow of the bore. Any lower downstream pressure gives the same flow');
  if (thick) { const td = o.E / r.d20; add(td >= 1 && td <= 7, `Plate thickness is ${td.toFixed(2)} times the bore, thick plate range 1 to 7`); if (o.E > .05) note(`A plate ${len(o.E)} thick may not be practical. Consider a thin plate or several stages`); }
  else {
    const ok = b >= .1 && b <= .75 && mm >= 50 && mm <= 1000 && r.d >= .0125, no = [!(b >= .1 && b <= .75) && `β = ${b.toFixed(4)}`, (mm < 50 || mm > 1000) && `pipe inside diameter ${len(r.D)}`, r.d < .0125 && `bore ${len(r.d)}`].filter(Boolean);
    add(ok, ok ? `β = ${b.toFixed(4)}, pipe and bore are inside the ISO 5167-2 range for C` : `Outside the ISO 5167-2 range for C: ${no.join(', ')}. The result is an estimate`);
    const Rm = Math.max(5000, 170 * b * b * mm); add(m.Re >= Rm, `Pipe Reynolds number ${Math.round(m.Re).toLocaleString('en-US')}, ISO minimum ${Math.round(Rm).toLocaleString('en-US')}`);
    const hi = Math.min(.02 * r.D20, .125 * r.d20); add(o.e <= hi + 1e-6, `Edge thickness e ${len(o.e)}, maximum ${len(hi)} for a sharp-edged plate`); if (o.E < o.e) L.push(['warn', 'Plate thickness E is below the edge thickness e']);
  }
  for (const [n, l] of [['norm', 'normal'], ['min', 'minimum']]) if (r[n]) { if (r[n].error) L.push(['fail', `At ${l} flow: ${r[n].error}`]); else if (r[n].qm > m.qm * (1 + 1e-9)) L.push(['warn', `The ${l} flow is above the maximum flow`]); }
  note(`Plate bending at a pressure drop of ${sig(arcandraFromBase('dp', arcandraState.u.dp, m.dp), 4)} ${arcandraState.u.dp} is not checked. Confirm the plate thickness`);
  const no = [!v.tag.trim() && 'tag number', v.nps === 'x' && !v.npt.trim() && 'NPS', v.om === 'cu' && !v.omn.trim() && 'plate material'].filter(Boolean); if (no.length) L.push(['warn', `The tab handle stamp still needs the ${no.join(', ')}`]);
  return L;
}
// text stamped on the upstream face of the tab handle
const arcandraStamp = () => { const v = arcandraState.v, nm = v.nps === 'x' ? v.npt.trim() || '—' : ({ 1.5: '1½', 2.5: '2½' }[v.nps] || v.nps);
  return ['UPSTREAM', v.tag.trim() || 'TAG —', `d = ${arcandraResult.res ? L_(arcandraResult.res.d20) : v.mode === 'size' ? '—' : showU('bore')}`, `NPS ${nm} CL ${v.fc}`, v.om === 'cu' ? v.omn.trim().toUpperCase() || 'MATERIAL —' : arcandraMaterials[v.om][2]]; };

/* ===== Text for results, shared by screen and PDF ===== */
const U = (g, u, x) => arcandraFromBase(g, u, x, arcandraResult.ctx);
const lenDp = u => u === 'in' ? 4 : u === 'cm' ? 4 : 3;
const L_ = (x, u = arcandraState.u.bore) => `${fix(U('l', u, x), lenDp(u))} ${u}`;
const pU = x => `${sig(U('p', arcandraState.u.p, x), 5)} ${arcandraState.u.p}`;
function arcandraRowsRO() {
  const r = arcandraResult.res, m = r.max, us = arcandraState.u.bore === 'in', liq = arcandraState.v.phase === 'liquid', thick = arcandraState.v.rp === 'thick', vel = x => us ? `${sig(x / .3048, 4)} ft/s` : `${sig(x, 4)} m/s`;
  return [['Bore at 20 °C (68 °F)', L_(r.d20), 1], ['Bore at flowing temperature', L_(r.d)], ['Beta ratio β = d/D', r.beta.toFixed(5), 1],
    ['Downstream pressure P₂', pU(m.p2)], ['Lowest pressure, estimated', pU(Math.max(0, m.pmin))], ['Pressure drop, P₁ – P₂', `${sig(U('dp', arcandraState.u.dp, m.dp))} ${arcandraState.u.dp}`],
    ['Flow condition', liq ? (arcandraResult.pv > 0 ? m.p2 <= arcandraResult.pv ? 'Flashing' : m.limited ? 'Choked, cavitating' : m.pmin <= arcandraResult.pv ? 'Cavitating' : 'Not cavitating' : 'Liquid, not checked') : thick ? m.sonic ? 'Choked' : 'Not choked' : m.limited ? 'Sonic, maximum flow' : m.sonic ? 'Sonic jet' : 'Subsonic'],
    [thick ? 'Flow coefficient' : 'Discharge coefficient C', m.C.toFixed(5)], ...(liq ? [] : [['Expansion factor Y', m.eps.toFixed(5)]]), ['Pipe Reynolds number', Math.round(m.Re).toLocaleString('en-US')],
    ['Upstream pipe velocity', vel(m.v)], ...(liq ? [['Bore velocity', vel(m.vd)]] : [['Downstream pipe velocity', `${vel(m.v2)}`], ['Downstream Mach number', m.mach.toFixed(3)]]), ['Mass flow', us ? `${sig(m.qm / LB * 3600)} lb/h` : `${sig(m.qm * 3600)} kg/h`]];
}
// pressures for the curve along the pipe, in the unit of the upstream pressure
function arcandraCurve() {
  if (!arcandraResult.res) return null;
  const m = arcandraResult.res.max, ro = isRO(), f = x => U('p', arcandraState.u.p, x), lo = Math.max(0, ro ? m.pmin : arcandraResult.p1 - m.dp), p1 = f(arcandraResult.p1), pmin = f(lo), p2 = f(ro ? m.p2 : arcandraResult.p1 - m.loss), span = p1 - pmin;
  if (!(span > 0)) return null;
  const raw = span * 1.36 / 5, e = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].find(q => q * e >= raw) * e, dg = Math.max(0, 2 - Math.floor(Math.log10(span))), td = Math.max(0, -Math.floor(Math.log10(st) + 1e-9)), ticks = [];
  for (let t = Math.ceil((pmin - span) / st) * st; t < p1 + span; t += st) ticks.push(t);
  const d = x => `${sig(U('dp', arcandraState.u.dp, x), 4)} ${arcandraState.u.dp.replace(/ \(.*\)/, '')}`;
  return { p1, pmin, p2, ticks, unit: arcandraState.u.p, fmt: x => x.toFixed(Math.min(dg, 6)), tf: x => (Math.abs(x) < st / 1e6 ? 0 : x).toFixed(Math.min(td, 6)), loss: d(m.loss), drop: d(arcandraResult.p1 - lo), dropName: ro ? 'Drop to lowest' : 'ΔP at taps', pv: arcandraResult.pv > 0 && arcandraState.v.phase === 'liquid' ? f(arcandraResult.pv) : NaN };
}
function arcandraResultRows() {
  if (isRO()) return arcandraRowsRO();
  const r = arcandraResult.res, m = r.max, iso = arcandraState.v.std === 'iso', us = arcandraState.u.bore === 'in', vel = x => us ? `${sig(x / .3048, 4)} ft/s` : `${sig(x, 4)} m/s`;
  const rows = [
    ['Bore at 20 °C (68 °F)', L_(r.d20), 1], ['Bore at flowing temperature', L_(r.d)], ...(r.hole ? [['Equivalent bore at 20 °C', L_(r.deq20)], ['Angle, taps to hole', `${r.hole.th}°`]] : []), ['Beta ratio β = d/D', r.beta.toFixed(5), 1],
    [iso ? 'Discharge coefficient C' : 'Discharge coefficient Cd(FT)', m.C.toFixed(5)], [iso ? 'Expansibility factor ε' : 'Expansion factor Y₁', m.eps.toFixed(5)],
    ['Velocity of approach factor', r.E.toFixed(5)], ['Pipe Reynolds number', Math.round(m.Re).toLocaleString('en-US')],
    ['Pipe velocity', vel(m.v)], ['Bore velocity', vel(m.vd)],
    ['Differential pressure', `${sig(U('dp', arcandraState.u.dp, m.dp))} ${arcandraState.u.dp}`], ['Permanent pressure loss', `${sig(U('dp', arcandraState.u.dp, m.loss), 4)} ${arcandraState.u.dp} (${(m.loss / m.dp * 100).toFixed(1)} %)`],
    ['Mass flow', us ? `${sig(m.qm / LB * 3600)} lb/h` : `${sig(m.qm * 3600)} kg/h`]
  ];
  if (iso) rows.push(['Uncertainty of C', `± ${r.uC.toFixed(2)} %`]);
  if (iso && arcandraState.v.phase !== 'liquid') rows.push(['Uncertainty of ε', `± ${r.uE.toFixed(2)} %`]);
  if (r.hole) { const n = arcandraState.v.hole === 'drain' ? 'drain' : 'vent', u = arcandraState.u.dk, q = x => fix(U('l', u, x), u === 'in' ? 3 : u === 'cm' ? 2 : 1), a = q(r.hole.rmin), b = q(r.hole.rmax);
    rows.push([`Plate centre to ${n} hole centre`, r.hole.rmin > r.hole.rmax ? 'Hole does not fit' : a === b ? `${b} ${u}` : `${a} to ${b} ${u}`], [`Extra uncertainty, ${n} hole`, `± ${r.hole.u.toFixed(2)} %`]); }
  return rows;
}
function arcandraFlowRows() {
  const r = arcandraResult.res, col = [['Maximum', r.max], ['Normal', r.norm], ['Minimum', r.min]].filter(c => c[1]), g = f => col.map(c => c[1].error ? '—' : f(c[1])), us = arcandraState.u.bore === 'in';
  if (isRO()) return { head: ['', ...col.map(c => c[0])], rows: [
    [`Flow, ${arcandraState.u.qmax}`, ...g(m => sig(U('flow', arcandraState.u.qmax, m.qm)))], [`Pressure drop, ${arcandraState.u.dp}`, ...g(m => sig(U('dp', arcandraState.u.dp, m.dp), 4))], [`Downstream P₂, ${arcandraState.u.p}`, ...g(m => sig(U('p', arcandraState.u.p, m.p2), 4))],
    [`Lowest pressure, ${arcandraState.u.p}`, ...g(m => sig(U('p', arcandraState.u.p, Math.max(0, m.pmin)), 4))], ['Reynolds number', ...g(m => sig(m.Re, 4))], ['Coefficient C', ...g(m => m.C.toFixed(5))], ...(arcandraState.v.phase === 'liquid' ? [] : [['Expansion factor Y', ...g(m => m.eps.toFixed(5))]]), [us ? 'Pipe velocity, ft/s' : 'Pipe velocity, m/s', ...g(m => sig(us ? m.v / .3048 : m.v, 3))]] };
  return { head: ['', ...col.map(c => c[0])], rows: [
    [`Flow, ${arcandraState.u.qmax}`, ...g(m => sig(U('flow', arcandraState.u.qmax, m.qm)))], [`Diff. pressure, ${arcandraState.u.dp}`, ...g(m => sig(U('dp', arcandraState.u.dp, m.dp), 4))],
    [`Permanent loss, ${arcandraState.u.dp}`, ...g(m => sig(U('dp', arcandraState.u.dp, m.loss), 4))], ['Reynolds number', ...g(m => sig(m.Re, 4))], ['Coefficient C', ...g(m => m.C.toFixed(5))],
    [arcandraState.v.std === 'iso' ? 'Expansibility ε' : 'Expansion Y₁', ...g(m => m.eps.toFixed(5))], [us ? 'Pipe velocity, ft/s' : 'Pipe velocity, m/s', ...g(m => sig(us ? m.v / .3048 : m.v, 3))]] };
}
const stdName = () => isRO() ? 'Restriction orifice' : arcandraState.v.std === 'iso' ? 'ISO 5167-2' : 'AGA 3 / API MPMS 14.3';
const phaseName = () => ({ liquid: 'Liquid', gas: 'Gas / vapour', steam: arcandraState.v.sm === 'auto' && arcandraState.v.ss === 'sat' ? 'Saturated steam' : 'Steam' })[arcandraState.v.phase];
const STAT = { pass: 'Within limits', warn: 'Check warnings', fail: 'Outside limits', none: 'Not calculated' };
const show = id => {
  const f = arcandraFields[id], a = arcandraResult.auto[id]; if (a === undefined) { const n = nn(id); return isFinite(n) ? sig(n, 7) : '—'; }
  const x = arcandraFromBase(f.kind, unitOf(id), a, arcandraResult.ctx); if (!isFinite(x)) return '—';
  return f.kind !== 'l' ? sig(x, 5) : ['te', 'ee', 'wall', 'dk'].includes(id) ? sig(x, 4) : fix(x, lenDp(unitOf(id)));
};
const showU = id => { const s = show(id); return s === '—' ? s : `${s} ${unitOf(id) || ''}`.trim(); };
function arcandraModel() {
  const r = arcandraResult.res, D = arcandraResult.D > 0 ? arcandraResult.D : .15, d = r ? r.d : arcandraResult.d20 > 0 ? arcandraResult.d20 : 0;
  return { D, wall: arcandraResult.wall > 0 ? arcandraResult.wall : .007, d, beta: r ? r.beta : d ? Math.min(.98, d / D) : .5, E: arcandraResult.E || .003175, e: arcandraResult.e || .0015, taps: tapsOf(arcandraState.v), ro: isRO() ? arcandraState.v.rp : '', stamp: arcandraStamp(), phase: arcandraState.v.phase, hole: r && r.hole ? { drain: arcandraState.v.hole === 'drain', dk: r.hole.dk } : null, ok: arcandraResult.status !== 'fail',
    lab: { D: showU('id'), d: r ? L_(r.d20) : arcandraState.v.mode === 'size' ? '—' : showU('bore'), E: showU('te'), e: showU('ee'), wall: showU('wall'), dp: showU('dp') === '—' ? '—' : showU('dp').replace(/ \(.*\)/, ''), p: 'P₁ ' + showU('p'), p2: 'P₂ ' + showU('p2'), t: 'T₁ ' + showU('t'), flow: showU('qmax'), tag: arcandraState.v.tag, hole: showU('dk') } };
}

/* ===== Screen ===== */
const $ = id => document.getElementById(id);
function arcandraBuildForm() {
  for (const [g, list] of Object.entries(arcandraForm)) $('g-' + g).innerHTML = list.map(([id, label, kind, x = {}]) => {
    const opt = x.opt ? ' <i>optional</i>' : '';
    if (kind === 'radio') return `<div class="row" id="r-${id}" role="radiogroup" aria-label="${label}"><span class="lb">${label}</span><span class="seg">${x.o.map(([k, t]) => `<label><input type="radio" name="${id}" value="${k}"><span>${t}</span></label>`).join('')}</span></div>`;
    if (kind === 'select') return `<div class="row" id="r-${id}"><label class="lb" for="${id}">${label}</label><select class="wide" id="${id}">${x.o.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>`;
    if (kind === 'text') return `<div class="row" id="r-${id}"><label class="lb" for="${id}">${label}</label><input class="wide" id="${id}" autocomplete="off" maxlength="60"></div>`;
    return `<div class="row" id="r-${id}"><label class="lb" for="${id}">${label}${opt}</label><input id="${id}" inputmode="${kind === 't' ? 'text' : 'decimal'}" autocomplete="off">${kind === 'none' ? '<span class="nu"></span>' : `<select id="u-${id}" aria-label="${label} unit"></select>`}</div>`;
  }).join('');
}
let schFor = null;
function arcandraPaint(full) { // full: also rewrite the editable boxes from the state
  const v = arcandraState.v;
  if (schFor !== v.nps && v.nps !== 'x') { const P = arcandraPipes.find(p => String(p[0]) === v.nps); if (!P[2].some(q => q[0] === v.sch)) v.sch = 'STD'; $('sch').innerHTML = P[2].map(q => `<option value="${q[0]}">${/^\d/.test(q[0]) ? 'Sch ' : ''}${q[0]}  (${q[1]} mm)</option>`).join(''); schFor = v.nps; $('sch').value = v.sch; }
  arcandraResult = arcandraCompute();
  for (const f of Object.values(arcandraFields)) {
    const row = $('r-' + f.id); row.hidden = !visible(f); if (row.hidden) continue;
    if (f.id === 'mode') row.querySelector('[value=dp]+span').textContent = isRO() ? 'Downstream P' : 'Diff. pressure';
    if (f.kind === 'radio') { for (const i of row.querySelectorAll('input')) i.checked = i.value === v[f.id]; continue; }
    const el = $(f.id); if (f.rl) row.querySelector('.lb').textContent = lbl(f);
    if (!isNum(f)) { if (full || f.kind === 'select') el.value = v[f.id] ?? ''; if (f.id === 'taps') { el.disabled = v.std === 'aga'; if (el.disabled) el.value = 'flange'; } continue; }
    const us = $('u-' + f.id); if (us) { const a = allowed(f), key = a.join(); if (us.dataset.k !== key) { us.innerHTML = a.map(u => `<option>${u}</option>`).join(''); us.dataset.k = key; } us.value = unitOf(f.id); }
    const auto = isCalc(f) || (f.ro && f.ro(v)) || (f.id === 't' && v.phase === 'steam' && v.sm === 'auto' && v.ss === 'sat');
    el.readOnly = !!auto; row.classList.toggle('auto', !!auto); row.classList.toggle('key', isCalc(f));
    if (auto) el.value = arcandraResult.auto[f.id] !== undefined ? show(f.id) : ''; else if (full) el.value = v[f.id] ?? '';
    row.classList.toggle('bad', !auto && arcandraResult.miss.some(m => m[0] === f.id));
  }
  if (full) for (const h of HEAD) $(h).value = v[h] ?? '';
  const m = arcandraModel(), a = arcandraSvgPen(), b = arcandraSvgPen(); arcandraDrawSection(a, m); arcandraDrawFront(b, m); $('sec').innerHTML = a.out.join(''); $('front').innerHTML = b.out.join(''); arcandraPaintCurve();
  $('sec').setAttribute('aria-label', `Section of the orifice plate in the pipe. Pipe D ${m.lab.D}, bore d ${m.lab.d}, beta ${arcandraResult.res ? m.beta.toFixed(4) : 'not calculated'}`);
  $('err').hidden = !arcandraResult.err; $('err').textContent = arcandraResult.err || ''; for (const i of ['resbox', 'flows', 'chk']) $(i).hidden = !arcandraResult.res;
  for (const s of document.querySelectorAll('.stat')) { s.className = 'stat ' + arcandraResult.status; s.textContent = STAT[arcandraResult.status]; }
  const key = { size: ['Bore', arcandraResult.res && L_(arcandraResult.res.d20)], flow: ['Flow', arcandraResult.res && showU('qmax')], dp: isRO() ? ['P₂', arcandraResult.res && showU('p2')] : ['ΔP', arcandraResult.res && showU('dp')] }[v.mode];
  $('kv').textContent = `${key[0]} ${key[1] || '—'}`; $('kb').textContent = 'β ' + (arcandraResult.res ? arcandraResult.res.beta.toFixed(4) : '—');
  if (arcandraResult.res) {
    $('res').innerHTML = arcandraResultRows().map(([l, x, k]) => `<tr${k ? ' class="k"' : ''}><th scope="row">${esc(l)}</th><td>${esc(x)}</td></tr>`).join('');
    const t = arcandraFlowRows(); $('flows').innerHTML = `<thead><tr>${t.head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${t.rows.map(q => `<tr><th scope="row">${esc(q[0])}</th>${q.slice(1).map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    $('chk').innerHTML = arcandraResult.checks.map(([k, t]) => `<li class="${k}"><b>${{ pass: 'OK', warn: 'Warning', fail: 'Fail', info: 'Note' }[k]}</b><span>${esc(t)}</span></li>`).join('');
  }
  arcandraPaintPages();
  $('ex').hidden = !arcandraState.sample;
  $('recinfo').textContent = arcandraState.rec ? `${arcandraState.dirty ? 'Changed since save' : 'Saved as'} ${arcandraState.rec.tag || 'untagged'} rev ${arcandraState.rec.rev}` : 'Not saved';
  try { localStorage.setItem('arcandra.orifice.draft', JSON.stringify(arcandraState)); } catch (e) { }
}
function arcandraPaintCurve() { // narrow screens get a narrower drawing, so the text stays readable
  const w = $('pc-box').clientWidth, W = w && w < 520 ? 380 : 760, H = 290, p = arcandraSvgPen(), c = arcandraCurve(); arcandraDrawCurve(p, c, W, H); const e = $('crv'); e.setAttribute('viewBox', `0 0 ${W} ${H}`); e.innerHTML = p.out.join('');
  e.setAttribute('aria-label', c ? `Pressure along the pipe: ${c.fmt(c.p1)} before the plate, lowest ${c.fmt(c.pmin)}, recovered to ${c.fmt(c.p2)} ${c.unit}` : 'Pressure along the pipe, not calculated');
  $('piccap').textContent = 'Bore, pipe and wall are drawn in proportion. ' + (isRO() ? arcandraState.v.rp === 'thick' ? 'Plate thickness is not to scale for a very thick plate.' : 'Plate thickness is enlarged.' : 'Plate thickness is enlarged. Tap direction is for a horizontal pipe.');
  $('crvcap').textContent = isRO() ? 'P₁ and P₂ are the pressures of the calculation. The lowest pressure is an estimate.' : 'The lowest pressure is taken as the downstream tap pressure. P₂ is the recovered pressure, P₁ less the permanent loss.';
}
function touch() { arcandraState.sample = false; arcandraState.dirty = true; }
function arcandraSetUnit(id, u) { // keep the physical value, change how it is written
  const f = arcandraFields[id], x = nn(id), old = arcandraState.u[id]; if (old === u) return;
  if (isFinite(x)) { const n = arcandraFromBase(f.kind, u, arcandraToBase(f.kind, old, x, arcandraResult.ctx), arcandraResult.ctx); if (isFinite(n)) arcandraState.v[id] = sig(n, 7); }
  arcandraState.u[id] = u;
}
function arcandraOnInput(e) {
  const el = e.target, id = el.name && el.type === 'radio' ? el.name : el.id;
  if (id.startsWith('u-') && arcandraFields[id.slice(2)]) { const f = id.slice(2), was = arcandraState.sample; if (/^q/.test(f)) for (const q of ['qmax', 'qnorm', 'qmin']) arcandraSetUnit(q, el.value); else arcandraSetUnit(f, el.value); touch(); arcandraState.sample = was; arcandraPaint(true); return; }
  if (HEAD.includes(id)) { const was = arcandraState.sample; arcandraState.v[id] = el.value; touch(); arcandraState.sample = was && (id === 'by' || id === 'date'); arcandraPaint(); return; }
  const f = arcandraFields[id]; if (!f || el.readOnly) return;
  if (f.kind === 'radio' || f.kind === 'select') {
    if (id === 'phase') {
      if (arcandraState.sample) { const k = { std: arcandraState.v.std, mode: 'size', by: arcandraState.v.by, date: arcandraState.v.date }; arcandraState = blank(el.value, isRO()); Object.assign(arcandraState.v, k); arcandraPaint(true); return; }
      const ok = FLOWBY[el.value]; if (!ok.includes(arcandraState.u.qmax)) for (const q of ['qmax', 'qnorm', 'qmin']) arcandraSetUnit(q, 'kg/h');
    }
    if (id === 'ot' && arcandraState.sample) { const k = { by: arcandraState.v.by, date: arcandraState.v.date }; arcandraState = blank(arcandraState.v.phase, el.value === 'ro'); schFor = null; Object.assign(arcandraState.v, k); arcandraPaint(true); return; }
    const freeze = ids => { for (const i of ids) if (arcandraResult.auto[i] !== undefined) arcandraState.v[i] = sig(arcandraFromBase(arcandraFields[i].kind, unitOf(i), arcandraResult.auto[i], arcandraResult.ctx), i === 'p2' ? 5 : i === 'dp' || i === 'qmax' ? 6 : 7); };
    if (id === 'mode') freeze(['bore', 'dp', 'qmax', 'p2']);
    if (id === 'ot') { // carry the recovered pressure over as the downstream pressure, and the permanent drop back as the tap differential only if none was typed
      if (el.value === 'ro') { if (!String(arcandraState.v.p2 ?? '').trim() && arcandraResult.res) arcandraState.v.p2 = sig(arcandraFromBase('p', arcandraState.u.p2, arcandraResult.p1 - arcandraResult.res.max.loss, arcandraResult.ctx), 6); freeze(['dp']); arcandraSetUnit('dp', roDp(arcandraState.u.dp)); }
      else { arcandraSetUnit('dp', arcandraState.u.p === 'psig' || arcandraState.u.p === 'psia' ? US.dp : SI.dp); }
    } if (id === 'nps' && el.value === 'x') { freeze(['id', 'wall']); arcandraState.v.npt = arcandraState.v.nps === 'x' ? arcandraState.v.npt : arcandraState.v.nps; } if (id === 'tm') freeze(['te', 'ee']); if (id === 'hm') freeze(['dk']); if (id === 'gm') freeze(['rhoG', 'rhoB']); if (id === 'sm' || id === 'ss') freeze(['rhoS', 'kS', 'muS', 't']);
    const was = arcandraState.sample; arcandraState.v[id] = el.value; touch(); arcandraState.sample = was && ['std', 'mode', 'taps', 'yeq', 'hole', 'fc', 'rp'].includes(id); arcandraPaint(true); return;
  }
  arcandraState.v[id] = el.value; touch(); arcandraPaint();
}
let undoFn = null, tt;
function arcandraToast(msg, undo) { $('tmsg').textContent = msg; $('tundo').hidden = !undo; undoFn = undo; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, undo ? 9000 : 4500); }

/* ===== Saved calculations, kept in this browser ===== */
const stored = k => localStorage.getItem('arcandra.orifice.' + k) ?? localStorage.getItem('orifice.' + k); // the second name is from v1.0.0
const arcandraStore = {
  list: [], ok: true,
  load() { try { this.list = JSON.parse(stored('history') || '[]').filter(valid); } catch (e) { this.ok = false; } },
  keep() { try { localStorage.setItem('arcandra.orifice.history', JSON.stringify(this.list)); this.ok = true; } catch (e) { this.ok = false; } },
  async put(r) { this.list.unshift(r); this.keep(); arcandraList(); if (!this.ok) throw Error('storage'); },
  async del(id) { this.list = this.list.filter(r => r.id !== id); this.keep(); arcandraList(); }
};
const valid = r => r && typeof r.id === 'string' && /^[\w-]{4,40}$/.test(r.id) && r.s && r.s.v && r.s.u && typeof r.at === 'string' && r.sum;
function arcandraClean(s) { // only known keys and units come back from storage or a backup file
  const b = blank(['liquid', 'gas', 'steam'].includes(s.v.phase) ? s.v.phase : 'gas', s.v.ot === 'ro'), n = { v: {}, u: { ...b.u }, sample: !!s.sample, dirty: !!s.dirty, rec: s.rec || null };
  for (const id of [...HEAD, ...Object.keys(arcandraFields)]) n.v[id] = typeof s.v[id] === 'string' ? s.v[id] : arcandraDefaults[id] ?? '';
  n.v.phase = b.v.phase;
  for (const f of Object.values(arcandraFields)) if (f.o && f.id !== 'sch' && !f.o.some(o => o[0] === n.v[f.id])) n.v[f.id] = arcandraDefaults[f.id] ?? f.o[0][0];
  for (const id in n.u) { const f = arcandraFields[id], ok = f.kind === 'flow' ? FLOWBY[n.v.phase] : Object.keys(arcandraUnits[f.kind]); if (ok.includes(s.u[id])) n.u[id] = s.u[id]; }
  return n;
}
// Chrome and Edge can show a Save as window for the offline file. Elsewhere the browser's own download setting decides.
const picker = () => typeof window.showSaveFilePicker === 'function';
async function arcandraSave() {
  const same = arcandraStore.list.filter(r => (r.sum.tag || '') === arcandraState.v.tag.trim()), rev = same.reduce((m, r) => Math.max(m, +r.rev || 0), arcandraState.rec && arcandraState.rec.tag === arcandraState.v.tag.trim() ? +arcandraState.rec.rev || 0 : 0) + 1, tag = arcandraState.v.tag.trim();
  const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at = new Date().toISOString();
  const rec = { id, at, rev, s: JSON.parse(JSON.stringify({ v: arcandraState.v, u: arcandraState.u })), sum: { tag, service: arcandraState.v.service, by: arcandraState.v.by, date: arcandraState.v.date, ot: arcandraState.v.ot, std: arcandraState.v.std, phase: arcandraState.v.phase, bore: arcandraResult.res ? L_(arcandraResult.res.d20) : '—', beta: arcandraResult.res ? arcandraResult.res.beta.toFixed(4) : '—', status: arcandraResult.status } };
  const data = new Blob([JSON.stringify({ app: 'arcandra-orifice-sizing', version: arcandraVersion, calc: rec }, null, 1)], { type: 'application/json' });
  let file = `${fileTag()} rev ${rev}.json`, done = false;
  if (picker()) try {
    const h = await window.showSaveFilePicker({ suggestedName: file, types: [{ description: 'Orifice calculation', accept: { 'application/json': ['.json'] } }] });
    const w = await h.createWritable(); await w.write(data); await w.close(); file = h.name; done = true;
  } catch (e) { if (e.name === 'AbortError') { arcandraToast('Save cancelled. Nothing was saved.'); return; } } // any other failure falls back to a normal download
  arcandraState.rec = { id, rev, tag, at }; arcandraState.dirty = false; arcandraState.sample = false; arcandraPaint();
  const kept = arcandraStore.put(rec).then(() => true, () => false), ok = await kept; if (!done) arcandraGive(file, data, true);
  arcandraToast(`Saved ${file}${ok ? ' and added it to History' : ''}.`);
}
function arcandraLoadCalc(r, word) {
  const old = arcandraState; arcandraState = arcandraClean(r.s); arcandraState.sample = false; arcandraState.dirty = false; arcandraState.rec = { id: r.id, rev: +r.rev || 1, tag: String(r.sum.tag || ''), at: r.at }; schFor = null; arcandraPaint(true); scrollTo(0, 0);
  arcandraToast(`${word} ${arcandraState.rec.tag || 'untagged'} rev ${arcandraState.rec.rev}.`, old.dirty ? () => { arcandraState = old; schFor = null; arcandraPaint(true); } : null);
}
function arcandraOpenRec(id) { const r = arcandraStore.list.find(x => x.id === id); if (r) { $('hist').close(); arcandraLoadCalc(r, 'Opened'); } }
const when = at => { const d = new Date(at); return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
function arcandraList() {
  $('hn').textContent = arcandraStore.list.length ? ` (${arcandraStore.list.length})` : '';
  const q = $('q').value.toLowerCase().trim(), L = arcandraStore.list.filter(r => !q || [r.sum.tag, r.sum.service, r.sum.by, r.sum.date].join(' ').toLowerCase().includes(q));
  $('hl').innerHTML = L.length ? L.map(r => { const s = r.sum, n = esc(s.tag || 'Untagged') + ' rev ' + esc(r.rev); return `<li><button class="open" data-open="${r.id}" aria-label="Open ${n}"><b>${esc(s.tag || 'Untagged')}</b> <span class="rv">rev ${esc(r.rev)}</span><span class="sv">${esc(s.service || '')}</span><span class="mt">${s.ot === 'ro' ? 'Restriction orifice' : s.std === 'aga' ? 'AGA 3' : 'ISO 5167'}, ${esc({ liquid: 'liquid', gas: 'gas', steam: 'steam' }[s.phase] || '')}, bore ${esc(s.bore)}, β ${esc(s.beta)}</span><span class="mt">Saved ${esc(when(r.at))}${s.by ? ', sized by ' + esc(s.by) : ''}</span></button><button data-del="${r.id}" aria-label="Delete ${n}">Delete</button></li>`; }).join('') : `<li class="empty">${arcandraStore.list.length ? 'No saved calculation matches this search.' : 'Nothing saved yet. Press Save to keep the current calculation here.'}</li>`;
  $('where').textContent = arcandraStore.ok ? 'Saved in this browser on this device. Export a backup to move the list or keep it safe.' : 'This browser is not storing data. Export a backup to keep your calculations.';
}

/* ===== PDF: one A4 portrait page ===== */
const FONT_R = '/*FR*/', FONT_B = '/*FB*/';
function arcandraMakePdf() {
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  doc.addFileToVFS('r.ttf', FONT_R); doc.addFont('r.ttf', 'Sheet', 'normal'); doc.addFileToVFS('b.ttf', FONT_B); doc.addFont('b.ttf', 'Sheet', 'bold');
  const X = 12, W = 186, X2 = X + W, NAVY = '#17376e', LINE = '#8d96a3';
  const okc = s => String(s ?? '').replace(/[^\u0020-\u024f\u0391-\u03c9\u2010-\u2026\u2080-\u2089\u2264\u2265]/g, '?');
  const T = (t, x, y, { b, s = 8, c = '#111111', a, w } = {}) => { doc.setFont('Sheet', b ? 'bold' : 'normal'); doc.setFontSize(s); doc.setTextColor(c); t = okc(t); if (w) { let z = s; while (doc.getTextWidth(t) > w && z > s * .72) doc.setFontSize(z -= .25); if (doc.getTextWidth(t) > w) { while (t.length > 1 && doc.getTextWidth(t + '…') > w) t = t.slice(0, -1); t += '…'; } } doc.text(t, x, y, a ? { align: a } : undefined); };
  const box = (x, y, w, h, f, st = LINE) => { doc.setLineDashPattern([], 0); doc.setDrawColor(st); doc.setLineWidth(.2); if (f) { doc.setFillColor(f); doc.rect(x, y, w, h, 'FD'); } else doc.rect(x, y, w, h, 'S'); };
  const bar = (t, x, y, w) => { box(x, y, w, 5, NAVY, NAVY); T(t, x + 2, y + 3.55, { b: 1, s: 8, c: '#ffffff' }); };
  // title
  T('Orifice Plate Sizing Sheet', X, 17.5, { b: 1, s: 15, c: NAVY });
  T(`${stdName()}${isRO() ? arcandraState.v.rp === 'thick' ? ', thick plate' : ', thin plate' : ''}${isFE(arcandraState.v) && arcandraState.v.std === 'aga' && arcandraState.v.phase !== 'liquid' ? (arcandraState.v.yeq === 'buck' ? ', Buckingham expansion factor' : ', 2012 expansion factor') : ''}`, X2, 17.5, { b: 1, s: 9, a: 'right' });
  let y = 21;
  const dt = arcandraState.v.date ? arcandraState.v.date.split('-').reverse().join('-') : '';
  [[['Tag Number', arcandraState.v.tag], ['Sizing by', arcandraState.v.by]], [['Service', arcandraState.v.service], ['Date', dt]]].forEach((r, i) => r.forEach(([l, t], j) => { const x = X + j * 118, w = j ? 68 : 118; box(x, y + i * 7, w, 7); box(x, y + i * 7, 23, 7, '#e8ecf2'); T(l, x + 2, y + i * 7 + 4.6, { s: 8 }); T(t || '', x + 25, y + i * 7 + 4.7, { b: 1, s: 9, w: w - 27 }); }));
  y += 17;
  // inputs, two columns
  const rh = arcandraResult.checks.length > 8 ? 3.85 : 4.35;
  const table = (rows, x, y, w, split = .56, h = rh) => { rows.forEach(([l, t, k], i) => { if (i % 2) { doc.setFillColor('#f3f5f8'); doc.rect(x, y + i * h, w, h, 'F'); } T(l, x + 1.5, y + i * h + h * .5 + .95, { s: 7.6, w: w * split - 2 }); T(t, x + w - 1.5, y + i * h + h * .5 + .95, { s: 7.8, b: 1, c: k ? NAVY : '#111111', a: 'right', w: w * (1 - split) + 1 }); }); box(x, y, w, rows.length * h); return y + rows.length * h; };
  const cw = 91.5, xb = X + W - cw, star = id => (isCalc(arcandraFields[id]) ? ' (calculated)' : '');
  const row = id => [lbl(arcandraFields[id]) + star(id), showU(id)];
  const proc = [['Fluid', `${arcandraState.v.fluid || ''}${arcandraState.v.fluid ? ', ' : ''}${phaseName().toLowerCase()}`], row('p'), ...(isRO() ? [row('p2')] : []), row('t'), row('patm'), [lbl(arcandraFields.dp) + (isRO() ? '' : star('dp')), showU('dp')], row('qmax'), ...['qnorm', 'qmin'].filter(q => arcandraState.v[q]).map(row)];
  const ph = { liquid: ['rhoL', 'muL', ...(arcandraState.v.pv ? ['pv'] : []), ...(isRO() && arcandraState.v.pc ? ['pc'] : [])], gas: [...(arcandraState.v.gm === 'mw' ? ['mw', 'z', 'zb'] : []), 'rhoG', 'rhoB', 'pb', 'tb', 'kG', 'muG'], steam: ['rhoS', 'kS', 'muS'] }[arcandraState.v.phase];
  proc.push(...ph.map(row));
  const P = arcandraPipes.find(p => String(p[0]) === arcandraState.v.nps);
  const mat = (m, a) => arcandraMaterials[m][1] ? arcandraMaterials[m][0] : a === 'oa' && arcandraState.v.omn.trim() ? arcandraState.v.omn.trim() : `${show(a)} ${arcandraState.u[a]}`;
  const pipe = [['Pipe', P ? `NPS ${P[0]}, ${/^\d/.test(arcandraState.v.sch) ? 'Sch ' : ''}${arcandraState.v.sch}` : 'Custom'], ['Flange class', arcandraState.v.fc], row('id'), row('wall'), ['Pipe material', mat(arcandraState.v.pm, 'pa')], ['Plate material', mat(arcandraState.v.om, 'oa')], ...(isRO() ? [['Plate type', arcandraState.v.rp === 'thick' ? 'Thick, square edge' : 'Thin, sharp edge']] : [['Pressure taps', TAPN[tapsOf(arcandraState.v)]]]), row('te'), ...(isRO() && arcandraState.v.rp === 'thick' ? [] : [row('ee')]), ...(isRO() || arcandraState.v.hole === 'none' ? [] : [[arcandraState.v.hole === 'drain' ? 'Drain hole (bottom of plate)' : 'Vent hole (top of plate)', showU('dk')]])];
  bar('Process and fluid data', X, y, cw); const ya = table(proc, X, y + 5, cw);
  bar('Pipe and plate', xb, y, cw); let yb = table(pipe, xb, y + 5, cw) + 2;
  bar('Results at maximum flow', xb, yb, cw); yb = table(arcandraResultRows().filter(r => !/^(Differential|Velocity of)/.test(r[0])), xb, yb + 5, cw);
  // flow table under the shorter left column
  let yl = ya + 2; const t = arcandraFlowRows(), n = t.head.length - 1, h = rh, c0 = 37, cc = (cw - c0) / n;
  bar('Performance', X, yl, cw); yl += 5; [t.head, ...t.rows].forEach((r, i) => { if (!i) { doc.setFillColor('#e8ecf2'); doc.rect(X, yl, cw, h, 'F'); } r.forEach((q, j) => T(q, j ? X + c0 + cc * j - 1.5 : X + 1.5, yl + i * h + h * .5 + .95, { s: 7.4, b: !i || j, a: j ? 'right' : undefined, w: j ? cc - 2 : c0 - 2 })); }); box(X, yl, cw, h * (t.rows.length + 1)); yl += h * (t.rows.length + 1);
  y = Math.max(yl, yb) + 2;
  // drawing takes the height that is left above checks, remarks and approval
  doc.setFont('Sheet', 'normal'); doc.setFontSize(7);
  const ck = arcandraResult.checks.map(([s, q]) => [s, doc.splitTextToSize(okc(q), W / 2 - 15)]), half = Math.ceil(ck.length / 2), hs = a => a.reduce((n, c) => n + c[1].length * 3 + .9, 0), ckH = Math.max(hs(ck.slice(0, half)), hs(ck.slice(half))) + 1.5, AP = 252;
  const dh = Math.min(76, AP - 2 - ckH - 7 - y - 5); const PW = 121; bar('Orifice plate', X, y, PW); bar('Pressure along the pipe', X + PW + 2, y, W - PW - 2); y += 5; box(X, y, PW, dh); box(X + PW + 2, y, W - PW - 2, dh);
  const k = Math.min((dh - 2) / 330, (PW - 2) / 764), dx = X + (PW - 764 * k) / 2, dy = y + (dh - 330 * k) / 2, m = arcandraModel(); arcandraDrawSection(arcandraPdfPen(doc, dx, dy, k), m); arcandraDrawFront(arcandraPdfPen(doc, dx + 464 * k, dy, k), m);
  const ck2 = .176; arcandraDrawCurve(arcandraPdfPen(doc, X + PW + 2.5, y + .5, ck2), arcandraCurve(), (W - PW - 3) / ck2, (dh - 1) / ck2); y += dh + 2;
  bar(`${isRO() ? 'Checks for the restriction orifice' : `Checks to ${stdName()}`}: ${STAT[arcandraResult.status].toLowerCase()}`, X, y, W); y += 5; box(X, y, W, ckH);
  let cy = y + 3.4; ck.forEach(([s, q], i) => { if (i === half) cy = y + 3.4; const x = X + (i < half ? 0 : W / 2); T({ pass: 'OK', warn: 'Warning', fail: 'FAIL', info: 'Note' }[s], x + 1.5, cy, { s: 7, b: 1, c: { pass: '#1d6b34', warn: '#8a5300', fail: '#b3261e', info: '#444444' }[s] }); q.forEach((l, n) => T(l, x + 13, cy + n * 3, { s: 7 })); cy += q.length * 3 + .9; }); 
  // notes on the left: typed notes sit on the ruled lines, the rest stays blank for handwriting
  const NW = 70, NL = 7, NP = 4.15; bar('Notes', X, AP, NW); box(X, AP + 5, NW, 31);
  let ns = 7.8, nl = []; let note = (arcandraState.v.notes || '').replace(/[^\S\n]+/g, ' ').trim(); if (note.split('\n').length > NL) note = note.replace(/\s+/g, ' '); note = note.split('\n').map(okc).join('\n');
  if (note) do { doc.setFont('Sheet', 'normal'); doc.setFontSize(ns); nl = doc.splitTextToSize(note, NW - 5); ns -= .2; } while (nl.length > NL && ns > 4);
  for (let i = 0; i < NL; i++) { const ly = AP + 9.1 + i * NP; doc.setDrawColor(LINE); doc.setLineWidth(.15); doc.line(X + 2, ly, X + NW - 2, ly); if (nl[i]) T(nl[i], X + 2.5, ly - .9, { s: ns + .2 }); }
  // approval on the right
  const ax = X + NW + 3, aw = (X2 - ax) / 4; bar('Approval', ax, AP, X2 - ax);
  ['Prepared by', 'Reviewed by', 'Reviewed by', 'Approved by'].forEach((q, i) => { const x = ax + i * aw; box(x, AP + 5, aw, 5, '#e8ecf2'); T(q, x + aw / 2, AP + 8.5, { b: 1, s: 7.6, a: 'center' }); box(x, AP + 10, aw, 14); box(x, AP + 24, aw, 6); T('Name', x + 1, AP + 27.9, { s: 6.8 }); box(x, AP + 30, aw, 6); T('Date', x + 1, AP + 33.9, { s: 6.8 }); });
  T(`Orifice Plate Sizing Sheet v${arcandraVersion}`, X, 291.8, { s: 6.8, c: '#555555' }); T('Page 1 of 1', X2, 291.8, { s: 6.8, c: '#555555', a: 'right' });
  doc.setProperties({ title: `Orifice Plate Sizing Sheet ${okc(arcandraState.v.tag)}` }); return doc;
}
const fileTag = () => 'Orifice ' + (arcandraState.v.tag.trim() || 'calculation').replace(/[^\w.-]+/g, '-');
const fname = () => `${fileTag()}.pdf`;
function arcandraGive(filename, blob, quiet) { // normal browser download
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  if (!quiet) arcandraToast(`Saved ${filename}.`);
}
const needRes = () => { if (arcandraResult.res) return true; arcandraToast('Complete the inputs first. ' + arcandraResult.err); return false; };

/* ===== Start ===== */
arcandraBuildForm(); $('v-param').innerHTML = arcandraPages.param; $('v-std').innerHTML = arcandraPages.std; arcandraView(); addEventListener('hashchange', () => { arcandraView(); scrollTo(0, 0); });
try { const d = JSON.parse(stored('draft')); if (d && d.v && d.u) arcandraState = arcandraClean(d); } catch (e) { }
arcandraStore.load(); arcandraPaint(true); arcandraList();
$('form').addEventListener('input', arcandraOnInput);
$('form').addEventListener('submit', e => e.preventDefault());
$('form').addEventListener('focusout', e => { const f = arcandraFields[e.target.id]; if (f && isNum(f) && !e.target.readOnly) { const x = num(e.target.value); if (isFinite(x) && /,/.test(e.target.value)) { arcandraState.v[f.id] = e.target.value = String(x); arcandraPaint(); } } });
$('b-save').onclick = arcandraSave;
$('b-new').onclick = () => {
  const old = arcandraState, n = blank(arcandraState.v.phase, isRO()); n.u = { ...arcandraState.u }; n.v = { ...arcandraState.v, tag: '', service: '', notes: '', date: today() };
  for (const id of ['fluid', 'p', 'p2', 'pc', 't', 'dp', 'qmax', 'qnorm', 'qmin', 'bore', 'rhoL', 'muL', 'pv', 'mw', 'z', 'zb', 'rhoG', 'rhoB', 'kG', 'muG', 'rhoS', 'kS', 'muS']) n.v[id] = '';
  n.v.mode = 'size'; n.sample = false; arcandraState = n; arcandraPaint(true); $('tag').focus(); arcandraToast('New calculation started.', () => { arcandraState = old; schFor = null; arcandraPaint(true); });
};
$('b-hist').onclick = () => { arcandraList(); $('hist').showModal(); };
// opens the PDF with the print dialog, or downloads it if the browser blocks the new tab
$('b-print').onclick = () => { if (!needRes()) return; let b; try { const d = arcandraMakePdf(); d.autoPrint(); b = d.output('blob'); } catch (e) { arcandraToast('The PDF could not be made: ' + e.message); return; } if (!window.open(URL.createObjectURL(b), '_blank')) arcandraGive(fname(), b); };
$('b-open').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (Array.isArray(d.list)) { arcandraToast('This is a history backup. Use Import backup in History.'); return; } if (!valid(d.calc)) throw 0; arcandraLoadCalc(d.calc, 'Opened'); }
  catch (x) { arcandraToast('That file is not a calculation saved by this calculator.'); }
};
$('units').addEventListener('click', e => { const k = e.target.dataset.sys; if (!k) return; const was = arcandraState.sample; const to = { ...(k === 'SI' ? SI : US) }; if (isRO()) to.dp = roDp(to.dp); for (const id in to) arcandraSetUnit(id, to[id]); for (const q of ['qmax', 'qnorm', 'qmin']) arcandraSetUnit(q, FU[k][arcandraState.v.phase]); touch(); arcandraState.sample = was; arcandraPaint(true); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(arcandraPaintCurve, 120); });
$('q').oninput = arcandraList; $('h-close').onclick = () => $('hist').close();
$('hl').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.open) arcandraOpenRec(b.dataset.open); else { const r = arcandraStore.list.find(x => x.id === b.dataset.del); arcandraStore.del(b.dataset.del).catch(() => arcandraToast('Could not delete it from your account. Try again.')); $('hist').close(); arcandraToast(`Deleted ${r.sum.tag || 'untagged'} rev ${r.rev}.`, () => { arcandraStore.put(r).then(() => { arcandraStore.list.sort((a, b) => b.at < a.at ? -1 : 1); arcandraList(); }).catch(() => { }); }); } };
$('tundo').onclick = () => { $('toast').hidden = true; undoFn?.(); };
$('h-exp').onclick = () => arcandraGive(`orifice-history-${today()}.json`, new Blob([JSON.stringify({ app: 'arcandra-orifice-sizing', version: arcandraVersion, list: arcandraStore.list.slice() }, null, 1)], { type: 'application/json' }));
$('h-imp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('hist').close(); try { const d = JSON.parse(await f.text()), have = new Set(arcandraStore.list.map(r => r.id)), add = d.list.filter(r => valid(r) && !have.has(r.id)); for (const r of add) await arcandraStore.put(r); arcandraStore.list.sort((a, b) => b.at < a.at ? -1 : 1); arcandraStore.keep(); arcandraList(); arcandraToast(`Imported ${add.length} calculation${add.length === 1 ? '' : 's'}.`); } catch (x) { arcandraToast('That file is not a backup from this calculator.'); } };
