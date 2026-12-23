import * as THREE from 'three';
import {makeSun,updateSun,G,lights} from './render/lighting.js'; import {loadTerrain,height as terrH,mask} from './world/terrain.js'; import {makeSky,makeEnv} from './render/sky.js'; import {Post} from './render/post.js'; import {buildCourse,deckHeight,DECK,clamp,smooth,lerp} from './world/course.js';
import {loadBodies} from './rider/bodies.js'; import {buildBike} from './rider/bike.js'; import {Rider} from './rider/rider.js'; import {buildNature} from './world/nature.js'; import {buildProps} from './world/props.js'; import {Dust} from './world/dust.js';
import {Bike,Bot,needSpeed,respawn} from './game/physics.js'; import {Audio} from './game/audio.js'; import {Input} from './game/input.js'; import {Score} from './game/score.js'; import {Hud} from './game/hud.js';
const res={k:1,a:[],up:0};const Q={ultra:{scale:1.3,msaa:4,sh:4096},high:{scale:1.1,msaa:4,sh:4096},medium:{scale:.9,msaa:2,sh:2048},low:{scale:.68,msaa:2,sh:1024}};
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('rr.'+k))??d}catch{return d}},set:(k,v)=>{try{localStorage.setItem('rr.'+k,JSON.stringify(v))}catch{}}};
const hud=new Hud(),auto=new URLSearchParams(location.search).has('test');let qual=store.get('q','high');
const cv=document.getElementById('c');const r=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.setPixelRatio(1);r.autoClear=false;r.info.autoReset=false;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(70,1,.05,40000);makeSun(scene);scene.environment=makeEnv(r);scene.environmentIntensity=.26;scene.add(makeSky());
const post=new Post(r,2,2,Q[qual]);
const size=()=>{const d=Math.min(devicePixelRatio||1,1.5),w=Math.max(320,Math.round(innerWidth*d)),h=Math.max(180,Math.round(innerHeight*d));r.setSize(w,h,false);post.resize(w,h,{...Q[qual],scale:Q[qual].scale*res.k});post.cam3(cam);F.cut=true};
const F={frame:0,cut:true,fwd:new THREE.Vector3(),blur:.24,fade:0,hurt:0,look:{}};
let pg=0;const tick=()=>hud.prog(Math.min(.85,++pg/18));
const [ter]=await Promise.all([loadTerrain(r,tick),loadBodies()]);scene.add(ter);const C=buildCourse();const nat=await buildNature(scene,C);tick();const props=await buildProps(scene,C);tick();
const height=(x,z)=>Math.max(terrH(x,z),deckHeight(x,z));
const world={height,normal:(x,z,o,e=.3)=>o.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize(),course:C,grip:(x,z)=>.9+.12*mask(x,z,0)/255};
const bike=new Bike(world),bm=buildBike(),rider=new Rider(bm),dust=new Dust(scene),audio=new Audio(),input=new Input(),score=new Score();scene.add(bm.root);
const START=5.4;let state='title',t=0,st=0,check={s:START,line:'main'},cheer=0,ragdoll=null,seen=new Set(),runs=store.get('runs',0);bike.reset(START);bike.assist=store.get('a',1);
function view(dt){for(const w of bike.wheel)w.cv=w.cv===undefined||F.cut?w.c:lerp(w.cv,Math.min(w.c,.2),1-Math.exp(-dt*55));bike.visSteer=lerp(bike.visSteer||0,clamp((bike.yawR||0)*1.05/Math.max(2.2,bike.v.length())*1.6,-.6,.6)*-1-(bike.air>0?bike.steer*-.12:0),1-Math.exp(-dt*12));
  if(ragdoll){tumble(dt);return}
  bm.root.position.copy(bike.p);bm.root.quaternion.copy(bike.q);bm.root.updateMatrixWorld(true);if(F.cut)rider.first=true;bm.update(bike);rider.update(dt,bike,F.look);bm.root.updateMatrixWorld(true);cam.position.copy(rider.cam.p);cam.quaternion.copy(rider.cam.q);cam.updateMatrixWorld()}
