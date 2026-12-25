// Joins the sources, scene files, glyph outlines and fonts into one page that opens from disk.
import{readFileSync as r,writeFileSync,mkdirSync,readdirSync}from'node:fs';
const mod=f=>r('src/'+f,'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,''),b64=f=>r('fonts/'+f).toString('base64');
const scenes=readdirSync('scenes').sort().map(f=>JSON.parse(r('scenes/'+f)));
const js=`const SCENES=${JSON.stringify(scenes)};\nconst GLYPHS=${r('src/glyphs.json','utf8')};\n`+['reader.mjs','figures.mjs','render.mjs','app.mjs'].map(mod).join('\n');
const css=r('src/style.css','utf8').replace(/url\((\w[\w-]*\.woff2)\)/g,(_,f)=>`url(data:font/woff2;base64,${b64(f)})`);
mkdirSync('dist',{recursive:true});
writeFileSync('dist/index.html',r('src/index.html','utf8').replace('/*CSS*/',()=>css).replace('/*JS*/',()=>`(()=>{"use strict";\n${js}\n})();`.replace(/<\/script/g,'<\\/script')));
console.log('dist/index.html',Math.round(r('dist/index.html').length/1024)+' KB');
