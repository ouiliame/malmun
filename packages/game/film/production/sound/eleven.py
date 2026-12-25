"""ElevenLabs. The key comes from ELEVENLABS_API_KEY and is never printed or stored."""
import json, os, urllib.request, urllib.error
def _key():
    k = os.environ.get('ELEVENLABS_API_KEY')
    if not k: raise SystemExit('set ELEVENLABS_API_KEY')
    return k
def call(path, body=None, raw=False):
    r = urllib.request.Request('https://api.elevenlabs.io'+path, data=None if body is None else json.dumps(body).encode(), headers={'xi-api-key':_key(),'Content-Type':'application/json'}, method='GET' if body is None else 'POST')
    try:
        with urllib.request.urlopen(r, timeout=120) as q: d = q.read(); return (d, dict(q.headers)) if raw else json.loads(d)
    except urllib.error.HTTPError as e: raise RuntimeError(f'{e.code} {e.read()[:400]!r}') from None
