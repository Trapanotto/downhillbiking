// raw_assets/ -> public/assets/: LOD chains + compressed textures
import {NodeIO,Document} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer'; import {reorder,quantize,meshopt} from '@gltf-transform/functions';
import sharp from 'sharp'; import fs from 'node:fs';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const OUT='public/assets/'; const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
let seed=7; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
// ---------- meshes
const doc=new Document(); const buf=doc.createBuffer(); const scene=doc.createScene();
const compact=(m)=>{const map=new Map(),P=[],N=[],U=[],I=[];for(const i of m.i){let j=map.get(i);if(j===undefined){j=map.size;map.set(i,j);P.push(m.p[i*3],m.p[i*3+1],m.p[i*3+2]);N.push(m.n[i*3],m.n[i*3+1],m.n[i*3+2]);U.push(m.u[i*2],m.u[i*2+1]);}I.push(j)}return{p:new Float32Array(P),n:new Float32Array(N),u:new Float32Array(U),i:new Uint32Array(I)}};
const simplify=(m,tris)=>{ if(m.i.length/3<=tris)return m; let [r]=MeshoptSimplifier.simplify(m.i,m.p,3,Math.max(tris*3,12),1,[]); if(r.length/3>tris*1.6)[r]=MeshoptSimplifier.simplifySloppy(m.i,m.p,3,null,tris*3,1); return compact({...m,i:r}); };
const merge=(...ms)=>{let o=0;const P=[],N=[],U=[],I=[];for(const m of ms){for(const v of m.p)P.push(v);for(const v of m.n)N.push(v);for(const v of m.u)U.push(v);for(const v of m.i)I.push(v+o);o+=m.p.length/3}return{p:new Float32Array(P),n:new Float32Array(N),u:new Float32Array(U),i:new Uint32Array(I)}};
const cards=(m,keep,scale)=>{ // stochastic card thinning: keep a fraction of leaf cards, scale survivors about their centroid
  const nv=m.p.length/3,par=new Int32Array(nv).map((_,i)=>i);const f=a=>{while(par[a]!==a)a=par[a]=par[par[a]];return a};
  const key=new Map();for(let i=0;i<nv;i++){const k=[m.p[i*3],m.p[i*3+1],m.p[i*3+2]].map(v=>v.toFixed(5)).join();if(key.has(k))par[f(i)]=f(key.get(k));else key.set(k,i)}
  for(let i=0;i<m.i.length;i+=3){const a=f(m.i[i]);par[f(m.i[i+1])]=a;par[f(m.i[i+2])]=f(a)}
  const c=new Map();for(let i=0;i<nv;i++){const r=f(i);let e=c.get(r);if(!e)c.set(r,e={n:0,x:0,y:0,z:0,k:rnd()<keep});e.n++;e.x+=m.p[i*3];e.y+=m.p[i*3+1];e.z+=m.p[i*3+2]}
  const p=m.p.slice();for(let i=0;i<nv;i++){const e=c.get(f(i));p[i*3]=e.x/e.n+(p[i*3]-e.x/e.n)*scale;p[i*3+1]=e.y/e.n+(p[i*3+1]-e.y/e.n)*scale;p[i*3+2]=e.z/e.n+(p[i*3+2]-e.z/e.n)*scale}
  const I=[];for(let i=0;i<m.i.length;i+=3)if(c.get(f(m.i[i])).k)I.push(m.i[i],m.i[i+1],m.i[i+2]);return compact({...m,p,i:I}) };
const emit=(name,m)=>{const A=(t,a)=>doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
  const pr=doc.createPrimitive().setAttribute('POSITION',A('VEC3',m.p)).setAttribute('NORMAL',A('VEC3',m.n)).setAttribute('TEXCOORD_0',A('VEC2',m.u)).setIndices(A('SCALAR',m.p.length/3<65535?new Uint16Array(m.i):m.i));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr))); console.log(' ',name,m.i.length/3,'tris'); };
