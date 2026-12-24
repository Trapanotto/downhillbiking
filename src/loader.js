import * as THREE from 'three'; import SIZES from './asset-sizes.json'; import {MOBILE} from './tier.js'; import W from './load.worker.js?worker';
const phone=new Set(SIZES.phone),abs=f=>new URL('assets/'+(MOBILE&&phone.has(f)?'m/':'')+f,document.baseURI).href;
const total=Object.entries(MOBILE?SIZES.small:SIZES.big).reduce((a,[f,b])=>a+(MOBILE&&/^(b\w|rk|st|face|dq)_r/.test(f)?0:b),0); let got=0;export const progress={on:null};
const add=n=>{got+=n;progress.on?.(Math.min(1,got/total))};
const N=Math.max(2,Math.min(MOBILE?3:6,(navigator.hardwareConcurrency||4)-1)),pool=[],wait=new Map(),queue=[];let id=0;
const feed=w=>{const j=queue.shift();w.busy=!!j;if(j)w.postMessage(j)};
const mk=()=>{const w=new W();w.busy=false;w.onmessage=e=>{const d=e.data;if(d.bytes!==undefined){add(d.bytes);return}const [ok,no]=wait.get(d.id);wait.delete(d.id);d.err?no(new Error(d.err)):ok(d.r);feed(w)};w.onerror=e=>{for(const [,no] of wait.values())no(new Error('worker '+e.message))};pool.push(w)};
const run=(type,o)=>new Promise((ok,no)=>{const j={id:++id,type,...o};wait.set(j.id,[ok,no]);queue.push(j);if(!pool.length)for(let i=0;i<N;i++)mk();const w=pool.find(w=>!w.busy);if(w)feed(w)});
export const grid=(f,nx,nz,q)=>run('h',{u:abs(f),nx,nz,q}).then(r=>r[0]),light=(f,nx,nz)=>run('a',{u:abs(f),nx,nz}).then(r=>r[0]),raw=f=>run('raw',{u:abs(f)}).then(r=>r[0]);
export const layer=(k,s)=>run('layer',{c:abs(`t${k}_c.webp`),n:abs(`t${k}_n.webp`),r:abs(`t${k}_r.webp`),s});
export const bytes=async f=>{const r=await fetch(abs(f));if(!r.ok)throw new Error(f+' '+r.status);const b=await r.arrayBuffer();add(b.byteLength);return b};
export const doneLoading=()=>{for(const w of pool)w.terminate();pool.length=0};
// textures are decoded off the main thread and each file is loaded once
const made=new Map();export function texture(f,srgb,flip=false){const key=f+flip;let t=made.get(key);if(!t)made.set(key,t=(async()=>{const b=await createImageBitmap(new Blob([await bytes(f)]),{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:flip?'flipY':'none'});
  const t=new THREE.Texture(b);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=MOBILE?2:8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t})());return t}
