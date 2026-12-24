import * as THREE from 'three'; import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'; import {std} from '../render/lighting.js'; import {GEO} from '../game/physics.js';
import {MOBILE} from '../tier.js';const v=(x,y,z)=>new THREE.Vector3(x,y,z),SG=(n,lo)=>MOBILE?Math.max(lo,Math.round(n*.5)):n;
export const AX=v(0,.891,.454),PF=v(0,.454,-.891); // steering axis (up/back) and its forward normal
const tube=(pts,r,seg=24,rad=12,closed=false)=>{seg=SG(seg,8);rad=SG(rad,4);const c=new THREE.CatmullRomCurve3(pts,closed,'centripetal');const g=new THREE.TubeGeometry(c,seg,1,rad,closed);if(typeof r==='number')r=(k=>()=>k)(r);const p=g.attributes.position,n=g.attributes.normal,q=new THREE.Vector3();for(let i=0;i<=seg;i++){c.getPointAt(i/seg,q);const R=r(i/seg);for(let j=0;j<=rad;j++){const k=i*(rad+1)+j;p.setXYZ(k,q.x+n.getX(k)*R,q.y+n.getY(k)*R,q.z+n.getZ(k)*R)}}return g};
const cyl=(a,b,r1,r2=r1,n=20)=>{n=SG(n,4);const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r2,r1,d.length(),n,1);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),d.clone().normalize()));g.translate(...a.clone().add(b).multiplyScalar(.5).toArray());return g};
const rbox=(w,h,d,r=.004,m)=>{const s=new THREE.Shape(),x=w/2-r,y=h/2-r;s.absarc(x,y,r,0,Math.PI/2);s.absarc(-x,y,r,Math.PI/2,Math.PI);s.absarc(-x,-y,r,Math.PI,1.5*Math.PI);s.absarc(x,-y,r,1.5*Math.PI,2*Math.PI);const g=new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r*.8,bevelOffset:-r*.8,bevelSegments:MOBILE?1:3,curveSegments:MOBILE?2:5});g.translate(0,0,-(d-2*r)/2);if(m)g.applyMatrix4(m);return g};
const M4=(p,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(p,new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),v(s,s,s));
const merge=a=>mergeGeometries(a.map(g=>{g=g.index?g.toNonIndexed():g;for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);return g}));
const canvas=(w,h,f,srgb=true)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t};
export function mats(){const dust={fpars:'varying vec3 vLp;float hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.98,78.23,37.7)))*43758.5);}',vpars:'varying vec3 vLp;',vbegin:'vLp=position;'};
  const D=(p,amt,key)=>std(p,{...dust,key,fnorm:'normal=bumpN(normal,hh(vLp*1600.)*.00005*clamp(1.4-length(fwidth(vLp))*1600.,0.,1.));',frough:`{float d=(.35+.65*hh(vLp*900.))*${amt.toFixed(2)};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.22,.12),d);roughnessFactor=mix(roughnessFactor,.95,d);}`});
  return{black:D({color:0x0b0b0d,roughness:.42,metalness:.35},.07,'mb'),ano:D({color:0x18181b,roughness:.30,metalness:.85},.05,'ma'),alu:D({color:0xa9adb3,roughness:.28,metalness:.95},.05,'ml'),cap:std({color:0x8d9096,roughness:.58,metalness:.7}),gold:std({color:0xc98d1a,roughness:.48,metalness:.8}),blue:std({color:0x2c63c8,roughness:.26,metalness:.85}),grip:D({color:0x0d0d0e,roughness:.82},.16,'mg'),
    tyre:std({color:0x111112,roughness:.9},{...dust,key:'tyre',vpars:'varying vec3 vLp;attribute float aK;varying float vK;',vbegin:'vLp=position;vK=aK;',fpars:dust.fpars+'varying float vK;',frough:'{float d=mix(.40,.10,vK)*(.6+.4*hh(vLp*500.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.195,.105),d);roughnessFactor=mix(.72,.96,d);}'}),
    stan:std({color:0x1b1712,roughness:.16,metalness:.9}),hose:std({color:0x070708,roughness:.5}),cable:std({color:0x0a0a0b,roughness:.45})};}
