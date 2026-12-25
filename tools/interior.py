"""Numerical radial sections for the cutaway. Python 3, numpy, Pillow and pypdf.
Source tables, B. Militzer 2025, doi:10.5281/zenodo.15848859, CC BY 4.0.
Independent approximate curves from Morf & Helled, doi:10.1051/0004-6361/202556911,
figs. 4, 5 and A.3. We also integrate an enclosed mass and hydrostatic pressure.
Run from neptun/, after downloading the files listed in the README.
"""
from pathlib import Path
import numpy as np
from pypdf import PdfReader
import hashlib, gzip, json

src=Path('../pruefung')
r_eq, r_mean, gm = 24764., 24622., 6835099.97
out={}
def put(key,rows,bounds):
    assert np.all(np.diff(rows[:,0])<0)
    assert np.all(np.diff(rows[:,2])<=1.e-10)
    assert np.all(np.diff(rows[:,3])>0)
    assert np.all(rows[:,4]>0)
    out[key]={'bounds':bounds,'rows':[[float('%.10g'%a) if i!=5 or a>0 else None for i,a in enumerate(r)] for r in rows]}

for name,expected in [('N124','8B0AB4917D94260CDFD631AE7E8BA60F'),('N126','C545919226189A237BBEF8EACED8F3E4')]:
    f=src/'interior'/(name+'_layers_EOS_mrt_with_header.txt')
    assert hashlib.md5(f.read_bytes()).hexdigest().upper()==expected
    d=np.loadtxt([s for s in f.read_text().splitlines() if s.split() and s.split()[0].isnumeric()])
    assert d.shape==(4097,9)
    # Equatorial and volume radii (in equatorial radii), mass below,
    # pressure in GPa, shell density in g/cc (col. 6), T in K. Zero T denotes no model.
    data=d[:,[1,2,4,5,6,8]]
    if name=='N124':
        outer=data[:101][::5].copy()
    put(name,data,list(d[[896,2432,3584],1]))

# Read coordinates of plotted data, discarding keys and insets. Do not copy artwork.
morf=src/'morf.pdf'
assert hashlib.sha256(morf.read_bytes()).hexdigest().upper()=='9C58AB7B39446A56FD88CAFEB42A20CB289A3FC827A9EF7F209DB72FBDA3F016'
doc=PdfReader(morf)
D=np.asarray(doc.pages[6].images[0].image)[:900,:,:3]
T=np.asarray(doc.pages[10].images[2].image)[755:,:,:3]
assert D.shape==(900,1280,3) and T.shape==(684,1280,3)
colors=[[31,119,180],[255,127,14],[44,160,44],[214,39,40]]
def extract(img,col):
    y,x=np.nonzero((img==col).all(2))
    if img is D:
        good=~(((x>350)&(x<510)&(y<305))|((x>830)&(y<345)))
        x0,x1,y0,v=183.5,1236.5,823.5,1/44.858
    else:
        good=(y>40)&~((x>966)&(y<325))
        x0,x1,y0,v=219.5,1236.5,555.,10000/181.75
    x=x[good];y=y[good]
    q=np.unique(x)
    return (q-x0)/(x1-x0), np.array([(y0-np.median(y[x==i]))*v for i in q])

def accum(x,y):
    return np.r_[0,np.cumsum(.5*(y[:-1]+y[1:])*np.diff(x))]

# Rounded centre values and selected radius markers as given in fig. 4.
center=[(18.4,18000,1300),(10.9,28000,1600),(5.8,12000,910),(6.2,13000,950)]
marks=[[.81,.50],[.86,.41],[.71],[.75,.58]]
for n,c in enumerate(colors):
    rho0,temp0,p0=center[n]
    # The curves overlap near the outer edge. Use the already resolved N4 curve
    # where N1/N2 vanish behind it. The plotted resolution does not resolve 1 bar.
    # Join to our N124 boundary column at ~63 bar to avoid spurious vacuum.
    x=np.r_[np.arange(0,.981,.0025),outer[::-1,0]]
    def estimate(data,z0,col):
        q,u=extract(data,c)
        if data is D and q[-1]<.97:
            qr,ur=extract(data,colors[3])
            extra=qr>q[-1]
            q,u=np.r_[q,qr[extra]],np.r_[u,ur[extra]]
        a=(q>.004)&(q<.981)
        return np.interp(x,np.r_[0,q[a],outer[::-1,0]],np.r_[z0,u[a],outer[::-1,col]])
    rho=estimate(D,rho0,4)
    temp=estimate(T,temp0,5)
    assert np.min(rho)>0
    # Normalise the integrated mass fraction, preserving the estimated densities.
    r=x*r_mean # km
    m=accum(r,4*np.pi*r*r*rho*1.e12) # kg
    ratio=m[-1]/(gm*1.e9/6.67430e-11)
    m/=m[-1]
    g=gm*1.e3*m/np.maximum(.01,r*r)
    p=.0001+accum(-r[::-1],(g*rho)[::-1])*1.e-3 # GPa from 1 bar
    print('N'+str(n+1),'M/Mref',round(ratio,4),'Pc',round(p[-1]),'vs.',p0,'P+T',[(b,round(float(np.interp(b,x,p[::-1])),1),round(float(np.interp(b,x,temp)))) for b in marks[n]])
    assert .97<ratio<1.03 and .9<p[-1]/p0<1.1
    put('N'+str(n+1),np.column_stack([x,r/r_eq,m,p[::-1],rho,temp])[::-1],marks[n])

dest=Path('assets/interior.bin')
dest.write_bytes(gzip.compress(json.dumps(out,separators=(',',':'),allow_nan=False).encode(),mtime=0))
print(dest.stat().st_size)
