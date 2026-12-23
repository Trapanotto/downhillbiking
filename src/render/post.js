import * as THREE from 'three'; import {sunDir} from './lighting.js';
const VS='out vec2 uv;in vec3 position;void main(){uv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const H='precision highp float;precision highp sampler2D;in vec2 uv;out vec4 o;\n';
const pass=(fs,u)=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VS,fragmentShader:H+fs,uniforms:u,depthTest:false,depthWrite:false});
// lens: output pixels follow a fisheye-ish curve, the scene is rendered rectilinear and wide enough to cover it
export const LENS={hfov:112,k:.62}; // k: 0 rectilinear .. 1 equidistant
export function lensSetup(aspect){ const a=LENS.hfov*Math.PI/360,diag=Math.sqrt(1+1/aspect/aspect); // half angle at horizontal edge
  // radius r (1 at horizontal edge) -> tan(theta): blend of both projections
  const f=r=>{const eq=Math.tan(Math.min(r*a,1.45)),re=r*Math.tan(a);return eq*LENS.k+re*(1-LENS.k)};
  const corner=f(diag),ex=f(1),ey=f(1/aspect); // rectilinear extents needed: corners dominate
  const tx=Math.max(ex,corner/diag),ty=Math.max(ey,corner/diag/aspect);return{a,tx,ty,vfov:2*Math.atan(ty)*180/Math.PI,aspect:tx/ty};}
