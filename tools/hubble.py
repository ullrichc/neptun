"""Reduce the 11 F467M latitude/longitude grids from HST NDS-2018 (CC BY 4.0).
Use python tools/hubble.py [folder with diff0.fits ... diff10.fits].
Wong et al., Icarus 2022 tables 3–5 and GRL 2026. Data DOI 10.17909/99vs-b998.
"""
from pathlib import Path
import numpy as np
from urllib.request import urlopen
import gzip, io, json, sys
BASE=Path(__file__).resolve().parents[1]/'assets'
OBS='20180910ut020459 20181105ut133727 20190929ut120711 20200107ut224424 20200623ut054649 20200820ut052041 20201212ut193405 20210906ut234330 20220105ut095913 20220529ut013236 20220919ut181148'.split()
# Centers in column coordinates (degrees increasing from left). Serve to align
# views only. Last is the prior view, no detection. The first is a weak signal.
AIM=[210,310,206.25,247,170,181.5,122.25,167.25,201,75.5,75.5]
# Latitude (planetographic north), 1 sigma error, E-W / N-S FWHM km and errors,
# west drift m/s with error and F467M contrast against local background (%).
PARAMS=[
[19.75,2.00,10597,1834,4393,941,None,None,-6.5],
[20.36,0.11,10546,395,4109,206,288.7,4.2,-12.2],
[17.36,0.08,6285,212,3937,56,332.9,2.7,-14.2],
[16.44,0.08,6594,114,3709,39,333.5,72.8,-16.8],
[17.56,0.07,6656,54,4019,28,319.6,34.8,-18.7],
[17.48,0.20,6841,139,4048,129,328.6,5.7,-17.5],
[16.05,0.07,7031,69,3767,55,346.7,0.7,-16.6]]
def read_grid(i):
    url='https://archive.stsci.edu/hlsps/nds-2018/hlsp_nds-2018_hst_wfc3-uvis_neptune-'+OBS[i]+'_f467m_v1_global-diffmap.fits'
    source=(Path(sys.argv[1])/f'diff{i}.fits').open('rb') if len(sys.argv)>1 else urlopen(url,timeout=140)
    cards={}
    with source as fp:
        while 'END' not in cards:
            b=fp.read(2880)
            if len(b)!=2880:raise ValueError('FITS header missing')
            for k in range(0,len(b),80):
                c=b[k:k+80].decode('ascii')
                key=c[:8].strip()
                cards.setdefault(key,c[10:30].strip().strip("'"))
                if key=='END':break
        assert cards['BITPIX']=='-32' and cards['NAXIS1']=='1441' and cards['NAXIS2']=='721'
        grid=np.frombuffer(fp.read(1441*721*4),dtype='>f4').reshape((721,1441))
    # Half-degree bins, 0.25, 0.75, ... in each direction. Require every input
    # to be covered. Zero reserves the missing-data code, delta I/F=0 maps to 128.
    block=sum(grid[y:y+719:2,x:x+1439:2]*([1,2,1][x]*[1,2,1][y])/16 for y in range(3) for x in range(3))
    packed=np.where(np.isfinite(block),np.clip(np.rint(block*1200)+128,1,255),0).astype(np.uint8)
    assert packed.shape==(360,720) and .60<np.mean(packed!=0)<.90
    return packed,dict(start=cards['MOSDATE0'],stop=cards['MOSDATE1'],left=float(cards['LON_LEFT']),aim=AIM[i],params=PARAMS[i] if i<7 else [],file=url)
maps,meta=zip(*(read_grid(i) for i in range(len(OBS))))
out=gzip.compress(b''.join(g.tobytes() for g in maps),compresslevel=9,mtime=0)
(BASE/'hubble.bin').write_bytes(out)
(BASE/'hubble.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf8')
print(len(meta),'maps',len(out),'bytes')
