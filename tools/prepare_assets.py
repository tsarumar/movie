from pathlib import Path
import json, csv, html, textwrap

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'site'
text=(SITE/'catalog.js').read_text(encoding='utf-8')
movies=json.loads(text[text.index('['):].rstrip().rstrip(';'))
colors=['#2f5567','#2d554a','#755439','#415776','#5d4966','#7f464c','#40665d','#9b6445','#59663c','#705073','#8b482f','#394d74','#607543','#493f58','#3f505c']
for i,m in enumerate(movies):
    title=''.join(f'<tspan x="28" dy="{0 if j==0 else 31}">{html.escape(line)}</tspan>' for j,line in enumerate(textwrap.wrap(m['title'],24)))
    image=f'''<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240" viewBox="0 0 480 240"><rect width="480" height="240" fill="{colors[i]}"/><circle cx="390" cy="74" r="47" fill="none" stroke="white" stroke-opacity=".25" stroke-width="15"/><path d="M340 135h90v55h-90zM430 148l30-13v55l-30-13z" fill="white" fill-opacity=".2"/><path d="M0 225h480" stroke="white" stroke-opacity=".25" stroke-width="30"/><text x="28" y="46" fill="white" font-family="Arial,sans-serif" font-size="14" letter-spacing="2">MOVIE PICKER · {m['year']}</text><text x="28" y="112" fill="white" font-family="Arial,sans-serif" font-size="27" font-weight="bold">{title}</text><text x="28" y="208" fill="white" font-family="Arial,sans-serif" font-size="13">Original genre illustration · not an official poster</text></svg>'''
    (SITE/m['image']).write_text(image,encoding='utf-8')
(SITE/'images/icon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#aa1727"/><path d="M25 16v32l26-16z" fill="white"/></svg>',encoding='utf-8')
if not (ROOT/'data/friends_ratings.csv').exists():
    with (ROOT/'data/friends_ratings.csv').open('w',newline='',encoding='utf-8') as f:
        csv.writer(f).writerow(['profile_id','profile_code','movie_id','title','rating','rated_at'])
print(f'Created {len(movies)} local illustrations and an empty collection template. No preference ratings created.')
