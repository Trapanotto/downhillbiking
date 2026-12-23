// Fetching, unzipping and decoding happen here so the page stays responsive and the loading bar keeps moving.
import {heights,lightmap} from './world/codec.js';
const get=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);if(!r.body)return r.blob();const rd=r.body.getReader(),a=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;if(n>65536){postMessage({bytes:n});n=0}}postMessage({bytes:n});return new Blob(a)};
const unzip=async b=>{const h=new Uint8Array(await b.slice(0,2).arrayBuffer());return new Uint8Array(await(h[0]===0x1f&&h[1]===0x8b?new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))):b).arrayBuffer())};
const pixels=async(u,s)=>{const b=await createImageBitmap(await get(u),{premultiplyAlpha:'none',colorSpaceConversion:'none'});const c=new OffscreenCanvas(s,s),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,s,s);b.close();return new Uint8Array(x.getImageData(0,0,s,s).data.buffer)};
const job={
  async h({u,nx,nz,q}){return[heights(await unzip(await get(u)),nx,nz,q)]},
  async a({u,nx,nz}){return[lightmap(await unzip(await get(u)),nx,nz)]},
  async raw({u}){return[await unzip(await get(u))]},
  async layer({c,n,r,s}){const [a,b,d]=await Promise.all([pixels(c,s),pixels(n,s),pixels(r,s)]);for(let i=3;i<b.length;i+=4){a[i]=255;b[i]=d[i-2]}return[a,b]}};
onmessage=async e=>{const {id,type,...o}=e.data;try{const r=await job[type](o);postMessage({id,r},r.map(x=>x.buffer))}catch(x){postMessage({id,err:String(x?.message||x)})}};
