const $=s=>document.querySelector(s),mk=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const sheet=$('#sheet'),front=$('#front'),under=$('#under'),flap=$('#flap'),cast=$('#cast'),proof=$('#proof'),over=$('#over');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let page=1,side='front',answer=null,busy=false,W=0,H=0,dpr=1,slip=null,guesses={},teased=false;const lifted=new Set();
try{guesses=JSON.parse(localStorage.getItem('white-horse')||'{}')||{}}catch{}
const keep=()=>{try{localStorage.setItem('white-horse',JSON.stringify(guesses))}catch{}};
const scene=p=>SCENES[p-1],inBook=()=>SCENES.map(s=>s.page).filter(p=>!lifted.has(p));
const after=(p,d)=>{const b=inBook();return d>0?b.find(q=>q>p):b.filter(q=>q<p).at(-1)};
const readings=(a=answer)=>read(SCENES,{lifted:[...lifted],answer:a});
let now=readings(),whole=read(SCENES),open=readings(null);
const recompute=()=>{now=readings();open=readings(null)};

/* sheets */
const store=new Map();
function sheetOf(p,mode){const k=p+mode;let c=store.get(k);if(c)return c;c=document.createElement('canvas');c.L=drawPage(c,scene(p),W,H,dpr,mode);c.setAttribute('aria-hidden','true');store.set(k,c);
  if(store.size>9)for(const[q]of store){const n=parseInt(q);if(Math.abs(n-p)>1&&Math.abs(n-page)>1){store.delete(q);if(store.size<=9)break}}return c}
const SIGN={ // small brushed pictures for the readings of 非, each about 52 by 36
  'are not among':'<path d="M33 4C22 3 17 11 18 20s9 14 18 12 14-11 12-19S41 4 31 5"/><circle cx="5" cy="19" r="4.6" fill="currentColor" stroke="none"/>',
  'is not the same as':'<path d="M13 9C5 8 1 14 2 20s6 10 12 8 9-8 7-13-6-7-10-6"/><path d="M31 6C37 5 43 6 50 5C49 14 50 23 49 31C43 30 37 32 31 31C32 23 30 14 31 4"/>',
  'are among':'<path d="M27 2C15 1 9 9 10 19s10 15 19 13 15-11 13-20S35 3 25 3"/><circle cx="26" cy="18" r="4.6" fill="currentColor" stroke="none"/>',
  'and':'<path d="M12 18C21 17 31 18 41 17M26 4C27 13 26 23 27 32"/>',
  'or':'<path d="M31 3C28 13 25 23 21 33"/><g fill="currentColor" stroke="none"><circle cx="9" cy="18" r="4.6"/><circle cx="43" cy="18" r="4.6"/></g>'};
function redMark(ch,p){ // stands beside any word that no page of the book settles
  const w=open.words[ch];if(!w||w.settles!=null)return'';
  const here=now.pages.find(x=>x.page==p)?.readings[ch]||[];
  if(ch!='非')return`<svg class="red" viewBox="0 0 40 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M28 34C17 29 8 40 11 51s19 12 21-1-6-17-13-15"/></g></svg>`;
  const left=now.words[ch].last,all=w.last,n=all.length,step=n>2?98/n:46,z=Math.min(1,step/42);
  return`<svg class="red big" viewBox="0 0 52 100" aria-hidden="true">${all.map((r,i)=>{const ok=left.includes(r),one=left.length==1,y=one&&ok?50:50+(i-(n-1)/2)*step,s=one&&ok?1:z;
    return`<g class="sign ${ok?'':'gone'}" style="transform:translate(${26-26*s}px,${y-18*s}px) scale(${s})" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${SIGN[r]}</g>`}).join('')}</svg>`;
}
const pen=document.createElement('canvas').getContext('2d');
function note(full,s){ // a guess on its own strip of paper; a long one stops at a word and opens on hover or focus
  const room=s-6,wide=(t,z)=>{pen.font=z+'px Serif4,Georgia,serif';return pen.measureText(t).width};
  const words=full.split(' ');let z=Math.max(13,Math.min(20,s*.17)),t=full;
  while(z>11&&wide(words[0]+(words[1]?'…':''),z)>room)z--;
  if(wide(full,z)>room){let n=words.length-1;while(n>1&&wide(words.slice(0,n).join(' ')+'…',z)>room)n--;t=words.slice(0,n).join(' ').replace(/[,.;:]$/,'')+'…';
    if(wide(t,z)>room){let k=words[0].length;while(k>1&&wide(words[0].slice(0,k)+'…',z)>room)k--;t=words[0].slice(0,k)+'…'}}
  const g=mk('i','guess');g.style.fontSize=z+'px';const a=mk('span','short'),b=mk('span','full');a.textContent=t;b.textContent=full;g.append(a,b);return g}
