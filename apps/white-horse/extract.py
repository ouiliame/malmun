import json,base64
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
S='../classical-chinese-puzzles/fonts/'
f=TTFont(S+'LXGWWenKaiTC-Regular.ttf');gs=f.getGlyphSet();cm=f.getBestCmap();up=f['head'].unitsPerEm
out={}
for ch in '馬犬白黑也不非求可乎。，？':
    g=gs[cm[ord(ch)]];b=BoundsPen(gs);g.draw(b);p=SVGPathPen(gs,ntos=lambda v:str(round(v)))
    k=1000/up;g.draw(TransformPen(p,(k,0,0,-k,0,0)))
    out[ch]={'d':p.getCommands(),'b':[round(b.bounds[0]*k),round(-b.bounds[3]*k),round(b.bounds[2]*k),round(-b.bounds[1]*k)]}
json.dump(out,open('src/glyphs.json','w'),ensure_ascii=False)
def sub(src,dst,text):
    o=subset.Options();o.flavor='woff2';o.layout_features=['kern','liga','onum']
    f=subset.load_font(S+src,o);s=subset.Subsetter(o);s.populate(text=text);s.subset(f);subset.save_font(f,dst,o)
lat=''.join(map(chr,range(32,127)))+'‘’“”–—…·é'
sub('LXGWWenKaiTC-Regular.ttf','fonts/hanzi.woff2','馬犬白黑也不非求可乎。，？')
sub('SourceSerif4-Regular.otf','fonts/serif.woff2',lat)
sub('SourceSerif4-It.otf','fonts/serif-it.woff2',lat)