function wheel(R,m,front){const g=new THREE.Group();const sec=.0305,rc=R-sec-.004,K=[],car=[];
  const t=new THREE.TorusGeometry(rc,sec,MOBILE?9:18,MOBILE?60:120).toNonIndexed();t.rotateY(Math.PI/2);car.push(t);
  const N=74,kn=(a,l,w,len,h,tw)=>{const b=new THREE.BoxGeometry(w,h,len).toNonIndexed();const p=b.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0){p.setX(i,p.getX(i)*.82);p.setZ(i,p.getZ(i)*.84)}b.computeVertexNormals();b.rotateY(tw);b.translate(0,sec+h*.42,0);b.rotateZ(-l);b.translate(0,rc,0);b.rotateX(a);K.push(b)};
  for(let i=0;i<N;i++){const a=i/N*Math.PI*2,s=Math.PI*2/N;if(i%2){kn(a,.17,.0125,.0125,.0058,.12);kn(a,-.17,.0125,.0125,.0058,-.12)}else{kn(a,.33,.0115,.011,.0055,-.25);kn(a,-.33,.0115,.011,.0055,.25);kn(a+s*.45,0,.012,.0095,.0056,0)}kn(a+s*.2,.66,.0085,i%2?.017:.0125,.0060,.08);kn(a+s*.2,-.66,.0085,i%2?.017:.0125,.0060,-.08)}
  const all=mergeGeometries([...car,...K].map(q=>{q.deleteAttribute('uv');return q}));const k=new Float32Array(all.attributes.position.count);{const c=car[0].attributes.position.count,p=all.attributes.position;for(let i=0;i<k.length;i++)k[i]=i<c?0:(Math.hypot(p.getY(i),p.getZ(i))>R-.004?.7:.15)}all.setAttribute('aK',new THREE.BufferAttribute(k,1));g.add(new THREE.Mesh(all,m.tyre));
  const rim=new THREE.LatheGeometry([[rc-.046,-.006],[rc-.044,-.013],[rc-.028,-.0165],[rc-.014,-.0165],[rc-.014,.0165],[rc-.028,.0165],[rc-.044,.013],[rc-.046,.006],[rc-.046,-.006]].map(p=>new THREE.Vector2(...p)),MOBILE?48:96);rim.rotateZ(Math.PI/2);
  const hub=[cyl(v(-.05,0,0),v(.05,0,0),.017,.017,24),cyl(v(-.032,0,0),v(-.026,0,0),.031,.031,28),cyl(v(.026,0,0),v(.032,0,0),.031,.031,28)];g.add(new THREE.Mesh(merge([rim,...hub]),m.ano));
  const sp=[];for(let i=0;i<32;i++){const a=i/32*Math.PI*2,side=i%2?1:-1,o=(i%4<2?1:-1)*.52;sp.push(cyl(v(side*.029,Math.cos(a+o)*.029,Math.sin(a+o)*.029),v(side*.003,Math.cos(a)*(rc-.045),Math.sin(a)*(rc-.045)),.00105,.00105,5))}g.add(new THREE.Mesh(merge(sp),m.ano));
  { // rotor with cut-outs
    const s=new THREE.Shape();s.absarc(0,0,.1,0,Math.PI*2);const h=new THREE.Path();h.absarc(0,0,.082,0,Math.PI*2);s.holes.push(h);for(let i=0;i<30;i++){const a=i/30*6.283,c=new THREE.Path();c.absarc(Math.cos(a)*(.088+(i%3)*.003),Math.sin(a)*(.088+(i%3)*.003),.0026,0,6.283);s.holes.push(c)}
    const r=new THREE.ExtrudeGeometry(s,{depth:.0019,bevelEnabled:false,curveSegments:MOBILE?6:48});r.rotateY(Math.PI/2);const arms=[];for(let i=0;i<6;i++){const a=i/6*6.283;arms.push(cyl(v(0,Math.cos(a)*.022,Math.sin(a)*.022),v(0,Math.cos(a+.35)*.084,Math.sin(a+.35)*.084),.003,.0022,6))}const q=new THREE.Mesh(merge([r,...arms]),m.alu);q.position.x=-.042;g.add(q)}
  if(!front){const c=[];for(let k=0;k<7;k++)c.push(cyl(v(.034+k*.0045,0,0),v(.0362+k*.0045,0,0),.052-k*.0055,.052-k*.0055,32));g.add(new THREE.Mesh(merge(c),m.alu))}
  return g;}