// crash: helmet and bike part ways, camera keeps rolling
const v3=()=>new THREE.Vector3();
function startTumble(){ragdoll={p:cam.position.clone(),v:bike.v.clone().multiplyScalar(.62).add(v3().set((Math.random()-.5)*2,1.6,(Math.random()-.5)*2)),q:cam.quaternion.clone(),w:v3().set(-3.6-Math.random()*3,(Math.random()-.5)*3,(Math.random()-.5)*5),bp:bike.p.clone(),bv:bike.v.clone().multiplyScalar(.8).add(v3().set((Math.random()-.5)*2,2.2,0)),bq:bike.q.clone(),bw:v3().set(-5,2,(Math.random()-.5)*8),t:0,rocks:[]};const c=cam.position;for(const k in nat.SP)if(/^(b|rk|sh)/.test(k)&&!k.startsWith('br'))for(const e of nat.SP[k].list)if(e.r>.3&&Math.abs(e.x-c.x)<26&&Math.abs(e.z-c.z)<26)ragdoll.rocks.push(e);rider.g.visible=false;for(const s of [-1,1])bm.hands[s].visible=false}
const bounce=(p,v,w,rad,dt)=>{v.y-=9.81*dt;p.addScaledVector(v,dt);const h=height(p.x,p.z)+rad;if(p.y<h){const n=world.normal(p.x,p.z,v3(),.5);p.y=h;const vn=v.dot(n);if(vn<0){v.addScaledVector(n,-vn*1.28);v.multiplyScalar(.70);w.multiplyScalar(.72);if(vn<-2.2&&rad<.4){audio.hit('land',clamp(-vn/9,.2,.8));F.hurt=Math.min(.7,F.hurt+.25)}}v.multiplyScalar(1-dt*2.2);w.multiplyScalar(1-dt*2.8)}};const spin=(q,w,dt)=>{const l=w.length();if(l>.01)q.premultiply(new THREE.Quaternion().setFromAxisAngle(w.clone().multiplyScalar(1/l),l*dt)).normalize()};
function tumble(dt){const R=ragdoll;R.t+=dt;for(let i=0;i<3;i++){bounce(R.p,R.v,R.w,.42,dt/3);for(let k=0;k<6;k++){const a=k*1.047,x=R.p.x+Math.cos(a)*.55,z=R.p.z+Math.sin(a)*.55,o=height(x,z)+.12-R.p.y;if(o>.3){R.p.x-=Math.cos(a)*.05;R.p.z-=Math.sin(a)*.05;R.p.y+=Math.min(o,.12);R.v.x*=.8;R.v.z*=.8}}bounce(R.bp,R.bv,R.bw,.42,dt/3)}for(const e of R.rocks){const dx=R.p.x-e.x,dy=R.p.y-e.y,dz=R.p.z-e.z,d=Math.hypot(dx,dy,dz)||1,o=e.r+.45-d;if(o>0){const k=o/d;R.p.x+=dx*k;R.p.y+=Math.abs(dy)*k;R.p.z+=dz*k;R.v.multiplyScalar(.7)}}spin(R.q,R.w,dt);spin(R.bq,R.bw,dt);cam.position.copy(R.p);cam.quaternion.copy(R.q);cam.updateMatrixWorld();bm.root.position.copy(R.bp);bm.root.quaternion.copy(R.bq);bm.root.updateMatrixWorld(true)}
const occ={v:1,c:0};function sunOcc(){if(occ.c++%3)return occ.v;const s=G.uSunDir.value;let o=1;for(let d=2;d<260;d*=1.35)if(terrH(cam.position.x+s.x*d,cam.position.z+s.z*d)>cam.position.y+s.y*d){o=0;break}return occ.v=lerp(occ.v,o,.5)}
function draw(){G.uTime.value=t;G.uCam.value.copy(cam.position);cam.getWorldDirection(F.fwd);F.fwd.y*=.3;F.fwd.normalize();ter.update(cam);nat.update(cam,F.cut);props.update(cam,F.cut);updateSun(ragdoll?ragdoll.p:bike.p,F.fwd,F.frame,F.cut);r.info.reset();post.render(scene,cam,{time:t,cut:F.cut,blur:F.blur,fade:F.fade,hurt:F.hurt,sunOcc:sunOcc()});F.cut=false;F.frame++}
function place(s,line,v=0){ragdoll=null;rider.g.visible=true;for(const s of [-1,1])bm.hands[s].visible=true;bike.reset(s,line,v);for(const w of bike.wheel)w.cv=undefined;F.cut=true;F.hurt=0;F.fade=0}
function toGate(){place(START,'main');bike.fails={};score.reset();check={s:START,line:'main'};state='gate';st=0;hud.show('end',0);hud.show('hint',0);bike.brk=1}
function drop(){if(state==='title'||state==='gate'){audio.start();state='run';st=0;score.reset();hud.show('title',0);hud.show('go',0);hud.show('keys',0);bike.v.set(0,0,-1.2);runs++;store.set('runs',runs);if(runs<4&&!auto)hud.tip('W to roll in. Hold Space before a lip and let go at the edge.',5200)}}
input.bind('Pad9',()=>{if(state==='run'||state==='crash'||state==='pause')pause();else go()});input.bind('Pad0',()=>{if(state==='pause')pause();else go()});
const go=()=>{if(state==='title'||state==='gate')drop();else if(state==='done'&&st>1.6){toGate();audio.start()}};input.bind(['Space','Enter'],go);
for(const e of ['keydown','pointerdown'])addEventListener(e,()=>{if(audio.on&&state!=='pause'&&audio.c.state==='suspended')audio.c.resume()}); // a pad press alone may not unlock sound
input.bind(['KeyR','Pad8'],()=>{if(state==='pause')pause();if(state==='run'||state==='done'||state==='crash'){toGate();}});
let prev;const pause=()=>{if(state==='pause'){state=prev;hud.show('pause',0);if(audio.on)audio.c.resume()}else if(state!=='title'){prev=state;state='pause';hud.show('pause',1);if(audio.on)audio.c.suspend()}};input.bind(['Escape','KeyP'],pause);
const $q=document.getElementById('q'),$v=document.getElementById('v'),$a=document.getElementById('a');$q.value=qual;$v.value=store.get('v',.9);audio.vol=+$v.value;$a.value=store.get('a',1);$q.onchange=()=>{qual=$q.value;res.k=1;res.up=0;res.a.length=0;store.set('q',qual);applyQ();size();$q.blur()};$v.oninput=()=>{store.set('v',+$v.value);audio.vol=+$v.value;if(audio.on)audio.m.gain.value=audio.vol};$a.onchange=()=>{store.set('a',+$a.value);bike.assist=+$a.value;$a.blur()};
function applyQ(){for(const l of lights){const s=Q[qual].sh;if(l.shadow.mapSize.x!==s){l.shadow.mapSize.set(s,s);l.shadow.map?.dispose();l.shadow.map=null;l.c.size=s}}}
function events(){for(const e of bike.ev.splice(0)){if(e.t==='land'){audio.hit('land',clamp(e.vn/8.5,.12,1));dust.burst(bike,clamp(e.vn/8,.15,1.2));const o=score.land(e);if(o){cheer=Math.min(1,cheer+(o.big?.75:.2)*(.4+.6*e.q));if(o.big)hud.say(o.name,e.q>.93?'Stomped':e.q>.6?'':'Sketchy landing');else if(e.air>1.55&&e.q>.8)hud.say(e.dist.toFixed(0)+' m',null,1300)}check={s:Math.max(0,bike.s),line:bike.line.id}}
    if(e.t==='pop')audio.hit('pop',e.k);if(e.t==='line')score.line(e.id);
    if(e.t==='crash'){audio.hit('crash');score.crashes++;cheer=0;startTumble();state='crash';st=0;check=respawn(C,bike,check.s,check.line);dust.burst(bike,1.2);F.hurt=.55;hud.say({'over-rotated':'Over-rotated','sideways':'Landed sideways','too hard':'Too much air','hands off':'Hands were still off','wall':'Came up short','ground':'Down','tipped':'Washed out'}[e.why]||'Down',null,1300)}}}