const read=async m=>{const d=await io.read(`raw_assets/models/${m}/model.gltf`);const o=[];for(const n of d.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;o.push({name:n.getName(),prims:me.listPrimitives().map(p=>({blend:p.getMaterial().getAlphaMode()!=='OPAQUE',mat:p.getMaterial().getName(),p:new Float32Array(p.getAttribute('POSITION').getArray()),n:new Float32Array(p.getAttribute('NORMAL').getArray()),u:new Float32Array(p.getAttribute('TEXCOORD_0').getArray()),i:new Uint32Array(p.getIndices().getArray())}))})}return o};
const ROCK=[['namaqualand_boulder_02','b2',[5000,900,160]],['namaqualand_boulder_03','b3',[5000,900,160]],['namaqualand_boulder_04','b4',[5000,900,160]],['namaqualand_boulder_05','b5',[3500,600,120]],['namaqualand_boulder_06','b6',[3500,600,120]],['namaqualand_boulders_01','bs',[2200,400,90]],['namaqualand_rocks_01','rk',[700,140,36]],['namaqualand_stones_01','st',[260,60,20]],['rock_face_01','face',[9000,1800,300]],['dry_branches_medium_01','br',[900,220,60]],['dead_quiver_branch_01','dq',[1500,300,80]]];
for(const [f,n,l] of ROCK){const o=await read(f);o.forEach((e,k)=>l.forEach((t,L)=>emit(`${n}${o.length>1?'abcdef'[k]:''}_L${L}`,simplify(e.prims[0],t))))}
const FOL=[['searsia_lucida','jl',/_(a|b|c|d|e|f|g)_/],['searsia_burchellii','sb',/_(medium|small)_/],['wild_rooibos_bush','rb',/bush_(a|b|c|d|e)$/]];
const BUD={jl:{a:26000,b:22000,c:20000,d:16000,e:9000,f:6000,g:5000},sb:{medium:26000,small:14000},rb:{a:9000,b:5000,c:4000,d:2600,e:1200}};
for(const [f,n,re] of FOL)for(const e of await read(f)){const m=re.exec(e.name);if(!m)continue;const B=BUD[n][m[1]];
  const wood=e.prims.find(p=>!p.blend),leaf=e.prims.find(p=>/leaves/.test(p.mat)),tw=e.prims.find(p=>/twigs/.test(p.mat));
  const lt=leaf.i.length/3,tt=tw.i.length/3;
  [1,.24,.055].forEach((q,L)=>{const b=B*q;const kl=Math.min(1,b*.6/lt),kt=Math.min(1,b*.16/tt);const sc=k=>Math.min(4.2,Math.pow(1/k,.46));
    emit(`${n}_${m[1]}_L${L}`,merge(simplify(wood,Math.round(b*.24)),cards(leaf,kl,sc(kl)),cards(tw,kt,Math.min(2,sc(kt)))))})}
