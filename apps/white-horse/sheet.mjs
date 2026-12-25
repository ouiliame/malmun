// Puts screenshots on one contact sheet. node sheet.mjs out.png cols a.png b.png ...
import{readFileSync}from'node:fs';const{chromium}=await import(process.env.PW+'/index.mjs');const[out,cols,...f]=process.argv.slice(2);
const b=await chromium.launch({executablePath:process.env.CHROME}),p=await b.newPage({viewport:{width:1800,height:600}});
await p.setContent(`<body style="margin:0;background:#777;display:grid;gap:8px;padding:8px;grid-template-columns:repeat(${cols},1fr)">${f.map(x=>`<img style="width:100%" src="data:image/jpeg;base64,${readFileSync(x).toString('base64')}">`).join('')}`);
await p.waitForTimeout(400);await p.screenshot({path:out,fullPage:true});await b.close();
