import {Vector3 as V,Quaternion as Q} from 'three'; import {clamp,smooth,lerp,nearest} from '../world/course.js';
// Two-wheel suspension model with an active rider. Travel frame: -Z forward, +X right, +Y up.
export const GEO={rf:.372,rr:.352,zf:-.80,zr:.47,yf:-.60,yr:-.62,travel:.21,cg:.97};
const g=9.81,MASS=92,UP=new V(0,1,0);const I=new V(17,11,8);
const a=new V(),b=new V(),c=new V(),n=new V(),t1=new V(),fw=new V(),rt=new V(),up=new V(),q1=new Q(),F=new V(),T=new V(),ax=new V(),wq=new V();
export class Bike{
  constructor(world){this.w=world;this.p=new V();this.v=new V();this.q=new Q();this.o=new V();this.wheel=[{c:0,pc:0,on:false,n:new V(0,1,0),spin:0,N:0},{c:0,pc:0,on:false,n:new V(0,1,0),spin:0,N:0}];this.ev=[];this.land={n:new V(0,1,0),t:0,p:new V()};this.reset(0,'main');}
  reset(s,lineId='main',speed=0){const L=this.w.course.lines.find(l=>l.id===lineId),p=L.pts[clamp(Math.round(s*4),0,L.pts.length-1)];this.line=L;this.hint=L.pts.indexOf(p);
    this.p.set(p.x,0,p.z);const h=this.w.height(p.x,p.z);const N=this.w.normal(p.x,p.z,new V(),.6);fw.set(p.tx,0,p.tz);fw.addScaledVector(N,-fw.dot(N)).normalize();this.basis(fw,N);this.p.y=h;this.p.addScaledVector(N,GEO.cg-.05);
    this.v.copy(fw).multiplyScalar(speed);this.o.set(0,0,0);this.air=0;this.airT=0;this.crouch=0;this.popT=9;this.crashed=false;this.steer=0;this.lean=0;this.flip=0;this.spin=0;this.airDist=0;this.trick=null;this.trickAmt=0;this.brk=0;this.ped=0;this.grounded=true;this.s=s;this.maxAir=0;this.slip=0;this.load=1;this.time=0;this.takeoff=new V();this.prevUp=new V(0,1,0);for(const w of this.wheel){w.c=.05;w.pc=.05;w.on=true;w.N=450}this.coyote=0;this.idle=0;this.assist=this.assist??1;this.dropT=0;}
  basis(f,u){const z=a.copy(f).negate(),x=b.crossVectors(u,z).normalize(),y=c.crossVectors(z,x);const m=[x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z];const tr=m[0]+m[4]+m[8];let qx,qy,qz,qw;if(tr>0){const s=.5/Math.sqrt(tr+1);qw=.25/s;qx=(m[7]-m[5])*s;qy=(m[2]-m[6])*s;qz=(m[3]-m[1])*s}else if(m[0]>m[4]&&m[0]>m[8]){const s=2*Math.sqrt(1+m[0]-m[4]-m[8]);qw=(m[7]-m[5])/s;qx=.25*s;qy=(m[1]+m[3])/s;qz=(m[2]+m[6])/s}else if(m[4]>m[8]){const s=2*Math.sqrt(1+m[4]-m[0]-m[8]);qw=(m[2]-m[6])/s;qx=(m[1]+m[3])/s;qy=.25*s;qz=(m[5]+m[7])/s}else{const s=2*Math.sqrt(1+m[8]-m[0]-m[4]);qw=(m[3]-m[1])/s;qx=(m[2]+m[6])/s;qy=(m[5]+m[7])/s;qz=.25*s}this.q.set(qx,qy,qz,qw).normalize()}
  cn(x,z,o){const e=.2,H=this.w.height,h=H(x,z),mm=(a,b)=>Math.abs(a)<Math.abs(b)?a:b;return o.set(-mm(h-H(x-e,z),H(x+e,z)-h)/e,1,-mm(h-H(x,z-e),H(x,z+e)-h)/e).normalize()} // one-sided: ignores the void past a lip
  axes(){fw.set(0,0,-1).applyQuaternion(this.q);rt.set(1,0,0).applyQuaternion(this.q);up.set(0,1,0).applyQuaternion(this.q)}
  predict(){ // where will the current arc come down?
    const p=t1.copy(this.p),v=a.copy(this.v);let t=0;const dt=.045;p.addScaledVector(UP,-.8);for(let i=0;i<70;i++){v.y-=g*dt;p.addScaledVector(v,dt);t+=dt;if(this.w.height(p.x,p.z)>p.y)break}
    this.land.t=t;this.land.p.copy(p);this.w.normal(p.x,p.z,this.land.n,.8);this.land.v=v.length();return this.land}
  crash(why){if(this.crashed)return;this.crashed=true;this.ev.push({t:'crash',why,v:this.v.length()})}
  step(dt,inp){ if(this.crashed)return;this.time+=dt;this.axes();const v=this.v,sp=v.length();
    // ---- line tracking
    if((this.lt=(this.lt||0)+dt)>.1){this.lt=0;const cur=nearest(this.line,this.p.x,this.p.z,this.hint,40);let bl=this.line,bd=cur.dist-.7;if(cur.i>=this.line.pts.length-2&&this.line.id!=='main')bd=9e9;for(const L of this.w.course.lines)if(L!==this.line){const q=nearest(L,this.p.x,this.p.z);if(q.dist<bd&&!(L.id!=='main'&&q.i<2)&&!(L.id!=='main'&&q.i>=L.pts.length-3)){bd=q.dist;bl=L}}if(bl!==this.line){this.line=bl;this.hint=nearest(bl,this.p.x,this.p.z).i;this.ev.push({t:'line',id:bl.id})}}
    const N=nearest(this.line,this.p.x,this.p.z,this.hint,40);this.hint=N.i;this.near=N;this.s=N.p.s;
    // ---- wheel contacts
    F.set(0,-g*MASS,0);T.set(0,0,0);let on=0,sumN=0;n.set(0,0,0);
    const fork=[[GEO.zf,GEO.yf,GEO.rf],[GEO.zr,GEO.yr,GEO.rr]];
    for(let k=0;k<2;k++){const W=this.wheel[k],[z,y,r]=fork[k];c.set(0,y,z).applyQuaternion(this.q).add(this.p); // axle at full extension
      let best=-1,bx=0,bz=0,wn=null;for(let i=-3;i<=3;i++){const an=i*.36,sx=Math.sin(an),cx=-Math.cos(an);const X=c.x+fw.x*sx*r+up.x*cx*r,Y=c.y+fw.y*sx*r+up.y*cx*r,Z=c.z+fw.z*sx*r+up.z*cx*r;const pen=this.w.height(X,Z)-Y;if(pen>best){best=pen;bx=X;bz=Z}}
      W.pc=W.c;if(best>0){this.cn(bx,bz,W.n);let pen=best*Math.max(.3,W.n.y)/Math.max(.35,W.n.dot(up));if(pen>.62&&sp>3){this.crash('wall');return}
        W.c=Math.min(pen,.42);if(!W.on)W.pc=W.c*.6;const rate=(W.c-W.pc)/dt;let Nf=8200*W.c*(1+2.2*(W.c/.2)**2)+(rate>0?820:1150)*clamp(rate,-9,9)+(W.c>GEO.travel?90000*(W.c-GEO.travel):0);Nf=clamp(Nf,0,14000);
        W.N=Nf;W.on=true;W.x=bx;W.z=bz;on++;sumN+=Nf;n.add(W.n);F.addScaledVector(W.n,Nf);wq.set(bx-this.p.x,this.w.height(bx,bz)-this.p.y,bz-this.p.z);T.add(a.crossVectors(wq,b.copy(W.n).multiplyScalar(Nf)));}
      else{W.c=Math.max(0,W.c-dt*2.2);W.N=0;W.on=false}}
    const was=this.grounded;this.grounded=on>0;this.load=lerp(this.load,sumN/(MASS*g),.12);
    // ---- landing / takeoff bookkeeping
    if(on){n.normalize();if(!was&&this.airT>.22)this.touchdown(n);if(this.crashed)return;
      if(this.airT>0&&on===2){this.airT=0}this.coyote=.12;}
    else{if(was){{const l=this.o.length(),m=this.popT<.2?2.6:1.5;if(l>m)this.o.multiplyScalar(m/l)}this.popped=this.popT<.3;this.takeoff.copy(this.p);this.flip=0;this.spin=0;this.asked=0;this.trickBest=0;this.tricksDone=[];this.toV=sp;if(this.air===0)this.ev.push({t:'air',v:sp})}this.airT+=dt;this.coyote-=dt;}
    this.air=on?0:this.airT;
    // ---- rider: preload and pop
    const cr=inp.preload?1:0;const pc=this.crouch;this.crouch+=(cr-this.crouch)*Math.min(1,dt*(cr?7:16));this.popT+=dt;
    if(!inp.preload&&this.hold&&this.popT>.35&&(on||this.coyote>0)){const k=clamp(this.hold/.38,.25,1);v.addScaledVector(on?n:up,2.35*k);v.addScaledVector(fw,.35*k);this.popT=0;this.popped=true;this.ev.push({t:'pop',k})}
    this.hold=inp.preload?(this.hold||0)+dt:0;
    // body as active damper on terrain: pumping gives a little drive on the backside of rolls
    this.brk+=((inp.brake||0)-this.brk)*Math.min(1,dt*14);this.ped+=((inp.pedal||0)-this.ped)*Math.min(1,dt*6);
    this.steer+=((inp.steer||0)-this.steer)*Math.min(1,dt*(on?9:7));
    // help follows the player: line-holding fades once nobody has steered for a while
    this.idle=Math.abs(inp.steer||0)>.05?0:(this.idle||0)+dt;const hold=1-.85*smooth(2.2,4.2,this.idle);
    if(on){ // ================= GROUND
      const f=t1.copy(fw).addScaledVector(n,-fw.dot(n)).normalize(),l=a.crossVectors(f,n).normalize(); // l = right
      const vf=v.dot(f),vl=v.dot(l),Nn=Math.max(sumN,0),mu=1.05*(this.w.grip?this.w.grip(this.p.x,this.p.z):1);
      let Fl=-vl*MASS*11;const Fm=mu*Nn;let drive=0;
      if(this.ped>0&&vf<13)drive+=this.ped*Math.min(360,820/Math.max(vf,1.6))*(1-smooth(10,13,vf));
      let br=this.brk*Math.min(Fm*.78,900);if(vf<.6)br*=Math.max(0,vf/.6);drive-=br*Math.sign(vf)+vf*this.load*5.6+.42*vf*Math.abs(vf);
      const tot=Math.hypot(Fl,drive);if(tot>Fm&&tot>0){const lim=Math.max(.35,Fm/tot);Fl*=lim;this.slip=lerp(this.slip,clamp(Math.abs(vl)*.6,0,1),.2)}else this.slip*=.92;
      if(this.line.id==='main'&&N.p.s<21&&this.assist>0){const sx=-N.p.tz,sz=N.p.tx,vl=v.x*sx+v.z*sz,a=clamp(-N.d*5-vl*3.2,-7,7)*Math.min(1,this.assist)*MASS;F.x+=sx*a;F.z+=sz*a} // the ramp off the deck is only two metres wide
      {const G=this.line.gaps?.find(g=>g.s0>N.p.s);if(G&&vf>3){const d=G.s0-N.p.s;if(d<30&&this.assist>0){const need=G.need??=needSpeed(this.line,G,2.6)+.35;const w=this.assist*smooth(30,18,d);const lo=need+.35-vf,hi=vf-(need+1.7);if(lo>0)F.addScaledVector(f,this.ped*MASS*w*(Math.min(6.5,lo*4)+Math.max(0,f.y)*g*.9));if(hi>0)F.addScaledVector(f,-(this.brk>.1?1:.35*(1-this.ped*.7))*MASS*w*Math.min(6.5,hi*4.2));}}}
      if(this.brk>.7&&vf>4)this.slip=Math.max(this.slip,.5*this.brk);
      F.addScaledVector(f,drive).addScaledVector(l,Fl);
      if(sp<.5&&this.brk>.3){v.multiplyScalar(1-Math.min(1,dt*12))}
      // steering: yaw rate limited by available grip
      const A=this.assist;const ghead=Math.atan2(-fw.x,-fw.z),look=this.line.pts[Math.min(this.line.pts.length-1,N.i+Math.round((2.2+vf*.42)*4))],free=1-Math.min(1,Math.abs(this.steer)*1.5);
      const aim=Math.atan2(-(look.x-this.p.x),-(look.z-this.p.z));const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));const S=clamp(this.steer,-1,1),lh=Math.atan2(-look.tx,-look.tz);const along=lerp(.62,.40,smooth(5,13,vf));let er=wrap(aim-ghead);const es=wrap(lh-S*along-ghead);er=lerp(er,es,Math.min(1,Math.abs(S)*1.15));
      const off=Math.max(0,N.dist-N.p.w-1.5);const k=A*(1-smooth(0,3.5,off));const maxR=Math.min(2.6,mu*Math.max(.5,Math.min(this.load,2.2))*g*.95/Math.max(vf,2.2));
      const kk=Math.max(k*(.55+.35*free)*hold,Math.abs(S)*.95);let r=clamp(er*3.6,-2.2,2.2)*kk*smooth(.4,2.6,vf)-S*maxR*.12;r=clamp(r,-maxR*1.15,maxR*1.15);this.yawR=r;
      const yr=this.o.dot(n);const ty=(r-yr)*26;
      // lean into the turn, stand square to the slope otherwise
      const la=clamp(Math.atan2(r*vf,g*Math.max(.6,this.load)),-.75,.75);this.lean=lerp(this.lean,la,Math.min(1,dt*7));
      const ref=c.copy(UP).multiplyScalar(.45).addScaledVector(n,.55).normalize();ref.addScaledVector(f,-ref.dot(f)).normalize();const tgt=b.copy(ref).multiplyScalar(Math.cos(this.lean)).addScaledVector(l,-Math.sin(this.lean));
      if(this.save>0){this.save-=dt;const e=ax.crossVectors(up,n);this.o.addScaledVector(e,dt*60)}
      const rollE=Math.atan2(ax.crossVectors(up,tgt).dot(fw),up.dot(tgt));const wr=this.o.dot(fw);const tr=rollE*170-wr*24;
      // pitch keeps real suspension torque; brake dive and rider weight shift are softened
      const pr=T.dot(rt);const wp=this.o.dot(rt);let tp=pr*(on===2?.9:.62)/I.x-wp*(on===2?5.5:2.2);
      if(on===1){const des=c.copy(f);const pe=Math.asin(clamp(ax.crossVectors(fw,des).dot(rt),-1,1));tp+=pe*30*A;tp+=(inp.pitch||0)*3}
      this.o.addScaledVector(rt,tp*dt).addScaledVector(n,ty*dt).addScaledVector(fw,tr*dt);
      this.tip=(up.dot(n)<.30&&up.y<.35&&sp>1)?(this.tip||0)+dt:0;if(this.tip>.12)this.crash('tipped');
      // body pushes smooth out compression at the bottom of big landings
      const vn=v.dot(n);this.sinceL=(this.sinceL??9)+dt;if(this.sinceL<.45&&this.popT>.2){const lim=.7+this.sinceL*2;if(vn>lim)v.addScaledVector(n,-(vn-lim)*Math.min(1,dt*30));const wl=this.o.length();if(wl>2.4)this.o.multiplyScalar(1-Math.min(1,dt*14))}
      if(this.wheel[0].c+this.wheel[1].c>.36&&vn<0)v.addScaledVector(n,-vn*Math.min(1,dt*9));
    } else { // ================= AIR
      F.addScaledVector(v,-.30*sp);
      const aid=this.popped?1:.55;const wp=this.o.dot(rt),wy=this.o.dot(up),wr=this.o.dot(fw);const pi=inp.pitch||0,yi=inp.spin??0;const hold=this.trick?.75:1;
      this.asked=(this.asked||0)+(Math.abs(pi)>.3||Math.abs(yi)>.3?dt:0);this.flip+=wp*dt;this.spin+=wy*dt;
      let tp=0,ty=0,tr=0;const act=Math.abs(pi)>.05,acy=Math.abs(yi)>.05;
      if(act)tp=(pi*6.4*hold-wp)*5.2; if(acy)ty=(-yi*5.3*hold-wy)*4.6;
      const L=this.predict();
      {const G=this.line.gaps?.find(g=>N.p.s>g.s0-1&&N.p.s<g.s1);if(G&&L.t<2.5){const ls=N.p.s+Math.hypot(L.p.x-this.p.x,L.p.z-this.p.z),sh=G.s1+1.4-ls;if(sh>0&&sh<6){const k=aid*Math.min(1.3,this.assist)*Math.min(1,sh);v.addScaledVector(t1.set(N.p.tx,0,N.p.tz),k*2.6*dt);v.y+=k*2.0*dt}}
        // popped too hard: settle back onto the downslope instead of sailing out to the flat
        const O=this.line.gaps?.find(g=>N.p.s>g.s0-1&&N.p.s<g.s1+14);if(O&&L.t<3&&L.t>.12){if(O.le===undefined){const P=this.line.pts;let i=Math.round((O.s1+3)/.25);while(i<P.length-5&&P[i].y-P[i+4].y>.38&&i*.25<O.s1+22)i++;O.le=i*.25}const ls=N.p.s+Math.hypot(L.p.x-this.p.x,L.p.z-this.p.z),ov=ls-(O.le-3.5);if(ov>0){const k=aid*Math.min(1.3,this.assist)*Math.min(1,ov*.35);v.addScaledVector(t1.set(N.p.tx,0,N.p.tz),-k*3.2*dt);v.y-=k*3.4*dt}}}
      if(!act||!acy){ // light self-righting toward the landing slope
        const ln=c.copy(L.n).lerp(UP,.12).normalize();const vh=b.copy(this.v);const lf=ax.copy(vh).addScaledVector(ln,-vh.dot(ln)).normalize();
        const soon=1-smooth(.15,1.1,L.t);const k=this.assist*(8+26*soon),d=3.2+4.5*soon;
        const eP=Math.atan2(fw.clone().cross(lf).dot(rt),fw.dot(lf)),eY=Math.atan2(fw.clone().cross(lf).dot(up),fw.dot(lf));const flying=this.asked>.10&&Math.abs(wp)>2.4&&L.t>.22&&!(Math.abs(this.flip)>3.4&&Math.abs(eP)<1.25);const catchK=this.asked>.1?1.9:1; // let a committed flip carry through
        if(!act&&!flying){const e=Math.atan2(fw.clone().cross(lf).dot(rt),fw.dot(lf));tp=e*k*catchK-wp*d*Math.sqrt(catchK)*1.15}else if(!act)tp=-wp*.15;
        if(!acy&&!(this.asked>.10&&Math.abs(wy)>2.2&&L.t>.22&&!(Math.abs(this.spin)>3.4&&Math.abs(eY)<1.2))){const e=Math.atan2(fw.clone().cross(lf).dot(up),Math.max(-1,fw.dot(lf)));if(up.dot(ln)>.2)ty=e*k*.8*catchK-wy*d*Math.sqrt(catchK);else ty=-wy*2}else if(!acy)ty=-wy*.15;
        const rl=-(inp.whip||0)*.75;const rx=ln.clone().multiplyScalar(Math.cos(rl)).addScaledVector(rt,Math.sin(rl));const e=Math.atan2(up.clone().cross(rx).dot(fw),up.dot(rx));if(up.dot(ln)>-.1)tr=e*k-wr*d;else tr=-wr*3;}
      else tr=-wr*4;
      this.o.addScaledVector(rt,tp*dt).addScaledVector(up,ty*dt).addScaledVector(fw,tr*dt);
      // small mid-air line correction
      const pt=this.line.pts[clamp(N.i+4,0,this.line.pts.length-1)];const rx=-pt.tz,rz=pt.tx;const lat=(L.p.x-pt.x)*rx+(L.p.z-pt.z)*rz;void lat;const vlat=v.x*rx+v.z*rz;const want=clamp(-N.d*1.1,-2.4,2.4)*(1-.5*Math.abs(this.steer))+this.steer*1.2,ac=clamp((want-vlat)*2.2,-3.2,3.2)*Math.min(1.2,this.assist)*hold;v.x+=rx*ac*dt;v.z+=rz*ac*dt;
      // tricks
      if(inp.trick&&(!this.trick||this.trick===inp.trick)){this.trick=inp.trick;this.trickAmt=Math.min(1,this.trickAmt+dt*4.2)}else{this.trickAmt=Math.max(0,this.trickAmt-dt*4.8);}
      this.trickHold=(this.trickHold||0)+(this.trickAmt>.8?dt:0);if(this.trick&&this.trickAmt===0){if(this.trickHold>.05)this.tricksDone.push({id:this.trick,h:this.trickHold});this.trick=null;this.trickHold=0}
      this.slip*=.9;this.yawR=0;this.lean*=1-dt*2;
    }
    v.addScaledVector(F,dt/MASS);this.p.addScaledVector(v,dt);
    const wl=this.o.length();if(wl>1e-5){q1.setFromAxisAngle(ax.copy(this.o).multiplyScalar(1/wl),wl*dt);this.q.premultiply(q1).normalize()}
    if(wl>14)this.o.multiplyScalar(14/wl);
    for(let k=0;k<2;k++){const W=this.wheel[k];const r=k?GEO.rr:GEO.rf;const tr=v.dot(fw)/r;if(W.on)W.spin=lerp(W.spin,(k===1&&this.brk>.85)?tr*.35:tr,.35);else W.spin*=1-dt*.25;W.ang=((W.ang||0)+W.spin*dt)%6.28318}
    const hh=this.w.height(this.p.x,this.p.z);if(this.p.y<hh+.24)this.crash('ground');
    if(!Number.isFinite(this.p.x+this.q.x))throw new Error('physics NaN');
  }
  touchdown(n0){const nn=wq.copy(n0);{const s=this.w.normal(this.p.x+this.v.x*.05,this.p.z+this.v.z*.05,new V(),1.0);nn.lerp(s,.6).normalize()}const rolled=Math.abs(this.flip)>1.5||Math.abs(this.spin)>1.5||this.asked>.12;const lim=rolled?1.02:1.32,yl=rolled?1.1:1.4;const v=this.v,sp=v.length(),vn=-v.dot(nn);const tilt=Math.acos(clamp(up.dot(nn),-1,1));const f=t1.copy(fw).addScaledVector(nn,-fw.dot(nn)).normalize(),vt=a.copy(v).addScaledVector(nn,vn);const vh=vt.length();const yaw=vh>2?Math.acos(clamp(f.dot(vt)/vh,-1,1)):0;
    const pitch=Math.asin(clamp(fw.dot(nn),-1,1));const dist=Math.hypot(this.p.x-this.takeoff.x,this.p.z-this.takeoff.z);
    const flips=Math.round(this.flip/6.2832*(1)),spins=Math.round(this.spin/3.14159);
    if(tilt>lim||yaw>yl||vn>14.4||(this.trick&&this.trickAmt>.55)){this.crash(tilt>lim?'over-rotated':yaw>yl?'sideways':vn>14.4?'too hard':'hands off');return}
    const q=clamp(1-Math.max(0,tilt-.14)*1.15-Math.max(0,yaw-.12)*.9-Math.max(0,vn-5.5)*.085,0,1);
    const tr=[...(this.tricksDone||[])];if(this.trick&&this.trickHold>.05)tr.push({id:this.trick,h:this.trickHold});
    this.ev.push({t:'land',vn,q,tilt,yaw,air:this.airT,dist,flips,spins,tricks:tr,drop:this.takeoff.y-this.p.y,s:this.s,line:this.line.id});
    this.sinceL=0;this.o.multiplyScalar(.35);if(!rolled&&tilt>.3)this.save=.35;this.trick=null;this.trickAmt=0;this.trickHold=0;v.addScaledVector(vt.normalize(),-(1-q)*sp*.16);
  }
}
// speed needed at a lip so the arc clears the far knuckle by `past` metres
export function needSpeed(line,G,past=1.6){past+=1.1;const P=line.pts,i=Math.round(G.s0/.25)-1;const a=P[i-2],b=P[i];const m=Math.atan2(b.y-a.y,.5);const dx=G.s1-G.s0+past,dy=G.y1-G.y0-Math.tan(.5)*past;const den=2*Math.cos(m)**2*(dx*Math.tan(m)-dy);return den>0?Math.sqrt(g*dx*dx/den):99}
// where and how fast to put a rider back on course after a crash
export function respawn(course,b,chk,line=b.line.id){
  // the last landing may have been on another line: translate it, distances are per line
  if(line!==b.line.id)chk=b.line.id==='main'?(course.lines.find(l=>l.id===line)?.s1??1e9):1e9;
  for(const g of course.gaps)if(b.fails?.[g.name]&&g.line===b.line.id&&g.s1<b.s-30)delete b.fails[g.name]; // cleared it since
  const g=course.gaps.filter(g=>g.line===b.line.id&&g.s0<b.s+12&&g.s0>b.s-22).at(-1);let s=Math.min(chk+4,b.s-6),v=6.4;if(g){b.fails??={};const n=b.fails[g.name]=(b.fails[g.name]||0)+1;if(n>=3){b.fails[g.name]=0;return{s:g.s1+6,line:b.line.id,v:8,skipped:true}}}if(g){s=Math.min(s,g.s0-24);v=clamp(needSpeed(b.line,g,2)-2.2,6,10.5)}for(const q of course.gaps)if(q.line===b.line.id&&s>q.s0-3&&s<q.s1+4)s=q.s1+5;return{s:Math.max(5.4,s),line:b.line.id,v:s<14?3:v}}