function fill(el,p,live){
  const c=sheetOf(p,'front'),L=c.L;el.replaceChildren(c);el.dataset.page=p;
  const pic=mk('div');pic.setAttribute('role','img');pic.setAttribute('aria-label',describe(scene(p)));pic.lang='en';pic.style.cssText='position:absolute;inset:0;pointer-events:none';el.append(pic);
  for(const cell of L.cells){
    for(const q of cell.chars){if(q.mark||q.answer)continue;const b=mk(live?'button':'div','ch '+cell.ground);b.style.cssText=`left:${q.x}px;top:${q.y}px;width:${q.s}px;height:${q.s}px`;
      b.innerHTML=`<span style="font-size:${q.s}px;line-height:1">${q.ch}</span>${redMark(q.ch,p)}`;b.dataset.ch=q.ch;
      if(guesses[q.ch])b.append(note(guesses[q.ch].replace(/\s+/g,' '),q.s));
      if(live)b.onclick=e=>{e.stopPropagation();openSlip(b,q.ch)};el.append(b)}
    for(const a of cell.answers||[]){const b=mk(live?'button':'div','ans pale');b.style.cssText=`left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px`;b.innerHTML=`<span>${a.say}</span>`;
      b.dataset.say=a.say;b.setAttribute('aria-pressed',answer==a.say);b.setAttribute('aria-label',a.say+', '+(a.say=='可'?'the word the man in the tall cap said when he reached toward the animal':'the words the man in the tall cap said when he turned his back on the animal'));
      if(live)b.onclick=e=>{e.stopPropagation();reply(a.say)};el.append(b)}
  }
}
function show(){fill(front,page,true);const n=after(page,1);if(n)idle(()=>after(page,1)==n&&fill(under,n,false));document.body.dataset.page=page}
const idle=f=>setTimeout(()=>{if(!busy)f()},60);

