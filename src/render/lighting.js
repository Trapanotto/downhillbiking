import * as THREE from 'three';
import {SUN,REGION,MID} from '../world/course.js'; import {MOBILE} from '../tier.js';
// One sun, three nested shadow cascades (each is a DirectionalLight whose shadow map we read ourselves),
// falling back to baked terrain visibility in the distance. Every lit material goes through this path.
export const sunDir=new THREE.Vector3(...SUN).normalize();
export const G={ // uniforms shared by every material
  uTime:{value:0},uNearA:{value:null},uMidA:{value:null},uNearN:{value:null},uMidN:{value:null},uFarA:{value:null},uFarN:{value:null},
  uRegion:{value:new THREE.Vector4(REGION.x0,REGION.z0,REGION.w,REGION.h)},uMid:{value:new THREE.Vector3(MID.x0,MID.z0,MID.size)},
  uSunDir:{value:sunDir},uCam:{value:new THREE.Vector3()},uSunCol:{value:new THREE.Color(1,.92,.80).multiplyScalar(5.5)},
  uSkyT:{value:null},uDisc:{value:1},uSoft:{value:1},uNoise:{value:0},
  uPj:{value:new THREE.Matrix4()},uPVr:{value:new THREE.Matrix4()}, // projection without jitter; last frame's view, relative to this frame's camera
};
const MS=MOBILE?1024:4096,CAS=MOBILE?[{r:9,size:MS,bias:-.0004,nb:.014,rad:1.3,fwd:5},{r:42,size:MS,bias:-.0006,nb:.06,rad:2.2,fwd:28}]:[{r:11,size:MS,bias:-.0004,nb:.012,rad:1.3,fwd:6.5},{r:46,size:MS,bias:-.0005,nb:.045,rad:2.2,fwd:30},{r:150,size:MS,bias:-.0006,nb:.15,rad:2.2,fwd:100}];
export const lights=[];
// which shadow layer is being drawn, and how far from the camera something can still throw a shadow into it
export const cascade=c=>c.right<20?0:c.right<80?1:2,SHADOW_REACH=[75,140,380];
// One render target only: Windows drivers translate every material a second time for multiple targets, which cost ten seconds
// of loading. Opaque surfaces put two numbers into alpha instead: how much of their light is indirect (whole part, 0..31)
// and how much sun they see (fraction). Screen velocity is rebuilt from depth; moving parts draw theirs in a small extra pass.
export const PACK='float packA(float i,float s){return floor(clamp(i,0.,1.)*31.+fract(52.9829189*fract(dot(gl_FragCoord.xy+uNoise*5.588238,vec2(.06711056,.00583715)))))+clamp(s,0.,1.)*.98;}\n';
export function makeSun(scene){
  for(const c of CAS){const l=new THREE.DirectionalLight(0xffffff,1);l.castShadow=true;l.shadow.mapSize.set(c.size,c.size);const s=l.shadow.camera;s.left=s.bottom=-c.r;s.right=s.top=c.r;s.near=1;s.far=700;l.shadow.bias=c.bias;l.shadow.normalBias=c.nb;l.shadow.radius=c.rad;l.shadow.autoUpdate=false;l.c=c;l.layers.enable(3);scene.add(l,l.target);lights.push(l);}
}
const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),sunDir).normalize(),up=new THREE.Vector3().crossVectors(sunDir,right),tmp=new THREE.Vector3(),last=[];
export function updateSun(focus,fwd,frame,force){ // texel-snapped so shadows never crawl
  lights.forEach((l,i)=>{const c=l.c;tmp.copy(focus).addScaledVector(fwd,c.fwd);const t=2*c.r/c.size*(i===2?8:1);const a=Math.round(tmp.dot(right)/t)*t,b=Math.round(tmp.dot(up)/t)*t,d=Math.round(tmp.dot(sunDir)/4)*4;
    const upd=force||(MOBILE?i<1||frame%4===1:i<1||(i===1?frame%2===0:frame%4===1)); if(!upd)return;
    l.target.position.set(0,0,0).addScaledVector(right,a).addScaledVector(up,b).addScaledVector(sunDir,d);l.position.copy(l.target.position).addScaledVector(sunDir,320);l.target.updateMatrixWorld();l.updateMatrixWorld();l.shadow.needsUpdate=true;});
}
// see-through things leave the packed alpha underneath alone
export const KEEP_A={blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
const C=THREE.ShaderChunk;
C.shadowmap_pars_fragment+=/*glsl*/`
uniform sampler2D uNearA,uMidA,uNearN;uniform vec4 uRegion;uniform vec3 uMid;uniform vec3 uSunDir,uSunCol,uCam;uniform sampler2D uSkyT;uniform float uSoft,uNoise;
${PACK}
vec3 skyAt(vec3 v){return textureLod(uSkyT,vec2(atan(v.z,v.x)*.15915494+.5,sqrt(max(0.,asin(clamp(v.y,0.,1.))*.63661977))),0.).rgb;}
float lum3(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 bumpN(vec3 n,float h){vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),a=cross(sy,n),b=cross(n,sx);float d=dot(sx,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b));}
#ifndef HAS_WPOS
varying vec3 vWPos;
#endif
vec2 bakedLight(vec3 p){ // x sun visibility, y ambient occlusion
  vec2 u=(p.xz-uRegion.xy)/uRegion.zw;vec2 e=min(u,1.-u)*uRegion.zw;float w=smoothstep(0.,20.,min(e.x,e.y));
  vec2 m=texture2D(uMidA,(p.xz-uMid.xy)/uMid.z).rg;if(w>0.)m=mix(m,texture2D(uNearA,u+.25/uRegion.zw).rg,w);return vec2(clamp(m.x*2.-1.,0.,1.),m.y);}
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
// contact-hardening sun shadow: a few comparisons at increasing distances estimate how far away the caster is,
// then the filter opens to the width a half-degree sun really gives. Noise is resolved by the temporal pass.
float ignT(float o){return interleavedGradientNoise(gl_FragCoord.xy+uNoise*5.588238+o);}
#define SN 8
float edge3(vec3 c,float w){vec3 d=min(c,1.-c);return smoothstep(0.,w,min(d.x,d.y));}
// one filter kernel for every cascade: where two overlap, noise picks one per pixel, which costs half and compiles fast
#define TAP(u,z) (k==0?textureLod(directionalShadowMap[0],vec3(u,z),0.):k==1?textureLod(directionalShadowMap[1],vec3(u,z),0.):textureLod(directionalShadowMap[2],vec3(u,z),0.))
#ifdef MOBILE
float sunVis(vec3 wp){float far=bakedLight(wp).x;vec3 c0=vDirectionalShadowCoord[0].xyz,c1=vDirectionalShadowCoord[1].xyz;float n=ignT(7.3);int k=edge3(c0,.08)>n?0:edge3(c1,.08)>n?1:2;if(k>1)return far;
  vec3 c=k==0?c0:c1;c.z+=k==0?directionalLightShadows[0].shadowBias:directionalLightShadows[1].shadowBias;float ph=ignT(0.)*PI2,r=1.25/directionalLightShadows[0].shadowMapSize.x;vec2 d=vec2(cos(ph),sin(ph))*r;
  float s=k==0?textureLod(directionalShadowMap[0],vec3(c.xy+d,c.z),0.)+textureLod(directionalShadowMap[0],vec3(c.xy-d,c.z),0.):textureLod(directionalShadowMap[1],vec3(c.xy+d,c.z),0.)+textureLod(directionalShadowMap[1],vec3(c.xy-d,c.z),0.);
  if(k==0){vec2 e=vec2(-d.y,d.x);s=.5*(s+textureLod(directionalShadowMap[0],vec3(c.xy+e,c.z),0.)+textureLod(directionalShadowMap[0],vec3(c.xy-e,c.z),0.));}
  return min(s*.5,smoothstep(.0,.5,far));}
#else
float sunVis(vec3 wp){
  float far=bakedLight(wp).x,n=ignT(7.3),ph=ignT(0.)*PI2;vec3 c0=vDirectionalShadowCoord[0].xyz,c1=vDirectionalShadowCoord[1].xyz,c2=vDirectionalShadowCoord[2].xyz;
  int k=edge3(c0,.08)>n?0:edge3(c1,.08)>n?1:edge3(c2,.06)>n?2:3;float vis=far;
  if(k<3){vec3 c=k==0?c0:k==1?c1:c2;float size=k==0?22.:k==1?92.:300.;
    float bias=k==0?directionalLightShadows[0].shadowBias:k==1?directionalLightShadows[1].shadowBias:directionalLightShadows[2].shadowBias,texel=1./directionalLightShadows[0].shadowMapSize.x;
    c.z+=bias;float r=texel*1.4;
    if(uSoft>.5&&k<2){float S=min(.22,size*.004)/size+texel;vec4 s=vec4(0.);
      for(int i=0;i<3;i++){vec2 u=c.xy+vogelDiskSample(i,3,ph)*S;s+=1.-vec4(TAP(u,c.z-S*size*.5/699.),TAP(u,c.z-.7/699.),TAP(u,c.z-4./699.),TAP(u,c.z-24./699.));}
      float w=min(dot(s,vec4(.15,1.5,5.,25.))/max(s.x,.01)*.0042,size*.012);r=max(w/size,texel*1.1);c.z-=w*.7/699.;}
    float o=0.;for(int i=0;i<SN;i++)o+=TAP(c.xy+vogelDiskSample(i,SN,ph)*r,c.z);vis=o/float(SN);
    }
  return vis;}
#endif
#else
float sunVis(vec3 wp){return bakedLight(wp).x;}
#endif
float gSun=1.,gAO=1.;
`;
const chunk=C.lights_fragment_begin,ia=chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),ib=chunk.indexOf('#pragma unroll_loop_end',ia),ic=chunk.indexOf('#endif',ib)+6;
C.lights_fragment_begin=chunk.slice(0,ia)+/*glsl*/`
#if defined( RE_Direct )
  gSun=sunVis(vWPos);
  #ifdef SUN_MOD
    gSun*=SUN_MOD;
  #endif
  directLight.color=uSunCol*gSun;directLight.direction=normalize((viewMatrix*vec4(uSunDir,0.)).xyz);directLight.visible=true;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #ifdef TRANSLUCENT
  { float bk=max(0.,-dot(geometryNormal,directLight.direction));reflectedLight.directDiffuse+=directLight.color*bk*material.diffuseColor*TRANSLUCENT*vec3(1.,1.05,.55)*.318; }
  #endif
#endif
`+chunk.slice(ic);
// indirect light comes from the HDR probes; baked terrain occlusion decides how much of it arrives
C.aomap_fragment=/*glsl*/`
{ float gB0=bakedLight(vWPos).y;gAO=gB0;
  #ifdef LOCAL_AO
    gAO*=LOCAL_AO;
  #endif
  #ifdef USE_AOMAP
    gAO*=mix(1.,texture2D(aoMap,vAoMapUv).r,aoMapIntensity);
  #endif
  vec3 al=material.diffuseColor,ma=2.0404*al-.3324,mb=-4.7951*al+.6417,mc=2.7552*al+.6903;vec3 vis=max(vec3(gAO),((gAO*ma+mb)*gAO+mc)*gAO); // darker pixels in a crevice still trade light with their own colour
  // what blocks the sky is mostly sunlit rock: hand part of the lost light back, warm
  reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*vis+al*vec3(.150,.094,.062)*(1.-gB0)*(.45+.55*gB0)*(gAO/max(gB0,.05));
  float nv=saturate(dot(geometryNormal,geometryViewDir));
  // the captured ground is sunlit and far away; right below an object it is in that object's own shade
  float up=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix).y;reflectedLight.indirectSpecular*=mix(.22,1.,smoothstep(-.45,.12,up))*saturate(pow(nv+gAO,exp2(-16.*material.roughness-1.))-1.+gAO);
}`;
C.fog_pars_vertex='';C.fog_vertex='';C.fog_pars_fragment='';
// aerial perspective: per-wavelength extinction over a thin air column plus a low dust layer, filled with the sky's own light
C.fog_fragment=/*glsl*/`{vec3 rv=vWPos-uCam;float d=length(rv);vec3 vd=rv/max(d,.01);float dy=rv.y/320.,h0=exp(-clamp((uCam.y+20.)/320.,-1.,6.));float col=d*h0*(abs(dy)>.001?(1.-exp(-clamp(dy,-8.,8.)))/dy:1.);
  vec3 T=exp(-(vec3(7.,15.,33.)*1e-6*d+vec3(2.6e-5,2.4e-5,2.2e-5)*col+7e-6*d));vec3 hz=vec3(vd.x,max(.012,vd.y*.5+.012),vd.z);
  float ind=lum3(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular),tot=lum3(gl_FragColor.rgb);
  gl_FragColor.rgb=gl_FragColor.rgb*T+skyAt(normalize(hz))*(1.-T)*.92;

  #ifdef OPAQUE
  gl_FragColor.a=packA(ind/max(tot,1e-4)*T.g*T.g,gSun);
  #endif
}`;
C.worldpos_vertex=C.worldpos_vertex.replace(/#if.*/,'#if 1')+`
vWPos=worldPosition.xyz;
`;
C.shadowmap_pars_vertex+='\n#ifndef HAS_WPOS\nvarying vec3 vWPos;\n#endif\n';
// materials: std(params,{vert,frag,...}) adds shared uniforms and optional code hooks
export function std(p,o={}){const m=p.clearcoat||p.sheen?new THREE.MeshPhysicalMaterial(p):new THREE.MeshStandardMaterial(p);m.fog=false;hook(m,o);return m;}
let uid=0;
export function hook(m,o={}){const id='k'+(o.key||uid++);m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,o.uniforms||{});
    let v=s.vertexShader,f=s.fragmentShader;if(MOBILE){v='#define MOBILE\n'+v;f='#define MOBILE\n'+f}if(o.defs){v=o.defs+v;f=o.defs+f}
    f=f.replace('#include <fog_fragment>','').replace('#include <opaque_fragment>','#include <opaque_fragment>\n#include <fog_fragment>');
    if(o.vpars)v=v.replace('#include <common>','#include <common>\n'+o.vpars);if(o.vbegin)v=v.replace('#include <begin_vertex>','#include <begin_vertex>\n'+o.vbegin);if(o.vnorm)v=v.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+o.vnorm);
    if(o.fpars)f=f.replace('#include <common>','#include <common>\n'+o.fpars);if(o.fcol)f=f.replace('#include <map_fragment>','#include <map_fragment>\n'+o.fcol);if(o.fnorm)f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+o.fnorm);if(o.frough)f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+o.frough);
    if(o.edit)[v,f]=o.edit(v,f);s.vertexShader=v;s.fragmentShader=f;m.userData.shader=s;};m.customProgramCacheKey=()=>id;return m;}
export function depthMat(o={},p={}){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,...p});if(o.vbegin||o.vpars){m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,o.uniforms||{});let v=s.vertexShader;if(MOBILE)v='#define MOBILE\n'+v;if(o.defs)v=o.defs+v;v=v.replace('#include <common>','#include <common>\n#define IN_DEPTH\n'+(o.vpars||''));if(o.vbegin)v=v.replace('#include <begin_vertex>','#include <begin_vertex>\n'+o.vbegin);s.vertexShader=v};m.customProgramCacheKey=()=>'d'+(o.key||id2++)}return m;}
let id2=0;

// moving parts: each carries its previous transform and draws its own screen velocity
export const movers=[];
export function trackMotion(root){root.traverse(o=>{if(!o.isMesh||!o.material.onBeforeCompile||o.material.colorWrite===false)return;const pm={value:new THREE.Matrix4()};
  const m=new THREE.ShaderMaterial({side:o.material.side,blending:THREE.NoBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,depthWrite:false,uniforms:{uPj:G.uPj,uPMV:pm},vertexShader:'uniform mat4 uPj,uPMV;varying vec4 c,p;void main(){vec4 v=modelViewMatrix*vec4(position,1.);c=uPj*v;p=uPj*(uPMV*vec4(position,1.));gl_Position=projectionMatrix*v;}',fragmentShader:'varying vec4 c,p;void main(){gl_FragColor=vec4((c.xy/c.w-p.xy/p.w)*.5,1.,1.);}'});
  o.layers.enable(3);movers.push({o,pm,m,w:new THREE.Matrix4()})})}
// temporal anti-aliasing resolves finer texture detail than one frame can show: sample slightly sharper mips
for(const k of ['map_fragment','normal_fragment_maps','roughnessmap_fragment'])C[k]=C[k].replace(/texture2D\( (map|normalMap|roughnessMap), (\w+) \)/g,MOBILE?'texture2D( $1, $2 )':'texture2D( $1, $2, -.7 )');
