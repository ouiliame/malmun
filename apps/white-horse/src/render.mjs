// Layout and drawing. Both read the same scene file the model reader reads.
const INK='#1e1a17',PAPER='#eadfc7';
const ADV=ch=>/[。，？]/.test(ch)?.56:1;
const slots=s=>[...s].reduce((n,c)=>n+ADV(c),0);
const TALL=104; // tallest animal; a horse at this height is 1000/880 of its drawing units
function columnsOf(t,maxH,cs){ // split a sentence at its comma when it doesn't fit one column
  if(slots(t.say)*cs*1.06<=maxH)return[t.say];const i=t.say.indexOf('，');return i<0?[t.say]:[t.say.slice(0,i+1),t.say.slice(i+1)]}
export function layoutPage(scene,W,H){
  const wide=W>H*1.02,m=Math.max(7,Math.min(W,H)*.022),band=Math.max(9,Math.min(W,H)*.03),gap=Math.max(5,Math.min(W,H)*.012);
  const X=m,Y=m+band,IW=W-2*m,IH=H-2*m-2*band,out={W,H,m,band,cells:[],wide};
  const asks=scene.cells.some(c=>c.text.some(t=>t.asks));
  const rects=scene.cells.map(c=>{let[x,y,w,h]=wide?c.land:c.port;
    if(asks){if(wide){x=.27;w=.73}else h=.76}
    const r={x:X+x*IW,y:Y+y*IH,w:w*IW,h:h*IH};
    if(x>0){r.x+=gap/2;r.w-=gap/2}if(x+w<.999)r.w-=gap/2;if(y>0){r.y+=gap/2;r.h-=gap/2}if(y+h<.999)r.h-=gap/2;return r});
  // one scale for the whole page, so sizes can be compared
  const tallest=Math.max(0,...scene.cells.flatMap(c=>c.animals.map(a=>a.height)));
  let unit=Math.min(H*.80,W*1.02)/TALL*(asks?(wide?.66:.78):1)*(tallest&&tallest<BIG?1.3:1);
  const plan=scene.cells.map((c,i)=>{
    const r=rects[i],pad=Math.min(r.w,r.h)*.07,deal=c.people.length>1,solo=c.people.length==1;
    const main=c.text.filter(t=>!deal);
    const side=r.w>r.h*.72,p={r,pad,deal,solo,side};
    if(deal)p.cs=Math.min(r.h*.17,r.w*.088);
    else if(main.length){const n=slots(main[0].say),av=side?r.h-2*pad:r.h*.42-pad,cap=side?r.w*(n>2.5?.17:.25):r.w*.34;
      let cs=Math.min(cap,av/(n*1.06));
      const half=main[0].say.includes('，')?Math.max(...main[0].say.split(/(?<=，)/).map(slots)):n;
      if(half<n){const two=Math.min(cap,av/(half*1.06),(side?r.w*.30:r.w*.6)/2.3);if(two>cs*1.12)cs=two}
      p.cs=Math.min(cs,Math.min(W,H)*.30);p.cols=columnsOf(main[0],av,p.cs);p.colw=p.cols.map(s=>Math.max(p.cs*(s.includes('非')?1.92:1.36),p.cs+(W<260?0:24)));
      p.tw=p.colw.reduce((a,b)=>a+b,0);p.th=Math.max(...p.cols.map(slots))*p.cs*1.06;
    }
    p.area=deal?{x:r.x+pad+p.cs*1.35,y:r.y+pad*.8,w:r.w-2*pad-p.cs*1.35,h:r.h-1.7*pad}
      :main.length?(side?{x:r.x+pad,y:r.y+pad,w:r.w-2*pad-p.tw,h:r.h-1.9*pad}:{x:r.x+pad,y:r.y+pad+p.th*1.04,w:r.w-2*pad,h:r.h-1.9*pad-p.th*1.04})
      :{x:r.x+pad,y:r.y+pad,w:r.w-2*pad,h:r.h-1.9*pad};
    const ws=c.animals.map(a=>figure(a.who).w/figure(a.who).h*a.height),hs=c.animals.map(a=>a.height);
    const PH=96,pw=PH*.56,need=deal?ws[0]+pw*1.92+p.cs*1.5/unit:solo?pw*1.2:ws.reduce((a,b)=>a+b,0)+(ws.length-1)*14;
    const top=Math.max(deal||solo?PH:0,...hs);
    if(deal)unit=Math.min(unit,(p.area.w-p.cs*1.5)/(ws[0]+pw*1.92),p.area.h/top);
    else{const beside=Math.min(p.area.w/need,p.area.h/top);p.beside=beside;
      if(side&&main.length){p.low={x:r.x+pad,y:r.y+pad+p.th*1.02,w:r.w-2*pad,h:r.h-1.9*pad-p.th*1.02};unit=Math.min(unit,Math.max(beside,Math.min(p.low.w/need,p.low.h/top)))}
      else unit=Math.min(unit,beside)}
    return Object.assign(p,{ws,hs,PH,pw});
  });
  plan.forEach((p,i)=>{
    p.under=p.low&&unit>p.beside*1.001;if(p.under)p.area=p.low;
    const c=scene.cells[i],{r,area,cs}=p,slack=!p.deal&&!p.side&&!asks?area.h-Math.max(p.solo?p.PH:0,...p.hs)*unit:0,base=area.y+area.h-slack*.24,cell={rect:r,ground:c.ground,figs:[],chars:[],ropes:[],tails:[]};
    const place=(who,left,h,flip,extra)=>{const f=figure(who),s=h*unit/f.h,w=f.w*s;
      const fg={who,s,flip,x:flip?left+f.box[2]*s:left-f.box[0]*s,y:base,box:[left,base-f.h*s,w,f.h*s],...extra};
      fg.at=q=>[fg.x+(flip?-1:1)*q[0]*s,fg.y+q[1]*s];cell.figs.push(fg);return fg};
    const col=(say,cx,top,cs,t)=>{let y=top;for(const ch of say){const a=ADV(ch);cell.chars.push({ch,x:cx-cs/2,y:y+(a<1?-.16*cs:0),s:cs,mark:a<1,by:t.by||null});y+=cs*a*1.06}};
    if(p.deal){
      const A=c.animals[0],g=c.people.find(q=>q.who=='groom'),b=c.people.find(q=>q.who=='buyer');
      const aw=p.ws[0]*unit,pw=p.pw*unit,total=aw+pw*1.92+cs*1.5,free=(area.w-total)/2;
      const right=area.x+area.w-free*.6,af=place(A.who,right-aw,A.height,A.facing=='right',{animal:A});
      const gf=place('groom',right-aw-pw*.9,p.PH*.93,false),tx=right-aw-pw*.92-cs*.72;
      const bl=tx-cs*.74-pw,bf=place('buyer',bl,p.PH,b.takes,{});
      col(c.text[0].say,tx,r.y+p.pad*.8,cs,c.text[0]);
      col(c.text[1].say,bl-cs*.72,r.y+p.pad*.8,cs,c.text[1]);
      const m=af.at(figure(A.who).mouth),h=gf.at(figure('groom').hand);if(g.leads)cell.ropes.push({a:h,b:m,sag:unit*7});
      if(b.halter=='empty')cell.ropes.push({loop:bf.at(figure('buyer').hand),u:unit,dir:bf.flip?1:-1});
      else{ // the rope hangs below the groom's words and runs behind him
        const a=bf.at(figure('buyer').hand),k=(tx-a[0])/(m[0]-a[0]),low=r.y+p.pad*.8+slots(c.text[0].say)*cs*1.06+unit*8;
        const need=(low-(1-k)**2*a[1]-k*k*m[1])/(2*k*(1-k));cell.ropes.push({a,b:m,sag:Math.max(unit*16,need-Math.max(a[1],m[1]))});af.halter=true}
      const gm=gf.at([400,276-880]),bm=bf.at(b.takes?[574,190-880]:[376,262-880]),by=r.y+p.pad*.8+slots(c.text[1].say)*cs*1.02,bx=bl-cs*.72;
      cell.tails.push(b.takes?[[bm[0],bm[1]],[bx+cs*.30,Math.min(bm[1]-unit*3,by+cs*.12)]]:[[bm[0]-unit*2,bm[1]],[bx+cs*.36,Math.min(bm[1]-unit*2,by)]]);
      cell.tails.push([[gm[0]-unit*3,gm[1]],[tx+cs*.42,Math.min(gm[1]-unit*2,r.y+p.pad*.8+slots(c.text[0].say)*cs*1.08)]]);
    }else{
      const t=c.text[0];
      if(p.solo){const w=p.pw*unit,f=place('buyer',area.x+(area.w-w)*.5,p.PH,false);
        cell.ropes.push({loop:f.at(figure('buyer').hand),u:unit,dir:-1})}
      else{let tot=p.ws.reduce((a,b)=>a+b,0)*unit,g=Math.min((area.w-tot)/(p.ws.length+(p.ws.length>1?0:1)),unit*24),x=area.x+(area.w-tot-g*(p.ws.length-1))*(asks?.30:.5);
        c.animals.forEach((a,k)=>{place(a.who,x,a.height,a.facing=='right'!=(false),{animal:a});x+=p.ws[k]*unit+g})}
      if(t){const n=p.cols.length,x0=p.side?r.x+r.w-p.pad*.7:r.x+r.w-p.pad;
        const top=p.under?r.y+p.pad:p.side?(asks?r.y+p.pad*1.1:r.y+Math.max(p.pad,(r.h-p.th)*.40)):r.y+p.pad+slack*.42;
        let right=Math.min(x0-cs*.18,r.x+r.w-(W<260?0:26));p.cols.forEach((s,k)=>{col(s,right-cs/2,top,cs,t);right-=p.colw[k]})}
    }
    out.cells.push(cell);
  });
  if(asks){ // the two answers, in a pale strip of their own
    const r=wide?{x:X,y:Y,w:IW*.27-gap/2,h:IH}:{x:X,y:Y+IH*.76+gap/2,w:IW,h:IH*.24-gap/2},cell={rect:r,ground:'pale',figs:[],chars:[],ropes:[],tails:[],answers:[]};
    const bw=Math.min(r.w*.40,r.h*.5),cs=wide?Math.min(bw*.66,r.h*.17):Math.min(r.h*.33,bw*.6),bh=Math.min(r.h*.86,cs*2.9);
    const w=wide?cs*1.5:Math.min(r.w*.36,cs*2.2),g=wide?(r.w-2*w)/3:(r.w-2*w)/3;
    ['可','不可'].forEach((s,k)=>{const x=r.x+r.w-(k+1)*(w+g),y=r.y+(r.h-bh)/2,cx=x+w/2;let yy=y+(bh-[...s].length*cs*1.06)/2;
      cell.answers.push({say:s,x,y,w,h:bh});for(const ch of s){cell.chars.push({ch,x:cx-cs/2,y:yy,s:cs,answer:s});yy+=cs*1.06}});
    out.cells.push(cell);
  }
  out.unit=unit;return out;
}