await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
fs.writeFileSync(OUT+'nature.glb',await io.writeBinary(doc)); console.log('nature.glb',(fs.statSync(OUT+'nature.glb').size/1e6).toFixed(1),'MB');
// ---------- model textures
const mt=async(dir,out)=>{const b=`raw_assets/models/${dir}/textures/`;const f=fs.readdirSync(b);const g=r=>b+f.find(x=>r.test(x));
  if(f.includes('alpha.png')){ // bleed leaf colours outward so mips never show black fringes
    const S=1024,rgb=await sharp(g(/_diff_/)).removeAlpha().raw().toBuffer(),al=await sharp(b+'alpha.png').resize(S,S).greyscale().raw().toBuffer();
    let c=new Float32Array(S*S*4);for(let i=0;i<S*S;i++){const a=al[i]>140?1:0;c[i*4]=rgb[i*3]*a;c[i*4+1]=rgb[i*3+1]*a;c[i*4+2]=rgb[i*3+2]*a;c[i*4+3]=a}
    const lv=[[c,S]];while(lv.at(-1)[1]>1){const [s,n]=lv.at(-1),h=n/2,d=new Float32Array(h*h*4);for(let y=0;y<h;y++)for(let x=0;x<h;x++)for(let k=0;k<4;k++)d[(y*h+x)*4+k]=s[(2*y*n+2*x)*4+k]+s[(2*y*n+2*x+1)*4+k]+s[((2*y+1)*n+2*x)*4+k]+s[((2*y+1)*n+2*x+1)*4+k];lv.push([d,h])}
    const o=Buffer.alloc(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){for(const [d,n] of lv){const q=S/n,j=(Math.floor(y/q)*n+Math.floor(x/q))*4;if(d[j+3]>0){const i=(y*S+x)*4;for(let k=0;k<3;k++)o[i+k]=d[j+k]/d[j+3];o[i+3]=al[y*S+x];break}}}
    await sharp(o,{raw:{width:S,height:S,channels:4}}).webp({quality:92,alphaQuality:95,exact:true}).toFile(OUT+out+'_d.webp');
  } else await sharp(g(/_diff_/)).webp({quality:90}).toFile(OUT+out+'_d.webp');
  await sharp(g(/_nor_gl_/)).webp({quality:92}).toFile(OUT+out+'_n.webp'); await sharp(g(/_arm_/)).resize(512).webp({quality:88}).toFile(OUT+out+'_r.webp');};
for(const [f,n] of [...ROCK,...FOL]) await mt(f,n);
// ---------- terrain layers: stacked vertically into two atlases -> texture arrays. rgb=albedo a=height | nx ny rough ao
const L=['dirt_floor','rocky_trail_02','cracked_red_ground','cliff_side','sandstone_cracks','rock_face_03','excavated_soil_wall','dry_ground_rocks'];const S=2048;
const avg=[];for(const [k,a] of L.entries()){const d=`raw_assets/tex/${a}/`;const col=await sharp(d+'diff.jpg').resize(S,S).removeAlpha().raw().toBuffer();
  const h=await sharp(d+'disp.jpg').resize(S,S).greyscale().normalise().raw().toBuffer(),n=await sharp(d+'nor.jpg').resize(S,S).removeAlpha().raw().toBuffer(),r=await sharp(d+'arm.jpg').resize(S,S).removeAlpha().raw().toBuffer();
  let s=[0,0,0];const lin=v=>Math.pow(v/255,2.2);for(let i=0;i<S*S;i+=7){s[0]+=lin(col[i*3]);s[1]+=lin(col[i*3+1]);s[2]+=lin(col[i*3+2])}avg.push(s.map(v=>+(v/Math.ceil(S*S/7)).toFixed(4)));
  await sharp(col,{raw:{width:S,height:S,channels:3}}).webp({quality:88}).toFile(`${OUT}t${k}_c.webp`);
  // normal.xy + height packed as opaque rgb; rough+ao as second small image
  const o=Buffer.alloc(S*S*3);for(let i=0;i<S*S;i++){o[i*3]=n[i*3];o[i*3+1]=n[i*3+1];o[i*3+2]=h[i]}await sharp(o,{raw:{width:S,height:S,channels:3}}).webp({quality:92,smartSubsample:true}).toFile(`${OUT}t${k}_n.webp`);
  const q=Buffer.alloc(S*S*3);for(let i=0;i<S*S;i++){q[i*3]=r[i*3];q[i*3+1]=r[i*3+1];q[i*3+2]=0}await sharp(q,{raw:{width:S,height:S,channels:3}}).resize(1024).webp({quality:85}).toFile(`${OUT}t${k}_r.webp`);}
fs.writeFileSync('src/world/terrain-avg.json',JSON.stringify(avg)); console.log(L.map((l,i)=>l+' '+avg[i]).join('\n'));
for(const [f,n] of [['raw_plank_wall','plank'],['rough_wood','wood']])for(const k of ['diff','nor','arm'])await sharp(`raw_assets/tex/${f}/${k}.jpg`).resize(k==='arm'?1024:2048).webp({quality:88}).toFile(`${OUT}${n}_${k[0]==='a'?'r':k[0]}.webp`);
