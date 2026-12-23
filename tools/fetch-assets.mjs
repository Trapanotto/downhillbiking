// Fetches CC0 scans from Poly Haven into raw_assets/ (not shipped; build-assets.mjs compresses them)
import fs from 'node:fs'; import path from 'node:path';
const TEX=['dirt_floor','rocky_trail_02','dry_ground_rocks','cracked_red_ground','rock_face_03','cliff_side','sandstone_cracks','gravelly_sand','excavated_soil_wall','raw_plank_wall','rough_wood','worn_rock_natural_01'];
const MOD=['searsia_lucida','searsia_burchellii','wild_rooibos_bush','dry_branches_medium_01','dead_quiver_branch_01','namaqualand_boulder_02','namaqualand_boulder_03','namaqualand_boulder_04','namaqualand_boulder_05','namaqualand_boulder_06','namaqualand_boulders_01','namaqualand_rocks_01','namaqualand_stones_01','rock_face_01'];
const H={headers:{'User-Agent':'asset-fetch'}};
const get=async(u,o)=>{ if(fs.existsSync(o))return; if(new URL(u).hostname!=='dl.polyhaven.org')throw new Error('unexpected host '+u);
  const r=await fetch(u,H); if(!r.ok)throw new Error(r.status+' '+u); fs.mkdirSync(path.dirname(o),{recursive:true}); fs.writeFileSync(o,Buffer.from(await r.arrayBuffer())); };
const api=async a=>(await fetch('https://api.polyhaven.com/files/'+a,H)).json();
for(const a of TEX){const f=await api(a); for(const [k,n] of [['Diffuse','diff'],['nor_gl','nor'],['arm','arm'],['Displacement','disp']]) await get(f[k]['2k'].jpg.url,`raw_assets/tex/${a}/${n}.jpg`); console.log(a);}
for(const a of MOD){const g=(await api(a)).gltf['1k'].gltf; const d=`raw_assets/models/${a}/`; await get(g.url,d+'model.gltf');
  for(const [p,i] of Object.entries(g.include)){ if(p.includes('..'))throw new Error('path'); await get(i.url,d+p);} console.log(a);}
for(const a of ['searsia_lucida','searsia_burchellii','wild_rooibos_bush']) await get((await api(a)).Alpha['1k'].png.url,`raw_assets/models/${a}/textures/alpha.png`);
