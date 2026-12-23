import {clamp} from '../world/course.js';
// Judged like the real thing: out of 100, on line, air & amplitude, tricks & style, control & flow.
const TN={nohander:'No-hander',can:'One-foot can',superman:'Superman'},TV={nohander:1.0,can:.85,superman:1.7};
const CNT=['','','Double ','Triple ','Quad '];
export class Score{constructor(){this.reset()}
  reset(){this.air=0;this.amp=0;this.tr=0;this.flow=1;this.clean=0;this.lands=0;this.crashes=0;this.risk=0;this.log=[];this.used={};this.time=0;this.best=null;this.lines=new Set();this.brk=0;this.maxDist=0;this.moving=0}
  tick(dt,b){this.time+=dt;if(b.v.length()>4)this.moving+=dt;if(b.brk>.5&&b.grounded)this.brk+=dt}
  land(e){if(e.air<.4)return null;this.lands++;this.clean+=e.q;this.air+=e.air;this.amp+=clamp((e.air-.5)/1.3,0,1.4)*clamp(e.dist/14,.3,1.5)*(.4+.6*e.q);this.maxDist=Math.max(this.maxDist,e.dist);
    const parts=[];let v=0;const f=Math.abs(e.flips),s=Math.abs(e.spins);if(f){const n=(CNT[f]??f+'x ')+(e.flips>0?'Backflip':'Frontflip');parts.push(n);v+=(e.flips>0?2.4:3.0)*f**1.35}
    if(s){parts.push(s*180+(s===1?' to fakie':''));v+=[0,.9,2.3,3.2,4.6][Math.min(4,s)]}
    for(const t of e.tricks){if(!parts.includes(TN[t.id])){parts.push(TN[t.id]);v+=TV[t.id]*(.6+.6*clamp(t.h/.6,0,1))}}
    if(parts.length>1)v*=1.2;const key=parts.join('+');const rep=this.used[key]||0;this.used[key]=rep+1;v*=(.35+.65*e.q)*Math.pow(.55,rep);this.tr+=v;
    const o={name:parts.join(' '),v,q:e.q,air:e.air,dist:e.dist,big:parts.length>0};this.log.push(o);if(o.big&&(!this.best||v>this.best.v))this.best=o;return o}
  line(id){if(id==='spine'||id==='hammer')this.lines.add(id)}
  final(){const n=Math.max(1,this.lands);const line=clamp(15.5+this.lines.size*3.6+(this.lines.size?0:1.5)-this.crashes*2,0,25),air=clamp(25*(1-Math.exp(-this.amp/5.2)),0,25),trick=clamp(25*(1-Math.exp(-this.tr/7.5)),0,25),pace=clamp(1-(this.time-72)/70,0,1);const flow=clamp(25*(.55*this.clean/n+.27*pace+.18*clamp(1-this.brk/16,0,1))-this.crashes*5.5,0,25);return{line,air,trick,flow,total:line+air+trick+flow}}
}
