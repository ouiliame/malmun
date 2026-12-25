import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync,readdirSync}from'node:fs';
import{read,cost,candidates,WORDS}from'./src/reader.mjs';
const load=()=>readdirSync('scenes').sort().map(f=>JSON.parse(readFileSync('scenes/'+f)));
const S=load(),at=(r,p)=>r.pages.find(x=>x.page==p).readings,R=read(S);
const settle=o=>Object.fromEntries(WORDS.map(w=>[w,read(S,o).words[w].settles]));
test('page 1 leaves six readings of 馬',()=>assert.deepEqual(at(R,1)['馬'],['horse','animal','white','big','faces left','the name of the mare']));
test('joint counts match the original check',()=>assert.deepEqual(R.pages.slice(0,11).map(p=>p.count),[6,3,8,1,6,1,1,1,2,6,2]));
test('each word settles on the expected page',()=>assert.deepEqual(settle(),{'馬':4,'犬':4,'白':6,'黑':6,'也':7,'不':8,'非':null,'求':10,'可':11,'乎':10}));
test('非 opens on page 9 with two readings and keeps them',()=>{for(const p of[9,10,11,12])assert.deepEqual(at(R,p)['非'],['are not among','is not the same as'])});
test('可 and 不可 each leave one reading, and neither contradicts the book',()=>{
  const y=read(S,{answer:'可'}),n=read(S,{answer:'不可'});
  assert.deepEqual(at(y,12)['非'],['is not the same as']);assert.deepEqual(at(n,12)['非'],['are not among']);
  assert.equal(y.pages.at(-1).count,1);assert.equal(n.pages.at(-1).count,1)});
test('without page 4, 馬 could mean big to the end',()=>{const r=read(S,{lifted:[4]});assert.deepEqual(r.words['馬'].last,['horse','big']);assert.equal(r.words['馬'].settles,null)});
test('without page 8, 不 可 乎 stay open',()=>{const s=settle({lifted:[8]});for(const w of'不可乎')assert.equal(s[w],null)});
test('without page 1 nothing settles later',()=>assert.deepEqual(settle({lifted:[1]}),settle()));
test('without page 9, 非 first appears on page 12 with every reading open',()=>{const w=read(S,{lifted:[9]}).words['非'];assert.equal(w.enters,12);assert.deepEqual(w.last,candidates('非'))});
test('without page 10, 求 enters and settles on page 11',()=>{const w=read(S,{lifted:[10]}).words['求'];assert.equal(w.enters,11);assert.equal(w.settles,11)});
test('without page 7, 也 is not in the book',()=>assert.equal(read(S,{lifted:[7]}).words['也'].enters,null));
test('a false page leaves no reading at all',()=>{const s=load();s[8].cells[0].text[0].say='犬，馬也。';assert.equal(read(s).pages[8].count,0)});
test('any set of pages can be lifted',()=>{for(let i=0;i<12;i++){const l=S.map(s=>s.page).filter(()=>Math.random()<.5);read(S,{lifted:l})}read(S,{lifted:[1,2,3,4,5,6]})});
test('the hound’s and foal’s heights change what the reader can believe',()=>{
  const small=load();small[3].cells[1].animals[0].height=40;
  assert.ok(at(read(S,{lifted:[3]}),4)['犬'].includes('big'));assert.ok(!at(read(small,{lifted:[3]}),4)['犬'].includes('big'));
  assert.equal(read(small).words['犬'].settles,4); // the complete book does not depend on it
  const tall=load();tall[3].cells[0].animals[0].height=70;assert.equal(read(tall).words['馬'].settles,4); // the big hound is enough
  tall[3].cells[1].animals[0].height=40;assert.equal(read(tall).words['馬'].settles,null)});
test('the drawing takes the hound’s height from the same number',async()=>{
  const{readFileSync:r}=await import('node:fs');const m=f=>r('src/'+f,'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'');
  class Path2D{constructor(){for(const k of['moveTo','lineTo','bezierCurveTo','closePath','ellipse','arc'])this[k]=()=>{}}}
  const layout=new Function('Path2D','GLYPHS',m('reader.mjs')+m('figures.mjs')+m('render.mjs')+';return layoutPage')(Path2D,{});
  const h=s=>{const F=layout(s,1440,900).cells.flatMap(c=>c.figs),f=w=>F.find(x=>x.who==w).box[3];return f('hound')/f('foal')};
  const small=load();small[3].cells[1].animals[0].height=40;
  assert.ok(Math.abs(h(S[3])-74/50)<1e-6);assert.ok(Math.abs(h(small[3])-40/50)<1e-6)});

test('‘and’ and ‘or’ are considered for 非, and the pictures on page 9 rule them out',()=>{
  assert.ok(candidates('非').includes('and')&&candidates('非').includes('or'));
  const beside=load();beside[8].cells[1].animals.push({who:'stallion',kind:'horse',color:'black',height:104,facing:'right'}); // both named animals drawn
  assert.ok(at(read(beside),9)['非'].includes('and'));
  const alone=load();alone[8].cells[0].animals.pop(); // the dog by itself: one of the two, never both
  assert.ok(at(read(alone),9)['非'].includes('or'))});
test('the cost of page 9 is reported and does not depend on an answer',()=>{
  const c=cost(S,[9]);assert.ok(c.later);assert.equal(c.changes.length,1);assert.match(c.changes[0].join(' '),/^非 first appears on page 12, with nothing before it to help, and never settles/);
  for(const answer of['可','不可'])assert.notEqual(read(S,{lifted:[9],answer}).words['非'].last.length,1);
  assert.equal(cost(S,[1]).later,false);assert.deepEqual(cost(S,[]).changes,[])});
