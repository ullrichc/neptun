"""V/50 Bright Star Catalogue, 5th rev. ed. Hoffleit & Warren, 1991.
Pack J2000 coordinates, visual magnitude and B-V. Skip deleted entries.
"""
import gzip
from math import radians
from pathlib import Path
from struct import pack
from urllib.request import urlopen
root = Path(__file__).resolve().parents[1]
src = root.parent/'pruefung'/'bsc5.gz'
if not src.exists():
    src.parent.mkdir(exist_ok=True)
    src.write_bytes(urlopen('https://vizier.cfa.harvard.edu/ftp/cats/V/50/catalog.gz',timeout=25).read())
out = bytearray()
for row in gzip.decompress(src.read_bytes()).splitlines():
    if not row[75:90].strip():
        continue
    a = 15*(int(row[75:77])+int(row[77:79])/60+float(row[79:83])/3600)
    d = (int(row[84:86])+int(row[86:88])/60+int(row[88:90])/3600)*(-1 if row[83:84]==b'-' else 1)
    mag = float(row[102:107])
    bv = float(row[109:114].strip() or b'0.5')
    assert 0<=a<360 and -90<=d<=90
    out.extend(pack('<ffbb',radians(a),radians(d),round(10*mag),round(20*bv)))
assert 9000<len(out)//10<=9110
print(len(out)//10)
(root/'assets'/'stars.bin').write_bytes(out)
