import * as THREE from 'three';
import {SUN,REGION,MID} from '../world/course.js';
// One sun, three nested shadow cascades (each is a DirectionalLight whose shadow map we read ourselves),
// falling back to baked terrain visibility in the distance. Every lit material goes through this path.
export const sunDir=new THREE.Vector3(...SUN).normalize();
export const G={ // uniforms shared by every material
  uTime:{value:0},uNearA:{value:null},uMidA:{value:null},uNearN:{value:null},uMidN:{value:null},uFarA:{value:null},uFarN:{value:null},
  uRegion:{value:new THREE.Vector4(REGION.x0,REGION.z0,REGION.w,REGION.h)},uMid:{value:new THREE.Vector3(MID.x0,MID.z0,MID.size)},
  uSunDir:{value:sunDir},uCam:{value:new THREE.Vector3()},uSunCol:{value:new THREE.Color(1,.92,.80).multiplyScalar(5.5)},
  uSkyA:{value:new THREE.Color(.30,.50,.95).multiplyScalar(.6)},uBounce:{value:new THREE.Color(.62,.34,.2).multiplyScalar(.42)},
  uHaze:{value:new THREE.Color(.53,.60,.75)},
};
const CAS=[{r:11,size:4096,bias:-.0004,nb:.012,rad:1.3,fwd:6.5},{r:46,size:4096,bias:-.0005,nb:.045,rad:2.2,fwd:30},{r:150,size:4096,bias:-.0006,nb:.15,rad:2.2,fwd:100}];
export const lights=[];
export function makeSun(scene){
  for(const c of CAS){const l=new THREE.DirectionalLight(0xffffff,1);l.castShadow=true;l.shadow.mapSize.set(c.size,c.size);const s=l.shadow.camera;s.left=s.bottom=-c.r;s.right=s.top=c.r;s.near=1;s.far=700;l.shadow.bias=c.bias;l.shadow.normalBias=c.nb;l.shadow.radius=c.rad;l.shadow.autoUpdate=false;l.c=c;scene.add(l,l.target);lights.push(l);}
}
const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),sunDir).normalize(),up=new THREE.Vector3().crossVectors(sunDir,right),tmp=new THREE.Vector3(),last=[];
export function updateSun(focus,fwd,frame,force){ // texel-snapped so shadows never crawl
  lights.forEach((l,i)=>{const c=l.c;tmp.copy(focus).addScaledVector(fwd,c.fwd);const t=2*c.r/c.size*(i===2?8:1);const a=Math.round(tmp.dot(right)/t)*t,b=Math.round(tmp.dot(up)/t)*t,d=Math.round(tmp.dot(sunDir)/4)*4;
    const upd=force||i<2||frame%4===0; if(!upd)return;
    l.target.position.set(0,0,0).addScaledVector(right,a).addScaledVector(up,b).addScaledVector(sunDir,d);l.position.copy(l.target.position).addScaledVector(sunDir,320);l.target.updateMatrixWorld();l.updateMatrixWorld();l.shadow.needsUpdate=true;});
}
const C=THREE.ShaderChunk;
C.shadowmap_pars_fragment+=/*glsl*/`
uniform sampler2D uNearA,uMidA,uNearN;uniform vec4 uRegion;uniform vec3 uMid;uniform vec3 uSunDir,uSkyA,uBounce,uSunCol,uHaze,uCam;
#ifndef HAS_WPOS
varying vec3 vWPos;
#endif
vec2 bakedLight(vec3 p){ // x sun visibility, y ambient occlusion
  vec2 u=(p.xz-uRegion.xy)/uRegion.zw;vec2 e=min(u,1.-u)*uRegion.zw;float w=smoothstep(0.,20.,min(e.x,e.y));
  vec2 m=texture2D(uMidA,(p.xz-uMid.xy)/uMid.z).rg;if(w>0.)m=mix(m,texture2D(uNearA,u+.25/uRegion.zw).rg,w);return vec2(clamp(m.x*2.-1.,0.,1.),m.y);}
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 2
float edge3(vec3 c,float w){vec3 d=min(c,1.-c);return smoothstep(0.,w,min(d.x,d.y));}
float sunVis(vec3 wp){
  float far=bakedLight(wp).x;
  vec3 c2=vDirectionalShadowCoord[2].xyz,c1=vDirectionalShadowCoord[1].xyz,c0=vDirectionalShadowCoord[0].xyz;float s=far,e2=edge3(c2,.06),e1=edge3(c1,.08),e0=edge3(c0,.08);
  #define SH(i,c) getShadow(directionalShadowMap[i],directionalLightShadows[i].shadowMapSize,1.,directionalLightShadows[i].shadowBias,directionalLightShadows[i].shadowRadius,vec4(c,1.))
  if(e2>0.&&e1<1.){float q=SH(2,c2);s=mix(s,q,e2);}
  if(e1>0.&&e0<1.)s=mix(s,SH(1,c1),e1);
  if(e0>0.)s=mix(s,SH(0,c0),e0);
  return s;}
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
// ambient: sky dome + warm light bounced from sunlit dirt
C.lights_fragment_end+=/*glsl*/`
{ vec3 wn=(vec4(geometryNormal,0.)*viewMatrix).xyz;gAO=bakedLight(vWPos).y;
  #ifdef LOCAL_AO
    gAO*=LOCAL_AO;
  #endif
  float upF=wn.y*.5+.5;vec3 amb=uSkyA*mix(.22,1.,upF)*gAO+uBounce*mix(1.,.28,upF)*mix(.35,1.,gAO*gAO);
  reflectedLight.indirectDiffuse+=amb*vec3(1.05,1.,.86)*material.diffuseColor*.24;
}`;
C.aomap_fragment=/*glsl*/`reflectedLight.indirectSpecular*=gAO*gAO*.9;`;
C.fog_pars_vertex='';C.fog_vertex='';C.fog_pars_fragment='';
C.fog_fragment=/*glsl*/`{float d=distance(vWPos,uCam);vec3 vd=(vWPos-uCam)/max(d,.01);float f=1.-exp(-d*.000030-d*d*1.5e-9);float mu=max(0.,dot(vd,uSunDir));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze*(1.+.9*pow(mu,6.)),f*.93);}`;
C.worldpos_vertex=C.worldpos_vertex.replace(/#if.*/,'#if 1')+'\nvWPos=worldPosition.xyz;\n';
C.shadowmap_pars_vertex+='\n#ifndef HAS_WPOS\nvarying vec3 vWPos;\n#endif\n';
// materials: std(params,{vert,frag,...}) adds shared uniforms and optional code hooks
export function std(p,o={}){const m=new THREE.MeshStandardMaterial(p);m.fog=false;hook(m,o);return m;}
let uid=0;
export function hook(m,o={}){const id='k'+(o.key||uid++);m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,o.uniforms||{});
    let v=s.vertexShader,f=s.fragmentShader;if(o.defs){v=o.defs+v;f=o.defs+f}
    f=f.replace('#include <fog_fragment>','').replace('#include <opaque_fragment>','#include <opaque_fragment>\n#include <fog_fragment>');
    if(o.vpars)v=v.replace('#include <common>','#include <common>\n'+o.vpars);if(o.vbegin)v=v.replace('#include <begin_vertex>','#include <begin_vertex>\n'+o.vbegin);if(o.vnorm)v=v.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+o.vnorm);
    if(o.fpars)f=f.replace('#include <common>','#include <common>\n'+o.fpars);if(o.fcol)f=f.replace('#include <map_fragment>','#include <map_fragment>\n'+o.fcol);if(o.fnorm)f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+o.fnorm);if(o.frough)f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+o.frough);
    if(o.edit)[v,f]=o.edit(v,f);s.vertexShader=v;s.fragmentShader=f;m.userData.shader=s;};m.customProgramCacheKey=()=>id;return m;}
export function depthMat(o={},p={}){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,...p});if(o.vbegin||o.vpars){m.onBeforeCompile=s=>{Object.assign(s.uniforms,G,o.uniforms||{});let v=s.vertexShader;if(o.defs)v=o.defs+v;v=v.replace('#include <common>','#include <common>\n#define IN_DEPTH\n'+(o.vpars||''));if(o.vbegin)v=v.replace('#include <begin_vertex>','#include <begin_vertex>\n'+o.vbegin);s.vertexShader=v};m.customProgramCacheKey=()=>'d'+(o.key||id2++)}return m;}
let id2=0;