// light path: everything that moves together and has no picture on it becomes one mesh; colour and finish go into the vertices
function fuse(root,parts){root.updateMatrixWorld(true);const set=new Set(parts),by=new Map(),inv=new THREE.Matrix4(),old=[];root.traverse(o=>{if(!o.isMesh||o.material.map||Array.isArray(o.material))return;let p=o.parent;while(!set.has(p))p=p.parent;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(inv.copy(p.matrixWorld).invert().multiply(o.matrixWorld));const n=g.attributes.position.count,c=new Float32Array(n*3),f=new Float32Array(n*2),m=o.material,k=g.attributes.aK;for(let i=0;i<n;i++){const d=k?.40-.30*k.getX(i):.05;c[i*3]=m.color.r*(1-d)+.38*d;c[i*3+1]=m.color.g*(1-d)+.21*d;c[i*3+2]=m.color.b*(1-d)+.115*d;f[i*2]=m.roughness+(.95-m.roughness)*d;f[i*2+1]=m.metalness}
    for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);g.setAttribute('aC',new THREE.BufferAttribute(c,3));g.setAttribute('aF',new THREE.BufferAttribute(f,2));(by.get(p)||by.set(p,[]).get(p)).push(g);old.push(o)});
  const mat=std({roughness:.5,metalness:0},{key:'fused',vpars:'attribute vec3 aC;attribute vec2 aF;varying vec3 vC;varying vec2 vF;',vbegin:'vC=aC;vF=aF;',fpars:'varying vec3 vC;varying vec2 vF;',fcol:'diffuseColor.rgb=vC;',frough:'roughnessFactor=vF.x;',edit:(a,b)=>[a,b.replace('#include <metalnessmap_fragment>','float metalnessFactor=vF.y;')]});for(const o of old)o.parent.remove(o);for(const [p,l] of by)p.add(new THREE.Mesh(mergeGeometries(l),mat))}
