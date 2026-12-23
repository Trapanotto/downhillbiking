import fs from 'node:fs';import zlib from 'node:zlib';import {REGION,buildCourse,deckHeight} from '../src/world/course.js';
const NX=2048,NZ=4096;const d=new Int16Array(new Uint8Array(zlib.gunzipSync(fs.readFileSync('public/assets/near_h.bin.gz'))).buffer);const H=new Float32Array(NX*NZ);let row=0;for(let j=0;j<NZ;j++){row+=d[j*NX];let p=row;H[j*NX]=p/500;for(let i=1;i<NX;i++){p+=d[j*NX+i];H[j*NX+i]=p/500}}
const terrainH=(x,z)=>{let u=(x-REGION.x0)*4,v=(z-REGION.z0)*4;u=Math.min(Math.max(u,0),NX-1.01);v=Math.min(Math.max(v,0),NZ-1.01);const i=u|0,j=v|0,a=u-i,b=v-j,k=j*NX+i;return (H[k]*(1-a)+H[k+1]*a)*(1-b)+(H[k+NX]*(1-a)+H[k+NX+1]*a)*b};
export const height=(x,z)=>Math.max(terrainH(x,z),deckHeight(x,z));
export const world={height,normal:(x,z,o,e=.3)=>o.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize(),course:buildCourse()};

