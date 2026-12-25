"""Reduce HST spectra and OPAL global maps to two compact browser inputs.

Run on demand, never at page load. Requires numpy, scipy, astropy and
colour-science. See CLOUDS.md for provenance, limitations and commands.
"""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
from functools import lru_cache
import gzip, json, re, hashlib, argparse
from urllib.request import urlopen, Request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from astropy.io import fits
from astropy.io.votable import parse_single_table
import warnings
warnings.filterwarnings("ignore",message=".*Matplotlib.*")
import colour
from scipy.ndimage import gaussian_filter1d
def spectrum(path):
    with fits.open(path) as cube:
        w=cube["WAVELENGTH"].data.astype(float)
        # Exclude sky and the outermost limb pixels from the average.
        good=(np.abs(cube["LAT_CENTRIC"].data)<=35)&(cube["MU_OBS_COS"].data>.12)&(cube["MUZ_SUN_COS"].data>0)
        s=cube["SCI"].data[:,good].astype(float)
        return w,np.mean(s,axis=1)
def reference(cache,planet):
    if planet=='uranus':
        return spectrum(cache/'stis2002.fits')
    if planet=='neptune':
        with ZipFile(cache/'neptune-stis.zip') as archive:
            path=next(i for i in archive.namelist() if i.endswith('/hnbr_navbp.fits.gz'))
            return spectrum(BytesIO(gzip.decompress(archive.read(path))))
    raise ValueError(planet)

def spectral_matrix(cache,ref,red='F657N'):
    cmf='CIE 2015 10 Degree Standard Observer'
    # Projection of three band averages. Interpolation of their ratios to
    # a reference spectrum is linear, so a single 3x3 matrix suffices.
    w,albedo=ref
    def response(name):
        tab=parse_single_table(cache/(name+".dat")).array
        t=np.interp(w,np.asarray(tab["Wavelength"])*.1,np.asarray(tab["Transmission"]),left=0,right=0)
        return t/np.sum(t)
    f=np.array([response(n) for n in ('F467M','F547M',red)])
    pivot=f@w
    average=f@albedo
    correction=np.stack([np.interp(w,pivot,e) for e in np.eye(3)],axis=-1)
    shape=colour.SpectralShape(390,830,1)
    obs=colour.MSDS_CMFS[cmf].copy().align(shape)
    xyz=np.array([np.interp(w,obs.wavelengths,c,left=0,right=0) for c in obs.values.T])
    solar=np.loadtxt(cache/'ASTMG173.csv',delimiter=',',skiprows=2,usecols=(0,1))
    power=np.interp(w,solar[:,0],solar[:,1])
    xyz*=power/(xyz[1]@power)
    xyzrgb=colour.RGB_COLOURSPACES['sRGB'].matrix_XYZ_to_RGB
    return xyzrgb@xyz@(albedo[:,None]*correction/average),pivot,average
def check_inputs(cache,manifest,allow_fetch):
    def checked(item):
        name,src=item
        if Path(name).name!=name:
            raise ValueError(name)
        file=cache/name
        missing=not file.is_file()
        if missing:
            if not allow_fetch:
                raise FileNotFoundError(f"{name} missing. Pass --fetch to retrieve the pinned inputs.")
            if not src["url"].startswith("https://"):
                raise ValueError(src["url"])
            with urlopen(Request(src["url"],headers={"User-Agent":"IceGiants/1.0 HST data reduction"}),timeout=120) as stream:
                raw=stream.read()
        else:
            raw=file.read_bytes()
        if hashlib.sha256(raw).hexdigest()!=src["sha256"]:
            raise ValueError(f"{name}: source changed, verify it before updating visible-sources.json")
        if missing:
            file.write_bytes(raw)
    cache.mkdir(exist_ok=True,parents=True)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(checked,manifest['inputs'].items()))

lat=np.linspace(-90,90,361)

def load_visits(cache,manifest):
    # Work in planetographic latitude and east longitude throughout.
    # Convert the FITS count rates to dimensionless radiance factors (I/F).
    @lru_cache(maxsize=4)
    def maps(visit):
        cycle,rotation=visit[:-1],visit[-1]
        entry=manifest["visits"][cycle]
        notes=(cache/entry["guide"]).read_text(encoding="latin-1").lower()
        bands={}
        for line in notes.splitlines():
            if re.match(r'^f(46|54|65)',line):
                name,k,scale,*_=line.split()
                bands.setdefault(name,[]).append((float(k),float(scale)))
        files=sorted((code[-5:],file) for code,file in entry["files"].items() if code[4]==rotation)
        def band(name,file):
            k,f=bands[name][-1 if rotation=='b' else 0]
            m=fits.getdata(cache/file)
            if m.shape!=(361,721):
                raise ValueError(file)
            if "right edge = 0" in notes:
                m=m[:,::-1]
            m=m[::-1,:720].astype(float)*f
            if 'left edge = 180' not in notes:
                m=np.roll(m,360,axis=1)
            m[(m<=.0001)|~np.isfinite(m)]=np.nan
            return m,k
        data,k=zip(*(band(*item) for item in files))
        if len(k)!=3:
            raise ValueError((visit,files))
        return np.stack(data),np.array(k)
    return maps

