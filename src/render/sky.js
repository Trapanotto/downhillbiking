import * as THREE from 'three'; import {sunDir,G} from './lighting.js';
export const SKY=/*glsl*/`
vec3 skyCol(vec3 d,vec3 s){float y=max(d.y,0.);float mu=dot(d,s);
  vec3 zen=vec3(.046,.138,.375),mid=vec3(.135,.305,.65),hor=vec3(.52,.68,.95);
  vec3 c=mix(mid,zen,smoothstep(.12,.85,y));c=mix(c,hor,exp(-y*8.5));c=mix(c,vec3(.68,.70,.76),exp(-y*30.)*.55);
  float g=max(mu,0.);c+=vec3(.9,.92,1.)*(pow(g,7.)*.16+pow(g,42.)*.36+pow(g,340.)*1.2);return c*.62;}
`;
export function makeSky(){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:true,uniforms:{s:{value:sunDir}},vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;gl_Position.z*=.999999;}`,
  fragmentShader:SKY+/*glsl*/`varying vec3 d;uniform vec3 s;
  void main(){vec3 v=normalize(d);vec3 c=skyCol(v,s);float mu=dot(v,s);c+=vec3(1.,.96,.88)*smoothstep(.99975,.99992,mu)*70.;
   vec3 mD=normalize(vec3(.34,.80,-.50));float r=acos(clamp(dot(v,mD),-1.,1.));if(r<.0075){vec3 t=normalize(cross(mD,vec3(0,1,0))),b=cross(t,mD);vec2 q=vec2(dot(v,t),dot(v,b))/.0068;float l=dot(q,q);if(l<1.){vec3 n=vec3(q,sqrt(1.-l));float li=smoothstep(-.1,.35,dot(n,normalize(vec3(-.65,.55,.25))));c+=vec3(.36,.38,.40)*li*smoothstep(1.,.86,l)*(.82+.18*sin(q.x*7.+q.y*4.)*sin(q.y*6.));}}
   gl_FragColor=vec4(c,1.);}`});
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),m);o.frustumCulled=false;o.renderOrder=10;return o;}
export function makeEnv(renderer){ // specular environment: same sky over sunlit red ground
  const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.SphereGeometry(10,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{s:{value:sunDir}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:SKY+'varying vec3 d;uniform vec3 s;void main(){vec3 v=normalize(d);vec3 g=vec3(.62,.34,.19)*(.55+.5*max(0.,-v.y));vec3 c=mix(g,skyCol(v,s),smoothstep(-.03,.03,v.y));c+=vec3(1.,.95,.85)*smoothstep(.985,.999,dot(v,s))*18.;gl_FragColor=vec4(c,1.);}'})));
  const p=new THREE.PMREMGenerator(renderer);const t=p.fromScene(s,0,.1,100).texture;p.dispose();return t;}
