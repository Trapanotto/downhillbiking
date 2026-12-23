import {NodeIO,getBounds} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions'; import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const m of fs.readdirSync('raw_assets/models')){const d=await io.read(`raw_assets/models/${m}/model.gltf`);console.log('##',m);
for(const n of d.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const b=getBounds(n);const s=b.max.map((v,i)=>(v-b.min[i]).toFixed(2));console.log('  ',n.getName(),s.join('x'),'t',n.getTranslation().map(v=>v.toFixed(1)).join(),me.listPrimitives().map(p=>`${p.getIndices().getCount()/3}t ${p.getMaterial().getName()} ${p.getMaterial().getAlphaMode()}`).join(' | '))}
for(const t of d.getRoot().listTextures())console.log('     tex',t.getURI(),t.getSize()?.join('x'))}
