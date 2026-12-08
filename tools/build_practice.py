"""Build the portable, single-file presentation practice from local sources."""
from pathlib import Path
import re, shutil, base64

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'site'
source=(SITE/'learn.html').read_text(encoding='utf-8')
icon=base64.b64encode((SITE/'images/icon.svg').read_bytes()).decode('ascii')
source=source.replace('<link rel="icon" href="images/icon.svg" type="image/svg+xml">',f'<link rel="icon" href="data:image/svg+xml;base64,{icon}" type="image/svg+xml">')
def style(match):
    value=(SITE/match.group(1)).read_text(encoding='utf-8')
    return '<style>\n'+value+'\n</style>'
def script(match):
    value=(SITE/match.group(1)).read_text(encoding='utf-8').replace('</script','<\\/script')
    return '<script>\n'+value+'\n</script>'
source=re.sub(r'<link rel="stylesheet" href="([^"]+)">',style,source)
source=re.sub(r'<script src="([^"]+)"></script>',script,source)
assert not re.search(r'<script[^>]+src=|<link[^>]+stylesheet',source)
assert 'window.LEARN_STEPS' in source and 'window.LEARN_QUESTIONS' in source
(SITE/'practice.html').write_text(source,encoding='utf-8')
(ROOT/'deliverables').mkdir(exist_ok=True)
shutil.copyfile(SITE/'practice.html',ROOT/'deliverables/20_Minute_Project_Practice.html')
print(f'Single-file practice built: {(SITE/"practice.html").stat().st_size:,} bytes; no external runtime assets.')
