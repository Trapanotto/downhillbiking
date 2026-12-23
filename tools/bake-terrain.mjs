// Bakes all terrain: macro shape -> droplet erosion -> trail carving -> sun visibility + AO. Multi-threaded.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs'; import zlib from 'node:zlib';
import {buildCourse,nearest,REGION,MID,FAR,SUN,START_Y,lerp,clamp,smooth} from '../src/world/course.js'; import {noise,fbm,ridged} from '../src/world/noise.js'; import {pack,HQ,AQ} from '../src/world/codec.js';
const D=Math.PI/180, C=buildCourse(), main=C.main;
const MG={x0:REGION.x0-32,z0:REGION.z0-32,res:1,nx:REGION.w+65,nz:REGION.h+65};
const NX=REGION.w/REGION.res,NZ=REGION.h/REGION.res, LX=REGION.w*2,LZ=REGION.h*2;
const gzJobs=[];const gz=(f,b)=>gzJobs.push(new Promise(ok=>zlib.gzip(Buffer.from(b.buffer,b.byteOffset,b.byteLength),{level:9},(e,o)=>{fs.writeFileSync("public/assets/"+f,o);ok()})));
// ---- macro -------------------------------------------------------------
const zMean=[];{const P=main.pts;for(let z=120;z>=-1000;z-=4){let w=0,s=0;for(let i=0;i<P.length;i+=8){const k=Math.exp(-(((P[i].z-z)/26)**2));w+=k;s+=k*P[i].ys}zMean.push(w>1e-6?s/w:null)}
  let l=zMean.find(v=>v!==null);for(let i=0;i<zMean.length;i++){if(zMean[i]===null)zMean[i]=l;l=zMean[i]}
  for(let i=0;i<zMean.length;i++){const z=120-i*4;if(z>4)zMean[i]=START_Y+(z-4)*.42;}}
const zm=z=>{const u=clamp((120-z)/4,0,zMean.length-1.001),i=u|0;return lerp(zMean[i],zMean[i+1],u-i)};
const terr=(h,x,z)=>{const per=7.5,w=fbm(x*.011,z*.011,3)*5,q=(h+w)/per,i=Math.floor(q),f=q-i;const hard=.5+.5*noise(i*7.3,3.1);const e=lerp(.5,.86,hard);const g=f<e?f/e*lerp(.62,.3,hard):lerp(lerp(.62,.3,hard),1,smooth(0,1,(f-e)/(1-e)));return (i+g)*per-w};
function valley(x,z){ // broad desert floor + mesas; meets the mountain foot
  const r=Math.hypot(x,z+300);let h=-6+fbm(x*.0011,z*.0011,5)*26*smooth(300,1800,r)-clamp((r-500)*.006,0,38);
  h+=ridged(x*.0035+3,z*.0035,4)*13*smooth(260,900,r)*smooth(-.25,.35,noise(x*.0012+9,z*.0012));
  const wX=x+fbm(x*.004,z*.004,4)*150,wZ=z+fbm(x*.004+9,z*.004,4)*150;const wash=Math.abs(noise(wX*.0011+4,wZ*.0006+2));{const m=smooth(210,420,r)*(1-smooth(2600,4200,r)),dis=smooth(-.35,.25,fbm(x*.0016+5,z*.0016+1,3));const q=fbm(wX*.0021+7,wZ*.0021,4)*3.1,i=Math.floor(q),fr=q-i;h+=(i+smooth(.42,.58,fr))*7.5*m; // low benches
    const g=ridged(wX*.0052+2,wZ*.0040+8,4),g2=ridged(wX*.017+6,wZ*.014,3);h-=(9*smooth(.62,.96,g)+3.2*smooth(.60,.95,g2)*(.3+.7*smooth(.4,.8,g)))*m*(.25+.75*dis);}
  h-=5*(1-smooth(0,.05,wash))*smooth(500,900,r)*smooth(-.1,.3,noise(x*.001,z*.001+6));return h;}
