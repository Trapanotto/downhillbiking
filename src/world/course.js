import {noise} from './noise.js';
// Course definition, shared by the offline terrain bake and the game.
// Travel is roughly -Z. Slopes in degrees, positive = downhill. All lengths are horizontal metres.
export const REGION={x0:-256,z0:-928,w:512,h:1024,res:.25};           // near heightmap
export const MID={x0:-2048,z0:-3300,size:4096,n:2048}, FAR={x0:-16384,z0:-19000,size:32768,n:2048};
const az=33*Math.PI/180, el=43*Math.PI/180;
export const SUN=[-Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];
const D=Math.PI/180, lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>v<a?a:v>b?b:v, smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
export {lerp,clamp,smooth};
export const START_Y=248;

// profile ops ---------------------------------------------------------------------------
const S=(len,a)=>({t:'s',len,a});                                      // ease slope to a over len
const G=(len,dy,depth,a,name,lipW)=>({t:'gap',len,dy,depth,a,name,lipW});   // lip here, void, landing knuckle dy lower with slope a
const M=(name)=>({t:'mark',name});

export const MAIN={ id:'main', label:'Main line',
  plan:[[0,8],[0,0],[0,-14],[1,-34],[4,-58],[12,-82],[20,-108],[20,-136],[10,-164],[-4,-190],[-12,-216],[-10,-244],[2,-270],[22,-296],[21,-324],[19,-350],[8,-377],[-8,-402],[-20,-430],[-22,-460],[-22,-490],[-14,-520],[2,-546],[16,-572],[18,-602],[12,-631],[2,-660],[-8,-684]],
  prof:[ S(13.6,1),M('deck'),S(3.0,20),S(2.4,20),S(1.1,14),G(2.4,1.45,1.6,31,'Gate drop',1.3),S(5.2,31),S(6,16),S(7,15),
    S(4.6,-15),G(12,5.2,9,39,'The Send'),S(8,38),S(6.6,13),S(8,10),M('spine'),
    S(7,20),S(5,22),S(7,6),S(5,4),S(4.2,-10),G(6.5,2.6,4,34,'Shale hip'),S(6,33),S(6,12),S(12,9),
    S(8,30),S(7,33),S(9,10),S(9,7),M('chute'),S(8,37),S(10,40),S(12,12),S(10,8),
    S(4,-10),G(8.5,4.2,7,38,'Step-down'),S(7.5,37),S(6,12),S(14,10),
    S(8,17),S(5,14),S(4,-6),G(6.5,5,7,41,'Slab drop'),S(7.5,39),S(6,14),M('bench'),S(16,11),S(20,13),S(8,17),
    S(5.4,-13),G(16.5,6,22,38,'Canyon gap'),S(13.6,36),S(7.5,12),S(12,9),
    S(7,17),S(5,14),S(4.4,-13),G(8.5,3.2,5,35,'Cream hip'),S(6,34),S(7,12),S(10,11),
    S(9,32),S(9,35),S(11,10),M('lower'),S(8,9),S(4.2,-16),G(8,2.0,.8,31,'Lower table 1'),S(7,30),S(7,13),S(12,13),
    S(6,16),S(4.6,-16),G(9.5,2.8,.9,33,'Lower table 2'),S(8,32),S(8,13),S(12,12),S(8,19),S(5,17),S(4.4,-15),G(9,2.6,.9,33,'Lower table 3'),S(8,32),S(8,12),S(12,13),S(8,19),S(8,18),
    S(5.4,-15),G(15,5,8,37,'Last chance'),S(11,36),S(9,8),S(14,3),M('finish'),S(26,0),S(200,0)],
  // context knots: s, half width, left[fall angle deg, depth m], right[...], cream, grey, loose rubble
  ctx:[[0,3.2,20,6,24,10,0,0,.2],[16,1.8,38,9,46,14,0,0,.5],[24,3.2,34,10,40,16,0,0,.35],[52,2.7,40,16,42,20,0,0,.4],[78,2.6,48,26,40,24,.1,.25,.5],[100,2.1,58,34,52,30,.15,.6,.5],[128,1.9,62,36,55,32,.05,.3,.9],[150,2.1,60,36,46,28,0,.1,1],[176,2.2,54,34,50,28,.2,.85,.5],[205,2.6,50,30,-22,8,.75,.3,.3],[235,2.8,48,30,24,14,.35,.1,.4],[262,2.6,52,32,48,24,.1,.1,.6],[290,2.6,50,30,44,22,.3,.25,.4],[312,2.5,54,34,-30,9,1,0,.3],[340,2.3,64,44,-46,12,.75,.1,.6],[378,2.3,66,48,-40,12,.45,.2,.6],[402,3.0,50,30,-14,6,.15,0,.5],[430,3.0,42,24,-20,6,.5,0,.4],[462,2.7,46,24,30,16,.95,.1,.3],[495,2.5,44,22,40,20,.55,.1,.4],[525,3.0,30,14,28,14,.1,0,.3],[560,3.0,22,10,26,10,0,0,.25],[610,2.9,22,7,24,8,0,0,.2],[640,3.4,16,4,18,4,.05,0,.15],[658,6,8,2,8,2,.1,0,.08],[676,11,3,1,3,1,.2,0,.04],[1100,12,3,1,3,1,.15,0,.04]] };
