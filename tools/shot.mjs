// node tools/shot.mjs outDir "name|js expression" ...   renders in real GPU Edge and saves PNGs
import {chromium} from 'playwright-core'; const [,,out,...jobs]=process.argv; const [w,h]=(process.env.SIZE||'1600x900').split('x').map(Number);
const b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false']});
const DOG=setTimeout(async()=>{console.log('TIMEOUT');await b.close();process.exit(2)},+(process.env.MAX||85)*1e3);const die=async e=>{console.log('ERR',String(e.message||e).slice(0,400));await b.close();process.exit(1)};process.on('uncaughtException',die);process.on('unhandledRejection',die);const p=await b.newPage({viewport:{width:w,height:h}});p.on('console',m=>{if(/error|warn/.test(m.type())||process.env.LOG)console.log('['+m.type()+']',m.text().slice(0,3000))});p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto((process.env.URL||'http://127.0.0.1:5173/')+(process.env.Q||''));await p.waitForFunction('window.ready===true',null,{timeout:55000});
for(const j of jobs){const i=j.indexOf('|');const n=j.slice(0,i);const v=await p.evaluate(j.slice(i+1));if(v!==undefined)console.log(n,typeof v==='string'?v:JSON.stringify(v));if(!n.startsWith('_'))await p.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92})}
clearTimeout(DOG);await b.close();
