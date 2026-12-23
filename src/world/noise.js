const P=new Uint8Array(512);{let s=1337;const a=[...Array(256).keys()];for(let i=255;i>0;i--){s=(s*1103515245+12345)&0x7fffffff;const j=s%(i+1);[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i<512;i++)P[i]=a[i&255]}
const GX=new Float32Array(256),GY=new Float32Array(256);for(let i=0;i<256;i++){const a=i/256*Math.PI*2;GX[i]=Math.cos(a);GY[i]=Math.sin(a)}
export function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10),A=P[X&255]+(Y&255),B=P[(X+1)&255]+(Y&255);
  const a=P[A&511],b=P[B&511],c=P[(A+1)&511],d=P[(B+1)&511];
  const n0=GX[a]*fx+GY[a]*fy,n1=GX[b]*(fx-1)+GY[b]*fy,n2=GX[c]*fx+GY[c]*(fy-1),n3=GX[d]*(fx-1)+GY[d]*(fy-1);const p=n0+(n1-n0)*u,q=n2+(n3-n2)*u;return (p+(q-p)*v)*1.55;}
export function fbm(x,y,o=5,g=.5,l=2.03){let a=1,s=0,n=0;for(let i=0;i<o;i++){s+=a*noise(x,y);n+=a;a*=g;const t=x*l+17.3;y=y*l-9.1;x=t}return s/n}
export function ridged(x,y,o=4,g=.5,l=2.07){let a=1,s=0,n=0,w=1;for(let i=0;i<o;i++){let r=1-Math.abs(noise(x,y));r*=r*w;w=Math.min(1,Math.max(0,r*1.6));s+=a*r;n+=a;a*=g;const t=x*l+5.2;y=y*l+3.7;x=t}return s/n}
