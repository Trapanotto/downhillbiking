// Last step before a build: drops what the game never loads, makes the small texture set for phones,
// and records download sizes so the loading bar can show real progress.
import fs from 'node:fs';import sharp from 'sharp';import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {prune} from '@gltf-transform/functions';import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
const A='public/assets/',M=A+'m/';fs.mkdirSync(M,{recursive:true});const only=process.argv[2];
if(only!=='sizes'){
  await MeshoptDecoder.ready;await MeshoptEncoder.ready;
  {const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});const d=await io.read(A+'nature.glb');let n=0;for(const e of d.getRoot().listNodes())if(/^(b5|jl|sb|rb)(_|[a-z]?_L)/.test(e.getName())){e.getMesh()?.dispose();e.dispose();n++}if(n){await d.transform(prune());await io.write(A+'nature.glb',d)}console.log('unused meshes removed',n)}
  for(const f of fs.readdirSync(A))if(/^(b5|jl|sb|rb)_[dnr]\.webp$/.test(f))fs.unlinkSync(A+f);
  // terrain layers again from the originals, a little lighter
  const L=['dirt_floor','rocky_trail_02','cracked_red_ground','cliff_side','sandstone_cracks','rock_face_03','excavated_soil_wall','dry_ground_rocks'],S=2048;
  await Promise.all(L.map(async(a,k)=>{const d=`raw_assets/tex/${a}/`,rgb=f=>sharp(d+f).resize(S,S).removeAlpha().raw().toBuffer();const [n,h]=await Promise.all([rgb('nor.jpg'),sharp(d+'disp.jpg').resize(S,S).greyscale().normalise().raw().toBuffer()]);
    const o=Buffer.alloc(S*S*3);for(let i=0;i<S*S;i++){o[i*3]=n[i*3];o[i*3+1]=n[i*3+1];o[i*3+2]=h[i]}const c=sharp(d+'diff.jpg').resize(S,S).removeAlpha(),q=()=>sharp(o,{raw:{width:S,height:S,channels:3}});
    await Promise.all([c.clone().webp({quality:80,effort:5}).toFile(`${A}t${k}_c.webp`),c.clone().resize(1024).webp({quality:78,effort:5}).toFile(`${M}t${k}_c.webp`),q().webp({quality:80,smartSubsample:true,effort:5}).toFile(`${A}t${k}_n.webp`),q().resize(1024).webp({quality:78,smartSubsample:true,effort:5}).toFile(`${M}t${k}_n.webp`),sharp(`${A}t${k}_r.webp`).resize(512).webp({quality:80}).toFile(`${M}t${k}_r.webp`)])}));
  await Promise.all(fs.readdirSync(A).filter(f=>/\.webp$/.test(f)&&!/^t\d/.test(f)).map(async f=>{const m=await sharp(A+f).metadata();await sharp(A+f).resize(Math.min(512,m.width)).webp({quality:80,effort:5}).toFile(M+f)}));
}
const sz=d=>Object.fromEntries(fs.readdirSync(d).filter(f=>fs.statSync(d+f).isFile()).map(f=>[f,fs.statSync(d+f).size]));const big=sz(A),small={...big,...sz(M)};
const phone=Object.keys(sz(M));fs.writeFileSync('src/asset-sizes.json',JSON.stringify({big,small,phone}));const sum=o=>(Object.values(o).reduce((a,b)=>a+b,0)/1e6).toFixed(1)+' MB';console.log('desktop',sum(big),'phone',sum(small));
