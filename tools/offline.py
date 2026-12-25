"""Build the portable release with its four-language tour from the local source workspace."""
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlparse, unquote
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import posixpath
import re
import sys
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[2]
SITE=ROOT/'neptun'
OUT=ROOT/'Neptun-Offline.zip'
files={}


def add(name, data=None):
    if data is None:
        data=(ROOT/name).read_bytes()
    if name in files or not data:
        raise ValueError(name)
    files[name]=data


def build():
    for name in ('README.md','Neptun.html','neptun/LICENSE','neptun/DATA-CREDITS.txt','neptun/dist/lizenzen.txt',
                 'Literatur/Neptun-Literatur.html','Literatur/README.md',
                 'Literatur/Forschungsstand.md','Literatur/Research.md',
                 'Literatur/werkzeuge/pruefen.py'):
        add(name)
    if files['Literatur/Neptun-Literatur.html']!=(SITE/'dist/Literatur/Neptun-Literatur.html').read_bytes():
        raise ValueError('Run npm run build to sync the literature library.')
    for f in sorted((ROOT/'Literatur/Export').iterdir()):
        if f.is_file() and f.suffix in ('.csv','.bib','.gz','.txt','.json'):
            add(f.relative_to(ROOT).as_posix())
    for name in ('README.md','INTERAKTION.md','CLOUDS.md','PHYSIK.md','PHYSICS.md'):
        text=(SITE/name).read_text('utf8')
        if name=='README.md':
            text=text.split('## Quellcode')[0].rstrip()+'\n\n[Lizenzen · Licences](dist/lizenzen.txt)\n'
        text=text.replace('](dist/index.html','](../Neptun.html').replace('](dist/Literatur/','](../Literatur/')
        add('neptun/'+name,text.encode('utf8'))
    # Resolve relative links as they will appear after extraction.
    checked=0
    for name,data in files.items():
        if not name.endswith('.md'):
            continue
        for url in re.findall(r'\]\(([^)]+)\)',data.decode('utf8')):
            u=urlparse(url)
            if u.scheme or not u.path:
                continue
            target=posixpath.normpath(posixpath.join(posixpath.dirname(name),unquote(u.path)))
            if target not in files:
                raise ValueError(f'{name} -> {url} ({target})')
            checked+=1
    print('Local documentation links:',checked,flush=True)
    add('SHA256.txt',''.join(f'{sha256(data).hexdigest()}  {name}\n' for name,data in sorted(files.items())).encode('utf-8'))
    with tempfile.TemporaryDirectory(dir=ROOT/'pruefung',prefix='portable-') as tmp:
        path=Path(tmp)/OUT.name
        with ZipFile(path,'w') as archive:
            for name,data in files.items():
                entry=ZipInfo(name,(2026,12,13,0,0,0))
                entry.external_attr=0o100644<<16
                archive.writestr(entry,data,compress_type=ZIP_DEFLATED,compresslevel=7)
        with ZipFile(path) as archive:
            if set(archive.namelist())!=set(files):
                raise ValueError('Entry list mismatch')
            for name,data in files.items():
                if archive.read(name)!=data:
                    raise ValueError(name)
            archive.extractall(tmp)
        subprocess.run([sys.executable,'-X','utf8','werkzeuge/pruefen.py'],cwd=Path(tmp)/'Literatur',check=True)
        path.replace(OUT)
    print(OUT,len(files),'files,',OUT.stat().st_size,'bytes')
    print(sha256(OUT.read_bytes()).hexdigest())


if __name__=='__main__':
    build()