/* turning: the free corner is at the lower left, the spine at the right */
function half(P,M,n,sign){const o=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],d=q=>sign*((q[0]-M[0])*n[0]+(q[1]-M[1])*n[1]),da=d(a),db=d(b);if(da>=0)o.push(a);if(da*db<0){const t=da/(da-db);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return o}
const poly=P=>P.length<3?'polygon(0 0,0 0,0 0)':`polygon(${P.map(q=>q[0].toFixed(1)+'px '+q[1].toFixed(1)+'px').join(',')})`;
function fold(t,lift=1){
  const px=2.06*W*t,py=H-Math.sin(Math.PI*Math.min(1,t))*H*.30*lift-(t<.12?t*H*.5:H*.06*(1-t)),d=[px,py-H],l=Math.hypot(...d)||1,n=[d[0]/l,d[1]/l],M=[px/2,(H+py)/2];
  const box=[[0,0],[W,0],[W,H],[0,H]],k=2*(M[0]*n[0]+M[1]*n[1]);
  front.style.clipPath=poly(half(box,M,n,1));flap.style.clipPath=poly(half(box,M,n,-1));
  flap.style.transform=`matrix(${1-2*n[0]*n[0]},${-2*n[0]*n[1]},${-2*n[0]*n[1]},${1-2*n[1]*n[1]},${k*n[0]},${k*n[1]})`;
  const a=Math.atan2(n[1],n[0]),w=Math.min(W,H)*.34*Math.min(1,.15+t*2.4),D=2*(W+H),place=(e,bg)=>{e.style.width=w+'px';e.style.height=D+'px';e.style.background=bg;e.style.transform=`translate(${M[0]}px,${M[1]}px) rotate(${a}rad) translate(${-w}px,${-D/2}px)`};
  place(flap.lastElementChild,'linear-gradient(90deg,rgba(255,248,228,0),rgba(255,250,235,.55) 52%,rgba(90,66,34,.12) 74%,rgba(60,42,20,.50))');
  place(cast,'linear-gradient(90deg,rgba(20,12,4,0),rgba(20,12,4,.20) 55%,rgba(20,12,4,.62))');
}
function ready(p){const c=flap.firstElementChild;const s=sheetOf(p,'ghost');if(c!==s)flap.replaceChild(s,c);flap.hidden=cast.hidden=false;front.classList.add('go')}
function flat(){flap.hidden=cast.hidden=true;front.style.clipPath='';front.classList.remove('go')}
const tween=(ms,f)=>new Promise(res=>{if(still||document.hidden)return f(1),res();const t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/ms);f(k);k<1?requestAnimationFrame(step):res()};requestAnimationFrame(step)});
const heavy=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
async function turn(d,ms=980,from=0){
  settle();if(busy)return;const to=after(page,d);if(!to)return nudge();
  busy=true;closeSlip();
  if(d>0){if(+under.dataset.page!=to||!under.firstChild)fill(under,to,false);ready(page);await tween(ms*(1-from*.6),k=>fold(from+(1-from)*(from?1-Math.pow(1-k,2.4):heavy(k))));}
  else{const was=page;fill(under,was,false);front.style.clipPath='polygon(0 0,0 0,0 0)';fill(front,to,false);ready(to);await tween(ms*.95,k=>fold(1-heavy(k)));}
  page=to;fill(front,page,true);flat();busy=false;document.body.dataset.page=page;const n=after(page,1);if(n)idle(()=>after(page,1)==n&&fill(under,n,false));else under.replaceChildren();
}
let lifts=0;const settle=()=>{if(teasing&&busy===true){lifts++;teasing=false;flat();busy=false}}; // any real input ends the corner's idle lift
async function nudge(big=1){ // the corner lifts and settles
  if(busy||side!='front'||still||!after(page,1))return;busy=true;const me=++lifts;if(+under.dataset.page!=after(page,1))fill(under,after(page,1),false);ready(page);
  await tween(1700,k=>{if(lifts==me&&busy!=='drag')fold(.052*big*Math.sin(Math.PI*k)**1.3+.0004)});if(lifts==me&&busy===true){flat();busy=false}}

/* the reader's guesses */
function openSlip(b,ch){
  closeSlip();const r=b.getBoundingClientRect(),s=mk('div');s.id='slip';s.innerHTML=`<b>${ch}</b><textarea maxlength="60" autocomplete="off" spellcheck="false" aria-label="${ch}"></textarea>`;
  const vw=innerWidth,vh=innerHeight,w=vw<700?120:128,h=168,right=r.right+18+w<vw-8;
  s.style.left=(right?r.right+18:Math.max(8,r.left-w-14))+'px';s.style.top=Math.max(8,Math.min(vh-h-10,r.top+r.height/2-h/2))+'px';
  $('#table').append(s);const t=s.querySelector('textarea');t.value=guesses[ch]||'';slip={s,ch,b};
  t.oninput=()=>{const v=t.value.trim();if(v)guesses[ch]=v;else delete guesses[ch];keep()};
  t.onkeydown=e=>{e.stopPropagation();if(e.key=='Escape'||e.key=='Enter'){e.preventDefault();closeSlip(true)}};t.focus({preventScroll:true});
}
function closeSlip(back){if(!slip)return false;const c=slip.ch;slip.s.remove();slip=null;if(!busy||busy==='drag'){}store.size&&fill(front,page,true);under.firstChild&&under.dataset.page&&page!=under.dataset.page&&fill(under,+under.dataset.page,false);
  if(back)front.querySelector(`[data-ch="${c}"]`)?.focus();return true}