// Alternate lines leave and rejoin the main line at arc-length s0/s1 with a lateral offset; profile is fitted to both ends.
export const ALTS=[
  {id:'spine',label:'Upper spine',risk:1.25,s0:84,s1:176,off:-17,w:1.65,name:'The Blade',lift:3.2,cream:.1,grey:.9,
    bumps:[{at:.44,len:6.5,kick:.8,dy:1.0,depth:5}]},
  {id:'saddle',label:'Saddle line',risk:.8,s0:372,s1:440,off:19,w:2.2,name:'Saddle',lift:0,cream:.4,grey:0,bumps:[]},
  {id:'hammer',label:'Hammer line',risk:1.2,s0:589,s1:690,off:21,w:2.4,name:'Hammer',lift:3.5,cream:.35,grey:0,
    bumps:[{at:.46,len:12,kick:1.3,dy:2.6,depth:5}]},
];
export const STEP=.25;
function catmull(p,step){ // centripetal-ish dense sample -> uniform arc length
  const raw=[];for(let i=0;i<p.length-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)];
    for(let k=0;k<40;k++){const t=k/40,t2=t*t,t3=t2*t;raw.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)));}}
  raw.push(p.at(-1));const o=[raw[0]];let acc=0;for(let i=1;i<raw.length;i++){let a=raw[i-1],b=raw[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);while(acc+L>=step){const t=(step-acc)/L;a=[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];o.push(a);L=Math.hypot(b[0]-a[0],b[1]-a[1]);acc=0;}acc+=L;}
  return o;}
const ctxAt=(c,s)=>{let i=0;while(i<c.length-2&&c[i+1][0]<s)i++;const a=c[i],b=c[i+1],t=smooth(0,1,(s-a[0])/(b[0]-a[0]));return a.map((v,k)=>lerp(v,b[k],t));};
function finish(line,xy,ys,ws,gap,extra){ const n=xy.length,P=[];
  for(let i=0;i<n;i++){const a=xy[Math.max(0,i-3)],b=xy[Math.min(n-1,i+3)];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz);P.push({s:i*STEP,x:xy[i][0],z:xy[i][1],y:ys[i],tx:tx/l,tz:tz/l,w:ws[i],gap:gap[i]||null,...extra(i)});}
  for(let i=0;i<n;i++){const a=P[Math.max(0,i-16)],b=P[Math.min(n-1,i+16)];P[i].curv=(a.tx*b.tz-a.tz*b.tx)/((b.s-a.s)||1);} // + = turning right
  for(let i=0;i<n;i++){let c=0,k=0;for(let j=-24;j<=24;j+=4){const q=P[i+j];if(q){c+=q.curv;k++}}P[i].bank=clamp(c/k*8.5,-.42,.42);}
  // no banking into or out of the air
  for(let i=0;i<n;i++){let near=99;for(let j=-28;j<=28;j+=2)if(P[i+j]?.gap)near=Math.min(near,Math.abs(j)*STEP);P[i].bank*=smooth(1.5,7,near);}
  line.pts=P;line.length=(n-1)*STEP;return line;}
