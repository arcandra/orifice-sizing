# Copyright (C) 2026 arcandra. SPDX-License-Identifier: GPL-3.0-only
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
# Independent check of the restriction orifice engine against separately written equations and the fluids package
import json,random,subprocess,math
from fluids.flow_meter import C_Reader_Harris_Gallagher as RHG, dP_orifice
from scipy.optimize import brentq
random.seed(4); cases=[]
for n in range(240):
    ph=random.choice(['liquid','gas']); D=random.choice([.0525,.1023,.1541,.3048]); b=random.uniform(.1,.7); p1=random.uniform(4e5,60e5)
    cases.append(dict(phase=ph,plate=random.choice(['thin','thick']),D=D,b=b,E=random.uniform(1,3)*b*D,p1=p1,dP=p1*random.uniform(.02,.95),rho=random.uniform(600,1000) if ph=='liquid' else p1/8314.46*18/300,mu=5e-4 if ph=='liquid' else 1.2e-5,k=random.uniform(1.15,1.6),pv=random.uniform(1e3,2e5),pc=100e5))
js="const E=require(process.cwd()+'/src/engine.js'),c=JSON.parse(require('fs').readFileSync(0));console.log(JSON.stringify(c.map(x=>{const r=E.roFlow(x,x.b,x.dP);return [r.qm,r.pmin,r.limited]})))"
out=json.loads(subprocess.run(['node','-e',js],input=json.dumps(cases),cwd=ROOT,capture_output=True,text=True,check=True).stdout)
def thin(c):
    D,d,b=c['D'],c['b']*c['D'],c['b']; A=math.pi*d*d/4; q=1.
    for _ in range(8):
        C=RHG(D,d,c['rho'],c['mu'],q,taps='flange'); LR=dP_orifice(D,d,2e6,1e6,C)/1e6; x=c['dP']/LR
        if c['phase']=='liquid':
            x=min(x,c['p1']-(.96-.28*math.sqrt(c['pv']/c['pc']))*c['pv']); q=C*A*math.sqrt(2*c['rho']*x/(1-b**4))
        else:
            def f(x):
                r=1-x/c['p1']; Y=1-(.41+.35*b**4)*(1-max(r,.63))/c['k']-(.49+.45*b**4)*max(0,.63-r)/c['k']; return C*Y*A*math.sqrt(2*c['rho']*x/(1-b**4))
            top=max(f(c['p1']*i/2000) for i in range(1,2001)); xt=max(range(1,2001),key=lambda i:f(c['p1']*i/2000))*c['p1']/2000
            if x>xt:q=top;x=xt
            else:q=f(x)
    return q,min(c['p1']-c['dP'],c['p1']-x)
def thick(c):
    D,d=c['D'],c['b']*c['D']; A=math.pi*d*d/4; f=(d/D)**2;l=c['E']/d;p1,p2=c['p1'],c['p1']-c['dP']
    if c['phase']=='gas':
        k=c['k'];rc=(2/(k+1))**(k/(k-1))
        if p2/p1<=rc:return .83932*A*math.sqrt(k*p1*c['rho']*(2/(k+1))**((k+1)/(k-1))),p2
        M=math.sqrt(2/(k-1)*((p1/p2)**((k-1)/k)-1)); return .83932*A*math.sqrt(k*p1*c['rho'])*M*(1+(k-1)/2*M*M)**(-(k+1)/2/(k-1)),None
    tau=max(0,2.4-l)*10**-(.25+.535*l**8/(.05+l**7)); K=.5*(1-f)**.75+tau*(1-f)**1.375+(1-f)**2+.02*l
    Cc=1/(1+math.sqrt(.5*(1-f)**.75)); LR=min(1,K/(Cc**-2-f*f)); x=min(c['dP']/LR,p1-(.96-.28*math.sqrt(c['pv']/c['pc']))*c['pv'])
    return A*math.sqrt(2*c['rho']*x*LR/K),min(p2,p1-x)
w={}
for c,o in zip(cases,out):
    q,p=(thin if c['plate']=='thin' else thick)(c); key=c['phase']+' '+c['plate']; e=abs(o[0]/q-1); e2=abs(o[1]-p)/c['p1'] if p is not None else 0
    a=w.setdefault(key,[0,0,0,0]); a[0]+=1;a[1]=max(a[1],e);a[2]=max(a[2],e2);a[3]+=o[2]
for k,a in w.items(): print(k,'cases',a[0],'max flow diff %.1e'%a[1],'max pmin diff %.1e'%a[2],'choked/limited',a[3])
