"""Takes. Every paid call goes through say(), is kept in takes/ for good, and is written in takes/ledger.json; it refuses to pass 6,000 characters."""
import base64, io, json, pathlib, soundfile as sf
from eleven import call
HERE = pathlib.Path(__file__).parent; TAKES = HERE/'takes'; TAKES.mkdir(exist_ok=True); LEDGER = TAKES/'ledger.json'; CAP = 6000
def ledger(): return json.loads(LEDGER.read_text()) if LEDGER.exists() else []
def spent(): return sum(x['cost'] for x in ledger())
def _book(e): l = ledger(); l.append(e); LEDGER.write_text(json.dumps(l, ensure_ascii=False, indent=0))
def say(name, voice, text, model='eleven_v3', take=0, **settings):
    f = TAKES/f'{name}.{take}.wav'
    if f.exists(): return f
    if spent() + len(text) > CAP: raise SystemExit(f'the limit of {CAP} characters would be passed ({spent()} used)')
    body = {'text': text, 'model_id': model, 'seed': 1000+take, 'voice_settings': settings or {'stability': 0.5, 'similarity_boost': 0.8}}
    if model != 'eleven_v3' and model!='eleven_multilingual_v2': body['language_code'] = 'ko'
    d, h = call(f'/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128', body, raw=True)
    j = json.loads(d); pcm, _ = sf.read(io.BytesIO(base64.b64decode(j["audio_base64"])))
    billed = int({k.lower(): v for k, v in h.items()}.get('character-cost') or len(text)); cost = max(billed, len(text))  # the limit counts letters sent, whatever the bill says
    _book({'name': name, 'take': take, 'voice': voice, 'text': text, 'model': model, 'chars': len(text), 'cost': cost, 'billed': billed, 'align': j.get('alignment')})
    sf.write(f, pcm, 44100, subtype='PCM_24'); return f
def effect(name, text, seconds, influence=0.5, take=0):
    f = TAKES/f'fx-{name}.{take}.wav'
    if f.exists(): return f
    est = int(seconds*40)+1
    if spent() + est > CAP: raise SystemExit('limit')
    d, h = call('/v1/sound-generation?output_format=mp3_44100_128', {'text': text, 'duration_seconds': seconds, 'prompt_influence': influence}, raw=True)
    billed = int({k.lower(): v for k, v in h.items()}.get('character-cost') or est); cost = max(billed, est); _book({'name': 'fx-'+name, 'take': take, 'text': text, 'cost': cost, 'billed': billed})
    x, _ = sf.read(io.BytesIO(d)); sf.write(f, x, 44100, subtype='PCM_24'); return f
