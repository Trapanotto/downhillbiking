// restart point and jump-skip rules: node tools/respawn.mjs
import {world} from './world-node.mjs';import {Bike,respawn} from '../src/game/physics.js';const C=world.course;console.log('line fields',C.lines.map(l=>l.id+' s1='+l.s1).join(', '));
const at=(line,s)=>{const b=new Bike(world);b.reset(s,line,8);return b};let ok=true;const t=(n,c,v)=>{ok&&=c;console.log(c?'PASS':'FAIL',n,JSON.stringify(v))};
let r=respawn(C,at('main',180),54,'spine');t('landed The Blade at 54, crashed on main at 180: restart close behind',r.s>150&&r.line==='main',r);
r=respawn(C,at('spine',60),84,'main');t('landed on main, crashed on spine at 60: restart on spine with a run-up to its gap',r.line==='spine'&&r.s>10&&r.s<=60,r);
const b=at('main',350);const a=[1,2,3].map(()=>{b.fails={};return respawn(C,b,300,'main')});t('one canyon crash in each of three runs: never skipped',a.every(x=>!x.skipped),a.map(x=>x.s));
b.fails={};const q=[1,2,3].map(()=>respawn(C,b,300,'main'));t('three canyon crashes in one run: third skips',!q[1].skipped&&q[2].skipped,q.map(x=>x.s));
const d=at('main',350);respawn(C,d,300);respawn(C,d,300);d.s=420;respawn(C,d,400);t('clearing the canyon forgets earlier failures',!d.fails['Canyon gap'],d.fails);process.exit(ok?0:1)