export class Bot{ constructor(bike,o={}){this.b=bike;this.o=o;this.t=0}
  input(){const b=this.b,L=b.line,v=b.v.length(),i=b.hint;let gp=null;for(const G of L.gaps)if(G.s0>b.s-.2){gp=G;break}
    if(!L.vmax){L.vmax=L.pts.map((p,i)=>{const P=L.pts,a=P[i-6],c=P[i+6];if(!a||!c)return 99;for(let k=-10;k<=10;k++)if(P[i+k]?.gap)return 99;const t0=Math.atan2(a.y-p.y,1.5),t1=Math.atan2(p.y-c.y,1.5),k=(t1-t0)/1.5*Math.cos(t0);let m=k>.01?Math.sqrt(9.81/k)*1.12:99;const cv=Math.abs(p.curv);if(cv>.002)m=Math.min(m,Math.sqrt(9/cv));return m})}
    let want=11.5;for(let k=0;k<70;k+=2){const m=L.vmax[i+k];if(m<98)want=Math.min(want,Math.sqrt(m*m+2*2.2*k*.25))}const inp={pedal:0,brake:0,steer:0,pitch:0,spin:0,preload:false};const d0=b.near?.d||0;inp.steer=clamp(-d0*.4,-.6,.6)-(d0<0?-.06:.06);
    if(gp&&gp.s0-b.s<30){const ns=needSpeed(L,gp,2.4);this.need=ns;const d=gp.s0-b.s;want=Math.max(ns,Math.min(want,ns+Math.max(0,(d-6)*.12)));inp.preload=d<4.5&&d>.9}
    const f=L.pts.at(-1).s;if(this.o.stop&&b.s>this.o.stop)want=0;
    if(this.o.coast)return{...inp,steer:0,brake:this.o.stop&&b.s>this.o.stop?1:0,preload:false};
    if(v>want+.4)inp.brake=Math.min(1,(v-want)*.5);else if(v<want)inp.pedal=1;
    if(b.air>0&&this.o.tricks)this.o.tricks(b,inp,this);return inp}
}
