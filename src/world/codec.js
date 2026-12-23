// Compact grids: each value is predicted from its neighbours (median predictor), the small remainder is split
// into byte planes, and gzip does the rest. Shared by the terrain bake, the node tools and the browser workers.
export function pack(v,nx,nz,ch=1,wide=true){const n=nx*nz,o=new Uint8Array(n*ch*(wide?2:1));
  for(let c=0;c<ch;c++)for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){const L=i?v[(k-1)*ch+c]:0,U=j?v[(k-nx)*ch+c]:0;let p=i?j?0:L:U;if(i&&j){const D=v[(k-nx-1)*ch+c];p=D>=Math.max(L,U)?Math.min(L,U):D<=Math.min(L,U)?Math.max(L,U):L+U-D}
    const e=v[k*ch+c]-p,z=(e<<1)^(e>>31);if(z>(wide?65535:255))throw new Error('range '+z);const q=c*n+k;o[q]=z&255;if(wide)o[q+n*ch]=z>>8}
  return o}
export function unpack(b,nx,nz,ch=1,wide=true){const n=nx*nz,N=n*ch,v=wide?new Int32Array(N):new Uint8Array(N);
  for(let c=0;c<ch;c++)for(let j=0,k=0;j<nz;j++){let L=0,D=0;for(let i=0;i<nx;i++,k++){const U=j?v[(k-nx)*ch+c]:0;let p;if(i&&j){const lo=L<U?L:U,hi=L<U?U:L;p=D>=hi?lo:D<=lo?hi:L+U-D}else p=i?L:U;
    const q=c*n+k,z=wide?b[q]|b[q+N]<<8:b[q];L=v[k*ch+c]=p+((z>>>1)^-(z&1));D=U}}
  return v}
export const HQ={near:500,mid:50,far:10}; // height steps per metre
export const AQ=4;                         // light maps keep 6 bits
export const heights=(b,nx,nz,q)=>{const v=unpack(b,nx,nz),o=new Float32Array(v.length);for(let i=0;i<v.length;i++)o[i]=v[i]/q;return o};
export const lightmap=(b,nx,nz)=>{const v=unpack(b,nx,nz,2,false);for(let i=0;i<v.length;i++)v[i]=Math.min(255,v[i]*AQ);return v};
