import * as THREE from 'three'; import {sunDir,G,AUX_V,AUX_F} from './lighting.js';
// Clear desert sky from first principles: Rayleigh, ozone and thin dust, integrated once into an HDR lookup.
// It uses the same sun energy as the direct light, so sky, shade, haze and reflections all agree.
export function bakeSky(renderer){
  const rt=new THREE.WebGLRenderTarget(1024,256,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping});
  const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,uniforms:{s:{value:sunDir},E:G.uSunCol},vertexShader:'in vec3 position;out vec2 uv;void main(){uv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`precision highp float;in vec2 uv;out vec4 o;uniform vec3 s,E;const float R=6371e3,A=80e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6),bO=vec3(.65e-6,1.88e-6,.085e-6);const float bM=9e-6;
    float top(vec3 p,vec3 d){float b=dot(p,d);return -b+sqrt(max(0.,b*b-dot(p,p)+(R+A)*(R+A)));}
    vec3 dens(vec3 p){float h=max(0.,length(p)-R);return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3));}
    vec3 tau(vec3 q){return bR*q.x+bM*1.1*q.y+bO*q.z;}
    vec3 path(vec3 p,vec3 d){float L=top(p,d),dt=L/24.;vec3 q=vec3(0.);for(int i=0;i<24;i++)q+=dens(p+d*dt*(float(i)+.5))*dt;return q;}
    void main(){float a=(uv.x-.5)*6.2831853,e=uv.y*uv.y*1.5707963;vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)),P=vec3(0.,R+1200.,0.);
      vec3 E0=E/exp(-tau(path(P,s)));float L=top(P,d),mu=dot(d,s);float pR=.0596831*(1.+mu*mu),g=.76,pM=.0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);vec3 c=vec3(0.),acc=vec3(0.);float t0=0.;
      for(int i=0;i<64;i++){float t1=L*pow((float(i)+1.)/64.,2.),dt=t1-t0;vec3 p=P+d*(t0+t1)*.5,q=dens(p)*dt;vec3 T=exp(-tau(acc+q*.5)-tau(path(p,s)));acc+=q;
        c+=T*(bR*q.x*pR+bM*q.y*pM)+exp(-tau(acc)*.6)*(bR*q.x+bM*q.y)*.0795775*vec3(1.,.92,.85); // second term: light scattered more than once
        t0=t1;}
      o=vec4(c*E0,1.);}`});
  const sc=new THREE.Scene(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);q.frustumCulled=false;sc.add(q);renderer.setRenderTarget(rt);renderer.render(sc,new THREE.Camera());renderer.setRenderTarget(null);G.uSkyT.value=rt.texture;}
export function makeSky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:true,uniforms:G,vertexShader:`varying vec3 d;varying vec4 vCc,vPc;uniform mat4 uPj,uPVr;void main(){d=position;vec4 e=mat4(mat3(viewMatrix))*vec4(position*100.,1.);vCc=uPj*vec4(e.xyz,0.);vPc=uPj*(uPVr*vec4(position*100.,0.));gl_Position=(projectionMatrix*e).xyww;gl_Position.z*=.999999;}`,
  fragmentShader:AUX_F+/*glsl*/`varying vec3 d;uniform vec3 uSunDir;uniform float uDisc;uniform sampler2D uSkyT;
  vec3 sky(vec3 v){return textureLod(uSkyT,vec2(atan(v.z,v.x)*.15915494+.5,sqrt(max(0.,asin(clamp(v.y,0.,1.))*.63661977))),0.).rgb;}
  void main(){vec3 v=normalize(d);vec3 c=sky(v);float mu=dot(v,uSunDir);c+=vec3(1.,.96,.88)*(smoothstep(.99975,.99992,mu)*70.+pow(max(mu,0.),340.)*.5)*uDisc;
   vec3 mD=normalize(vec3(.34,.80,-.50));float r=acos(clamp(dot(v,mD),-1.,1.));if(r<.0075){vec3 t=normalize(cross(mD,vec3(0,1,0))),b=cross(t,mD);vec2 q=vec2(dot(v,t),dot(v,b))/.0068;float l=dot(q,q);if(l<1.){vec3 n=vec3(q,sqrt(1.-l));float li=smoothstep(-.1,.35,dot(n,normalize(vec3(-.65,.55,.25))));c+=vec3(.30,.31,.32)*li*smoothstep(1.,.86,l)*(.82+.18*sin(q.x*7.+q.y*4.)*sin(q.y*6.));}}
   gl_FragColor=vec4(c,1.);gAux=vec4(auxVel(),0.,1.);}`});void AUX_V;
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),m);o.frustumCulled=false;o.renderOrder=10;return o;}