def smooth(a,b,x):
    v=np.clip((x-a)/(b-a),0,1)
    return v*v*(3-2*v)

def blend(south,north,a,b):
    f=smooth(a,b,lat)[:,None]
    return np.where(f<=0,south,np.where(f>=1,north,(1-f)*south+f*north))

def bands_for(maps,planet):
    @lru_cache(maxsize=None)
    def median(visit):
        with warnings.catch_warnings():
            warnings.filterwarnings('ignore',message='All-NaN slice')
            return np.nanmedian(maps(visit)[0],axis=2).T
    if planet=='uranus':
        # The south has turned out of view. Follow successively earlier
        # phases of the season towards the south. The 2014 red filter
        # differs. Only carry its fractional variations across the overlap.
        baseline=.55*median('34a')+.15*(median('33a')+median('33b'))+.075*(median('32a')+median('32b'))
        def relative(visit):
            eq=(lat>=8)&(lat<=18)
            b=median(visit)
            return b*np.median(baseline[eq]/b[eq],axis=0)
        data=blend(relative('22a'),relative('26a'),-22,-12)
        data=blend(data,.5*(relative('29a')+relative('31a')),-4,4)
        data=blend(data,baseline,1,7)
        # No reflection of the illuminated polar hood onto the unseen pole.
        data=blend(np.mean(data[(lat>=-34)&(lat<=-29)],axis=0),data,-40,-30)
        hold='34b'
        test=(lat>=6)&(lat<=86)
    elif planet=='neptune':
        data=.60*median('33a')+.25*median('32b')+.15*median('31a')
        # Omit the limb-correction artefacts on the poorly visible north.
        data=blend(data,np.mean(data[(lat>=27)&(lat<=33)],axis=0),33,44)
        hold='33b'
        test=(lat>=-86)&(lat<=33)
    else:
        raise ValueError(planet)
    if not np.all(np.isfinite(data)):
        raise ValueError('Missing data within adopted latitude range')
    data=gaussian_filter1d(data,1.3,axis=0,mode='nearest')
    error=np.sqrt(np.mean((data[test]-median(hold)[test])**2,axis=0))
    if not np.all(error<.012):
        raise ValueError(f"Held-out rotation {hold}: {error}")
    print(f"{planet} {hold} RMS by band (B G R) {error.round(5)}")
    return data,maps(hold[:-1]+'a')[1]

def ice_tracers(maps,planet):
    # Sparse positive residuals in the 657-nm channel. Avoid the polar
    # limbs, missing seams, and very broad photometric variations.
    # These are examples from different years, never a single weather map.
    u=planet=='uranus'
    examples=[('32a',12,53),('33a',10,49),('33b',12,48),('26a',21,49)] if u else [
        ('25a',-52,34),('26a',-47,35),('33a',-55,26),('22a',-53,-29)]
    def high(visit,south,north):
        red=maps(visit)[0][2]
        with warnings.catch_warnings():
            warnings.filterwarnings('ignore',message='All-NaN slice')
            diff=red-np.nanmedian(red,axis=1)[:,None]
        excess=np.nan_to_num(diff,nan=0.)
        local=gaussian_filter1d(excess,18,axis=1,mode='wrap')
        small=gaussian_filter1d(excess-.72*np.maximum(local,0),1.3,axis=1,mode='wrap')
        small=gaussian_filter1d(small,1.0,axis=0)
        mask=smooth(south,south+4,lat)*smooth(north,north-4,lat)
        a,b=(.006,.021) if u else (.012,.13)
        return mask[:,None]*np.clip((small-a)/(b-a),0,1)
    fields=[high(*params) for params in examples]
    # Preserve separate tracers. The simulation samples two adjacent
    # populations with complementary weights, never a maximum over years.
    raw=np.stack(fields,axis=-1)
    # Half-degree input oversamples WFC3. Filter before sampling every degree.
    cloud=gaussian_filter1d(raw,1.25,axis=1,mode='wrap')
    cloud=gaussian_filter1d(cloud,.86,axis=0)[::2,::2]
    packed=np.rint(np.clip(cloud,0,1)*255).astype('uint8')
    packed[packed<2]=0
    print('Tracers',[(v[0],round(float(t.max()),3),int((t>.1).sum())) for v,t in zip(examples,fields)],
          'nonzero',np.count_nonzero(packed),'peak',packed.max())
    return packed

