"""Package only the app, documented source and public catalogue, never responses."""
from pathlib import Path
import zipfile, hashlib, json, re

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'site'
OUT=ROOT/'deliverables'
OUT.mkdir(exist_ok=True)
SKIP={'qa','.git','__pycache__','local_data','private','downloads','deliverables','.github'}
ALLOWED={'.js','.cjs','.html','.css','.svg','.txt','.csv','.json','.pdf','.py','.md'}

files=sorted(p for p in ROOT.rglob('*') if p.is_file() and not SKIP.intersection(p.relative_to(ROOT).parts) and p.suffix.lower() in ALLOWED)
assert (SITE/'documents/Omar_Zid_Project.pdf').is_file(), 'Report must exist before packaging'
assert (SITE/'documents/START_HERE.txt').is_file()
with (ROOT/'data/friends_ratings.csv').open(encoding='utf-8-sig') as f:
    assert len(f.read().strip().splitlines())==1,'Do not silently bundle participant responses'
for path in files:
    if path.suffix.lower() in {'.json','.js','.cjs','.html','.txt','.md','.py'}:
        value=path.read_text(encoding='utf-8-sig')
        assert not re.search(r'[A-Z]:\\Users\\|gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}',value), f'Private path or credential-like text in {path.name}'
manifest={str(p.relative_to(ROOT)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
(OUT/'SHA256SUMS.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
target=SITE/'downloads/Omar_Zid_Movie_Project.zip'
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
    for path in files:z.write(path,'Movie_Picker/'+path.relative_to(ROOT).as_posix())
    z.write(OUT/'SHA256SUMS.json','Movie_Picker/SHA256SUMS.json')
    z.writestr('Movie_Picker/OPEN_FIRST.txt','Open site/index.html in your browser. Keep the whole folder together.\nRead site/documents/START_HERE.txt for the demonstration and remaining collection step.\n')
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    for path in files:assert z.read('Movie_Picker/'+path.relative_to(ROOT).as_posix())==path.read_bytes()
    assert not any('/local_data/' in n or '/private/' in n or '/qa/' in n or '/.git/' in n for n in z.namelist())
print(f'Verified {len(files)} source and document files in {target.name} ({target.stat().st_size:,} bytes). No participant responses included.')
