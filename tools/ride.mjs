import {world} from './world-node.mjs';import {Bike,Bot,needSpeed} from '../src/game/physics.js';
// deck sits above terrain at the start
const run=(name,opt,line='main',s0=6,v0=2)=>{const b=new Bike(world);b.reset(s0,line,v0);const bot=new Bot(b,opt);let t=0,top=0,crash=null;const log=[];let lastS=-1;let wait=0;let L=world.course.lines.find(l=>l.id===line);let lip=null;
  while(t<130){const inp=bot.input();b.step(1/240,inp);t+=1/240;L=b.line;top=Math.max(top,b.v.length());for(const g of L.gaps)if(lastS<g.s0&&b.s>=g.s0)lip=`${g.name} v${b.v.length().toFixed(1)} need ${needSpeed(L,g,1).toFixed(1)}-${needSpeed(L,g,6).toFixed(1)}`;lastS=b.s;
    for(const e of b.ev.splice(0)){if(e.t==='land'&&e.air>.35)log.push(`${lip||'-'} | air ${e.air.toFixed(2)} dist ${e.dist.toFixed(1)} vn ${e.vn.toFixed(1)} q ${e.q.toFixed(2)} @${e.s.toFixed(0)}`),lip=null;if(e.t==='crash'){log.push(`CRASH ${e.why} s=${b.s.toFixed(0)} v=${e.v.toFixed(1)} lip:${lip} d=${b.near.d.toFixed(1)}`);crash=1}}if(crash)break;if(opt.stop&&b.s>opt.stop&&b.v.length()<.5)break;if(b.s>=L.length-2)break}
  console.log(`== ${name}: t=${t.toFixed(1)} s=${b.s.toFixed(0)}/${L.length.toFixed(0)} top=${top.toFixed(1)}`);log.forEach(l=>console.log('   '+l))};
run('bot',{stop:690});run('coast only',{coast:true,stop:690});
if(process.argv[2]!=='main')for(const l of world.course.lines.slice(1))run(l.id,{stop:690},l.id,1,8);

// SEG: each jump tested in isolation from a few approach speeds
for(const L of world.course.lines)for(const G of L.gaps){let o=[];for(const dv of [-1,0,1,2.2]){const b=new Bike(world);const v=needSpeed(L,G,2)+dv;b.reset(Math.max(1,G.s0-7),L.id,v);const bot=new Bot(b,{});let r='?';for(let i=0;i<240*5;i++){const inp=bot.input();inp.pedal=0;inp.brake=0;inp.preload=false;b.step(1/240,inp);const e=b.ev.find(e=>(e.t==='land'&&e.air>.3&&b.s>G.s0)||e.t==='crash');if(e){r=e.t==='crash'?'X:'+e.why:'q'+e.q.toFixed(2)+' '+e.air.toFixed(1)+'s';break}}o.push(v.toFixed(1)+' '+r)}console.log(L.id,G.name,o.join(' | '))}
