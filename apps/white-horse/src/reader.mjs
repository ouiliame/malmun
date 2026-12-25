// The model reader. It keeps every joint assignment of meanings under which all pages so far are true.
// Assumptions: a label is true of the animal beside it and of no other animal in that picture;
// speakers tell the truth. The candidate meanings below were written by hand.
export const WORDS=[...'馬犬白黑也不非求可乎'];
export const BIG=60; // an animal at least this tall counts as big; the drawing uses the same number
export const sizeOf=a=>a.height>=BIG?'big':'small';
const thing=a=>({id:a.who,kind:a.kind,color:a.color,size:sizeOf(a),facing:a.facing});
const pred={
  'horse':x=>x.kind=='horse','dog':x=>x.kind=='dog','animal':()=>true,'white':x=>x.color=='white','black':x=>x.color=='black',
  'big':x=>x.size=='big','small':x=>x.size=='small','faces left':x=>x.facing=='left','faces right':x=>x.facing=='right',
  'the name of the mare':x=>x.id=='mare','the name of the black dog':x=>x.id=='bitch'};
const world=[];for(const k of['horse','dog'])for(const c of['white','black'])for(const s of['big','small'])for(const f of['left','right'])world.push({id:k+c+s+f,kind:k,color:c,size:s,facing:f});
const holds=(ph,o,L)=>[...ph].every(ch=>pred[L[ch]](o));
const memo=new Map();
const ext=(ph,L)=>{const key=[...ph].map(c=>L[c]).sort().join('&');let v=memo.get(key);if(!v)memo.set(key,v=new Set(world.filter(o=>holds(ph,o,L)).map(o=>o.id)));return v};
const sub=(a,b)=>a.size>0&&[...a].every(x=>b.has(x)),same=(a,b)=>a.size==b.size&&[...a].every(x=>b.has(x)),meet=(a,b)=>[...a].some(x=>b.has(x));
const V={
  '也':{'are among':sub,'are the same as':same,'are not':(a,b)=>!meet(a,b)},
  '非':{'are not among':(a,b)=>!sub(a,b),'is not the same as':(a,b)=>!same(a,b),'are among':sub,
    // these two are about what is drawn, not about kinds: x.page is every animal on the page, x.panel those beside the sentence
    'and':(a,b,x)=>x.page(0)&&x.page(1),'or':(a,b,x)=>x.panel(0)!==x.panel(1)},
  '求':{'asks for':s=>s.asks,'has':s=>s.has,'rides':()=>false,'refuses':s=>!s.asks},
  '可':{'will do':(o,s)=>s.takes.includes(o.id),'is here':()=>true,'is big':o=>o.size=='big','is a horse':o=>o.kind=='horse','is black':o=>o.color=='black'},
  '不':{'not':b=>!b,'very':b=>b},
  '乎':{'makes it a question':()=>true,'makes it a firm statement':b=>b}};
export const candidates=c=>Object.keys(V[c]||pred);
export const bare=s=>s.replace(/[。，？]/g,'');
export const wordsOn=scene=>[...new Set(scene.cells.flatMap(c=>c.text.flatMap(t=>[...bare(t.say)])))];

const drawn=(x,y,L,panel,page)=>{const has=list=>i=>list.some(o=>holds(i?y:x,o,L));return{panel:has(panel),page:has(page)}};
const 非=(x,y,L,panel,page)=>V['非'][L['非']](ext(x,L),ext(y,L),drawn(x,y,L,panel,page));

