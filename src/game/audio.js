import {clamp,smooth,lerp} from '../world/course.js';
// Everything is synthesised: helmet wind, tyres on dirt, freehub, impacts, chain slap, crowd.
import Synth from './synth.js?worker';
let gotCrowd;const crowdBeds=new Promise(ok=>gotCrowd=ok),beds=new Promise(ok=>{const w=new Synth();w.onmessage=e=>{if(e.data.pink)ok(e.data);else{gotCrowd(e.data);w.terminate()}}}); // starts while the page loads
export class Audio{
  constructor(){this.on=false;this.vol=.9}
  start(){if(this.on){this.c.resume();return}const c=this.c=new AudioContext();this.on=true;const m=this.m=c.createGain();m.gain.value=this.vol;const cp=c.createDynamicsCompressor();cp.threshold.value=-16;cp.ratio.value=5;cp.attack.value=.004;cp.release.value=.18;const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=7600;m.connect(lp).connect(cp).connect(c.destination);
    beds.then(B=>{const mk=ch=>{const b=c.createBuffer(2,ch[0].length,48000);ch.forEach((d,i)=>b.copyToChannel(d,i));return b};const pink=mk(B.pink),brown=mk(B.brown),gravel=mk(B.gravel);
    const loop=(b,type,f,q=.7,rate=1)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=rate;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(m);s.start(0,Math.random()*3);return{s,f:fl,g}};
    this.pinkB=pink;this.brownB=brown;
    this.wind=loop(brown,'lowpass',420,.4);this.wind2=loop(pink,'bandpass',900,.6);this.roll=loop(brown,'lowpass',190,.8,1.4);this.grit=loop(gravel,'bandpass',1500,.45);this.skid=loop(pink,'bandpass',1150,.7);this.amb=loop(pink,'lowpass',500,.3);crowdBeds.then(D=>{this.cr=loop(mk(D.crowd),'lowpass',2600,.4);this.cl=loop(mk(D.clap),'bandpass',1900,.5);});this.tick=0;this.buff=0;this.ct=0;this.ready=true})}
  set(p,v,t=.06){p.setTargetAtTime(v,this.c.currentTime,t)}
  hit(type,k=1){if(!this.ready)return;const c=this.c,t=c.currentTime,m=this.m;const n=(b,f,q,a,d,ty='bandpass',at=0)=>{const s=c.createBufferSource();s.buffer=b;const fl=c.createBiquadFilter();fl.type=ty;fl.frequency.setValueAtTime(f,t+at);fl.Q.value=q;const g=c.createGain();g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(a,t+at+.004);g.gain.exponentialRampToValueAtTime(.0008,t+at+d);s.connect(fl).connect(g).connect(m);s.start(t+at,Math.random()*3);s.stop(t+at+d+.05)};const o=(f0,f1,a,d,ty='sine',at=0)=>{const s=c.createOscillator();s.type=ty;s.frequency.setValueAtTime(f0,t+at);s.frequency.exponentialRampToValueAtTime(f1,t+at+d);const g=c.createGain();g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(a,t+at+.003);g.gain.exponentialRampToValueAtTime(.0008,t+at+d);s.connect(g).connect(m);s.start(t+at);s.stop(t+at+d+.05)};
    if(type==='land'){o(118,42,.95*k,.24);n(this.brownB,260,.6,2.2*k,.20,'lowpass');n(this.pinkB,1500,.5,.55*k,.16);for(let i=0;i<4;i++)n(this.pinkB,2300+Math.random()*1900,5,.30*k*(1-i*.2),.035,'bandpass',.03+i*.042+Math.random()*.02)}
    if(type==='pop'){n(this.pinkB,700,.8,.20*k,.10);o(150,85,.15*k,.09)}
    if(type==='crash'){o(95,34,1.2,.4);for(let i=0;i<11;i++){const a=i*.075+Math.random()*.06;n(this.pinkB,500+Math.random()*2600,1.2,.9*(1-i/13),.11,'bandpass',a);if(i%2)o(420+Math.random()*900,300,.10*(1-i/12),.07,'triangle',a)}}
    if(type==='body'){o(78,30,1.15*k,.30);n(this.brownB,190,.7,2.6*k,.26,'lowpass');n(this.pinkB,900,.8,.7*k,.10);for(let i=0;i<3;i++)n(this.pinkB,2600+Math.random()*1500,7,.5*k*(1-i*.25),.022,'bandpass',.012+i*.021);n(this.brownB,520,1.5,.6*k,.18,'bandpass',.05)}
    if(type==='heart'){o(58,36,.85*k,.16);o(52,32,.6*k,.18,'sine',.21)}
    if(type==='wood'){o(170+Math.random()*50,120,.20*k,.06);n(this.brownB,340,2.5,.55*k,.07)}
    if(type==='tick'){n(this.pinkB,3900,7,.055*k,.011)}
    if(type==='beep'){o(k,k,.12,.12)}}
  // one breath inside a full-face helmet: soft-edged noise through two mouth resonances, no voice
  puff(out,k,d,at=0){const c=this.c,t=c.currentTime+at;for(const [f,q,a] of out?[[520,1.1,1],[1350,1.6,.45]]:[[950,1.3,.5],[2500,1.8,.40]]){const s=c.createBufferSource();s.buffer=this.pinkB;const fl=c.createBiquadFilter();fl.type='bandpass';fl.Q.value=q;fl.frequency.setValueAtTime(f*(out?1.15:.8),t);fl.frequency.linearRampToValueAtTime(f*(out?.75:1.2),t+d);const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a*k,t+d*(out?.18:.6));g.gain.linearRampToValueAtTime(0,t+d);s.connect(fl).connect(g).connect(this.m);s.start(t,Math.random()*2.5);s.stop(t+d+.05)}}
  breathe(dt,b,o){const f=o.fear||0,held=b.air>.35&&!b.crashed;this.exert=lerp(this.exert||0,clamp(b.ped*.5+f*.75+(o.down?1:0),0,1),Math.min(1,dt*(o.down?3:.5)));this.nb=(this.nb??1)-dt;
    if(held){this.held=true;return} // breath stops in the air
    if(this.held){this.held=false;this.puff(1,.75,.34);this.puff(0,.6,.30,.40);this.nb=.85;return} // and comes out on landing
    if(this.nb<=0){const x=this.exert,T=lerp(3.0,.95,x)*(.92+Math.random()*.16),k=.13+.50*x;this.puff(0,k*.8,T*.38);this.puff(1,k,T*.42,T*.45);this.nb=T}
    this.hb=(this.hb||0)-dt;if(f>.6&&!b.crashed&&this.hb<=0){this.hit('heart',.30*f);this.hb=.62}}
  update(dt,b,o){if(!this.ready)return;this.breathe(dt,b,o);const sp=b.v.length(),g=b.grounded&&!b.crashed?1:0,air=b.air>0;const S=this.set.bind(this);this.buff+=(Math.random()-.5)*dt*9;this.buff*=1-dt*1.6;const gust=1+this.buff*.45;
    const w=clamp((sp-1.5)/14,0,1.4)**1.55*(air?1.55:1)*(1+.45*(o.fear||0)),fe=o.fear||0;S(this.wind.g.gain,(1.15*w+.02+.16*fe)*gust);S(this.wind.f.frequency,190+430*w,.1);S(this.wind2.g.gain,(.24*w*w+.13*fe*(1+this.buff*.9))*gust);S(this.wind2.f.frequency,650+500*w,.1);
    const wood=o.wood?1:0,r=g*clamp(sp/11,0,1.2);S(this.roll.g.gain,r*(1.15+.6*clamp(b.load-1,-.5,1.5))*(1+wood*.5),.03);S(this.roll.f.frequency,(wood?150:200)+90*r,.05);S(this.grit.g.gain,g*(1-wood*.85)*(.11+.24*o.loose)*clamp(sp/9,0,1.3)*(.6+.5*b.load),.025);S(this.grit.f.frequency,1000+sp*85,.05);this.grit.s.playbackRate.setTargetAtTime(.65+sp*.045,this.c.currentTime,.1);
    S(this.skid.g.gain,g*clamp(b.slip,0,1)*clamp(sp/7,0,1)*.42,.03);S(this.skid.f.frequency,800+300*b.slip+sp*22,.05);
    if(!b.ped&&sp>1||b.ped<.1&&sp>1){this.tick+=dt*Math.min(b.wheel[1].spin,46)/6.283*54*.42;let n=0;while(this.tick>1){this.tick--;if(n++<3)this.hit('tick',(air?1.5:.85)*(.8+Math.random()*.4))}}
    if(wood&&g){this.ct+=sp*dt;if(this.ct>.19*2){this.ct=0;this.hit('wood',clamp(sp/9,.2,.8)*.6)}}
    if(this.cl){S(this.cr.g.gain,o.crowd*(.42+1.0*o.cheer),.35);S(this.cr.f.frequency,900+2100*o.crowd,.3);S(this.cl.g.gain,o.crowd*o.crowd*(.12+.7*o.cheer),.4)}S(this.amb.g.gain,.035,.5)}
}