export class Post{
  constructor(r,w,h,q){this.r=r;this.scene=new THREE.Scene();this.cam=new THREE.Camera();this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.scene.add(this.quad);this.prev=new THREE.Matrix4();this.q=q;
    const T=()=>({value:null});
    this.ao=pass(`uniform sampler2D d;uniform mat4 ip;uniform vec4 pj;uniform vec2 px;uniform float fr;
      vec3 vp(vec2 u){float z=textureLod(d,u,0.).r;vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
      void main(){vec3 P=vp(uv);if(-P.z>180.){o=vec4(1.);return;}vec3 r1=vp(uv+vec2(px.x,0.))-P,l=P-vp(uv-vec2(px.x,0.)),u=vp(uv+vec2(0.,px.y))-P,b=P-vp(uv-vec2(0.,px.y));
      vec3 N=normalize(cross(abs(r1.z)<abs(l.z)?r1:l,abs(u.z)<abs(b.z)?u:b));float R=mix(.16,1.5,smoothstep(.8,6.,-P.z));float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float occ=0.;float sr=min(R*pj.y*.5/-P.z,.16);for(int i=0;i<14;i++){float a=(float(i)+n)*2.39996,q=sqrt((float(i)+.5)/14.);vec2 of=vec2(cos(a),sin(a))*q*sr*vec2(pj.x/pj.y,1.);vec3 v=vp(uv+of)-P;float L=dot(v,v);float f=max(0.,1.-L/(R*R));occ+=f*max(0.,dot(v,N)/sqrt(L+1e-5)-.12);}
      o=vec4(clamp(1.-occ/14.*2.3,0.,1.),-P.z,0.,1.);}`,{d:T(),ip:{value:new THREE.Matrix4()},pj:{value:new THREE.Vector4()},px:{value:new THREE.Vector2()},fr:{value:0}});
    this.blur=pass(`uniform sampler2D t;uniform vec2 dir;void main(){vec2 c=texture(t,uv).rg;float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture(t,uv+dir*float(i)).rg;float k=exp(-float(i*i)*.18)*max(0.,1.-abs(q.y-c.y)/(c.y*.04+.02));s+=q.x*k;w+=k;}o=vec4(s/w,c.y,0.,1.);}`,{t:T(),dir:{value:new THREE.Vector2()}});
    this.mb=pass(`uniform sampler2D t,d,ao;uniform mat4 re;uniform float amt,near;uniform vec2 px;
      float lin(float z){z=z*2.-1.;return 2.*near*9e3/(9e3+near-z*(9e3-near));}
      void main(){float z=texture(d,uv).r;float lz=lin(z);vec4 q=re*vec4(vec3(uv,z)*2.-1.,1.);vec2 v=(uv-(q.xy/q.w*.5+.5))*amt*smoothstep(1.35,2.3,lz);float L=length(v/px);v*=min(1.,46./max(L,1e-3));
      float A=texture(ao,uv).r;vec3 c=texture(t,uv).rgb;if(L>1.2){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec3 s=vec3(0.);float w=0.;for(int i=0;i<9;i++){vec2 u=uv+v*((float(i)+n)/8.-.5);float dz=lin(textureLod(d,u,0.).r);float k=smoothstep(1.2,1.8,dz)+.0001;s+=min(textureLod(t,u,0.).rgb,vec3(24.))*k;w+=k;}c=s/w;}
      float l=dot(c,vec3(.3,.6,.1));c*=mix(A,1.,smoothstep(.25,1.6,l)*.55);o=vec4(c,1.);}`,{t:T(),d:T(),ao:T(),re:{value:new THREE.Matrix4()},amt:{value:.3},near:{value:.05},px:{value:new THREE.Vector2()}});
    this.down=pass(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 u){vec3 c=texture(t,u).rgb;if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.7,6.,l);c=min(c,vec3(30.));}return c;}void main(){o=vec4((g(uv)*4.+g(uv+px)+g(uv-px)+g(uv+vec2(px.x,-px.y))+g(uv-vec2(px.x,-px.y)))/8.,1.);}`,{t:T(),px:{value:new THREE.Vector2()},first:{value:0}});
    this.up=pass(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 s=texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+vec2(px.x,-px.y)).rgb+texture(t,uv-vec2(px.x,-px.y)).rgb;s+=2.*(texture(t,uv+vec2(px.x*1.6,0.)).rgb+texture(t,uv-vec2(px.x*1.6,0.)).rgb+texture(t,uv+vec2(0.,px.y*1.6)).rgb+texture(t,uv-vec2(0.,px.y*1.6)).rgb);o=vec4(s/12.*.72+texture(b,uv).rgb,1.);}`,{t:T(),b:T(),px:{value:new THREE.Vector2()}});
    this.fin=pass(`uniform sampler2D t,bl,dp;uniform vec2 px,ext;uniform float ha,k,asp,time,expo,fade,sunV,hurt;uniform vec2 sun;uniform vec2 opx;
      vec2 warp(vec2 u){vec2 p=(u*2.-1.)*vec2(1.,1./asp);float r=length(p)+1e-5;float th=min(r*ha,1.45);float R=tan(th)*k+r*tan(ha)*(1.-k);return p/r*R/ext*.5+.5;}
      vec3 cr(vec2 u){vec2 s=1./px,p=u*s-.5,f=fract(p),b=(floor(p)+.5)*px;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);vec2 w12=w1+w2,o12=w2/w12;vec2 a=b-px,c=b+2.*px,m=b+o12*px;
        vec3 r=(textureLod(t,vec2(m.x,a.y),0.).rgb*w0.y+textureLod(t,vec2(m.x,c.y),0.).rgb*w3.y+textureLod(t,m,0.).rgb*w12.y)*w12.x+textureLod(t,vec2(a.x,m.y),0.).rgb*w0.x*w12.y+textureLod(t,vec2(c.x,m.y),0.).rgb*w3.x*w12.y;float W=(w0.y+w3.y+w12.y)*w12.x+(w0.x+w3.x)*w12.y;return max(r/W,0.);}
      vec3 tone(vec3 c){ // punchy action-cam curve: hard-ish toe, soft shoulder, saturated mids
        c*=expo;float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.05),0.);vec3 x=c*.86;vec3 y=(x*(2.51*x+.02))/(x*(2.43*x+.60)+.15);return clamp(y,0.,1.);}
      void main(){vec2 c=uv-.5;float r2=dot(c*vec2(1.,1./asp),c*vec2(1.,1./asp));vec2 w=warp(uv);vec3 col=cr(w);
        vec2 ca=c*r2*.0034;if(r2>.05){col.r=textureLod(t,warp(uv+ca),0.).r*.75+col.r*.25;col.b=textureLod(t,warp(uv-ca),0.).b*.75+col.b*.25;}
        vec3 s=textureLod(t,warp(uv+vec2(opx.x,0.)),0.).rgb+textureLod(t,warp(uv-vec2(opx.x,0.)),0.).rgb+textureLod(t,warp(uv+vec2(0.,opx.y)),0.).rgb+textureLod(t,warp(uv-vec2(0.,opx.y)),0.).rgb;vec3 lo=min(col*1.6,s*.25);col=max(col+clamp((min(col,3.)-min(s*.25,vec3(3.)))*.24,-.12,.12),0.);
        col+=texture(bl,w).rgb*.045;
        float sv=0.;if(sunV>0.){for(int i=0;i<9;i++){float an=float(i)*2.4;vec2 q=warp(sun+vec2(cos(an),sin(an)*asp)*.0016*float(i));sv+=(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))?1.:step(.999999,textureLod(dp,q,0.).r);}sv*=sunV/9.;}
        if(sv>0.){vec2 a=vec2(asp,1.);vec2 S=sun,q=uv;float ds=length((q-S)*a);col+=sv*vec3(1.,.93,.82)*(.22*exp(-ds*3.4)+.8*exp(-ds*15.));
          vec2 ax=vec2(.5)-S;float g=0.;vec3 G=vec3(0.);vec2 p1=S+ax*1.42,p2=S+ax*1.62,p3=S+ax*2.3;float d1=length((q-p1)*a),d2=length((q-p2)*a),d3=length((q-p3)*a);G+=vec3(.45,.62,.80)*smoothstep(.019,.0165,d1)*.17;G+=vec3(.20,.42,.36)*smoothstep(.030,.026,d2)*.13;G+=vec3(.75,.30,.20)*smoothstep(.09,.03,d3)*.05;col+=G*sv;}
        vec3 y=tone(col);y=pow(y,vec3(1./2.2));y=mix(y,y*y*(3.-2.*y),.16);y*=1.-.13*smoothstep(.10,.42,r2);
        float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453);y+=(n-.5)*.016*(1.-y.g*.6);y=mix(y,vec3(dot(y,vec3(.3,.6,.1)))*vec3(1.,.93,.9),hurt*.8)*(1.-hurt*.35);o=vec4(y*fade,1.);}`,
      {t:T(),bl:T(),dp:T(),px:{value:new THREE.Vector2()},opx:{value:new THREE.Vector2()},ext:{value:new THREE.Vector2()},ha:{value:1},k:{value:LENS.k},asp:{value:1},time:{value:0},expo:{value:.96},fade:{value:1},sun:{value:new THREE.Vector2()},sunV:{value:0},hurt:{value:0}});
    this.resize(w,h,q);}
  resize(w,h,q=this.q){this.q=q;this.w=w;this.h=h;(this.rts||[]).forEach(t=>t.dispose());const L=this.lens=lensSetup(w/h);const rh=Math.round(h*q.scale*1.12),rw=Math.round(rh*L.aspect);this.rw=rw;this.rh=rh;
    const mk=(a,b,o={})=>new THREE.WebGLRenderTarget(Math.max(1,a|0),Math.max(1,b|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});
    this.main=mk(rw,rh,{depthBuffer:true,samples:q.msaa});this.main.depthTexture=new THREE.DepthTexture(rw,rh,THREE.UnsignedIntType);
    this.a1=mk(rw/2,rh/2);this.a2=mk(rw/2,rh/2);this.c1=mk(rw,rh);this.bl=[];for(let i=0,a=rw/2,b=rh/2;i<7;i++,a/=2,b/=2)this.bl.push(mk(a,b));this.bu=this.bl.map(t=>mk(t.width,t.height));this.rts=[this.main,this.a1,this.a2,this.c1,...this.bl,...this.bu];}
  cam3(c){c.fov=this.lens.vfov;c.aspect=this.lens.aspect;c.updateProjectionMatrix();}
  go(m,t){this.quad.material=m;this.r.setRenderTarget(t);this.r.render(this.scene,this.cam);}
  render(scene,cam,o){const r=this.r;r.setRenderTarget(this.main);r.clear();r.render(scene,cam);
    const vp=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(o.cut)this.prev.copy(vp);
    let u=this.ao.uniforms;u.d.value=this.main.depthTexture;u.ip.value.copy(cam.projectionMatrixInverse);u.pj.value.set(cam.projectionMatrix.elements[0],cam.projectionMatrix.elements[5],0,0);u.px.value.set(1/this.rw,1/this.rh);this.go(this.ao,this.a1);
    u=this.blur.uniforms;u.t.value=this.a1.texture;u.dir.value.set(2/this.rw,0);this.go(this.blur,this.a2);u.t.value=this.a2.texture;u.dir.value.set(0,2/this.rh);this.go(this.blur,this.a1);
    u=this.mb.uniforms;u.t.value=this.main.texture;u.d.value=this.main.depthTexture;u.ao.value=this.a1.texture;u.re.value.copy(vp).invert().premultiply(this.prev);u.amt.value=o.blur??.3;u.near.value=cam.near;u.px.value.set(1/this.rw,1/this.rh);this.go(this.mb,this.c1);this.prev.copy(vp);
    let src=this.c1;u=this.down.uniforms;for(let i=0;i<7;i++){u.t.value=src.texture;u.px.value.set(1/src.width,1/src.height);u.first.value=i?0:1;this.go(this.down,this.bl[i]);src=this.bl[i]}
    u=this.up.uniforms;for(let i=5;i>=0;i--){u.t.value=src.texture;u.b.value=this.bl[i].texture;u.px.value.set(1/src.width,1/src.height);this.go(this.up,this.bu[i]);src=this.bu[i]}
    u=this.fin.uniforms;u.t.value=this.c1.texture;u.bl.value=src.texture;u.dp.value=this.main.depthTexture;u.px.value.set(1/this.rw,1/this.rh);u.opx.value.set(1/this.w,1/this.h);u.ext.value.set(this.lens.tx,this.lens.ty);u.ha.value=this.lens.a;u.asp.value=this.w/this.h;u.time.value=o.time;u.fade.value=o.fade??1;u.hurt.value=o.hurt??0;
    const s=sunDir.clone().transformDirection(cam.matrixWorldInverse);u.sunV.value=0;if(s.z<0){const R=Math.hypot(s.x,s.y)/-s.z;let rr=0;for(let i=0;i<24;i++){const m=i/16;const f=Math.tan(Math.min(m*this.lens.a,1.45))*LENS.k+m*Math.tan(this.lens.a)*(1-LENS.k);if(f<R)rr=m}const l=Math.hypot(s.x,s.y);u.sun.value.set(s.x/l*rr*.5+.5,s.y/l*rr*(this.w/this.h)*.5+.5);const e=Math.max(Math.abs(u.sun.value.x-.5),Math.abs(u.sun.value.y-.5));u.sunV.value=(o.sunOcc??1)*THREE.MathUtils.smoothstep(.62-e,0,.12);}
    this.go(this.fin,null);}
}
