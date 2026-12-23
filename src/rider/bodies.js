import * as THREE from 'three'; import {std,depthMat} from '../render/lighting.js'; import {bytes} from '../loader.js';
export let BODIES={};
export async function loadBodies(){const b=await bytes('bodies.bin');const n=new DataView(b).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n;
  for(const k in h)BODIES[k]=h[k].map(l=>{const g=new THREE.BufferGeometry();const p=new Int16Array(b,o+l.p,l.v*3),f=new Float32Array(l.v*3);for(let i=0;i<f.length;i++)f[i]=p[i]/32767*l.s;g.setAttribute('position',new THREE.BufferAttribute(f,3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b,o+l.n,l.v*3),3,true));{const R=new Uint8Array(b,o+l.r,l.v*2),W=new Uint8Array(l.v*4);for(let i=0;i<l.v;i++){const r=R[i*2];if(r<4)W[i*4+r]=255}g.setAttribute('aW',new THREE.BufferAttribute(W,4,true))}g.setAttribute('aReg',new THREE.BufferAttribute(new Uint8Array(b,o+l.r,l.v*2),2));g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,o+l.i,l.t),1));g.computeBoundingSphere();return g});return BODIES}
// cloth: per-region colours, woven/perforated micro-surface, baked creases
export function cloth(cols,o={}){return std({roughness:o.rough??.86,metalness:0,side:THREE.DoubleSide,sheen:.35,sheenRoughness:.55,sheenColor:new THREE.Color(.55,.55,.6)},{key:'cloth'+(o.kind||0)+(o.logo?'l':''),defs:`#define KIND ${o.kind||0}\n${o.logo?'#define LOGO\n':''}`,uniforms:{uC:{value:cols.map(c=>new THREE.Color(c))},uFl:o.flutter||{value:0}},
  vpars:'attribute vec2 aReg;attribute vec4 aW;varying vec4 vW;varying vec2 vReg;varying vec3 vLp,vLn;uniform float uFl,uTime;',vbegin:'vReg=aReg;vW=aW;vLp=position;vLn=normal;transformed+=normal*uFl*.0042*sin(position.y*38.+uTime*47.+position.x*60.)*sin(position.z*41.-uTime*31.);',
  fpars:'varying vec4 vW;varying vec2 vReg;varying vec3 vLp,vLn;uniform vec3 uC[4];float rb,gB=0.;vec2 wv(vec2 p,float s){vec2 q=p*s;vec2 g=fract(q)-.5;return g;}',
  fcol:`{vec4 w=vW*vW*vW;w/=dot(w,vec4(1.));vec3 c=uC[0]*w.x+uC[1]*w.y+uC[2]*w.z+uC[3]*w.w;float r=w.y>.5?1.:0.;vec3 a=abs(vLn);vec2 p=a.y>a.x&&a.y>a.z?vLp.xz:(a.x>a.z?vLp.zy:vLp.xy);
   #if KIND==0
    vec2 q=p*330.;q.x+=.5*mod(floor(q.y),2.);vec2 g=fract(q)-.5;float aa=fwidth(q.y)+1e-4;float dd=smoothstep(.30+aa*.5,.22-aa*.5,length(g))*clamp(1.4-aa*1.6,0.,1.);if(r<.5||r>1.5){c*=1.-.40*dd;gB=-dd*.0007;}
   #elif KIND==2
    vec2 q=p*1150.;float aa=fwidth(q.x)+fwidth(q.y);{float th=sin(q.x*3.14)*sin(q.y*3.14)*clamp(1.-aa*.8,0.,1.);c*=1.+.20*th;gB=th*.00022;}vec3 P=vLp;if(P.y>.024&&P.z<.082&&r<.5){float fx=abs(fract((P.x+.0415)/.0207)-.5);float k1=smoothstep(.40,.34,fx)*smoothstep(.0035,.002,abs(P.z-.004)-.0055);float k2=smoothstep(.36,.30,fx)*smoothstep(.0025,.0012,abs(P.z-.022)-.0035);vec2 g=vec2(P.x-.002,P.z-.052);float ch=smoothstep(.0022,.0012,abs(g.y+abs(g.x)*.75-.004))*step(abs(g.x),.019)+smoothstep(.0022,.0012,abs(g.y+abs(g.x)*.75-.011))*step(abs(g.x),.013);c=mix(c,vec3(.075,.07,.09),clamp(k1+k2+ch,0.,1.)*.92);}
    float du=fract(sin(dot(floor(p*260.),vec2(12.9,78.2)))*43758.5);c=mix(c,vec3(.40,.24,.14),smoothstep(.02,-.05,P.z)*.28+.05*du);
   #else
    vec2 q=p*900.;float aa=fwidth(q.x)+fwidth(q.y);float t=sin(q.x*3.14)*sin(q.y*3.14)*clamp(1.-aa*.8,0.,1.);c*=1.+.16*t;gB=t*.00028;
   #endif
   #ifdef LOGO
    {float a=atan(vLp.x,vLp.z)*.045;for(int i=0;i<3;i++){vec2 g=vec2(a+(float(i)-1.)*.094,vLp.y-.205);float d1=abs(g.y-abs(g.x)*.8),d2=abs(g.y-.013-abs(g.x)*.8);c=mix(c,vec3(.62,.60,.64),(smoothstep(.0032,.0022,d1)*step(abs(g.x),.019)+smoothstep(.0032,.0022,d2)*step(abs(g.x),.012))*.9);}}
   #endif
    c*=mix(.82,1.,vReg.y/255.);diffuseColor.rgb=c;}`,fnorm:'normal=bumpN(normal,gB);',edit:(v,f)=>[v,'#define LOCAL_AO mix(.5,1.,vReg.y/255.)\n'+f]})}
export const cdepth=()=>depthMat({key:'plain'});
