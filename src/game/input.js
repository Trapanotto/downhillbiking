export class Input{constructor(){this.k={};this.any=null;this.pad=false;this.on={};addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();if(!e.repeat){this.k[e.code]=true;this.pad=false;this.fire(e.code)}});addEventListener('keyup',e=>{this.k[e.code]=false});addEventListener('blur',()=>{this.k={}});this.pb=[]}
  fire(c){for(const f of (this.on[c]||[]))f();this.on.any?.forEach(f=>f(c))}
  bind(c,f){for(const x of [].concat(c))(this.on[x]??=[]).push(f)}
  // every frame, in every state, so a pad can start, pause and retry
  poll(){const g=[...(navigator.getGamepads?.()||[])].find(x=>x&&x.connected);if(!g){this.pb=[];return}g.buttons.forEach((q,n)=>{const was=this.pb[n];this.pb[n]=q.pressed;if(q.pressed&&!was)this.fire('Pad'+n)})}
  read(air){if(air&&!this.wasAir)this.latch={...this.k};this.wasAir=air;if(this.latch)for(const q in this.latch)if(!this.k[q])delete this.latch[q];const L=air?this.latch||{}:{};const k=air?Object.fromEntries(Object.entries(this.k).filter(([q,v])=>v&&!(L[q]&&/^(Key[WS]|Arrow)/.test(q)))):this.k,a=(...c)=>c.some(x=>k[x])?1:0;const i={pedal:a('KeyW'),brake:0,steer:a('KeyD')-a('KeyA'),pitch:0,spin:0,whip:0,preload:!!k.Space,trick:null};
    const up=a('ArrowUp'),dn=a('ArrowDown'),lf=a('ArrowLeft'),rt=a('ArrowRight');
    if(air){i.pitch=dn-up;i.spin=rt-lf;i.steer=a('KeyD')-a('KeyA');i.whip=i.steer;i.pedal=0}else{i.brake=a('KeyS','ArrowDown');i.pedal=a('KeyW','ArrowUp');i.steer=Math.max(-1,Math.min(1,i.steer+rt-lf));i.pitch=0}
    i.trick=k.KeyJ||k.Digit1?'nohander':k.KeyK||k.Digit2?'can':k.KeyL||k.Digit3?'superman':null;
    const g=[...(navigator.getGamepads?.()||[])].find(x=>x&&x.connected);if(g){const b=n=>g.buttons[n]?.value||0,x=n=>Math.abs(g.axes[n]||0)>.14?g.axes[n]:0;const act=g.buttons.some(q=>q.pressed)||g.axes.slice(0,4).some(q=>Math.abs(q)>.3);if(act)this.pad=true;if(this.pad){const c=v=>Math.sign(v)*Math.abs(v)**1.35;if(x(0))i.steer=c(x(0));if(air){if(x(1)||x(3))i.pitch=c(Math.abs(x(3))>Math.abs(x(1))?x(3):x(1));if(x(2))i.spin=c(x(2));i.whip=i.steer}else{i.pedal=Math.max(i.pedal,b(7));i.brake=Math.max(i.brake,b(6))}if(b(0))i.preload=true;if(b(2))i.trick='nohander';if(b(3))i.trick='can';if(b(1))i.trick='superman'}
    }
    this.touch?.read(i,air);return i}
}
