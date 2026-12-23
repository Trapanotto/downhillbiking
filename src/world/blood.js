import * as THREE from 'three'; import {std,G,KEEP_A} from '../render/lighting.js';
// Crash blood: droplets fly as short streaks, and where one lands it leaves a stain that follows the ground,
// wet at first, then drying dark. Stains stay on the hill for the rest of the session, oldest replaced first.
const DN=260,SN=360,P='float bh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n';
export class Blood{constructor(scene,w){this.w=w;this.i=0;this.j=0;this.t=0;this.live=0;this.d=[...Array(DN)].map(()=>({l:0}));
    const g=new THREE.PlaneGeometry(1,1,4,4);g.rotateX(-Math.PI/2);this.sb=new THREE.InstancedBufferAttribute(new Float32Array(SN*4),4);g.setAttribute('iB',this.sb);
    // position and orientation are per vertex, so a stain bends over the ground instead of floating
    const m=std({color:0xffffff,transparent:true,...KEEP_A,depthWrite:false,roughness:.3,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3},{key:'blood',uniforms:{uTime:G.uTime},vpars:'attribute vec4 iB;varying vec4 vB;varying vec2 vQ;',vbegin:'vB=iB;vQ=position.xz*2.;',
      fpars:'uniform float uTime;varying vec4 vB;varying vec2 vQ;'+P+'float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}',
      fcol:`{float an=atan(vQ.y,vQ.x),r=length(vQ);float ed=.40+.20*bn(vec2(cos(an),sin(an))*2.2+vB.x*31.)+.26*pow(bn(vec2(cos(an),sin(an))*6.5+vB.x*77.),3.);float a=1.-smoothstep(ed-.07,ed,r);
        for(int i=0;i<5;i++){float k=float(i)+vB.x*50.;vec2 c=vec2(cos(k*2.4),sin(k*2.4))*(.55+.36*bh(vec2(k,3.)));a=max(a,1.-smoothstep(.02,.03+.055*bh(vec2(k,7.)),length(vQ-c)));}
        float dry=clamp((uTime-vB.y)/14.,0.,1.);a*=smoothstep(0.,.12,uTime-vB.y);float th=smoothstep(ed,ed*.3,r);diffuseColor=vec4(mix(mix(vec3(.23,.006,.005),vec3(.11,.002,.002),th),vec3(.075,.012,.008),dry),a*mix(.93,.80,dry));if(a<.01)discard;}`,
      frough:'roughnessFactor=mix(.16,.75,clamp((uTime-vB.y)/14.,0.,1.));'});
    this.s=new THREE.InstancedMesh(g,m,SN);this.s.count=0;this.s.frustumCulled=false;this.s.receiveShadow=true;this.s.renderOrder=5;scene.add(this.s);
    const q=new THREE.IcosahedronGeometry(1,1),dm=std({color:0x700604,roughness:.12},{key:'drop'});this.m=new THREE.InstancedMesh(q,dm,DN);this.m.count=0;this.m.frustumCulled=false;this.m.castShadow=true;scene.add(this.m);
    this.o=new THREE.Object3D();this.n=new THREE.Vector3();this.up=new THREE.Vector3(0,1,0);this.v=new THREE.Vector3();this.q=new THREE.Quaternion();}
  stain(x,z,r,dir){const {o,w}=this,k=this.j++%SN;w.normal(x,z,this.n,.12);o.position.set(x,w.height(x,z),z).addScaledVector(this.n,.012);o.quaternion.setFromUnitVectors(this.up,this.n);
    const a=dir?Math.atan2(-dir.z,dir.x):Math.random()*6.28,st=dir?1+Math.min(1.1,Math.hypot(dir.x,dir.z)*.13):1;o.quaternion.multiply(this.q.setFromAxisAngle(this.up,a));o.scale.set(r*2*st,1,r*2);o.updateMatrix();this.s.setMatrixAt(k,o.matrix);this.sb.setXYZW(k,Math.random(),G.uTime.value,0,0);this.sb.needsUpdate=this.s.instanceMatrix.needsUpdate=true;this.s.count=Math.min(SN,this.j)}
  // k: how hard the hit was, 0..1
  burst(p,v,k){for(let i=0,n=Math.round(14+60*k);i<n;i++){const d=this.d[this.i=(this.i+1)%DN],a=Math.random()*6.28,s=(.6+Math.random()**2*4.4)*(.5+k);d.l=2.2;d.x=p.x+Math.cos(a)*.1;d.y=p.y-.08;d.z=p.z+Math.sin(a)*.1;d.vx=v.x*.45+Math.cos(a)*s;d.vz=v.z*.45+Math.sin(a)*s;d.vy=.6+Math.random()*3.2*(.4+k);d.r=.003+Math.random()**3*.013}this.live=1}
  update(dt){if(!this.live)return;let c=0;const {o,v}=this;for(const d of this.d){if(d.l<=0)continue;d.l-=dt;d.vy-=9.81*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;if(d.y<this.w.height(d.x,d.z)){d.l=0;if(d.r>.0045)this.stain(d.x,d.z,.025+d.r*10,{x:d.vx,z:d.vz});continue}
      v.set(d.vx,d.vy,d.vz);const s=v.length();o.position.set(d.x,d.y,d.z);o.quaternion.setFromUnitVectors(this.up,v.multiplyScalar(1/s));const c0=G.uCam.value,r=d.r*Math.min(1,Math.max(0,(Math.hypot(d.x-c0.x,d.y-c0.y,d.z-c0.z)-.55)*1.6));o.scale.set(r,r*(1+Math.min(3.5,s*.45)),r);o.updateMatrix();this.m.setMatrixAt(c++,o.matrix)}
    this.m.count=c;this.m.instanceMatrix.needsUpdate=true;this.live=c}
}
