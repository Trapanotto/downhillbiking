import * as THREE from 'three'; import {BODIES,cloth} from './bodies.js'; import {clamp,smooth,lerp} from '../world/course.js'; import {std} from '../render/lighting.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),t0=V(),t1=V(),t2=V(),t3=V(),m4=new THREE.Matrix4(),q0=new THREE.Quaternion(),q1=new THREE.Quaternion(),e0=new THREE.Euler();
const limb=(o,a,b,out)=>{ // +Y along the bone, +X toward `out`
  t0.copy(b).sub(a).normalize();t1.copy(out).addScaledVector(t0,-out.dot(t0)).normalize();t2.crossVectors(t1,t0);m4.makeBasis(t1,t0,t2);o.quaternion.setFromRotationMatrix(m4);o.position.copy(a)};
const ik=(a,b,l1,l2,pole,o)=>{t0.copy(b).sub(a);let d=t0.length();const m=(l1+l2)*.998;if(d>m){b.copy(a).addScaledVector(t0,m/d);d=m}t0.normalize();const x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));t1.copy(pole).addScaledVector(t0,-pole.dot(t0)).normalize();return o.copy(a).addScaledVector(t0,x).addScaledVector(t1,h)};
export class Rider{
  constructor(bk){this.bk=bk;this.g=new THREE.Group();bk.root.add(this.g);this.fl={value:0};const K=[0xaaa5b4,0x2a2930,0x3b3943,0xb9b3c2]; // pale lavender glove
    this.mGlove=cloth(K,{kind:2,rough:.86});const mS=cloth([0xaaa8b6,0x1b1b20,0x8f8d9c,0xffffff],{kind:0,flutter:this.fl}),mS2=cloth([0x33343b,0x26262b,0x232429,0xc9c6cf],{kind:0,flutter:this.fl}),mL=cloth([0x33343b,0x26262b,0x232429,0xffffff],{kind:0,flutter:this.fl,logo:1}),mL0=cloth([0xaaa8b6,0x1b1b20,0x8f8d9c,0xffffff],{kind:0,flutter:this.fl}),mP=cloth([0x101115,0x1a1b20,0x0b0b0c,0xffffff],{kind:1,flutter:this.fl}),mSh=cloth([0x24221f,0xb7a78c,0x3b3833,0xffffff],{kind:1});
    const M=(k,m,par=this.g)=>{const o=new THREE.Mesh(BODIES[k][0],m);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;par.add(o);return o};
    const ghost=std({});ghost.colorWrite=false;ghost.depthWrite=false;
    this.arm=[-1,1].map(s=>({s,hand:M('hand',this.mGlove,bk.hands[s]),open:M('handOpen',this.mGlove),fore:M('forearm',s<0?mL0:mL),up:M('upperarm',s<0?mS:mS2),grip:V(),el:V(),sh:V()}));this.arm.forEach(a=>{a.hand.scale.x=a.s;a.open.scale.x=a.s;a.open.visible=false;a.up.castShadow=true});
    this.leg=[-1,1].map(s=>({s,th:M('thigh',mP),sn:M('shin',mP),shoe:M('shoe',mSh),foot:V(),knee:V(),hip:V()}));
    this.torso=M('torso',ghost);this.helmet=M('helmet',ghost);
    this.head=V(0,.66,-.14);this.hv=V();this.off=V();this.cam={p:V(),q:new THREE.Quaternion()};this.look=V(0,0,-1);this.lv=V();this.pv=V();this.acc=V();this.t=0;this.lp=0;this.c=0;this.wst=1;this.first=true;}
  update(dt,b,o={}){this.t+=dt;const L=v=>v; // --- everything below is in bike space unless noted
    this.fl.value=smooth(4,16,b.v.length());
    // suspension + body compression
    const comp=(b.wheel[0].cv+b.wheel[1].cv)*.5;this.acc.copy(b.v).sub(this.pv).multiplyScalar(1/Math.max(dt,1e-3));this.pv.copy(b.v);if(this.first){this.acc.set(0,0,0)}
    q0.copy(b.q).invert();t3.copy(this.acc);t3.y+=0;t3.applyQuaternion(q0);const G=t3.clampLength(0,60);
    const air=clamp(b.air*4,0,1);const cT=clamp(b.crouch*.85+(b.air>0?.16:0)+clamp((b.load-1.3)*.28,0,.75),0,1);this.c+=(cT-this.c)*Math.min(1,dt*(cT>this.c?13:6));
    const tk=b.trick,ta=smooth(0,1,b.trickAmt||0),sup=tk==='superman'?ta:0,noh=tk==='nohander'?ta:0,can=tk==='can'?ta:0;
    // head mass on a spring: legs and arms swallow the hits
    this.hv.addScaledVector(this.off,-dt*150).addScaledVector(this.hv,-dt*17).addScaledVector(G,-dt*.30);this.off.addScaledVector(this.hv,dt);this.off.clamp(t0.set(-.07,-.20,-.10),t1.set(.07,.10,.10));
    const n=(f,p)=>Math.sin(this.t*f+p)*.6+Math.sin(this.t*f*1.73+p*2.1)*.4;const buzz=(b.grounded?1:0)*clamp(b.v.length()/14,0,1);
    const idle=1-smooth(0,2,b.v.length());
    this.head.set(this.off.x+n(1.1,0)*.012*idle-b.lean*.10+buzz*n(31,1)*.0022,.665-.20*this.c+this.off.y+comp*.35+n(1.7,3)*.008*idle+buzz*n(37,2)*.0030,-.115+.07*this.c+this.off.z+sup*.16-noh*.02);
    const H=this.head,hip=t3.set(b.lean*.03,.27-.27*this.c+comp*.2+.10*sup,.24+.16*this.c+.42*sup).clone();
    // ---------- camera (world)
    this.look_(dt,b,o);
    const cq=q1.copy(b.q).invert().multiply(this.cam.q); // camera orientation in bike space
    const fwd=t0.set(0,0,-1).applyQuaternion(cq).clone(),hup=t1.set(0,1,0).applyQuaternion(cq).clone();
    this.cam.p.copy(H).addScaledVector(fwd,.085).addScaledVector(hup,.015).applyQuaternion(b.q).add(b.p);
    this.helmet.position.copy(H).addScaledVector(hup,.0);this.helmet.quaternion.copy(cq);q0.setFromAxisAngle(t0.set(1,0,0),.30);this.helmet.quaternion.multiply(q0);
    const sc=H.clone().add(t0.set(0,-.215,.085));const td=sc.clone().sub(hip);limb(this.torso,hip,sc,t0.set(1,0,0).clone());this.torso.scale.y=clamp(td.length()/.46,.72,1.25);
    // ---------- arms
    this.bk.bars.updateWorldMatrix(true,false);const inv=m4.copy(this.g.matrixWorld).invert().clone();
    for(const a of this.arm){a.sh.set(sc.x+a.s*.185,sc.y,sc.z);const hd=this.bk.hands[a.s];hd.updateWorldMatrix(true,false);
      const wrist=t0.set(a.s*.004,.0455,.104).applyMatrix4(hd.matrixWorld).applyMatrix4(inv).clone();let free=noh;
      const out=t1.set(sc.x+a.s*.60,sc.y+.10+n(3,a.s)*.02,sc.z-.12).clone();const w=wrist.clone().lerp(out,free);w.y+=Math.sin(free*Math.PI)*.06;
      a.hand.visible=free<.12;a.open.visible=!a.hand.visible;
      const pole=t2.set(a.s*.95,lerp(.10,-.4,free),.30).clone();ik(a.sh,w,.285,.268,pole,a.el);
      const od=t1.set(0,0,0).copy(a.el).sub(a.sh.clone().lerp(w,.5)).normalize().clone();limb(a.up,a.sh,a.el,od.clone().multiplyScalar(1));limb(a.fore,a.el,w,od.clone());
      if(a.open.visible){a.open.position.copy(w).add(t0.copy(w).sub(a.el).normalize().multiplyScalar(.10));const z=t0.copy(a.el).sub(w).normalize().clone(),y=t1.set(0,1,0).addScaledVector(z,-z.y).normalize().clone(),x=t2.crossVectors(y,z).clone();m4.makeBasis(x,y,z);a.open.quaternion.setFromRotationMatrix(m4)}}
    // ---------- legs
    for(const l of this.leg){const pz=l.s<0?-.165:.165;l.foot.set(l.s*.137,-.575,pz+.01);l.hip.set(hip.x+l.s*.095,hip.y-.02,hip.z);
      let ft=l.foot.clone();if(l.s>0)ft.lerp(t0.set(.62,-.28,-.42),can);ft.lerp(t1.set(l.s*.16,-.18,1.12),sup);
      const an=ft.clone().add(t0.set(0,.085,.055));const pole=t2.set(l.s*(.30-.1*sup),.25,-1).clone();ik(l.hip,an,.43,.405,pole,l.knee);const od=t1.set(l.s,0,0).clone();limb(l.th,l.hip,l.knee,od.clone());limb(l.sn,l.knee,an,od.clone());
      l.th.scale.x=l.sn.scale.x=1;
      l.shoe.position.copy(an).add(t0.set(0,-.085,-.055));l.shoe.rotation.set((l.s>0?can*.5:0)-sup*1.15,-l.s*.12-(l.s>0?can*.5:0),0)}
    this.first=false;}
  look_(dt,b,o){ // gaze: down the line, onto the landing in the air, carried with the bike when upside down
    const v=b.v,sp=v.length();const fw=t0.set(0,0,-1).applyQuaternion(b.q).clone(),up=t1.set(0,1,0).applyQuaternion(b.q).clone();
    const P=b.line.pts,i=clamp(b.hint+Math.round((3.4+sp*.52)*4),0,P.length-1),tg=P[i];
    let g=t2.set(tg.x-b.p.x,0,tg.z-b.p.z).clone();const fl=Math.hypot(g.x,g.z)||1;g.multiplyScalar(1/fl);const vh=Math.hypot(v.x,v.z);const hd=t3.set(fw.x,0,fw.z).normalize().clone();if(vh>2)hd.lerp(t3.set(v.x/vh,0,v.z/vh),.6).normalize();g.lerp(hd,.45).normalize();
    // slope under gaze
    const i0=clamp(b.hint+4,0,P.length-1);const sl=Math.atan2(P[i].y-P[i0].y,Math.max(1,(i-i0)*.25));let pit=-.60+clamp(sl,-.7,.3)*.5;if(b.air>.12&&b.land.t<2.6){const dx=Math.hypot(b.land.p.x-b.p.x,b.land.p.z-b.p.z),dy=b.land.p.y-b.p.y-.6;pit=lerp(pit,clamp(Math.atan2(dy,Math.max(dx,.6)),-1.0,-.5),.55*smooth(.12,.5,b.air))}
    if(o.idle)pit=lerp(pit,-.80,o.idle);pit+=(o.pitch||0);
    this.lp=this.first?pit:this.lp+(pit-this.lp)*Math.min(1,dt*5.2);
    const yaw=Math.atan2(-g.x,-g.z)+(o.yaw||0);if(this.first)this.ly=yaw;let dy=yaw-this.ly;dy=Math.atan2(Math.sin(dy),Math.cos(dy));this.ly+=dy*Math.min(1,dt*6.5);
    const bankT=-b.lean*.42;this.rl=this.first?bankT:this.rl+(bankT-this.rl)*Math.min(1,dt*6);
    const stab=q0.setFromEuler(e0.set(this.lp,this.ly,this.rl,'YXZ')).clone();
    // attached: head fixed to the torso, leading the rotation
    const pr=b.o.dot(t1.set(1,0,0).applyQuaternion(b.q));const lead=clamp(pr*.055,-.32,.36);const att=b.q.clone().multiply(q1.setFromAxisAngle(t1.set(1,0,0),-.36+lead));
    const inv=smooth(.95,.35,up.y),rot=b.air>0?smooth(2.2,4.2,Math.abs(pr)+Math.abs(b.o.dot(up))*.55):0;const wT=Math.max(inv,rot);this.aw=(this.aw||0)+(wT-(this.aw||0))*Math.min(1,dt*(wT>(this.aw||0)?9:4.5));
    // a little of the bike's own motion always reaches the camera
    const q=stab.slerp(att,lerp(.10,1,this.aw));if(this.first)this.cam.q.copy(q);else this.cam.q.slerp(q,1-Math.exp(-dt*lerp(20,34,this.aw)));
    const bz=(b.grounded?1:0)*clamp(sp/15,0,1)*.0030;this.cam.q.multiply(q1.setFromEuler(e0.set(Math.sin(this.t*61)*bz+Math.sin(this.t*43.7)*bz*.8,Math.sin(this.t*53+1)*bz*.5,Math.sin(this.t*47+2)*bz*.7)));}
}
