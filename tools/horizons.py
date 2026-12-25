"""Build the offline geometric ephemeris used by the Neptune atlas (only).
JPL Horizons, Ecliptic of J2000, vector table 2 in km and km/s, times TDB.
One request at a time, cache the unedited replies outside the deployed site.
"""
import json
import re
import struct
import time
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
import math

ROOT = Path(__file__).resolve().parents[1]
EPOCH = datetime(2026, 1, 1)
END = datetime(2036, 1, 1)
CACHE = ROOT.parent / 'pruefung' / f'horizons-{EPOCH.year}-{END.year-1}'
# Three extra samples at both ends for centred Hermite interpolation.
SUN = 10
NEPTUNE = 899
PLANETS = [199,299,399,499,599,699,799,899,999,9]
MOONS = [803,804,805,806,807,814,808,801,802,809,811,85051,812,810,813,85052]
# The mapping of the irregular moons is also verified against names below.
NAMES = ['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto','PlutoBarycenter',
         'Naiad','Thalassa','Despina','Galatea','Larissa','Hippocamp','Proteus','Triton',
         'Nereid','Halimede','Sao','2002N5','Laomedeia','Psamathe','Neso','2021N1']

def fetch(body, origin, step):
    path = CACHE / f'{body}-{origin}-{step}.txt'
    if path.exists():
        return path.read_text(encoding='utf-8')
    pad = timedelta(hours=step*3)
    params = dict(COMMAND=body, OBJ_DATA='NO', MAKE_EPHEM='YES', EPHEM_TYPE='VECTORS',
                  CENTER='500@'+str(origin), START_TIME=(EPOCH-pad).strftime('%Y-%m-%d %H:%M'),
                  STOP_TIME=(END+pad).strftime('%Y-%m-%d %H:%M'), STEP_SIZE=f'{step}h',
                  REF_PLANE='ECLIPTIC', CSV_FORMAT='YES', OUT_UNITS='KM-S',
                  VEC_TABLE='2', VEC_CORR='NONE')
    url = 'https://ssd.jpl.nasa.gov/api/horizons.api?format=json&'+urlencode(
        {k:f"'{v}'" for k,v in params.items()})
    for i in range(3):
        try:
            time.sleep(0.35+2*i)
            with urlopen(url, timeout=100) as response:
                data = json.load(response)
            result = data.get('result',data.get('error',''))
            if '$$SOE' not in result:
                raise ValueError(result[:400])
            path.write_bytes(result.encode('utf-8'))
            return result
        except Exception:
            if i == 2:
                raise

def build():
    CACHE.mkdir(parents=True,exist_ok=True)
    records = []
    errors = []
    for name, body in zip(NAMES,PLANETS+MOONS,strict=True):
        step = 1 if body in [803,804,805,806,807] else 2 if body in [808,814] else 6 if body in [801,499,599,699,799,899,999] else 24
        origin = SUN if body in PLANETS else NEPTUNE
        try:
            data = fetch(body,origin,step)
            title = re.search('Target body name: (.+)',data).group(1).strip()
            print(body,title,flush=True)
            assert name.lower() in re.sub('[^0-9A-Za-z]','',title).lower(), title
            assert 'Ecliptic of J2000.0' in data and 'GEOMETRIC cartesian states' in data
            lines = data.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()
            assert len(lines)==(END-EPOCH).days*24//step+7, (len(lines),step)
            block = bytearray(struct.pack('<III',body,step*3600,len(lines)))
            for i, line in enumerate(lines):
                values = line.split(',')
                assert abs(float(values[0])-(2461041.5+(i-3)*step/24))<1e-8
                state = list(map(float,values[2:8]))
                assert all(map(math.isfinite,state)) and math.hypot(*state[:3])>40000
                block.extend(struct.pack('<6d' if body in PLANETS or body==801 or step==24 else '<6f',*state))
            records.append(block)
        except Exception as exc:
            print(body,repr(exc),flush=True)
            errors.append(body)
    if errors:
        raise RuntimeError(errors)
    blob = b''.join(records)
    (ROOT / 'assets' / 'horizons.bin').write_bytes(blob)
    print(len(blob),'bytes')

if __name__ == '__main__':
    build()
