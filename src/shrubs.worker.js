// grows every bush and stone chip while the downloads run
import {makeShrubs} from './world/shrubs.js';
const GEO={};makeShrubs(GEO);const out={},tr=new Set();for(const k in GEO){const g=GEO[k],a={};for(const n in g.attributes){const t=g.attributes[n];a[n]=[t.array,t.itemSize,t.normalized];tr.add(t.array.buffer)}if(g.index)tr.add(g.index.array.buffer);out[k]={a,i:g.index?.array,u:g.userData}}
postMessage(out,[...tr]);