function mesaField(x,z){ // cliff-banded mesas out to the horizon
  const r=Math.hypot(x,z+300),w=fbm(x*.00042,z*.00042,4);let h=0;
  const mesa=(d,H,cap)=>{const t=clamp(d,0,1);const talus=smooth(0,.62,t)*.5,c1=smooth(.6,.645,t)*.2,b=smooth(.65,.86,t)*.1,c2=smooth(.86,.89,t)*.2;return H*(talus+c1+b+c2)};
  // long wall to the left (Gooseberry-like)
  {const u=(-x-1900-1500*w-700*fbm(z*.0011,x*.0006+4,4)-(z+300)*.16)/900+ridged(x*.0021,z*.0021,4)*.5-.25;h=Math.max(h,mesa(u,360,1)*smooth(1100,2100,r))}
  {const n=fbm(x*.00016+2.2,z*.00016-1.3,4)+.05;const u=(n-.02)*3.2+ridged(x*.0011,z*.0011,4)*.36-.2;h=Math.max(h,mesa(u,420,1)*smooth(4200,6500,r))}
  {const u=(r-11500+3500*w)/3800+ridged(x*.0005,z*.0005,4)*.5-.2;h=Math.max(h,mesa(u,820,1))}
  return h;}
function macro(x,z,skip){ const vy=valley(x,z)+(skip?0:0);
  const n=nearest(main,x,z),p=n.p,d=n.d,ad=Math.max(Math.abs(d),(n.i===0||n.i===main.pts.length-1)?n.dist:0);
  const right=smooth(-3,3,d);const ang=lerp(p.lA,p.rA,right),dep=lerp(p.lD,p.rD,right);
  const past=Math.max(0,ad-p.w-.4);let fall;
  if(ang>=0)fall=-dep*(1-Math.exp(-Math.tan(ang*D)*past/dep));else fall=dep*(1-Math.exp(-Math.tan(-ang*D)*past/dep));
  let sideL=lerp(p.lA,p.rA,right); 
  const flank=smooth(2,12,past);
  // badland fluting running down the flanks
  const wob=fbm(x*.035,z*.035,4)*7;fall-=flank*(1-ridged(p.s*.038+wob*.13,d*.022+7,4))*Math.min(4.2,dep*.17)*(.5+.8*smooth(-.4,.5,noise(x*.02,z*.02)));
  fall+=flank*fbm(x*.06,z*.06,4)*3.2;
  const near=p.ys+fall;
  let far=mtn(x,z);
  let h=lerp(near,far,smooth(20,72,ad));
  h=lerp(h,terr(h,x,z),.62*smooth(3.5,14,past));
  // foot of the mountain
  const foot=smooth(-640,-560,z);const lo=lerp(smax(vy,far,14),8,Math.exp(-((Math.hypot(x-18,z+630)/120)**2)))+fbm(x*.012,z*.012,4)*3*smooth(8,40,ad);
  if(z<-470){const k=smooth(-600,-480,z);h=lerp(Math.min(h,lerp(near,lo,smooth(14,46,ad))),h,k)}
  return h;}
const smax=(a,b,k)=>{const h=clamp(.5+.5*(a-b)/k,0,1);return lerp(b,a,h)+k*h*(1-h)};
const outH=(x,z)=>smax(valley(x,z)+mesaField(x,z),mtn(x,z),14);
function mtn(x,z){ // one organic mountain: summit mesa behind the start, spurs running down to the desert
  const wx=x+fbm(x*.008,z*.008,3)*26,wz=z+fbm(x*.008+40,z*.008,3)*26;
  const X=x+10+z*.02+fbm(z*.0021+3,x*.0013,3)*90,side=X<0?0:50;
  const back=zm(Math.min(z,0))+26*smooth(0,90,z)+46*smooth(60,230,z+fbm(x*.006,z*.006,3)*60)+fbm(x*.004,z*.004,4)*14*smooth(0,120,z);
  const W=lerp(300,760,smooth(-620,120,z))*(1+.42*fbm(z*.0042+side,x*.0011+side,4));
  let env=1-smooth(.22,1,Math.abs(X)/W);env*=smooth(1250,620,z+fbm(x*.003,5,3)*260)*smooth(-660,-520,z+fbm(x*.011,2,3)*70);
  const lo=valley(x,z)-10;const g=1-ridged(wx*.0135+1.7,wz*.0045,4);
  let h=lerp(lo,back-8,env)-36*g*smooth(0,.35,env)*smooth(1.02,.9,env*(z>150?1.0:.86))+fbm(x*.02,z*.02,4)*5*env;
  return lerp(h,terr(h,x,z),.75*smooth(0,.12,env))}
