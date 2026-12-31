# Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only
# Full ISO 5167 solutions against the fluids package, and steam against the iapws package
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
import subprocess,json,random
from fluids.flow_meter import *
from iapws import IAPWS97
random.seed(3)
(ROOT/'test/engine.cjs').write_text((ROOT/'src/engine.js').read_text(encoding='utf8').replace('/*IF97*/null',(ROOT/'src/if97.json').read_text()),encoding='utf8')
def js(code): return json.loads(subprocess.run(['node','-e',"const E=require(process.cwd()+'/test/engine.cjs');console.log(JSON.stringify("+code+"))"],cwd=ROOT,capture_output=True,text=True,check=True).stdout)
# full-solution comparison with fluids
cases=[];ref=[]
for n in range(300):
    D=random.uniform(.05,1);b=random.uniform(.15,.75);tap=random.choice(['flange','corner','d']);ph=random.choice(['liquid','gas'])
    p1=random.uniform(3e5,8e6);dp=random.uniform(2e3,6e4);rho=900 if ph=='liquid' else p1/1e5*.8;mu=1e-3 if ph=='liquid' else 1.2e-5;k=1.3
    m=differential_pressure_meter_solver(D=D,rho=rho,mu=mu,k=k,D2=b*D,P1=p1,P2=p1-dp,meter_type=ISO_5167_ORIFICE,taps={'d':'D and D/2'}.get(tap,tap),) if ph=='gas' else None
    if m is None:
        m=1.
        for _ in range(60):
            C=C_Reader_Harris_Gallagher(D,b*D,rho,mu,m,{'d':'D'}.get(tap,tap)); m=flow_meter_discharge(D,b*D,p1,p1-dp,rho,C,1.0)
    base=dict(std='iso',phase=ph,taps=tap,D20=D,alphaD=0,alphad=0,T=293.15,p1=p1,rho=rho,mu=mu,k=k)
    cases.append(base|dict(mode='flow',d20=b*D,dp=dp,flows={})); cases.append(base|dict(mode='size',dp=dp,flows={'max':m})); cases.append(base|dict(mode='dp',d20=b*D,flows={'max':m}))
    ref.append((m,b*D,dp))
(ROOT/'test/c.json').write_text(json.dumps(cases))
r=js("require(process.cwd()+'/test/c.json').map(c=>{const r=E.solve(c);return [r.max.qm,r.d,r.max.dp,r.max.loss,r.max.C]})")
e=[0,0,0]
for i,(m,d,dp) in enumerate(ref):
    e[0]=max(e[0],abs(r[3*i][0]/m-1));e[1]=max(e[1],abs(r[3*i+1][1]/d-1));e[2]=max(e[2],abs(r[3*i+2][2]/dp-1))
print('ISO vs fluids max rel err flow/bore/dp',e)
c=cases[0]; print('loss',r[0][3], dP_orifice(c['D20'],c['d20'],c['p1'],c['p1']-c['dp'],r[0][4]))
mx=[0]*4
for P,Tk in [(.1,400),(1,500),(4,673.15),(10,773.15),(16,650),(25,900),(.5,430)]:
    a=js(f"E.steam({P*1e6},{Tk},false)"); w=IAPWS97(P=P,T=Tk); k=w.w**2*w.rho/P/1e6
    mx=[max(m,abs(x/y-1)) for m,x,y in zip(mx,[a['rho'],a['k'],a['mu'],0],[w.rho,k,w.mu,1])][:3]+[0]
print('steam rho,k,mu err',mx)
for P in(.1,1,10,16): print(P,js(f"E.steam({P*1e6},0,true)")['rho']/IAPWS97(P=P,x=1).rho-1,end=' ')
print()
(ROOT/'test/c.json').unlink()