/* the last page */
const wait=ms=>new Promise(r=>setTimeout(r,still?0:ms));
async function reply(a){
  if(busy)return;answer=a;recompute();
  front.querySelectorAll('.ans').forEach(b=>b.setAttribute('aria-pressed',b.dataset.say==a));
  // the mark beside 非 changes in place
  const tmp=mk('div');tmp.innerHTML=redMark('非',page);const want=[...tmp.querySelectorAll('.sign')];
  front.querySelectorAll('[data-ch="非"] .red').forEach(m=>{if(!still)m.animate([{transform:'scale(1)'},{transform:'scale(1.9)',offset:.35,easing:'ease-in-out'},{transform:'scale(1.9)',offset:.6,easing:'ease-in-out'},{transform:'scale(1)'}],{duration:1900,easing:'cubic-bezier(.2,.8,.3,1)'})});
  front.querySelectorAll('[data-ch="非"] .red .sign').forEach((g,i)=>{g.setAttribute('class',want[i].getAttribute('class')||'');g.style.transform=want[i].style.transform});
  const home=now.pages.find(p=>p.page<12&&p.readings['非'])?.page;if(!home)return;
  await wait(2100);while(page>home&&side=='front'&&!busy)await turn(-1,page-1==home?980:560);
}

/* the back of the sheet */
const NUM=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven'],cap=s=>s[0].toUpperCase()+s.slice(1);
const quote=l=>l.map(x=>`‘${x}’`).join(', '),zi=c=>`<span class="zi" lang="lzh-Hant">${c}</span>`;
function sentence(ch,p){const at=now.pages.find(x=>x.page==p),r=at.readings[ch],w=now.words[ch];
  if(r.length==1)return`one reading survives: ${quote(r)}.`;
  const first=w.enters==p&&p==now.pages.at(-1).page&&!compiled(p,ch)?' This is its first appearance, and nothing before it helps.':'';
  return`${NUM[r.length]} readings survive: ${quote(r)}. ${first||(w.settles?`Page ${w.settles} leaves one.`:p==now.pages.at(-1).page?'The book ends with this open.':'No later page separates them.')}`}
const compiled=(p,ch)=>scene(p).cells.some(c=>c.text.some(t=>!t.asks&&t.say.includes(ch)));
function changes(){
  if(!lifted.size)return'';const c=cost(SCENES,[...lifted]),out=c.changes.map(([w,t])=>zi(w)+' '+t);if(!c.later)out.push('No word settles later than it did before.');
  const l=[...lifted].sort((x,y)=>x-y),name=l.length==1?`page ${l[0]}`:`pages ${l.slice(0,-1).join(', ')} and ${l.at(-1)}`;
  return`<p class="diff">Without ${name}: ${out.join(' ')}</p>${answer&&page!=12&&!lifted.has(12)?`<p class="wide"><i>p. 12</i><span>${answered()}</span></p>`:''}`}