// where the trail is a knife edge: 1 = barely wider than the bars, air on both sides
export const ridge=s=>Math.max(smooth(92,104,s)*(1-smooth(164,174,s)),smooth(212,226,s)*(1-smooth(318,330,s)),smooth(366,378,s)*(1-smooth(500,525,s)),.45*smooth(40,52,s)*(1-smooth(560,600,s)));
let cache;
export function buildCourse(){ if(cache)return cache;
  const xy=catmull(MAIN.plan,STEP),n=xy.length,ys=new Array(n),gap=new Array(n),marks={},gaps=[];
  let i=0,y=START_Y,a=0,s=0;
  for(const o of MAIN.prof){ if(o.t==='mark'){marks[o.name]=i*STEP;continue;}
    if(o.t==='s'){const a0=a,s0=s;while(i<n&&i*STEP<=s0+o.len){ys[i]=y;const u=clamp((i*STEP-s0)/o.len,0,1);a=lerp(a0,o.a,smooth(0,1,u));y-=Math.tan(a*D)*STEP;i++;}a=o.a;s+=o.len;}
    else{const g={name:o.name,s0:i*STEP,s1:i*STEP+o.len,y0:y,y1:y-o.dy,depth:o.depth,line:'main',lipW:o.lipW};gaps.push(g);const m=Math.round(o.len/STEP);for(let k=0;k<m&&i<n;k++,i++){const u=(k+.5)/m;ys[i]=lerp(g.y0,g.y1,u);gap[i]=g;}y=g.y1;a=o.a;s+=o.len;}
  }
  while(i<n)ys[i++]=y;
  const ctx=[];for(let k=0;k<n;k++){const c=ctxAt(MAIN.ctx,k*STEP),s=k*STEP;c[1]*=1-.20*smooth(26,60,s)*(1-smooth(600,650,s));c[1]*=1+smooth(24,40,s)*(1-smooth(640,660,s))*(.24*noise(s*.105,4.3)+.12*noise(s*.33,9.1));{const r=ridge(s);c[1]*=1-.30*r;for(const k of [2,4])if(c[k]>20){c[k]=Math.min(76,c[k]+14*r);c[k+1]*=1+.7*r}if(s>30)c[1]=Math.max(c[1],1.4)}for(const g of gaps){const wL=smooth(g.s0-9,g.s0-3,s)*(1-smooth(g.s1+10+(g.s1-g.s0)*.35,g.s1+18+(g.s1-g.s0)*.6,s));if(wL>0&&g.s0>30)c[1]=Math.max(c[1],lerp(c[1],s>g.s0?3.0+Math.max(0,g.s1-g.s0-8)*.09:1.9,wL))}{const k=smooth(138,144,s)*(1-smooth(156,164,s));c[1]=Math.max(c[1],lerp(c[1],2.2,k))} // blind roll-over: wheels leave the ground
    {const k=smooth(174,181,s)*(1-smooth(194,204,s));c[1]=Math.max(c[1],lerp(c[1],2.4,k))} // roller: riders fly here too
ctx.push(c)}
  const main=finish({...MAIN},xy,ys,ctx.map(c=>c[1]),gap,k=>{const c=ctx[k];return{lA:c[2],lD:c[3],rA:c[4],rD:c[5],cream:c[6],grey:c[7],loose:c[8]}});
  // broad smoothed elevation used by the surrounding mountain
  const R=Math.round(22/STEP);let acc=0;const pre=[0];for(const p of main.pts){acc+=p.y;pre.push(acc)}
  main.pts.forEach((p,k)=>{const r=Math.min(R,k,n-1-k);p.ys=(pre[k+r+1]-pre[k-r])/(2*r+1)-.35;});
  main.gaps=gaps;main.marks=marks;
  const lines=[main];
  for(const A of ALTS){const i0=Math.round(A.s0/STEP),i1=Math.round(A.s1/STEP),m=i1-i0,q=[];
    for(let k=0;k<=m;k+=8){const p=main.pts[i0+k],t=k/m,o=A.off*smooth(0,.34,t)*smooth(0,.34,1-t);q.push([p.x-p.tz*o,p.z+p.tx*o]);}
    const X=catmull(q,STEP),N=X.length;const y0=main.pts[i0].y,y1=main.pts[i1].y;
    const Y=[],gp=new Array(N),gs=[];
    // base: smooth descent with a lifted middle, then kickers
    for(let k=0;k<N;k++){const t=k/(N-1);const a0=-Math.tan(12*D);Y.push(lerp(y0,y1,smooth(0,1,t)*.45+t*.55)+A.lift*Math.sin(Math.PI*t)**1.5*(1-.5*t));}
    const sepAt=k=>{const r=nearest(main,X[k][0],X[k][1],i0+Math.round(k*m/N),120);return[r,smooth(3.6,8.5,r.dist)]};
    for(let k=0;k<N;k++){const [r,w]=sepAt(k);Y[k]=lerp(r.p.y,Y[k],w)} // glued to the main line until they physically separate
    for(const b of A.bumps){const c=Math.round(b.at*(N-1)),L=Math.round(b.len/STEP),K=Math.round(5/STEP);const yk=Y[c];
      const g={name:A.name,s0:c*STEP,s1:c*STEP+b.len,depth:b.depth,line:A.id};
      for(let k=0;k<=K;k++){const u=k/K;Y[c-K+k]+=b.kick*1.25*u*u;} g.y0=Y[c];
      const e=c+L;const yl=Y[e]+(b.up??1.2);g.y1=yl;const T=Math.round(11/STEP);for(let k=0;k<L;k++){gp[c+k]=g;Y[c+k]=lerp(g.y0,g.y1,(k+.5)/L);}
      for(let k=0;k<T&&e+k<N;k++){const u=k/T;Y[e+k]=lerp(yl-Math.tan(29*D)*k*STEP,Y[e+k],smooth(.25,1,u));}
      gs.push(g);}
    const w=[];for(let k=0;k<N;k++){const t=k/(N-1);w.push(lerp(2.4,A.w,smooth(0,.2,t)*smooth(0,.2,1-t)));}
    const L=finish({...A},X,Y,w,gp,()=>({cream:A.cream,grey:A.grey,loose:.5}));L.gaps=gs;lines.push(L);}
  return cache={main,lines,gaps:[...lines.flatMap(l=>l.gaps)],marks};
}
// nearest point on a line, optionally near a hint index
export function nearest(line,x,z,hint=-1,span=60){const P=line.pts;let a=0,b=P.length-1,st=8;if(hint>=0){a=Math.max(0,hint-span);b=Math.min(b,hint+span);st=2}
  let bi=a,bd=1e18;for(let i=a;i<=b;i+=st){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;bi=i}}
  for(let i=Math.max(0,bi-st);i<=Math.min(P.length-1,bi+st);i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;bi=i}}
  const p=P[bi],dx=x-p.x,dz=z-p.z;return{i:bi,p,d:dx*-p.tz+dz*p.tx,dist:Math.sqrt(bd),along:dx*p.tx+dz*p.tz};}

// timber start deck + ramp: straight along -Z from z=8, sits above the carved ground
export const DECK={s0:0,s1:13.75,sEnd:20.25,w:3.3,wr:1.05};
export function deckHeight(x,z){const s=8-z;if(s<-1||s>DECK.sEnd)return -1e9;const w=s<DECK.s1?DECK.w:DECK.wr;if(Math.abs(x)>w)return -1e9;const P=buildCourse().main.pts,u=clamp(s/STEP,0,P.length-2),i=u|0;return lerp(P[i].y,P[i+1].y,u-i);}