// Turn one page into tests on an assignment L. Everything here comes from the scene file.
export function compile(scene){
  const animals=scene.cells.flatMap(c=>c.animals.map(thing)),find=id=>animals.find(a=>a.id==id);
  const lines=scene.cells.flatMap(c=>c.text.map(t=>({...t,cell:c})));
  const buyers=scene.cells.flatMap(c=>c.people.filter(p=>p.who=='buyer').map(p=>({...p,cell:c})));
  const deal={asks:buyers.length>0&&buyers[0].halter=='empty',has:buyers.length>0&&buyers[0].halter!='empty',
    takes:buyers.filter(b=>b.takes).flatMap(b=>b.cell.animals.map(a=>a.who))};
  const labels=lines.filter(t=>t.of&&!t.by&&!/[不非也]/.test(t.say));
  const tests=[];
  for(const t of lines){
    const s=t.say.replace(/[。？]/g,''),o=t.of&&find(t.of);let m;
    if(t.asks=='reader')continue;
    if(labels.includes(t))tests.push(L=>holds(s,o,L)&&labels.every(u=>u.say==t.say||!holds(s,find(u.of),L)));
    else if(m=s.match(/^求(.+)$/))tests.push(L=>V['求'][L['求']](deal));
    else if(s=='可乎')tests.push(L=>V['乎'][L['乎']](V['可'][L['可']](o,deal)));
    else if(m=s.match(/^(不?)可$/))tests.push(L=>{const b=V['可'][L['可']](o,deal);return m[1]?V['不'][L['不']](b):b});
    else if(m=s.match(/^(.+)，(.+)也$/)){const[,x,y]=m;tests.push(L=>V['也'][L['也']](ext(x,L),ext(y,L)))}
    else if(m=s.match(/^(.+)非(.+)$/)){const[,x,y]=m;const panel=t.cell.animals.map(thing);tests.push(L=>非(x,y,L,panel,animals))}
    else if(m=s.match(/^(.+)不(.)$/)){const y=m[2];tests.push(L=>V['不'][L['不']](pred[L[y]](o)))}
    else throw Error('cannot parse '+t.say);
  }
  return tests;
}
export function read(scenes,{lifted=[],answer=null}={}){
  let S=[{}];const known=[],out=[];
  for(const sc of scenes){
    if(lifted.includes(sc.page))continue;
    const entered=wordsOn(sc).filter(c=>!known.includes(c)),tests=compile(sc);
    for(const c of entered){known.push(c);S=S.flatMap(L=>candidates(c).map(m=>({...L,[c]:m})))}
    S=S.filter(L=>tests.every(f=>f(L)));
    if(answer&&sc.cells.some(c=>c.text.some(t=>t.asks=='reader')))
      {const here=sc.cells.flatMap(c=>c.animals.map(thing));S=S.filter(L=>非('白馬','馬',L,here,here)===(answer=='可'))}
    out.push({page:sc.page,count:S.length,entered,readings:Object.fromEntries(known.map(c=>[c,candidates(c).filter(m=>S.some(L=>L[c]==m))]))});
  }
  const words={};
  for(const c of WORDS){
    const on=out.filter(p=>p.readings[c]);
    words[c]={enters:on[0]?.page??null,settles:on.find(p=>p.readings[c].length==1)?.page??null,last:on.at(-1)?.readings[c]??[]};
  }
  return{pages:out,words};
}

// What missing pages cost, compared with the whole book. The reader's own answer is left out of it on purpose.
export function cost(scenes,lifted){
  const a=read(scenes).words,b=read(scenes,{lifted}).words,q=l=>l.map(x=>`‘${x}’`).join(', '),out=[];let later=false;
  for(const c of WORDS){const x=a[c],y=b[c],moved=y.enters!=x.enters;
    if(y.enters==null)out.push([c,'is no longer in the book.']);
    else if(y.settles==null&&(x.settles!=null||y.last.length!=x.last.length)){later=true;out.push([c,`${moved?`first appears on page ${y.enters}, with nothing before it to help, and `:''}never settles: ${q(y.last)}.`])}
    else if(y.settles!=null&&y.settles>x.settles){later=true;out.push([c,moved&&y.settles==y.enters?`first appears on page ${y.enters} and settles there.`:`settles on page ${y.settles} instead of page ${x.settles}.`])}
    else if(moved)out.push([c,`first appears on page ${y.enters}.`])}
  return{changes:out,later};
}