const bot=new Bot(bike,{stop:690});let useBot=false;
function update(dt){t+=dt;st+=dt;const live=state==='run';
  if(state==='pause')return;
  if(live){const n=Math.max(1,Math.ceil(dt*240)),h=dt/n;let inp=useBot?bot.input():input.read(bike.air>0);const fin=C.marks.finish;if(bike.line.id==='main'&&bike.s>fin+3&&!useBot){inp={...inp,pedal:0,brake:Math.max(inp.brake,smooth(fin+12,fin+22,bike.s)),preload:false}}
    for(let i=0;i<n&&!bike.crashed;i++)bike.step(h,inp);score.tick(dt,bike);events();
    if(state==='run'&&bike.line.id==='main'&&bike.s>fin&&!seen.fin){seen.fin=1;cheer=1}
    if(state==='run'&&bike.s>fin+4&&bike.v.length()<.7){state='done';st=0;seen.fin=0;const f=score.final();const pb=store.get('pb',0);const fresh=f.total>pb;if(fresh)store.set('pb',f.total);hud.result(f,score,{v:Math.max(pb,f.total),fresh});cheer=1}
    // slowest-mistake helpers for the first runs
    if(runs<4&&!auto){for(const g of C.gaps)if(g.line===bike.line.id&&g.s0-bike.s<11&&g.s0-bike.s>8&&g.s1-g.s0>5&&!seen.has(g.name)){const v=bike.v.length(),nd=needSpeed(bike.line,g,2);if(v<nd-2.2){seen.add(g.name);hud.tip('More speed: pedal, then pop off the lip.',1500)}else if(v>nd+3.6){seen.add(g.name);hud.tip('Too fast for this one. Brake.',1500)}}}
    if(st>25&&bike.v.length()<.25&&bike.s<fin){hud.tip('W to pedal, R to restart.',1500)}
  } else if(state==='crash'){F.fade=1-smooth(.85,1.2,st);if(st>1.3){if(check.skipped)hud.tip('Moved past that one. Come back for it next run.',2600);place(check.s,check.line,check.v);bike.assist=+$a.value;state='run';st=30;seen.fin=0}}
  else if(state==='done'||state==='title'||state==='gate'){bike.brk=1;for(let i=0;i<4;i++)if(!bike.crashed)bike.step(dt/4,{brake:1});bike.ev.length=0;bike.v.multiplyScalar(1-Math.min(1,dt*8))}
  if(state!=='crash')F.fade=Math.min(1,F.fade+dt*(state==='title'?1.1:2.6));F.hurt=Math.max(0,F.hurt-dt*.35);
  const id=state==='title'?1:state==='gate'?1:0;F.look.idle=id;F.look.yaw=id?Math.sin(t*.23)*.16+Math.sin(t*.61)*.03:state==='done'?Math.sin(st*.42)*.42*smooth(.6,3,st):0;F.look.pitch=state==='title'?.06:state==='done'?.10*smooth(.4,2,st):0;rider.cele=state==='done'?smooth(.7,1.6,st):0;
  const cd=Math.hypot(bike.p.x-props.center.x,bike.p.z-props.center.z);const cr=clamp(smooth(330,40,cd)*.85+smooth(90,12,cd)*.35,0,1);cheer=Math.max(state==='done'?.75:.12+.3*smooth(120,40,cd),cheer-dt*.28);props.cheer.value=lerp(props.cheer.value,cheer,Math.min(1,dt*4));
  dust.update(dt,bike);view(dt);audio.update(dt,bike,{wood:bike.p.z>8-DECK.sEnd&&bike.s<DECK.sEnd,loose:clamp(bike.near?.p.loose??.3,0,1),crowd:cr,cheer})}