function answered(){const r=now.words['非'].last;return`You answered ${zi(answer)}. In your copy, ${zi('非')} now ${r.length==1?`means ${quote(r)}.`:r.length?`has ${NUM[r.length]} readings: ${quote(r)}.`:'has no reading left.'}`}
function report(){
  const at=now.pages.find(x=>x.page==page),L=[];
  if(!at)L.push(`<p class="wide"><i>p. ${page}</i><span>This page is out of the book.</span></p>`);
  else{
    const prev=now.pages[now.pages.indexOf(at)-1],show=Object.keys(at.readings).filter(c=>at.readings[c].length>1||at.entered.includes(c)||prev?.readings[c]?.length>1);
    if(page==12&&answer)L.push(`<p class="wide"><i>p. 12</i><span>${answered()}</span></p>`);
    for(const c of show){if(page==12&&answer&&c=='非')continue;L.push(`<p><i>p. ${page}</i><span class="w" lang="lzh-Hant">${c}</span><span>${sentence(c,page)}</span></p>`)}
    if(!L.length)L.push(`<p class="wide"><i>p. ${page}</i><span>No word is open on this page.</span></p>`);
  }
  $('#lines').innerHTML=L.join('')+changes();$('#lift').textContent=lifted.has(page)?`Put page ${page} back`:`Lift page ${page} out`;$('#lift').hidden=!lifted.has(page)&&inBook().length<2;
  proof.querySelectorAll('.thumb').forEach((b,i)=>{const p=i+1,o=lifted.has(p);b.classList.toggle('out',o);b.setAttribute('aria-current',p==page);b.setAttribute('aria-label',`Page ${p}${o?', lifted out':''}. ${describe(scene(p))}`)});
  threads();const cv=proof.querySelector('canvas'),g=sheetOf(page,'ghost');if(cv!==g){cv?.parentNode==proof?cv.replaceWith(g):proof.prepend(g)}
}
function threads(){
  const s=$('#threads'),box=s.getBoundingClientRect(),w=s.clientWidth||box.width||proof.clientWidth-40,lab=parseFloat(getComputedStyle(proof).getPropertyValue('--lab')),cw=(w-lab)/12,rh=w<600?19:Math.max(19,Math.min(27,H*.027)),X=p=>lab+(p-.5)*cw,h=rh*10+16;if(W<700)return column(s);
  s.setAttribute('height',h);s.setAttribute('viewBox',`0 0 ${w} ${h}`);let o='';
  for(let p=1;p<=12;p++)o+=`<path d="M${X(p)} 0V${h-6}" style="stroke:#1e1a17;stroke-width:.6;opacity:${lifted.has(p)?.08:.2}"/>`;
  WORDS.forEach((c,i)=>{const r=now.words[c],y=rh*(i+.5)+8;o+=`<text x="0" y="${y+6}" opacity="${r.enters?1:.35}">${c}</text>`;if(!r.enters)return;
    const a=X(r.enters),open=r.settles==null,b=open?w-2:X(r.settles),wob=(i%2?1:-1)*Math.min(3,(b-a)*.03);
    if(b>a)o+=`<path d="M${a} ${y}C${a+(b-a)*.33} ${y+wob} ${a+(b-a)*.66} ${y-wob} ${b} ${y}" stroke-width="${open?2.6:1.7}"/>`;
    o+=`<circle cx="${a}" cy="${y}" r="3.4" fill="#ab2a18"/>`;
    if(open)o+=`<path d="M${b-7} ${y-5}L${b} ${y}L${b-7} ${y+5}" stroke-width="2"/>`;
    else o+=`<path d="M${b-5} ${y-5}h10v10h-10z" style="fill:${r.settles==r.enters?'#ab2a18':'#eadfc7'}" stroke-width="1.8"/>`});
  s.innerHTML=o;s.setAttribute('aria-label',threadText());
}
function column(s){ // on a phone the chart stands up: pages run down, one thread per word beside them
  const t=[...proof.querySelectorAll('.thumb')],top=$('#plot').getBoundingClientRect().top,w=s.clientWidth,h=$('#plot').clientHeight,c=w/10;
  const Y=p=>{const r=t[p-1].firstChild.getBoundingClientRect(),up=lifted.has(p)?0:0;return r.top-top+r.height/2-up},end=h-4;s.setAttribute('height',h);s.setAttribute('viewBox',`0 0 ${w} ${h}`);let o='';
  for(let p=1;p<=12;p++)o+=`<path d="M0 ${Y(p)}H${w}" style="stroke:#1e1a17;stroke-width:.6;opacity:${lifted.has(p)?.08:.2}"/>`;
  WORDS.forEach((ch,i)=>{const r=now.words[ch],x=c*(i+.5);o+=`<text x="${x}" y="15" text-anchor="middle" opacity="${r.enters?1:.35}">${ch}</text>`;if(!r.enters)return;
    const a=Y(r.enters),open=r.settles==null,b=open?end:Y(r.settles),wob=(i%2?1:-1)*Math.min(3,(b-a)*.03);
    if(b>a)o+=`<path d="M${x} ${a}C${x+wob} ${a+(b-a)*.33} ${x-wob} ${a+(b-a)*.66} ${x} ${b}" stroke-width="${open?2.6:1.7}"/>`;
    o+=`<circle cx="${x}" cy="${a}" r="3.4" fill="#ab2a18"/>`;
    o+=open?`<path d="M${x-5} ${b-7}L${x} ${b}L${x+5} ${b-7}" stroke-width="2"/>`:`<path d="M${x-5} ${b-5}h10v10h-10z" style="fill:${r.settles==r.enters?'#ab2a18':'#eadfc7'}" stroke-width="1.8"/>`});
  s.innerHTML=o;s.setAttribute('aria-label',threadText())}
