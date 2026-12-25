"""Compute annual means for the time-lapse experiment. Requires pdfplumber.
Read the published vector graphics, not raw telescope calibrations.
Pass the two optional local inputs as [Chavez.pdf daily-LISIRD.csv].
"""
import argparse, csv, io, math, statistics, datetime as dt, json, collections
from pathlib import Path
from urllib.request import urlopen
import pdfplumber
ROOT=Path(__file__).resolve().parents[1]
PAPER='https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2023/08/STScI-01H7DN73Z4T2K5MF9AWJEYP838.pdf'
SUN='https://lasp.colorado.edu/lisird/latis/dap/composite_lyman_alpha.csv'
def read(location,src):
    if location:return Path(location).read_bytes()
    with urlopen(src,timeout=120) as f:return f.read()
parser=argparse.ArgumentParser()
parser.add_argument('paper',nargs='?')
parser.add_argument('sun',nargs='?')
args=parser.parse_args()
pdf=pdfplumber.open(io.BytesIO(read(args.paper,PAPER)))
p=pdf.pages[7]
# Fig. 8. The axes range from x=121.673 (1994) to x=491.654 (2022).
# The y axis goes up from 690.764 (0) to 587.138 (0.014).
# Count each cross or dot once by selecting one filled path per mark.
# The separate glyphs in the two legends are excluded explicitly.
lyman=collections.defaultdict(list);chavez=collections.defaultdict(list)
marks=[]
for t in p.lines+p.curves:
 if not t.get('fill') or t['top']<575:continue
 if t['object_type']=='line' and 3.94<t['height']<3.96:pass
 elif t['object_type']=='curve' and 2.35<t['width']<2.37:pass
 else:continue
 x=(t['x0']+t['x1'])*.5;y=(t['top']+t['bottom'])*.5
 if abs(x-122.18)<.01 or abs(x-495.25)<.01:continue
 yr=1994+(x-121.673)*28/(491.654-121.673)
 ifc=(690.764-y)*.014/(690.764-587.138)
 chavez[int(yr)].append(ifc)
 marks.append((yr,ifc))
with io.StringIO(read(args.sun,SUN).decode('utf-8-sig')) as f:
 series=csv.reader(f)
 next(series)
 for stamp,amount,err,k in series:
  day=dt.date(1947,1,1)+dt.timedelta(days=float(stamp))
  if dt.date(1990,1,1)<=day<=dt.date(2026,12,10) and float(amount)>0:lyman[day.year].append(float(amount))
u={yr:statistics.mean(vals)*1000 for yr,vals in lyman.items()}
c={yr:statistics.mean(vals)*1000 for yr,vals in chavez.items()}
def corr(lag):
 matching=sorted(y for y in c if y-lag in u)
 return statistics.correlation([c[i] for i in matching],[u[i-lag] for i in matching])

pdf.close()
assert len(marks)==498 and len(c)==28 and 1999 not in c
assert all(len(lyman[y])>=365 for y in range(1990,2026))
output={'years':[[y,round(u[y],4),len(lyman[y]),round(c[y],4) if y in c else None,len(chavez[y]),round(statistics.stdev(chavez[y])*1000,4) if y in c else None] for y in sorted(u)]}
print('Chavez Fig 8:',len(marks),'points',len(c),'years')
print('Pearson correlations:',[(d,round(corr(d),4)) for d in range(4)])
(ROOT/'assets'/'solar.json').write_text(json.dumps(output,indent=1)+'\n',encoding='utf-8')