addEventListener('resize',()=>size());size();
// keep the frame rate up when the GPU is busy: resolution moves at hidden moments, or mid-run only if it is really struggling
function adapt(ms){const a=res.a;a.push(ms);if(a.length<50)return;const m=[...a].sort((x,y)=>x-y)[25];a.length=0;const calm=state==='gate'||state==='title'||(state==='crash'&&F.fade<.05);let k=res.k;if(m>19.5&&(calm||m>27))k*=clamp(Math.sqrt(16/m),.72,.94);else if(m<17.6&&calm&&res.k<1&&res.up<4){k*=1.12;res.up++}k=clamp(k,.55,1);if(Math.abs(k-res.k)>.015){res.k=k;size()}}
let lastT=0,acc=[];function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,Math.max(.001,(now-lastT)/1000));lastT=now;input.poll();if(state==='pause'){return}update(dt);draw();if(!document.hidden)adapt(dt*1000);if(F.fps){acc.push(dt);if(acc.length>60)acc.shift()}}
// warm every shader before the curtain lifts
F.fade=0;view(1/60);draw();hud.prog(1);hud.show('load',0);F.fade=0;
window.T={res,THREE,bike,rider,bm,scene,cam,F,world,post,score,hud,props,nat,audio,input,C,lights,get state(){return state},set state(v){state=v},
  begin(){hud.show('title',0);hud.show('go',0);hud.show('keys',0);state='run';useBot=true},
  ride(s,line='main',v=8,sec=1.2,o={}){T.begin();place(s,line,v);bot.o={stop:690,...o};bot.t=0;const n=Math.round(sec*60);for(let i=0;i<n;i++){update(1/60);if(i===0)F.cut=false}F.fade=1;F.hurt=0;F.cut=true;draw();return `${state} s${bike.s.toFixed(1)} v${bike.v.length().toFixed(1)} air${bike.air.toFixed(2)} tri ${(r.info.render.triangles/1e6).toFixed(1)}M calls ${r.info.render.calls}`},
  sim(n=1){for(let i=0;i<n;i++)update(1/60)},
  step(n=1){for(let i=0;i<n;i++){update(1/60);draw()}return `s${bike.s.toFixed(1)} v${bike.v.length().toFixed(1)}`},
  free(p,l){bm.root.updateMatrixWorld(true);cam.position.set(...p);cam.lookAt(...l);cam.updateMatrixWorld();F.fade=1;F.cut=true;const k=bike.p.clone();bike.p.set(...l);draw();bike.p.copy(k)},
  perf(n=60){const gl=r.getContext(),px=new Uint8Array(4);const t0=performance.now();for(let i=0;i<n;i++){update(1/60);draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}return ((performance.now()-t0)/n).toFixed(1)+' ms/frame'},
  // the fastest frames are the honest cost when other programs share the GPU
  perfMin(n=40){const gl=r.getContext(),px=new Uint8Array(4),a=[];for(let i=0;i<n;i++){const t0=performance.now();update(1/60);draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);a.push(performance.now()-t0)}a.sort((x,y)=>x-y);return 'min '+a[0].toFixed(1)+' p10 '+a[n*.1|0].toFixed(1)+' median '+a[n>>1].toFixed(1)}};
if(auto)hud.u.style.display='none';window.ready=true;if(!auto)requestAnimationFrame(x=>{lastT=x;loop(x)});