// ---- fine --------------------------------------------------------------
const bic=(H,nx,nz,u,v)=>{const x=Math.floor(u),y=Math.floor(v),fx=u-x,fy=v-y;const w=t=>[(-t+2*t*t-t*t*t)/2,(2-5*t*t+3*t*t*t)/2,(t+4*t*t-3*t*t*t)/2,(-t*t+t*t*t)/2];const a=w(fx),b=w(fy);let s=0;for(let j=0;j<4;j++){const yy=clamp(y+j-1,0,nz-1)*nx;for(let i=0;i<4;i++)s+=a[i]*b[j]*H[yy+clamp(x+i-1,0,nx-1)]}return s};
// broken, bulging landing nose: buttresses run down the face instead of one flat cut
const jut=(d,w,k)=>Math.max(0,1.25*(1-smooth(w*.35,w+.7,Math.abs(d)))+noise(d*.34,k)*.75+noise(d*.85,k+5)*.30);
function trailAt(x,z,h0,hint){ // returns [height, trail, cream, grey, loose, signed d]
  let core=0;let h=h0,tr=0,cr=0,gr=0,lo=.35,sd=9,bestE=1;
  for(let li=0;li<C.lines.length;li++){const L=C.lines[li];const n=nearest(L,x,z,hint[li],hint[li]>=0?40:0);hint[li]=n.dist<30?n.i:-1;
    const p=n.p,ad=Math.abs(n.d);if(n.dist>p.w+(li?18:7)||Math.abs(n.along)>.6)continue;
    // interpolate height between samples for a smooth ribbon
    const q=L.pts[clamp(n.i+(n.along>0?1:-1),0,L.pts.length-1)];const t=clamp(Math.abs(n.along)/.25,0,1);
    const wn=(noise(x*.42,z*.42)*.46+noise(x*1.5+9,z*1.5)*.20);
    let w=p.w+wn,edge=lerp(.7,1.7,smooth(-.2,.6,noise(p.s*.06+li*9,1.5*Math.sign(n.d))));
    if(li){const q=smooth(0,7,Math.min(p.s,L.length-p.s));w*=lerp(.5,1,q);edge*=lerp(.5,1,q)} // side lines peel off from inside the main trail

    const ga=p.gap||q.gap;let y=p.gap===q.gap||(!p.gap&&!q.gap)?lerp(p.y,q.y,t):p.y;
    let c=p.cream,g=p.grey,l=p.loose;if(li===0){const m=.5+.5*fbm(x*.07+3,z*.07,3);c=clamp(c*1.5-m*.55,0,1)*(c>.02?1:0);g=clamp(g*1.5-(1-m)*.55,0,1)}
    if(p.gap){ // the void: lower everything around the flight path, with a broken natural floor
      const G=p.gap,sx=p.s+n.along,u=clamp((sx-G.s0)/(G.s1-G.s0),0,1),rl=x=>{const q=clamp(x/Math.min(1.7,(G.s1-G.s0)*.42),0,1);return q*q*(q*q*(3-2*q)*.5+q*.5)},ez=rl(sx-G.s0)*rl(G.s1-sx-(li||G.depth<1.3?0:jut(n.d,w,G.s0)));const table=G.depth<1.3;if(!li)core=Math.max(core,1-smooth(w+1.2,w+4.5,ad));const bowl=Math.pow(Math.sin(Math.PI*clamp(u*.92+.06,0,1)),table?1.2:.55);if(table){const e=Math.max(smooth(w-.1,w+1.6,ad),li?core:0);const yy=lerp(G.y0,G.y1,u)-G.depth*bowl+.05*noise(x*.7,z*.7);h=lerp(yy,h,e);const tt=1-smooth(w-.55,w+.25,ad);tr=Math.max(tr,tt*.75);cr=Math.max(cr,c*(1-e));lo=lerp(lo,l,1-e);if(ad<Math.abs(sd))sd=n.d;continue}
      const fl=lerp(G.y0,G.y1,u)-(G.depth*bowl*(.88+.3*noise(x*.4,z*.4))+.5)*ez;const k=(1-smooth(w+.6,w+5,ad))*(li?1-core:1);const edge0=lerp(G.y0,G.y1,u),kc=1-smooth(w-.1,w+1.3,ad);let hh=lerp(h,Math.min(h,fl),k);hh=lerp(hh,edge0,(1-ez)*kc*(li?1-core:1));
      const nose=u>.5&&!li&&G.depth>=1.3?1-smooth(.02,.12,ez+.07*noise(x*1.4,z*1.4)+.05*noise(x*3.7,z*3.7)):0;if(nose>0)tr=Math.max(tr,nose*(1-smooth(w*.70-.45,w*.70+.35,ad)));if(k>0){h=hh;cr=Math.max(cr,c*(.6+.4*nose));gr=Math.max(gr,g*(.5+.5*nose));lo=Math.max(lo,.95*k*(1-nose))}continue}
    const b=p.bank;const cd=clamp(n.d,-w-.6,w+.6);let ys=y - b*cd;                                   // bank>0 (right turn): outside(left, d<0) is raised
    const out=-Math.sign(b)*cd;if(out>w*.35){const e=(out-w*.35)/(w*.65);ys+=Math.abs(b)*1.5*e*e*Math.min(1,1)}   // berm lip
    const cen=1-smooth(0,w,ad);ys+=-.05*Math.exp(-(((n.d-.15*Math.sin(p.s*.12))/.32)**2))+.018*fbm(x*.9,z*.9,3)+.03*noise(x*.22,z*.22);
    // ridden-out ground: slab edges, braking bumps, a wandering rut. Calm just before a lip and where people land
    if(p.s>22){let nr=99;for(const G of L.gaps)nr=Math.min(nr,p.s<G.s0?(G.s0-p.s)/8:p.s>G.s1?(p.s-G.s1)/9:0);const rq=smooth(.75,1.5,nr)*(li?.7:1)*(1-smooth(620,645,li?0:p.s));if(rq>0){const sl=noise(x*.75+3,z*.75)*2.6,si=Math.floor(sl);ys+=rq*((si+smooth(.62,.95,sl-si))*.042*smooth(-.1,.35,noise(x*.09+8,z*.09))+.042*fbm(x*1.15+5,z*1.15,2)+.024*Math.sin(p.s*4.4+noise(p.s*.3,2)*2)*smooth(.05,.4,noise(p.s*.045+li*7,6.2))-.06*Math.exp(-(((n.d-.55*noise(p.s*.11,3.3))/.17)**2)))}}
    if(li===0&&p.s<20.25){w=p.s<13.4?3.2:p.s<19.4?.95:Math.min(w,1.6+(p.s-19.4)*2);ys-=.55}          // timber deck covers this
    let e=smooth(w-.1,w+edge,ad);if(li===0)core=1-smooth(w-.2,w+1.4,ad);else e=Math.max(e,core);const lip=ys+(b!==0?0:0);
    const nat=h;if(li){const dh=Math.abs(ys-nat),en=smooth(0,14,Math.min(p.s,L.length-p.s))*L.gaps.reduce((m,G)=>Math.min(m,lerp(.12,1,smooth(0,12,p.s<G.s0?G.s0-p.s:p.s-G.s1))),1),ed=Math.max(edge,Math.min(16.5,dh*(.85+.35*noise(x*.13,z*.13)))*en); // fill grows in from the junction and always ends before the cut-off
      e=Math.max(core,Math.pow(smooth(w-.1,w+ed,ad),.8))}h=lerp(lip,nat,e);h+=Math.sin(Math.PI*clamp(e,0,1))*(fbm(x*.8,z*.8,3)*.34-.05);const pw=w*.70+.42*noise(x*.31+5,z*.31)+.20*noise(x*1.3,z*1.3+4);const tt=1-smooth(pw-.45,pw+.35,ad);
    if(tt>tr){tr=tt;}cr=Math.max(cr,c*(1-e));gr=Math.max(gr,g*(1-e));lo=lerp(lo,l,1-e);if(ad<Math.abs(sd))sd=n.d;
  }
  return [h,tr,cr,gr,lo,sd]}

