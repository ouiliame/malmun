// Browser checks. PW=path/to/playwright-core CHROME=path node browser.mjs
import assert from'node:assert/strict';
const{chromium}=await import(process.env.PW+'/index.mjs');const b=await chromium.launch({executablePath:process.env.CHROME});
const url='file://'+process.cwd()+'/dist/index.html',ok=s=>console.log('ok  '+s);
const open=async(o,h='')=>{const c=await b.newContext(o),p=await c.newPage();p.bad=[];p.on('pageerror',e=>p.bad.push(e.message));p.on('request',r=>{if(!/^(file|data):/.test(r.url()))p.bad.push(r.url())});await p.goto(url+h);await p.waitForTimeout(300);return p};
const at=p=>p.evaluate(()=>whiteHorse.page),idle=p=>p.waitForFunction(()=>!whiteHorse.busy,null,{timeout:60000});
const visible=p=>p.evaluate(()=>[...document.querySelectorAll('#front span,#front .guess')].map(e=>e.textContent).join(''));
const quick={viewport:{width:1440,height:900},reducedMotion:'reduce'};
let p=await open(quick);
for(let i=1;i<=12;i++){assert.equal(await at(p),i);assert.doesNotMatch(await visible(p),/[A-Za-z]/);if(i<12){await p.keyboard.press('ArrowLeft');await idle(p)}}ok('twelve pages by keyboard, no English on any');
await p.click('#front .ans[data-say="可"]');await p.waitForFunction(()=>whiteHorse.page==9&&!whiteHorse.busy,null,{timeout:60000});
assert.deepEqual(await p.evaluate(()=>whiteHorse.now.words['非'].last),['is not the same as']);assert.equal(await p.locator('#front .red .sign:not(.gone)').count(),2);ok('可 returns to page 9 with one mark left beside each 非');
for(let i=0;i<3;i++){await p.keyboard.press('ArrowLeft');await idle(p)}
await p.click('#front .ans[data-say="不可"]');await p.waitForFunction(()=>whiteHorse.page==9&&!whiteHorse.busy,null,{timeout:60000});
assert.deepEqual(await p.evaluate(()=>whiteHorse.now.words['非'].last),['are not among']);ok('不可 can be answered afterwards');
for(let i=0;i<3;i++){await p.keyboard.press('ArrowLeft');await idle(p)}
await p.click('#over');await idle(p);assert.match(await p.innerText('#lines'),/You answered 不可\. In your copy, 非 now means ‘are not among’/);
await p.click('.thumb:nth-child(4)');await p.click('#lift');let t=await p.innerText('#lines');assert.match(t,/Without page 4: 馬 never settles: ‘horse’, ‘big’/);
await p.click('#lift');assert.doesNotMatch(await p.innerText('#lines'),/Without/);ok('page 4 lifted out and put back');
await p.click('.thumb:nth-child(1)');await p.click('.thumb:nth-child(1)');assert.match(await p.innerText('#lines'),/Without page 1: 馬 first appears on page 2\. No word settles later/);ok('page 1 costs nothing');
await p.click('.thumb:nth-child(1)');await p.click('.thumb:nth-child(9)');await p.click('.thumb:nth-child(9)');assert.match(await p.innerText('#lines'),/非 first appears on page 12/);await p.click('.thumb:nth-child(9)');ok('page 9 reports its cost after an answer');
assert.ok(await p.evaluate(()=>document.querySelector('#lines').getBoundingClientRect().top-document.querySelector('#sheet').getBoundingClientRect().top)>45);await p.click('.thumb:nth-child(1)');await p.click('#over');await idle(p);
await p.click('#front [data-ch="馬"]');await p.fill('#slip textarea','caballo');await p.keyboard.press('Enter');await p.keyboard.press('ArrowLeft');await idle(p);
assert.equal(await p.locator('#front .guess .short').first().textContent(),'caballo');await p.reload();await p.waitForTimeout(300);assert.equal(await p.locator('#front .guess .short').first().textContent(),'caballo');ok('a guess follows its character and survives a reload');
// no character overlaps a drawing: compare letter boxes with sampled points of every silhouette
for(const[w,h]of[[1440,900],[390,844],[844,390],[1024,768],[768,1024]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(500);
  const hit=await p.evaluate(()=>{const o=[];for(let n=1;n<=12;n++){const L=whiteHorse.layout(n),F=L.cells.flatMap(c=>c.figs),C=L.cells.flatMap(c=>c.chars);
    for(const f of F){if(f.box[0]<0||f.box[0]+f.box[2]>L.W||f.box[1]<0)o.push(n+' '+f.who+' off page');for(const q of C){const pts=whiteHorse.outline(f);if(pts.some(([x,y])=>x>q.x&&x<q.x+q.s&&y>q.y+q.s*.06&&y<q.y+q.s*(q.mark?.6:.95)))o.push(n+' '+q.ch+' '+f.who)}}
    for(const c of L.cells)for(const q of c.chars)if(q.ch=='非')for(const f of F)if(whiteHorse.outline(f).some(([x,y])=>x>q.x-q.s*.56&&x<q.x&&y>q.y&&y<q.y+q.s))o.push(n+' mark '+f.who);
    for(const c of L.cells)for(const r of c.ropes)if(r.a)for(let i=0;i<=40;i++){const t=i/40,cx=(r.a[0]+r.b[0])/2,cy=Math.max(r.a[1],r.b[1])+r.sag,x=(1-t)**2*r.a[0]+2*t*(1-t)*cx+t*t*r.b[0],y=(1-t)**2*r.a[1]+2*t*(1-t)*cy+t*t*r.b[1];for(const q of c.chars)if(x>q.x&&x<q.x+q.s&&y>q.y&&y<q.y+q.s*(q.mark?.7:.95))o.push(n+' rope '+q.ch)}
    for(const q of C)if(q.x<0||q.x+q.s>L.W||q.y+q.s*(q.mark?.5:1)>L.H)o.push(n+' '+q.ch+' off page');
    const big=F.filter(f=>f.animal&&f.animal.height>=60).map(f=>f.box[3]),small=F.filter(f=>f.animal&&f.animal.height<60).map(f=>f.box[3]);if(Math.max(0,...small)>=Math.min(1e9,...big))o.push(n+' small drawn over big')}return[...new Set(o)]});
  assert.deepEqual(hit,[],`${w}x${h}`)}ok('no character touches a drawing at five sizes');
assert.deepEqual(p.bad,[]);await p.close();
p=await open({viewport:{width:1440,height:900}});const pr=async()=>{await p.mouse.click(300,860);await p.waitForTimeout(300);await idle(p)};await p.waitForFunction(()=>whiteHorse.busy,null,{timeout:60000});await p.mouse.click(300,860);await p.waitForFunction(()=>whiteHorse.page==2&&!whiteHorse.busy,null,{timeout:60000});ok('a click turns the page, even while the corner is lifting');assert.deepEqual(p.bad,[]);await p.close();
p=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});const cdp=await p.context().newCDPSession(p);
const swipe=async(a,z)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a,y:600}]});for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a+(z-a)*i/6,y:600}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(200);await idle(p)};
await swipe(320,60);assert.equal(await at(p),2);await swipe(320,60);assert.equal(await at(p),1);await swipe(60,320);assert.equal(await at(p),2);await swipe(320,60);assert.equal(await at(p),1);ok('swipes both ways at 390 px');assert.deepEqual(p.bad,[]);
await b.close();