const threadText=()=>WORDS.map(c=>{const r=now.words[c];return r.enters?`${c}: page ${r.enters} to ${r.settles?'page '+r.settles:'the end, still open'}`:`${c}: not in the book`}).join('. ');
// a small sheet shows the page's first panel when the whole would be too fine to read
const small=s=>s.cells.length<3&&s.page!=9?s:{...s,cells:[{...s.cells[0],land:[0,0,1,1],port:[0,0,1,1]}]};
function buildProof(){
  const mn=Math.min(W,H);proof.style.setProperty('--h',H+'px');proof.style.setProperty('--top',Math.max(7,mn*.022)+Math.max(9,mn*.03)+14+'px');
  proof.style.setProperty('--lab',W<700?'0px':'44px');
  proof.innerHTML=`<canvas></canvas><div id="back"><div id="lines" aria-live="polite"></div><button id="lift"></button><div id="plot"><div id="thumbs"></div><svg id="threads" role="img"></svg></div>
  <div id="note"><p>The model reader keeps every combination of meanings that makes all pages so far true. It assumes that a label is true of the animal beside it and of no other animal in the picture, and that speakers tell the truth. Its list of possible meanings was written by hand, and a doubt missing from the list goes unseen: a reader who takes ${zi('非')} for a loose ‘or’ that also allows both is not ruled out.</p><p>The last sentence opens the White Horse dialogue attributed to Gongsun Long, 3rd century BC.</p></div></div>`;
  const box=proof.querySelector('#thumbs'),tw=W<700?116:(W-140)/12*.86,th=tw*(W<700?.76:1.12);
  SCENES.forEach(s=>{const b=mk('button','thumb'),c=mk('canvas');drawPage(c,small(s),tw,th,Math.max(2,dpr));c.style.aspectRatio=tw+'/'+th;b.append(c,mk('i',null,s.page));
    b.onclick=()=>{if(page==s.page)lift(page);else{page=s.page;report()}};box.append(b)});
  $('#lift').onclick=()=>lift(page);
}
function lift(p){if(lifted.has(p))lifted.delete(p);else if(inBook().length>1)lifted.add(p);recompute();report()}
async function flip(){
  settle();if(busy)return;closeSlip();busy=true;const to=side=='front'?'back':'front';
  const go=(a,b,e)=>still?0:sheet.animate([{transform:`rotateY(${a}deg) scale(${a?.93:1})`,filter:`brightness(${a?.62:1})`},{transform:`rotateY(${b}deg) scale(${b?.93:1})`,filter:`brightness(${b?.62:1})`}],{duration:380,easing:e,fill:'forwards'}).finished;
  await go(0,88,'cubic-bezier(.5,0,.9,.5)');side=to;
  if(to=='back'){if(!proof.firstChild)buildProof();proof.hidden=false;front.inert=true;report()}
  else{proof.hidden=true;front.inert=false;if(lifted.has(page))page=after(page,1)||after(page,-1);show()}
  over.setAttribute('aria-label',to=='back'?'Turn back to the picture side':'Turn the sheet over');document.body.dataset.side=side;
  await go(-88,0,'cubic-bezier(.1,.5,.3,1)');sheet.getAnimations().forEach(a=>a.cancel());busy=false;
}
over.onclick=flip;