// ---- stone and paper, generated once ----
function rng(s){return()=>((s=Math.imul(s^s>>>15,s|1))^(s+=Math.imul(s^s>>>7,s|61)),((s^s>>>14)>>>0)/4294967296)}
let tiles=null;
function noise(n,cell,rand){const k=n/cell,g=Float32Array.from({length:k*k},rand),o=new Float32Array(n*n);
  for(let y=0;y<n;y++){const v=y/cell,j=v|0,fy=v-j,sy=fy*fy*(3-2*fy),j2=(j+1)%k;for(let x=0;x<n;x++){const u=x/cell,i=u|0,fx=u-i,sx=fx*fx*(3-2*fx),i2=(i+1)%k;
    const a=g[j*k+i],b=g[j*k+i2],c=g[j2*k+i],d=g[j2*k+i2];o[y*n+x]=a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy}}return o}
function makeTiles(){
  if(tiles)return tiles;const N=512,rand=rng(20261223),mk=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c};
  const n64=noise(N,64,rand),n16=noise(N,16,rand),n4=noise(N,4,rand),n2=noise(N,2,rand);
  const pits=mk(),pg=pits.getContext('2d'),d=pg.createImageData(N,N);
  for(let i=0;i<N*N;i++){const big=n64[i]*.6+n16[i]*.4;d.data[i*4+3]=Math.min(255,(Math.max(0,big-.5)*.36+Math.max(0,n4[i]*.5+n16[i]*.5-.62)*.5+rand()*.07)*255)}
  pg.putImageData(d,0,0);
  for(let i=0;i<5200;i++){const x=rand()*N,y=rand()*N,q=(y|0)*N+(x|0),den=n64[q]*.62+n16[q]*.38;if(rand()>Math.pow(den,4.2)*5.5)continue;
    const z=Math.pow(rand(),3.2)*(1.2+den*3.4)+.35;pg.globalAlpha=.45+rand()*.5;pg.beginPath();const k=5+(rand()*3|0),t0=rand()*6;for(let j=0;j<k;j++){const t=t0+j/k*6.283,u=z*(.55+rand()*.75);pg.lineTo(x+Math.cos(t)*u*1.15,y+Math.sin(t)*u*.85)}pg.fill()}
  const paper=mk(),q=paper.getContext('2d'),e=q.createImageData(N,N);
  for(let i=0;i<N*N;i++){const v=(n64[i]-.5)*9+(n4[i]-.5)*7+(rand()-.5)*5;e.data[i*4]=234+v;e.data[i*4+1]=223+v;e.data[i*4+2]=199+v*.9;e.data[i*4+3]=255}
  q.putImageData(e,0,0);q.lineCap='round';
  for(let i=0;i<120;i++){const x=rand()*N,y=rand()*N,a=rand()*6.3,l=8+rand()*30;q.strokeStyle=rand()<.5?'rgba(120,92,52,.13)':'rgba(255,250,236,.3)';q.lineWidth=.5+rand()*.7;q.beginPath();q.moveTo(x,y);q.quadraticCurveTo(x+Math.cos(a)*l*.5+rand()*6,y+Math.sin(a)*l*.5+rand()*6,x+Math.cos(a)*l,y+Math.sin(a)*l);q.stroke()}
  const chisel=mk(),h=chisel.getContext('2d');h.strokeStyle='#1e1a17';h.lineCap='round';
  for(let y=-20;y<N+20;y+=16)for(let x=0;x<N;x+=5){if(rand()<.34)continue;const l=6+rand()*11,o=rand()*7;h.globalAlpha=.04+rand()*.13;h.lineWidth=.6+rand()*1.1;h.beginPath();h.moveTo(x+rand()*2,y+o);h.lineTo(x+1.4+rand()*2,y+o+l);h.stroke()}
  return tiles={pits,paper,chisel};
}
const G2={};const glyphPath=ch=>G2[ch]||(G2[ch]=new Path2D(GLYPHS[ch].d));
const jag=(()=>{const R=rng(99),v=Array.from({length:4096},R);return x=>{const i=Math.floor(x),f=x-i;return v[i&4095]*(1-f)+v[(i+1)&4095]*f-.5}})();
const crackY=s=>.50+.34*jag(s*1.7+3)+.12*jag(s*7+50)+.05*jag(s*23+9)+.024*jag(s*71)+.010*jag(s*190);
function rough(g,r,seed,amp){const R=rng(seed+7),n=Math.max(6,Math.round((r.w+r.h)/46)),j=()=>(R()-.5)*amp;g.beginPath();
  const side=(x0,y0,x1,y1,k)=>{for(let i=0;i<k;i++){const t=i/k;g.lineTo(x0+(x1-x0)*t+j(),y0+(y1-y0)*t+j())}};
  side(r.x,r.y,r.x+r.w,r.y,n);side(r.x+r.w,r.y,r.x+r.w,r.y+r.h,n);side(r.x+r.w,r.y+r.h,r.x,r.y+r.h,n);side(r.x,r.y+r.h,r.x,r.y,n);g.closePath()}