let sd=99;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
  const erode=(H,nx,nz,cnt,prot,er)=>{for(let q=0;q<cnt;q++){let x=2+rnd()*(nx-5),z=2+rnd()*(nz-5),dx=0,dz=0,v=1,w=1,sed=0;for(let l=0;l<64;l++){const i=x|0,j=z|0,u=x-i,t=z-j,k=j*nx+i;const a=H[k],b=H[k+1],c=H[k+nx],d=H[k+nx+1];const gx=(b-a)*(1-t)+(d-c)*t,gz=(c-a)*(1-u)+(d-b)*u,h=a*(1-u)*(1-t)+b*u*(1-t)+c*(1-u)*t+d*u*t;dx=dx*.12-gx*.88;dz=dz*.12-gz*.88;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;x+=dx;z+=dz;if(x<2||z<2||x>nx-4||z>nz-4)break;const i2=x|0,j2=z|0,u2=x-i2,t2=z-j2,k2=j2*nx+i2;const h2=H[k2]*(1-u2)*(1-t2)+H[k2+1]*u2*(1-t2)+H[k2+nx]*(1-u2)*t2+H[k2+nx+1]*u2*t2;const dh=h2-h;const cap=Math.max(-dh,.01)*v*w*5;const P=prot?prot[k]:1;
      const put=m=>{m*=P;H[k]+=m*(1-u)*(1-t);H[k+1]+=m*u*(1-t);H[k+nx]+=m*(1-u)*t;H[k+nx+1]+=m*u*t};
      if(sed>cap||dh>0){const m=dh>0?Math.min(dh,sed):(sed-cap)*.12;sed-=m;put(m)}else{const m=Math.min((cap-sed)*er,-dh);sed+=m;put(-m)}
      v=Math.sqrt(Math.max(0,v*v-dh*3));w*=.975}}};