export function buildBike(){const m=mats(),root=new THREE.Group(),A=(par,geos,mat)=>{const q=new THREE.Mesh(Array.isArray(geos)?merge(geos):geos,mat);par.add(q);return q};
  const axle=v(0,GEO.yf,GEO.zf),base=axle.clone().addScaledVector(PF,-.047),at=(t,f=0,x=0)=>base.clone().addScaledVector(AX,t).addScaledVector(PF,f).add(v(x,0,0));
  const tilt=Math.atan2(AX.z,AX.y); // rotate +Y onto the axis
  // ---- frame
  const head0=at(.56),head1=at(.69),bb=v(0,-.62,.0);
  const graphic=canvas(2048,512,(c,w,h)=>{c.fillStyle='#17181a';c.fillRect(0,0,w,h);let s=5;const R=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<120;i++){c.fillStyle=['#2b2c2f','#c9c1b2','#0e0f10','#6c675e'][i%4];c.beginPath();const x=R()*w,y=R()*h,r=18+R()*50;for(let k=0;k<9;k++){const a=k/9*6.28,q=r*(.6+R()*.7);c.lineTo(x+Math.cos(a)*q*2.1,y+Math.sin(a)*q*.6)}c.closePath();c.fill()}
    for(const y0 of [128,384]){c.save();c.fillStyle='#ef4b23';c.fillRect(200,y0+54,700,12);c.font='italic 900 120px "Arial Black",Arial';c.textBaseline='middle';c.fillStyle='#f3ece0';c.fillText('REDLINE',230,y0-8);c.restore()}});
  graphic.wrapS=graphic.wrapT=THREE.RepeatWrapping;const pm=std({map:graphic,roughness:.42,metalness:.25,clearcoat:1,clearcoatRoughness:.07});
  const tt=tube([at(.655,-.02),v(0,-.10,-.24),v(0,-.17,-.02),v(0,-.19,.14)],t=>.024-.004*t,24,16);const dt=tube([at(.585,-.022),v(0,-.24,-.34),v(0,-.45,-.16),v(0,-.60,-.02)],t=>.030+.006*Math.sin(t*3.1),24,18);
  A(root,[tt,dt,cyl(v(0,-.62,.0),v(0,-.19,.15),.024,.018,18),tube([v(.045,-.60,.05),v(.062,-.60,.25),v(.066,-.615,GEO.zr)],.014,14,10),tube([v(-.045,-.60,.05),v(-.062,-.60,.25),v(-.066,-.615,GEO.zr)],.014,14,10),tube([v(.03,-.25,.13),v(.058,-.38,.30),v(.066,-.60,GEO.zr)],.0115,14,10),tube([v(-.03,-.25,.13),v(-.058,-.38,.30),v(-.066,-.60,GEO.zr)],.0115,14,10)],pm);
  A(root,[cyl(head0,head1,.0275,.0265,28),cyl(v(-.05,-.62,0),v(.05,-.62,0),.024,.024,24)],m.ano);
  A(root,[cyl(v(0,-.19,.15),v(0,-.075,.19),.0155,.0155,18)],m.ano);
  {const s=new THREE.SphereGeometry(1,28,18);const p=s.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),x=p.getX(i),y=p.getY(i);p.setXYZ(i,x*(.022+.045*Math.max(0,.5+.5*z)**1.6),y*.019+(z<-.5?-.012*(-z-.5):0)-.02*x*x,z*.128)}s.computeVertexNormals();s.rotateX(-.16);s.translate(0,-.055,.20);A(root,s,m.black)}
  A(root,[cyl(v(0,-.33,-.03),v(0,-.42,-.20),.022,.022,20)],m.stan);{const c=[];for(let i=0;i<=90;i++){const t=i/90;c.push(v(Math.cos(t*44)*.031,-.33-.09*t+Math.sin(t*44)*.020,-.03-.17*t-Math.sin(t*44)*.018))}A(root,tube(c,.0042,360,7),m.gold)}
  // cranks, pedals, chainring
  const cr=new THREE.Group();cr.position.copy(bb);root.add(cr);A(cr,[cyl(v(.062,0,0),v(.075,0,.165),.013,.011,12),cyl(v(-.062,0,0),v(-.075,0,-.165),.013,.011,12)],m.black);A(cr,[cyl(v(.048,0,0),v(.051,0,0),.072,.072,40)],m.ano);
  const ped=x=>[rbox(.098,.013,.1,.004,M4(v(x*.135,0,0))),...[-1,1].flatMap(a=>[-1,0,1].flatMap(b=>[1,-1].map(q=>cyl(v(x*.135+b*.038,0,a*.042),v(x*.135+b*.038,q*.0115,a*.042),.0018,.0018,6))))];
  const pr=new THREE.Group(),pl=new THREE.Group();pr.position.set(0,0,.165);pl.position.set(0,0,-.165);cr.add(pr,pl);A(pr,ped(1),m.ano);A(pl,ped(-1),m.ano);
  // ---- steering assembly: rotates about the head axis
  const st=new THREE.Group();st.position.copy(base);root.add(st);const q0=new THREE.Quaternion().setFromAxisAngle(v(1,0,0),tilt);const inn=new THREE.Group();inn.quaternion.copy(q0);const spin=new THREE.Group();st.add(inn);inn.add(spin); // local: +Y = axis, -Z = forward
  const cx=.071;
  for(const s of [-1,1]){A(spin,[cyl(v(s*cx,.24,-.047+.047),v(s*cx,.735,0),.0200,.0200,28)],m.stan)}
  const crown=(y,th)=>{const s=new THREE.Shape();s.moveTo(-cx,-.030);s.quadraticCurveTo(0,-.044,cx,-.030);s.absarc(cx,0,.030,-Math.PI/2,Math.PI/2);s.quadraticCurveTo(.03,.022,0,.034);s.quadraticCurveTo(-.03,.022,-cx,.030);s.absarc(-cx,0,.030,Math.PI/2,1.5*Math.PI);const g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:true,bevelThickness:.0025,bevelSize:.0025,bevelSegments:3,curveSegments:20});g.rotateX(-Math.PI/2);g.translate(0,y,0);return g};
  A(spin,[crown(.525,.024),crown(.702,.017)],m.black);
  const bolt=(x,y,z,r=.0042)=>{const g=new THREE.CylinderGeometry(r,r,.005,18);g.translate(x,y,z);const h=new THREE.CylinderGeometry(r*.55,r*.55,.0052,6,1,true);h.translate(x,y+.0003,z);return g};
  A(spin,[cyl(v(0,.70,0),v(0,.7285,0),.0195,.0185,30)],m.ano);A(spin,[bolt(0,.7300,0,.0062),bolt(.0205,.7225,.022,.003),bolt(-.0205,.7225,.022,.003)],m.alu);
  for(const [s,mm] of [[-1,m.gold],[1,m.cap]]){A(spin,[cyl(v(s*cx,.722,0),v(s*cx,.7385,0),.0205,.0195,32)],m.ano);A(spin,[cyl(v(s*cx,.7385,0),v(s*cx,.7475,0),.0142,.0128,24),cyl(v(s*cx,.7475,0),v(s*cx,.7515,0),.0062,.0055,14)],mm);const kn=[];for(let i=0;i<12;i++){const a=i/12*6.283;kn.push(cyl(v(s*cx+Math.cos(a)*.0142,.739,Math.sin(a)*.0142),v(s*cx+Math.cos(a)*.0134,.747,Math.sin(a)*.0134),.0013,.0012,6))}A(spin,kn,mm)}
  // direct-mount stem
  const by=.772,bz=-.050;
  A(spin,[rbox(.050,.022,.060,.004,M4(v(-.0,.733,bz+.016))),...[-1,1].flatMap(s=>[(()=>{const g=new THREE.CylinderGeometry(.0232,.0232,.015,36);g.rotateZ(Math.PI/2);g.translate(s*.0245,by-.016,bz);return g})(),rbox(.015,.036,.040,.004,M4(v(s*.0245,.742,bz+.002)))])],m.black);
  A(spin,[...[-1,1].flatMap(s=>[bolt(s*.0245,by+.0045,bz-.0185,.0034),bolt(s*.0245,by+.0045,bz+.0185,.0034)])],m.alu);
  // bar, grips, levers, in a sub-group so sweep is easy to author
  const bars=new THREE.Group();bars.position.set(0,by-.016,bz);bars.rotation.x=-tilt+.10;spin.add(bars);
  const bp=[v(-.40,.030,.052),v(-.30,.028,.034),v(-.20,.024,.014),v(-.115,.004,.001),v(-.055,0,0),v(0,0,0),v(.055,0,0),v(.115,.004,.001),v(.20,.024,.014),v(.30,.028,.034),v(.40,.030,.052)];
  A(bars,tube(bp,t=>{const x=Math.abs(t-.5)*2;return x<.15?.0159:Math.max(.0111,.0159-(x-.15)*.0135)},96,20),m.black);
  const bc=new THREE.CatmullRomCurve3(bp,false,'centripetal'),bat=x=>{let lo=0,hi=1;for(let i=0;i<26;i++){const q=(lo+hi)/2;bc.getPointAt(q).x<x?lo=q:hi=q}const t=(lo+hi)/2;return{p:bc.getPointAt(t),d:bc.getTangentAt(t)}};
  const decal=canvas(1024,128,(c,w,h)=>{c.clearRect(0,0,w,h);c.font='italic 900 74px "Arial Black",Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e9e2d4';c.fillText('REDLINE',w*.5,h*.5)});void decal;
  const hands={};
  for(const s of [-1,1]){const g0=bat(s*.262).p,g1=bat(s*.396).p,dir=g1.clone().sub(g0).normalize();A(bars,[cyl(g0,g1,.0152,.0152,28),...[...Array(15)].map((_,i)=>{const p=g0.clone().addScaledVector(dir,.012+i*.0078);return cyl(p,p.clone().addScaledVector(dir,.0040),.0166,.0166,24)})],m.grip);
    A(bars,[cyl(g0.clone().addScaledVector(dir,-.006),g0.clone().addScaledVector(dir,.007),.0185,.0185,28),cyl(g1.clone().addScaledVector(dir,-.005),g1.clone().addScaledVector(dir,.007),.0180,.0165,28)],m.ano);
    // brake: clamp, reservoir, blade
    const c=bat(s*.222),p=c.p,d=c.d.clone().multiplyScalar(s);const L=(o,u,f)=>p.clone().addScaledVector(d,o).add(v(0,u,-f));
    A(bars,[cyl(p.clone().addScaledVector(d,-.0055),p.clone().addScaledVector(d,.0055),.0172,.0172,28),rbox(.012,.02,.020,.003,M4(L(0,-.004,.022),.2)),cyl(L(-.036,.002,.034),L(.026,-.001,.040),.0098,.0112,20),cyl(L(.026,-.001,.040),L(.034,-.001,.041),.0085,.007,16)],m.ano);
    A(bars,[rbox(.044,.0095,.0165,.0042,M4(L(-.006,.0118,.036),.0,-s*.10)),cyl(L(-.030,.0108,.036),L(.014,.0120,.036),.0088,.0074,18)],m.ano);A(bars,[bolt(L(-.024,.0195,.036).x,L(0,.0195,0).y,L(-.024,0,.036).z,.0022),bolt(L(.016,.0195,.038).x,L(0,.0195,0).y,L(.016,0,.038).z,.0022)],m.ano);
    A(bars,tube([L(.012,-.006,.044),L(.034,-.010,.054),L(.066,-.012,.056),L(.094,-.011,.057),L(.107,-.010,.064)],t=>.0052-.0012*Math.sin(t*3),22,10),m.ano);
    if(s>0){A(bars,[rbox(.030,.018,.030,.005,M4(L(-.022,-.018,.010),.3)),rbox(.020,.006,.024,.002,M4(L(-.012,-.030,-.012),.5))],m.black)}
    const h=bat(s*.331);const hd=new THREE.Group();hd.position.copy(h.p);hd.rotation.set(-.12,-s*.155,s*.03);bars.add(hd);hands[s]=hd;
    // hose: out of the master, arcs forward and into the frame
    const e=L(-.036,.002,.034);A(bars,tube([e,e.clone().addScaledVector(d,-.03).add(v(0,.004,-.012)),v(s*.105,.006+s*.004,-.070),v(s*.042,-.018-s*.006,-.086),v(s*-.010,-.070,-.076),v(s*-.018,-.150,-.020)],.0021,48,8),m.hose);
  }
  A(bars,tube([bat(.20).p.clone().add(v(0,-.02,-.012)),v(.13,-.002,-.085),v(.05,-.020,-.105),v(.012,-.09,-.07),v(.014,-.16,-.01)],.0022,40,7),m.cable);
  { // number plate, zip-tied ahead of the bar
    const tx=canvas(512,512,(c,w,h)=>{c.fillStyle='#ded6c6';c.fillRect(0,0,w,h);let s=9;const R=()=>(s=(s*16807)%2147483647)/2147483647;c.fillStyle='#ef4b23';c.fillRect(0,0,w,92);c.fillRect(0,h-54,w,54);c.fillStyle='#16110e';c.font='900 300px "Arial Black",Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('27',w/2,h*.545);c.fillStyle='#f6efe2';c.font='italic 900 58px "Arial Black",Arial';c.fillText('REDLINE RIDGE',w/2,50,470);for(let i=0;i<900;i++){c.fillStyle=`rgba(120,62,34,${R()*.30})`;c.fillRect(R()*w,R()*h,1+R()*5,1+R()*4)}});
    const s=new THREE.Shape();s.moveTo(-.078,.055);s.quadraticCurveTo(0,.072,.078,.055);s.quadraticCurveTo(.088,.0,.058,-.075);s.quadraticCurveTo(0,-.094,-.058,-.075);s.quadraticCurveTo(-.088,0,-.078,.055);const g=new THREE.ExtrudeGeometry(s,{depth:.002,bevelEnabled:true,bevelSize:.001,bevelThickness:.0008,bevelSegments:2});const u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++){u.setXY(i,.5+p.getX(i)/.176,.54+p.getY(i)/.176);p.setZ(i,p.getZ(i)-p.getX(i)**2*2.2)}g.computeVertexNormals();g.rotateY(Math.PI);const q=new THREE.Mesh(g,std({map:tx,roughness:.55}));q.position.set(0,-.052,-.098);q.rotation.x=.42;void q} // left off: the footage runs a bare bar
  // ---- lowers + front wheel, slide along the axis with fork compression
  const low=new THREE.Group();spin.add(low);
  for(const s of [-1,1])A(low,[tube([v(s*cx,.395,0),v(s*cx,.20,0),v(s*cx,.04,-.006),v(s*.066,0,-.040)],t=>.0262-.006*Math.max(0,t-.5),20,18),cyl(v(s*cx,.385,0),v(s*cx,.402,0),.0285,.0268,24)],m.black);
  {const R=GEO.rf+.022,p=[];for(let i=0;i<=20;i++){const t=i/20*2-1;p.push(v(t*cx*1.0,.355+.082*(1-t*t)**.6,-.030-.022*(1-t*t)))}A(low,tube(p,.0115,30,10),m.black);void R}
  A(low,[rbox(.03,.055,.05,.006,M4(v(-.066,.075,.034),.4))],m.ano);A(low,tube([v(-.066,.11,.03),v(-.09,.25,.02),v(-.088,.42,.012),v(-.05,.55,-.03)],.0025,24,7),m.hose);
  const fw=wheel(GEO.rf,m,true);fw.position.set(0,0,-.047);low.add(fw);
  const rwG=new THREE.Group();rwG.position.set(0,GEO.yr,GEO.zr);root.add(rwG);const rw=wheel(GEO.rr,m,false);rwG.add(rw);
  if(MOBILE)fuse(root,[root,cr,pr,pl,spin,low,fw,rwG,rw]);
  root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false}});
  return{root,spin,low,fw,rw,rwG,cr,pr,pl,bars,hands,mats:m,update(b){spin.rotation.y=-b.visSteer;low.position.y=b.wheel[0].cv;rwG.position.y=GEO.yr+b.wheel[1].cv;fw.rotation.x=-(b.wheel[0].ang||0);rw.rotation.x=-(b.wheel[1].ang||0)}};}
