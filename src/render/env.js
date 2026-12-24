import * as THREE from 'three'; import {MOBILE} from '../tier.js'; import {G,updateSun} from './lighting.js';
// HDR image based lighting made from the game world itself: the physical sky plus the sunlit canyon are captured
// into HDR cube maps along the course, prefiltered for every roughness, and cross-faded as the rider moves.
export class EnvProbes{
  constructor(renderer,scene){this.r=renderer;this.scene=scene;this.list=[];this.key='';
    this.mat=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,uniforms:{a:{value:null},b:{value:null},k:{value:0},f:{value:0},l:{value:0},n:{value:1}},vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`precision highp float;uniform highp samplerCube a,b;uniform float k,l,n;uniform int f;out vec4 o;void main(){vec2 p=gl_FragCoord.xy/n*2.-1.;float s=p.x,t=p.y;
        vec3 d=f==0?vec3(1.,-t,-s):f==1?vec3(-1.,-t,s):f==2?vec3(s,1.,t):f==3?vec3(s,-1.,-t):f==4?vec3(s,-t,1.):vec3(-s,-t,-1.);o=mix(textureLod(a,d,l),textureLod(b,d,l),k);}`});
    this.quad=new THREE.Scene();const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.mat);m.frustumCulled=false;this.quad.add(m);this.cam=new THREE.Camera();
    // the blended cube exists from the start, so every material compiles once, in its final form
    this.src=new THREE.WebGLCubeRenderTarget(MOBILE?128:256,{type:THREE.HalfFloatType,generateMipmaps:false,minFilter:THREE.LinearFilter});this.todo=[];this.gen=new THREE.PMREMGenerator(renderer);for(let f=0;f<6;f++){renderer.setRenderTarget(this.src,f);renderer.clear()}renderer.setRenderTarget(null);
    const q=this.gen.fromCubemap(this.src.texture);this.rt=new THREE.WebGLCubeRenderTarget(q.width,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearMipmapLinearFilter,colorSpace:THREE.LinearSRGBColorSpace});for(const m of q.texture.mipmaps)this.rt.texture.mipmaps.push({...m});this.rt.texture.isPMREMTexture=true;this.rt.texture.name='env';scene.environment=this.rt.texture;}
  // pts: [{s,p}] ordered along the course. keep: objects that belong in the capture
  capture(pts,keep,terrain){const {r,scene}=this,hidden=[];for(const o of scene.children)if(o.isLight||o.type==='Object3D'||keep.includes(o))continue;else if(o.visible){o.visible=false;hidden.push(o)}
    const rt=this.src,gen=this.gen,cc=new THREE.CubeCamera(.5,40000,rt),all=new THREE.OrthographicCamera(-6e4,6e4,6e4,-6e4,-6e4,6e4);
    const cam0=G.uCam.value.clone(),noDisc=G.uDisc.value;G.uDisc.value=0; // the sun is an analytic light; leaving its disc in would count it twice
    const auto=r.autoClear;r.autoClear=true;
    for(const {s,p} of pts){all.position.copy(p);all.updateMatrixWorld();all.matrixWorldInverse.copy(all.matrixWorld).invert();terrain.update(all);G.uCam.value.copy(p);updateSun(p,new THREE.Vector3(),0,true);cc.position.copy(p);cc.updateMatrixWorld();cc.update(r,scene);this.list.push({s,t:gen.fromCubemap(rt.texture)})}
    r.autoClear=auto;G.uDisc.value=noDisc;G.uCam.value.copy(cam0);gen.dispose();rt.dispose();for(const o of hidden)o.visible=true;
    this.at(pts[0].s,true);}
  at(s,force){if(this.todo.length&&!force){this.step(this.todo.shift());return}const L=this.list;let i=0;while(i<L.length-2&&s>L[i+1].s)i++;const k=Math.round(THREE.MathUtils.smoothstep(s,L[i].s,L[i+1].s)*(MOBILE?24:64))/(MOBILE?24:64),key=i+':'+k;if(key===this.key&&!force)return;this.key=key;
    const u=this.mat.uniforms;u.a.value=L[i].t.texture;u.b.value=L[i+1].t.texture;u.k.value=k;const n=[...this.rt.texture.mipmaps.keys()];if(force){this.todo.length=0;n.forEach(l=>this.step(l))}else this.todo=n}
  step(l){const u=this.mat.uniforms,m=this.rt.texture.mipmaps[l],o=this.r.getRenderTarget();for(let f=0;f<6;f++){u.f.value=f;u.l.value=l;u.n.value=m.width;this.r.setRenderTarget(this.rt,f,l);this.r.render(this.quad,this.cam)}this.r.setRenderTarget(o);}
}
