// Browser check and screenshots. Usage: PW=path/to/playwright-core CHROME=path node shot.mjs [pages]
import{writeFileSync}from'node:fs';
const{chromium}=await import(process.env.PW+'/index.mjs');
const b=await chromium.launch({executablePath:process.env.CHROME});
const url='file://'+process.cwd()+'/dist/index.html';
const list=(process.argv[2]||'1,4,10,12,12b').split(','),phone=process.argv[3]=='phone',dark=process.argv[4]=='dark';
const c=await b.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:phone?2:1,reducedMotion:'reduce',colorScheme:dark?'dark':'light'});
const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.slice(0,300)));for(const h of list){await p.goto('about:blank');await p.goto(url+'#'+h);await p.waitForTimeout(350);await p.screenshot({path:`shots/${phone?'m':'d'}-${h}.jpg`,type:'jpeg',quality:80})}
await b.close();
