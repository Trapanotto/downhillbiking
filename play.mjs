// Serves the built game on this computer only and opens it in the browser. Usage: node play.mjs
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'dist'),first=47310;let port=first,url=`http://127.0.0.1:${port}/`;
if(!fs.existsSync(path.join(root,'index.html'))){console.error('No build found. Run "npm install" and "npm run build" first.');process.exit(1)}
const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.glb':'model/gltf-binary','.svg':'image/svg+xml','.woff2':'font/woff2'};
const open=()=>{if(!process.argv.includes('--no-open'))spawn('cmd',['/c','start','',url],{detached:true,stdio:'ignore'}).unref()};
const s=http.createServer((q,r)=>{let p;try{p=path.normalize(path.join(root,decodeURIComponent(new URL(q.url,url).pathname)))}catch{r.writeHead(400).end();return}
  if(p!==root&&!p.startsWith(root+path.sep)){r.writeHead(403).end();return}if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');
  if(!fs.existsSync(p)){r.writeHead(404).end();return}r.writeHead(200,{'content-type':type[path.extname(p)]||'application/octet-stream','content-length':fs.statSync(p).size,'cache-control':'no-cache'});fs.createReadStream(p).pipe(r)});
// port taken: if it is this game, just open it; if it is some other program, move to the next port
s.on('error',async e=>{if(e.code!=='EADDRINUSE')throw e;const page=await fetch(url,{signal:AbortSignal.timeout(2000)}).then(r=>r.text(),()=>'');if(/<title>Trapanotto Downhill Biking/i.test(page)){console.log('Already running at '+url);open();setTimeout(()=>process.exit(0),500);return}
  if(++port>first+20){console.error('No free port found.');process.exit(1)}url=`http://127.0.0.1:${port}/`;s.listen(port,'127.0.0.1')});
s.on('listening',()=>{console.log(`Trapanotto Downhill Biking is running at ${url}\nClose this window to stop it.`);open()});s.listen(port,'127.0.0.1');
