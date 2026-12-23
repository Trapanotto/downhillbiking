// Doing nothing, or only holding W, must NOT get you down the hill
import {world} from './world-node.mjs';import {Bike} from '../src/game/physics.js';
const run=(as,inp)=>{const b=new Bike(world);b.assist=as;b.reset(5.4);b.v.set(0,0,-1.2);let i=0,l=[];for(;i<240*130&&!b.crashed&&b.s<690;i++){b.step(1/240,inp);for(const e of b.ev.splice(0)){if(e.t==='land'&&e.air>.6)l.push(e.q);if(e.t==='crash')l.push('CRASH '+e.why)}}return `s=${b.s.toFixed(0)} t=${(i/240).toFixed(1)} landings ${l.map(q=>q.toFixed?q.toFixed(2):q).join(' ')}`};
for(const as of [1.6,1,.35])console.log('assist',as,'| hands off:',run(as,{}),'\n   | hold W only:',run(as,{pedal:1}));
