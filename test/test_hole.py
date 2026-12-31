# Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
# independent re-implementation from the published formulas, using the fluids library for C
import json,random,subprocess,math
from fluids.flow_meter import C_Reader_Harris_Gallagher as CRG
random.seed(5)
(ROOT/'test/engine.cjs').write_text((ROOT/'src/engine.js').read_text(encoding='utf8').replace('/*IF97*/null',(ROOT/'src/if97.json').read_text()),encoding='utf8')
def C(b,Re,D,t): return CRG(D,b*D,1000.,1e-3,Re*math.pi*D*1e-3/4,{'d':'D'}.get(t,t))
def eq(dm,dk,D,E,th,t,Re=4e6):
    bm=dm/D;L={'corner':0,'d':.47,'flange':.0254/D}[t]
    a=.66*bm**4.6*math.exp(-.15*L*dm/bm/dk);n=-.45+7.3*bm**4.6+.117*dm/dk;ts=92-62*bm**4.6
    r=E/dk;C2=1.08 if r<=.5 else 1.33 if r>=.9 else .7675+.625*r
    bb=bm*math.sqrt(1+C2*dk**2/dm**2);d=dm
    for _ in range(40):
        c1=C(d/D,Re,D,t)/C(bb,Re,D,t)
        d=dm/((1-bb**4)*c1**2*(1+a*(1-th/180)**n-a*(1-ts/180)**n)/(1+C2*dk**2/dm**2)**2+bm**4)**.25
    return d
cs=[]
for _ in range(200):
    D=random.uniform(.1,.9);dm=D*random.uniform(.2,.74);cs.append([dm,dm*random.uniform(.02,.1),D,D*random.uniform(.01,.05),random.choice([90,135,180]),random.choice(['flange','corner','d'])])
out=json.loads(subprocess.run(['node','-e',"const E=require(process.cwd()+'/test/engine.cjs');console.log(JSON.stringify("+json.dumps(cs)+".map(c=>E.equiv(...c))))"],cwd=ROOT,capture_output=True,text=True,check=True).stdout)
print('max rel diff',max(abs(o/eq(*c)-1) for o,c in zip(out,cs)))
print('Re ref effect on d, 3e5 vs 4e6',max(abs(eq(*c,Re=3e5)/eq(*c)-1) for c in cs))
print('d/dm range %',min(o/c[0]-1 for o,c in zip(out,cs))*100,max(o/c[0]-1 for o,c in zip(out,cs))*100, 'old eq max diff %',max(abs(o/(c[0]*(1+.55*(c[1]/c[0])**2))-1) for o,c in zip(out,cs))*100)