/* hands */
let drag=null;
$('#table').addEventListener('pointerdown',e=>{
  if(e.target.closest('#slip,#over'))return;if(slip){closeSlip();drag={dead:1};return}
  if(side!='front'||(busy&&busy!==true)||e.button)return;drag={x:e.clientX,y:e.clientY,t:0,on:false,btn:!!e.target.closest('button')}});
addEventListener('pointermove',e=>{if(!drag||drag.dead)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.on){if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy))return;settle();if(busy)return;
    if(dx<0){drag.dead=1;if(!busy)turn(after(page,-1)?-1:1);return} // the first page turns whichever way it is pushed
    const n=after(page,1);if(!n){drag.dead=1;return}drag.on=true;busy='drag';if(+under.dataset.page!=n||!under.firstChild)fill(under,n,false);ready(page)}
  drag.v=e.movementX;drag.t=Math.max(.01,Math.min(.8,dx/W*.62+.02));fold(drag.t)});
let teasing=false;
addEventListener('pointerup',async e=>{const d=drag;drag=null;if(!d||d.dead)return;
  if(d.on){busy=false;swallow=true;setTimeout(()=>swallow=false,40);if(d.t>.12||d.v>3)return turn(1,900,d.t);busy=true;await tween(320,k=>fold(d.t*(1-k)+.0004));flat();busy=false;return}
  if(d.btn)return;settle();if(busy)return;const x=(e.clientX-sheet.offsetLeft)/W;if(x>.88&&after(page,-1))turn(-1);else if(after(page,1))turn(1)});
let swallow=false;addEventListener('click',e=>{if(swallow){e.stopPropagation();e.preventDefault()}},true);
addEventListener('pointercancel',()=>{if(drag?.on){flat();busy=false}drag=null});
addEventListener('keydown',e=>{if(slip||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key,btn=document.activeElement?.closest?.('button');
  if((k==' '||k=='Enter')&&btn)return;
  const f=side=='front',next=f?['ArrowLeft','ArrowDown','PageDown',' ','Enter']:['ArrowRight','ArrowDown','PageDown'],back=f?['ArrowRight','ArrowUp','PageUp']:['ArrowLeft','ArrowUp','PageUp'];
  const d=next.includes(k)?1:back.includes(k)?-1:0;if(!d)return;
  if(f){e.preventDefault();turn(k=='ArrowRight'&&!after(page,-1)?1:d)}else if(k.startsWith('Arrow')&&(k=='ArrowLeft'||k=='ArrowRight')){e.preventDefault();page=Math.max(1,Math.min(12,page+d));report()}});

function size(){const w=sheet.clientWidth,h=sheet.clientHeight;if(w==W&&h==H)return;W=w;H=h;dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(5.2e6/(W*H)));store.clear();under.replaceChildren();closeSlip();show();if(side=='back'){buildProof();report()}else proof.replaceChildren()}
let rs;addEventListener('resize',()=>{clearTimeout(rs);rs=setTimeout(()=>{if(slip&&innerWidth<700)return;size()},120)});
const want=/^#(\d+)(b?)$/.exec(location.hash);if(want&&scene(+want[1]))page=+want[1];
size();if(want?.[2])flip();
let turned=page!=1;(function tease(ms){setTimeout(async()=>{if(turned||page!=1){turned=true;return}if(!busy&&!slip&&side=='front'){teasing=true;await nudge();teasing=false}tease(6500)},ms)})(1900);
window.whiteHorse={outline:f=>figure(f.who).fill.length?figure(f.who).outline.flat().map(f.at):[],get page(){return page},get side(){return side},get busy(){return!!busy},get now(){return now},layout:p=>layoutPage(scene(p),W,H),drawnHeight:(p,who)=>layoutPage(scene(p),W,H).cells.flatMap(c=>c.figs).find(f=>f.who==who)?.box[3]};