if(!isMainThread){ const W=workerData;const {S}=W;
  const M=new Float32Array(S.M),H=new Float32Array(S.H),K=new Uint8Array(S.K),A=new Uint8Array(S.A),Dm=new Float32Array(S.D),MH=new Float32Array(S.MH),FH=new Float32Array(S.FH),MA=new Uint8Array(S.MA),FA=new Uint8Array(S.FA);
  const job={ erodeN(){const relax=()=>{const nx=MG.nx,nz=MG.nz,P=new Float32Array(S.P);for(let it=0;it<14;it++)for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;for(const o of [1,-1,nx,-nx]){const d=M[k]-M[k+o]-1.55;if(d>0){const m=d*.22*P[k];M[k]-=m;M[k+o]+=m}}}const B=M.slice();for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;const a=(B[k]*4+2*(B[k-1]+B[k+1]+B[k-nx]+B[k+nx])+B[k-nx-1]+B[k-nx+1]+B[k+nx-1]+B[k+nx+1])/16;M[k]=lerp(B[k],a,.75*P[k])}};erode(M,MG.nx,MG.nz,300000,new Float32Array(S.P),.12);relax()},erodeM(){erode(MH,MID.n,MID.n,900000,null,.16)},erodeF(){erode(FH,FAR.n,FAR.n,500000,null,.1)},
    macro(j){for(let i=0;i<MG.nx;i++)M[j*MG.nx+i]=macro(MG.x0+i,MG.z0+j)},
    fine(j){const hint=[-1,-1,-1,-1];const z=REGION.z0+j*REGION.res;for(let i=0;i<NX;i++){const x=REGION.x0+i*REGION.res;let h=bic(M,MG.nx,MG.nz,x-MG.x0,z-MG.z0);
      const mi=clamp(x-MG.x0|0,2,MG.nx-3),mj=clamp(z-MG.z0|0,2,MG.nz-3),mk=mj*MG.nx+mi;const s=Math.hypot(M[mk+2]-M[mk-2],M[mk+2*MG.nx]-M[mk-2*MG.nx])/4;
      h+=fbm(x*.21,z*.21,5)*.75*(.6+.6*smooth(.2,1,s))+ridged(x*.45,z*.45,3)*.22;
      {const st=smooth(.42,1.0,s);if(st>0){const P=2.1+.5*noise(x*.006+7,z*.006),w=fbm(x*.018,z*.018,3)*2.6+Math.abs(noise(x*.21,z*.21))*.30+noise(x*.9,z*.9)*.10,q=(h+w)/P,i0=Math.floor(q),fr=q-i0,hd=.74+.15*noise(i0*5.3,1.7+x*.015);const g=fr<hd?fr/hd*.24:.24+.76*smooth(0,1,(fr-hd)/(1-hd));h=lerp(h,(i0+g)*P-w,st*.92*(1-.75*smooth(1.0,1.9,s))*smooth(-.65,.0,noise(x*.045+3,z*.045)));const P2=.42+.12*noise(x*.05,z*.05+9),w2=fbm(x*.07+4,z*.07,3)*.8+noise(x*1.1,z*1.1)*.05,q2=(h+w2)/P2,i2=Math.floor(q2),f2=q2-i2;h=lerp(h,(i2+(f2<.68?f2*.35:.238+(f2-.68)/.32*.762))*P2-w2,st*.7*(1-smooth(.45,.85,s)));{const c1=Math.abs(noise(x*.62+noise(z*.3,1.1)*2,z*.62)),c2=Math.abs(noise(x*1.35+7,z*1.35));h-=((1-smooth(0,.14,c1))*.26+(1-smooth(0,.16,c2))*.10)*st;h+=(Math.round(noise(x*.55+2,z*.55)*5)/5*.20+noise(x*1.9+3,z*1.9)*.05)*st}}h-=smooth(.72,.95,ridged(x*.26+fbm(x*.9,z*.9,2)*.3,z*.26,3))*.60*(.2+st)}const t=trailAt(x,z,h,hint);H[j*NX+i]=t[0];
      if(!(i&1)&&!(j&1)){const k=((j>>1)*LX+(i>>1));K[k*4]=t[1]*255;const cb=clamp(t[2],0,1);K[k*4+1]=cb*255;K[k*4+2]=clamp(t[3],0,1)*255;K[k*4+3]=clamp(t[4],0,1)*255;Dm[k]=clamp(t[5],-9,9)}}},
    mid(j){const r=MID.size/MID.n,z=MID.z0+(j+.5)*r;for(let i=0;i<MID.n;i++){const x=MID.x0+(i+.5)*r;MH[j*MID.n+i]=outH(x,z)}},
    far(j){const r=FAR.size/FAR.n,z=FAR.z0+(j+.5)*r;for(let i=0;i<FAR.n;i++){const x=FAR.x0+(i+.5)*r;FH[j*FAR.n+i]=outH(x,z)}},
    light(j){const z=REGION.z0+j*.5;for(let i=0;i<LX;i++){const x=REGION.x0+i*.5;const k=j*LX+i,h=H[(j*2)*NX+i*2];
      let vis=1;const hl=Math.hypot(SUN[0],SUN[2]),sx=SUN[0]/hl,sz=SUN[2]/hl,sy=SUN[1]/hl;for(let t=.6,st=.5;t<230;t+=st){const X=(x+sx*t-REGION.x0)*4|0,Z=(z+sz*t-REGION.z0)*4|0;let g;if(X<0||Z<0||X>=NX||Z>=NZ){g=midAt(x+sx*t,z+sz*t)}else g=H[Z*NX+X];const c=(h+.06+sy*t-g)/(t*.018+.05);if(c<vis){vis=c;if(vis<-1)break}st=Math.min(3,.4+t*.03)}
      let ao=0;for(let q=0;q<16;q++){const a=q/16*6.2832+((i*7+j*13)%16)/16*.39,cx=Math.cos(a),cz=Math.sin(a);let m=0;for(let t=.5;t<42;t*=1.55){const X=(x+cx*t-REGION.x0)*4|0,Z=(z+cz*t-REGION.z0)*4|0;if(X<0||Z<0||X>=NX||Z>=NZ)break;const e=(H[Z*NX+X]-h)/t;if(e>m)m=e}ao+=1-m/Math.sqrt(1+m*m)}
      A[k*2]=clamp(vis*.5+.5,0,1)*255;A[k*2+1]=clamp(ao/16,0,1)*255}},
    lightM(j){lightC(j,MID,MH,MA)}, lightF(j){lightC(j,FAR,FH,FA)} };
  const midAt=(x,z)=>{const r=MID.size/MID.n;return MH[clamp((z-MID.z0)/r|0,0,MID.n-1)*MID.n+clamp((x-MID.x0)/r|0,0,MID.n-1)]};
  const lightC=(j,G,HH,AA)=>{const r=G.size/G.n,n=G.n;for(let i=0;i<n;i++){const h=HH[j*n+i];let vis=1;const hl=Math.hypot(SUN[0],SUN[2]),sx=SUN[0]/hl,sz=SUN[2]/hl,sy=SUN[1]/hl;for(let t=1.5;t<90;t+=1+t*.04){const X=i+sx*t|0,Z=j+sz*t|0;if(X<0||Z<0||X>=n||Z>=n)break;const c=(h+sy*t*r-HH[Z*n+X])/(t*r*.03+r*.4);if(c<vis)vis=c;if(vis<-1)break}
    let ao=0;for(let q=0;q<8;q++){const a=q/8*6.2832+.2,cx=Math.cos(a),cz=Math.sin(a);let m=0;for(let t=1.4;t<30;t*=1.8){const X=i+cx*t|0,Z=j+cz*t|0;if(X<0||Z<0||X>=n||Z>=n)break;const e=(HH[Z*n+X]-h)/(t*r);if(e>m)m=e}ao+=1-m/Math.sqrt(1+m*m)}AA[(j*n+i)*2]=clamp(vis*.5+.5,0,1)*255;AA[(j*n+i)*2+1]=ao/8*255}};
  parentPort.on('message',({name,rows})=>{const f=job[name];for(const [a,b] of rows)for(let j=a;j<b;j++)f(j);parentPort.postMessage(0)});
} else {
  const T0=Date.now(),log=m=>console.log(((Date.now()-T0)/1000).toFixed(1)+'s',m);
  const sab=n=>new SharedArrayBuffer(n);const S={P:sab(MG.nx*MG.nz*4),M:sab(MG.nx*MG.nz*4),H:sab(NX*NZ*4),K:sab(LX*LZ*4),A:sab(LX*LZ*2),D:sab(LX*LZ*4),MH:sab(MID.n**2*4),FH:sab(FAR.n**2*4),MA:sab(MID.n**2*2),FA:sab(FAR.n**2*2)};
  const N=Math.max(2,os.cpus().length-6);const ws=[...Array(N)].map(()=>new Worker(new URL(import.meta.url),{workerData:{S}}));
  const run=(name,n)=>Promise.all(ws.map((w,k)=>new Promise((ok,no)=>{const rows=[];const b=16;for(let r=k*b;r<n;r+=N*b)rows.push([r,Math.min(n,r+b)]);w.once('message',ok);w.once('error',no);w.postMessage({name,rows})})));
  await Promise.all([run('macro',MG.nz)]);log('macro');const near=process.env.NEAR&&fs.existsSync('raw_assets/cache_mh.bin');if(!near){await run('mid',MID.n);await run('far',FAR.n)}log('mid+far');
  const M=new Float32Array(S.M),H=new Float32Array(S.H),MH=new Float32Array(S.MH),FH=new Float32Array(S.FH);
  // droplet erosion on the 1 m macro grid; trail corridor protected
  const prot=new Float32Array(MG.nx*MG.nz);for(let j=0;j<MG.nz;j++)for(let i=0;i<MG.nx;i++){const n=nearest(main,MG.x0+i,MG.z0+j);prot[j*MG.nx+i]=smooth(2.5,11,n.dist-n.p.w)}
  new Float32Array(S.P).set(prot);await Promise.all((near?['erodeN']:['erodeN','erodeM','erodeF']).map((n,k)=>new Promise((ok,no)=>{ws[k].once('message',ok);ws[k].once('error',no);ws[k].postMessage({name:n,rows:[[0,1]]})})));if(near){MH.set(new Float32Array(fs.readFileSync('raw_assets/cache_mh.bin').buffer.slice(0)));FH.set(new Float32Array(fs.readFileSync('raw_assets/cache_fh.bin').buffer.slice(0)))}else{fs.writeFileSync('raw_assets/cache_mh.bin',Buffer.from(new Float32Array(MH).buffer));fs.writeFileSync('raw_assets/cache_fh.bin',Buffer.from(new Float32Array(FH).buffer))}log('erosion');
  // make the near macro meet the mid map on its border
  const mid=(x,z)=>{const r=MID.size/MID.n;return bic(MH,MID.n,MID.n,(x-MID.x0)/r-.5,(z-MID.z0)/r-.5)};
  for(let j=0;j<MG.nz;j++)for(let i=0;i<MG.nx;i++){const x=MG.x0+i,z=MG.z0+j,e=Math.min(x-REGION.x0,REGION.x0+REGION.w-x,z-REGION.z0,REGION.z0+REGION.h-z);const k=smooth(6,64,e);if(k<1)M[j*MG.nx+i]=lerp(mid(x,z),M[j*MG.nx+i],k)}
  await run('fine',NZ);log('fine+trail');
  // push the near result down into the mid map so distant LODs and lighting agree
  {const r=MID.size/MID.n;for(let j=0;j<MID.n;j++)for(let i=0;i<MID.n;i++){const x=MID.x0+(i+.5)*r,z=MID.z0+(j+.5)*r;if(x>REGION.x0+1&&x<REGION.x0+REGION.w-2&&z>REGION.z0+1&&z<REGION.z0+REGION.h-2)MH[j*MID.n+i]=H[Math.round((z-REGION.z0)*4)*NX+Math.round((x-REGION.x0)*4)]}
   const q=FAR.size/FAR.n,m=q/r;for(let j=0;j<FAR.n;j++)for(let i=0;i<FAR.n;i++){const x=FAR.x0+i*q,z=FAR.z0+j*q;const a=Math.round((x-MID.x0)/r),b=Math.round((z-MID.z0)/r);if(a>=0&&b>=0&&a+m<=MID.n&&b+m<=MID.n){let s=0;for(let v=0;v<m;v+=2)for(let u=0;u<m;u+=2)s+=MH[(b+v)*MID.n+a+u];FH[j*FAR.n+i]=s/((m/2)**2)}}}
  await run('light',LZ);log('light near');if(!near){await run('lightM',MID.n)}log('light mid/far');
  ws.forEach(w=>w.terminate());
  const enc=(H,nx,nz,q)=>pack(Int32Array.from(H,v=>Math.round(v*q)),nx,nz),u8=b=>new Uint8Array(b);
  const encA=(A,nx,nz)=>pack(Uint8Array.from(A,v=>Math.round(v/AQ)),nx,nz,2,false);
  // phones get the middle and far distance at half resolution
  const half=(A,n,ch=1)=>{const h=n/2,o=new Float32Array(h*h*ch);for(let j=0;j<h;j++)for(let i=0;i<h;i++)for(let c=0;c<ch;c++){const k=(2*j*n+2*i)*ch+c;o[(j*h+i)*ch+c]=(A[k]+A[k+ch]+A[k+n*ch]+A[k+n*ch+ch])/4}return o};
  fs.mkdirSync('public/assets/m',{recursive:true});gz('near_h.bin.gz',enc(H,NX,NZ,HQ.near));gz('near_a.bin.gz',encA(u8(S.A),LX,LZ));
  if(!near){for(const [n,G,h] of [['mid',MID,MH],['far',FAR,FH]]){gz(n+'_h.bin.gz',enc(h,G.n,G.n,HQ[n]));gz('m/'+n+'_h.bin.gz',enc(half(h,G.n),G.n/2,G.n/2,HQ[n]))}const l=u8(S.MA),n=MID.n;gz('mid_a.bin.gz',encA(l,n,n));gz('m/mid_a.bin.gz',encA(half(l,n,2),n/2,n/2))}
  gz('near_k.bin.gz',u8(S.K));gz('near_d.bin.gz',new Int8Array(new Float32Array(S.D).map(v=>v*14)));await Promise.all(gzJobs);log("written");if(!process.env.PREV)process.exit(0);
  let a=1e9,b=-1e9;for(const v of H){if(v<a)a=v;if(v>b)b=v}console.log('near range',a.toFixed(1),b.toFixed(1),fs.readdirSync('public/assets').filter(f=>/gz$/.test(f)).map(f=>f+' '+(fs.statSync('public/assets/'+f).size/1e6).toFixed(1)).join('  '));
  // quick hillshade for review
  const sharp=(await import('sharp')).default;const shade=async(H,nx,nz,r,A,am,f,w)=>{const o=Buffer.alloc(nx*nz*3);for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;let X=(H[k-1]-H[k+1])/(2*r),Z=(H[k-nx]-H[k+nx])/(2*r);const l=Math.hypot(X,Z,1);let s=Math.max(0,(X*SUN[0]+SUN[1]+Z*SUN[2])/l);const q=((j/am|0)*(nx/am)+(i/am|0))*2;s=s*Math.min(1,Math.max(0,(A[q]/255*2-1)))*.85+.25*A[q+1]/255;const tr=am===2?u8(S.K)[((j>>1)*LX+(i>>1))*4]/255:0;o[k*3]=Math.min(255,s*255);o[k*3+1]=Math.min(255,s*(225-tr*50));o[k*3+2]=Math.min(255,s*(195-tr*110))}await sharp(o,{raw:{width:nx,height:nz,channels:3}}).resize(w).toFile(f)};
  const P=process.env.PREV||'raw_assets/';await Promise.all([shade(H,NX,NZ,.25,u8(S.A),2,P+'near.png',1024),shade(MH,MID.n,MID.n,2,u8(S.MA),1,P+'mid.png',1024),shade(FH,FAR.n,FAR.n,16,u8(S.FA),1,P+'far.png',1024)]);log('preview');
}