def sparse_runs(a):
    flat=a.flatten()
    starts=np.flatnonzero((flat>0)&(np.r_[0,flat[:-1]]==0))
    ends=np.flatnonzero((flat>0)&(np.r_[flat[1:],0]==0))+1
    return [[int(i),*flat[i:j].tolist()] for i,j in zip(starts,ends)]

def south_polar_wave(blue):
    # Fit the zonal wavenumber-one displacement of Neptune's blue minimum.
    # Work in east-positive OPAL coordinates. Suppress mosaic seams along
    # longitude and discard profiles with minima outside the search window.
    select=(lat>=-70)&(lat<=-54)
    band=blue[select]
    sample=lat[select]
    mean=np.median(band,axis=1)
    avg=gaussian_filter1d(band/np.mean(band,axis=0),2.4,axis=0)
    avg=gaussian_filter1d(avg,8.0,axis=1,mode='wrap')
    k=avg.argmin(axis=0)
    valid=(k>0)&(k<len(sample)-1)
    if valid.sum()<600:
        raise ValueError('Insufficient SPW coverage')
    deg=np.deg2rad(np.arange(-180,180,.5))
    fit=np.column_stack([np.ones(720),np.cos(deg),np.sin(deg)])
    offset,x,y=np.linalg.lstsq(fit[valid],sample[k][valid],rcond=None)[0]
    return np.array([sample[mean.argmin()],np.hypot(x,y),np.degrees(np.arctan2(y,x))]).round(2)

def compute(cache,manifest,verbose=False):
    name=manifest['planet']
    maps=load_visits(cache,manifest)
    zonal,k=bands_for(maps,name)
    cloud=ice_tracers(maps,name)
    mat,pivot,expected=spectral_matrix(cache,reference(cache,name))
    levels=np.rint(zonal*10000).astype(int)
    compact={'minnaert':k.tolist(),'matrix':mat.round(8).tolist(),'bands':levels.tolist(),'runs':[sparse_runs(cloud[:,:,i]) for i in range(cloud.shape[2])]}
    if name=='neptune':
        wave=south_polar_wave(maps('33a')[0][0])
        check=south_polar_wave(maps('33b')[0][0])
        print('SPW [latitude, amplitude, phase] degrees',wave,'held-out',check)
        # A check for an unstable fit, not a quoted uncertainty. The two
        # visits differ in amplitude (1.45 versus 2.15 degrees).
        if (abs(check[0]-wave[0])>2 or abs(check[1]-wave[1])>1
                or min(check[1],wave[1])<.5 or abs((check[2]-wave[2]+180)%360-180)>30):
            raise ValueError('SPW disagreement between visits')
        compact['wave']=wave.tolist()
    if verbose:
        print('Filter centres (nm)',pivot.round(3),'Reference I/F',expected.round(4))
        for y in range(-90,91,5):
            i=(y+90)*2
            print(f"{y:3d}",levels[i],np.rint(colour.cctf_encoding(1.24*mat@zonal[i])*255).astype(int),cloud[i//2].max())
    parts=['// Generated from HST observations with tools/visible.py. See CLOUDS.md.',
           '// I/F × 10,000 in F467M, F547M, F657N order. South to north every half degree.',
           '// Uranus alone uses relative F658N variations from 2014 for southern coverage.',
           '// Four distinct populations. Each run starts with an offset in its 360 × 181 grid.',
           'export const VISIBLE=Object.freeze({']
    for key,v in compact.items():
        def row(t):
            return json.dumps(t,separators=(',',':'),allow_nan=False)
        line=row(v) if key in ['minnaert','matrix','wave'] else '[\n    '+',\n    '.join(row(t) for t in v)+'\n  ]'
        if key=='runs':
            line='[\n    '+',\n    '.join('[\n      '+',\n      '.join(row(t) for t in frame)+'\n    ]' for frame in v)+'\n  ]'
        parts.append('  '+key+':'+line+',')
    return '\n'.join(parts+['});',''])

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--fetch',action='store_true')
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--verbose',action='store_true')
    args=parser.parse_args()
    base=Path(__file__).resolve().parents[1]
    manifest=json.loads((base/'tools/visible-sources.json').read_text(encoding='utf-8'))
    check_inputs(args.cache,manifest,args.fetch)
    data=compute(args.cache,manifest,args.verbose)
    target=base/'src/sky-observations.js'
    if args.check:
        if data!=target.read_text(encoding='utf-8'):
            raise ValueError(f"{target.name} is out of date")
    else:
        target.write_text(data,encoding='utf-8',newline='\n')
    print(f"{target.name} {len(data)} characters")
if __name__=='__main__':
    main()
