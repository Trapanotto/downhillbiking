// Thumb controls: the left half of the screen is a stick that appears under the thumb, the right side holds the buttons.
// The rider pedals by himself unless the brake is held, so two thumbs are enough.
const TR=['nohander','can','superman'];
export class Touch{constructor(input){this.x=this.y=0;this.brake=this.pop=false;this.trick=null;this.n=0;const u=this.u=document.createElement('div');u.id='touch';
    u.innerHTML='<div class="stick"><i></i></div><button class="tb pz" aria-label="Pause">II</button><button class="tb tr">Trick</button><button class="tb br">Brake</button><button class="tb pp">Pop</button><div class="turn">Turn your phone sideways to ride</div>';document.body.append(u);document.body.classList.add('touch');
    const st=u.querySelector('.stick'),kn=st.firstChild;let id=null,ox=0,oy=0;const R=54;
    const move=e=>{let dx=e.clientX-ox,dy=e.clientY-oy;const l=Math.hypot(dx,dy);if(l>R){dx*=R/l;dy*=R/l}this.x=dx/R;this.y=dy/R;kn.style.transform=`translate(${dx}px,${dy}px)`};
    const end=e=>{if(e.pointerId!==id)return;id=null;this.x=this.y=0;st.classList.remove('on')};
    u.addEventListener('pointerdown',e=>{if(e.target.closest('button')||e.clientX>innerWidth*.5||id!==null)return;id=e.pointerId;ox=e.clientX;oy=e.clientY;st.style.left=ox+'px';st.style.top=oy+'px';st.classList.add('on');move(e)});
    addEventListener('pointermove',e=>{if(e.pointerId===id)move(e)});addEventListener('pointerup',end);addEventListener('pointercancel',end);
    const hold=(c,f)=>{const b=u.querySelector(c);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);b.classList.add('dn');f(true)});for(const k of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(k,()=>{if(b.classList.contains('dn')){b.classList.remove('dn');f(false)}})};
    hold('.br',v=>this.brake=v);hold('.pp',v=>this.pop=v);hold('.tr',v=>this.trick=v?TR[this.n++%3]:null);u.querySelector('.pz').addEventListener('click',()=>input.fire('Escape'));
    addEventListener('contextmenu',e=>e.preventDefault());addEventListener('blur',()=>{this.x=this.y=0;this.brake=this.pop=false;this.trick=null})}
  state(s){this.u.dataset.s=s}
  // in the air the stick spins and flips; whatever was held at take-off only steers until the thumb re-centres
  read(i,air){const c=v=>Math.sign(v)*Math.max(0,(Math.abs(v)-.12)/.88)**1.25;if(air&&!this.was)this.latch=true;this.was=air;if(Math.hypot(this.x,this.y)<.3)this.latch=false;const x=c(this.x),y=c(this.y);
    if(x)i.steer=x;if(air){if(!this.latch){if(Math.abs(this.y)>.45)i.pitch=y;if(Math.abs(this.x)>.7)i.spin=x}i.whip=i.steer}else{if(this.brake)i.brake=1;else{i.pedal=Math.max(i.pedal,1);i.auto=true}}
    if(this.pop)i.preload=true;if(this.trick)i.trick=this.trick}
}
