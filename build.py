"""Build public dist or a personal media edition outside the published folder."""
import sys
from base64 import b64encode
from pathlib import Path
root=Path(__file__).resolve().parent
src=root/'src'
private='--private' in sys.argv
def get(f): return (src/f).read_text(encoding='utf8')
def data(f,kind):
    if not private: return "''"
    return "'data:"+kind+";base64,"+b64encode((src/f).read_bytes()).decode()+"'"
page=get('shell.html').replace('/*STYLE*/',get('style.css')+'\n'+get('studio.css')).replace('/*CODE*/','\n'.join(get(x+'.js') for x in ('illustration','plan','draw','editor','media','voice','vault','logic','studio','encoder','export')))
page=page.replace('PHOTO_BYTES',data('oven.jpg','image/jpeg')).replace('SCORE_BYTES',data('groove.mp3','audio/mpeg')).replace('VOICE_BYTES',data('narrator.mp3','audio/mpeg'))
out=(root/'.local' if private else root/'dist')
out.mkdir(exist_ok=True)
(out/'index.html').write_text(page,encoding='utf8')