function lozenges(g,x,y,w,h){ // a cut border: linked lozenges between two fillets
  const cut=()=>{g.globalCompositeOperation='destination-out'},ink=()=>{g.globalCompositeOperation='source-over'};
  g.fillStyle=g.strokeStyle=INK;ink();g.fillRect(x,y,w,h);cut();
  const t=Math.max(1,h*.055);g.fillRect(x+h*.1,y+h*.14,w-h*.2,t);g.fillRect(x+h*.1,y+h*.86-t,w-h*.2,t);
  const n=Math.max(4,Math.round(w/(h*1.5))),k=w/n,a=h*.25,cy=y+h/2;
  for(let i=0;i<n;i++){const cx=x+(i+.5)*k;g.beginPath();g.moveTo(cx-k*.42,cy);g.lineTo(cx,cy-a);g.lineTo(cx+k*.42,cy);g.lineTo(cx,cy+a);g.closePath();g.fill();
    ink();g.beginPath();g.moveTo(cx-k*.2,cy);g.lineTo(cx,cy-a*.48);g.lineTo(cx+k*.2,cy);g.lineTo(cx,cy+a*.48);g.closePath();g.fill();cut()}
  ink()}
export function drawPage(cv,scene,W,H,dpr,mode='front'){
  const L=layoutPage(scene,W,H),T=makeTiles();cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
  const k=document.createElement('canvas');k.width=cv.width;k.height=cv.height;const g=k.getContext('2d');g.scale(dpr,dpr);g.lineCap=g.lineJoin='round';
  const cut=()=>{g.globalCompositeOperation='destination-out'},ink=()=>{g.globalCompositeOperation='source-over'};
  const small=W<260,{m,band}=L;
  if(!small){lozenges(g,m,m,W-2*m,band*.8);lozenges(g,m,H-m-band*.8,W-2*m,band*.8)}
  L.cells.forEach((c,ci)=>{
    const r=c.rect,dark=c.ground=='dark',on=dark?cut:ink,off=dark?ink:cut;
    g.fillStyle=g.strokeStyle=INK;ink();
    if(dark){rough(g,r,scene.page*31+ci,small?0:2.4);g.fill()}
    else{const w=Math.max(1.2,Math.min(W,H)*.0045);g.lineWidth=w;rough(g,{x:r.x+w,y:r.y+w,w:r.w-2*w,h:r.h-2*w},scene.page*31+ci,small?0:1.8);g.stroke();
      if(!small){g.save();g.beginPath();g.rect(r.x+w,r.y+w,r.w-2*w,r.h-2*w);g.clip();const p=g.createPattern(T.chisel,'repeat');g.fillStyle=p;g.fillRect(r.x,r.y,r.w,r.h);g.restore();g.fillStyle=INK}}
    // ground line
    if(c.figs.length){const y=c.figs[0].y,a=r.x+r.w*.03,b=c.figs.length&&!c.figs[0].animal&&c.figs.length==1?r.x+r.w*.97:r.x+r.w*.97,h=Math.max(.8,L.unit*.9);on();g.fillRect(a,y,b-a,h);g.fillRect(a,y+h*2.6,b-a,h*.45)}
    for(const f of c.figs){const F=figure(f.who);g.save();g.translate(f.x,f.y);g.scale(f.flip?-f.s:f.s,f.s);
      on();F.fill.forEach(q=>g.fill(q));off();
      if(!small||f.s*W>30)for(const l of F.lines){if(l.fill)g.fill(l.p);else{g.lineWidth=Math.max(l.w,.9/f.s/dpr);g.stroke(l.p)}}
      g.restore();
      if(f.halter){off();g.lineWidth=Math.max(1.6,L.unit*1.7);for(const s of[[[214,96],[200,150],[206,214],[226,246]],[[128,218],[150,236],[166,272]],[[142,226],[176,200],[203,180]]]){const q=s.map(p=>f.at([p[0],p[1]-880]));g.beginPath();g.moveTo(...q[0]);for(const z of q.slice(1))g.lineTo(...z);g.stroke()}}}
    on();for(const o of c.ropes){g.lineWidth=Math.max(1,L.unit*.95);g.beginPath();
      if(o.loop){const[x,y]=o.loop,u=o.u,d=o.dir;g.moveTo(x,y);g.bezierCurveTo(x+d*3*u,y+8*u,x+d*1*u,y+12*u,x+d*4*u,y+17*u);g.bezierCurveTo(x+d*14*u,y+22*u,x+d*13*u,y+37*u,x+d*3*u,y+37*u);g.bezierCurveTo(x-d*6*u,y+36*u,x-d*5*u,y+22*u,x+d*4*u,y+17*u);g.stroke();
        g.beginPath();g.moveTo(x-d*3.4*u,y+28*u);g.bezierCurveTo(x+d*1*u,y+25*u,x+d*7*u,y+25*u,x+d*11.6*u,y+28*u)}
      else{g.moveTo(...o.a);g.quadraticCurveTo((o.a[0]+o.b[0])/2,Math.max(o.a[1],o.b[1])+o.sag,...o.b)}
      g.stroke()}
    if(!small)for(const[a,b]of c.tails){g.lineWidth=Math.max(1,L.unit*.6);g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()}
    for(const a of c.answers||[]){g.lineWidth=Math.max(1.2,Math.min(W,H)*.004);g.strokeRect(a.x,a.y,a.w,a.h);if(!small){g.lineWidth*=.4;const i=Math.min(a.w,a.h)*.05;g.strokeRect(a.x+i,a.y+i,a.w-2*i,a.h-2*i)}}
    for(const q of c.chars){g.save();g.translate(q.x,q.y+q.s*.84);g.scale(q.s/1000,q.s/1000);on();g.fill(glyphPath(q.ch));if(!q.mark){g.lineWidth=14;g.stroke(glyphPath(q.ch))}g.restore()}
  });
  if(!small){
    cut();g.fillStyle=g.createPattern(T.pits,'repeat');g.save();const z=Math.min(1.4,Math.max(.7,W/1100));g.translate(-scene.page*137%512,0);g.scale(z,z);g.fillRect(0,0,(W+600)/z,(H)/z);g.restore();
    // ink thins toward the edge of the sheet
    const e=Math.min(W,H)*.10;for(const[a,b,c,d]of[[0,0,e,0],[W,0,W-e,0],[0,0,0,e],[0,H,0,H-e]]){const q=g.createLinearGradient(a,b,c,d);q.addColorStop(0,'rgba(0,0,0,.15)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,W,H)}
    // the crack runs on from the left edge of one page to the right edge of the next
    g.fillStyle='#000';const up=[],dn=[];for(let i=0;i<=700;i++){const s=scene.page+1-i/700,x=i/700*W,y=H*(.5+(crackY(s)-.5)*Math.min(1,W/H*.62)),w=Math.max(.35,Math.min(W,H)*(.0011+.0034*Math.max(0,jag(s*9+7)+.12)+.0016*jag(s*160)));up.push([x,y-w]);dn.unshift([x,y+w*.8])}
    g.globalAlpha=.78;g.beginPath();for(const q of up.concat(dn))g.lineTo(...q);g.fill();g.globalAlpha=1;
    ink();
  }
  const o=cv.getContext('2d');o.scale(dpr,dpr);o.fillStyle=o.createPattern(T.paper,'repeat');o.fillRect(0,0,W,H);
  if(mode=='ghost')o.globalAlpha=.105;else o.globalAlpha=.965;
  o.drawImage(k,0,0,W,H);o.globalAlpha=1;return L;
}
const AN=['no','a','two'];
export function describe(scene){ // for screen readers; names what is drawn without translating a word
  return scene.cells.map(c=>{
    const an=a=>`a ${sizeOf(a)} ${a.color} animal facing ${a.facing}`;const b=c.people.find(p=>p.who=='buyer');
    if(c.people.length==1)return'a man in a tall cap holding out an empty halter';
    if(b)return`a second man leads up ${an(c.animals[0])}; the man in the tall cap ${b.halter!='empty'?'puts the halter on it':b.takes?'reaches toward it':'turns his back on it'}`;
    return c.animals.map(an).join(' and ')}).join('. ').replace(/^./,x=>x.toUpperCase())+'.';
}
