"""Read the Figure 6 vector coordinates. Source (download separately):
https://arxiv.org/pdf/2605.19875 (May 20, 2026). No figure reproduction.
Run with Python and pdfplumber. Output pressure levels in bar, temperatures
and graph uncertainty intervals in K. Digitized medians are approximate.
"""
import json,sys
from pathlib import Path
import pdfplumber
BASE=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else BASE.parent/'pruefung'/'alma.pdf'
with pdfplumber.open(src) as doc:
    page=doc.pages[6]
    data=dict(doi='10.1051/0004-6361/202557802',source='https://arxiv.org/abs/2605.19875',figure=6,epoch=2016,
       p=[.004,.01,.04,.1,.4,1],lat=[-90,-80,-64,-52,-43,-32,-20,-10,0,12,26,37,53],levels=[])
    panels=[r for r in page.rects if r['x0']>320 and r['width']>180]
    assert len(panels)==6
    for i,frame in enumerate(panels):
        top=frame['top'];bot=frame['bottom']
        ticks=[x['x0'] for x in page.lines if x['x0']>335 and abs(x['top']-bot)<.001 and 2.3<x['height']<2.6]
        assert len(ticks)==8
        def latitude(x):return round((x-ticks[4])*140/(ticks[7]-ticks[0]))
        def k(y):return round([120,90,80,80,80,80][i]-40*(y-top)/(bot-top),1)
        level=[]
        for kind,objects in [('poly',page.rects),('points',page.curves)]:
            dots=sorted([((x['x0']+x['x1'])/2,(x['top']+x['bottom'])/2) for x in objects if x['x0']>320 and 3.8<x['height']<4.4 and top<=x['top']<bot])
            if not dots:assert kind=='points' and i==5;break
            assert len(dots)==13
            profile=[]
            for j,(x,y) in enumerate(dots):
                assert latitude(x)==data['lat'][j]
                err=[r for r in page.lines if abs(r['x0']-x)<.02 and r['width']==0 and r['top']<y<r['bottom'] and bool(r['dash'])==(kind=='points')]
                assert len(err)==1,(x,y,k(y),kind,len(err))
                v=err[0]
                profile.append([k(y),k(v['bottom']),k(v['top'])])
            level.append(profile)
        data['levels'].append(level)
    assert data['levels'][4][0][1][0]==45.1
    print('80 S / 0.4 bar',data['levels'][4][0][1],data['levels'][4][1][1])
    (BASE/'assets'/'alma.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')
