import * as THREE from 'three'; import {sunDir,G,movers} from './lighting.js'; import {MOBILE} from '../tier.js';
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
const IGN='float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n';
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
export class Post{
  constructor(r,w,h,q){this.r=r;this.scene=new THREE.Scene();this.cam=new THREE.Camera();this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.scene.add(this.quad);this.prev=new THREE.Matrix4();this.q=q;
    const T=()=>({value:null});
    // half resolution: ground-truth style ambient occlusion (x) and short sun-ward rays for contact shadows (z)
    this.ao=pass(IGN+`uniform sampler2D d;uniform mat4 ip;uniform vec4 pj;uniform vec2 px;uniform float fr;uniform vec3 sun;uniform mat4 P4;
      vec3 vp(vec2 u){float z=textureLod(d,u,0.).r;vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
      void main(){vec3 P=vp(uv);float D=-P.z;if(D>240.){o=vec4(1.,D,1.,1.);return;}vec3 r1=vp(uv+vec2(px.x,0.))-P,l=P-vp(uv-vec2(px.x,0.)),u=vp(uv+vec2(0.,px.y))-P,b=P-vp(uv-vec2(0.,px.y));
      vec3 N=normalize(cross(abs(r1.z)<abs(l.z)?r1:l,abs(u.z)<abs(b.z)?u:b)),V=normalize(-P);float n=ign(gl_FragCoord.xy+fr*5.588238),n2=fract(n+.618034*fr+.37);
      float R=mix(.18,1.6,smoothstep(.8,6.,D)),sr=min(R*pj.y*.5/D,.18),occ=0.;
      for(int s=0;s<2;s++){float ph=(float(s)+n)*1.5707963;vec2 dr=vec2(cos(ph),sin(ph));vec3 dv=vec3(dr,0.),ax=normalize(cross(dv,V)),od=dv-dot(dv,V)*V,pn=N-ax*dot(N,ax);float pl=length(pn)+1e-5,g=sign(dot(od,pn))*acos(clamp(dot(pn,V)/pl,-1.,1.));
        vec2 h=vec2(-1.);for(int k=0;k<4;k++){float q=(float(k)+n2)/4.;q=q*q*sr+px.y*1.2;vec2 of=dr*q*vec2(pj.x/pj.y,1.);vec3 a=vp(uv+of)-P,c=vp(uv-of)-P;float la=length(a),lc=length(c);h.x=max(h.x,mix(-1.,dot(a,V)/la,clamp(2.-2.*la/R,0.,1.)));h.y=max(h.y,mix(-1.,dot(c,V)/lc,clamp(2.-2.*lc/R,0.,1.)));}
        float h1=g+min(acos(clamp(h.x,-1.,1.))-g,1.5707963),h2=g+max(-acos(clamp(h.y,-1.,1.))-g,-1.5707963);occ+=pl*.25*(-cos(2.*h1-g)+cos(g)+2.*h1*sin(g)-cos(2.*h2-g)+cos(g)+2.*h2*sin(g));}
      float A=mix(clamp(occ*.5,0.,1.),1.,smoothstep(150.,240.,D));
      float cs=1.,nl=dot(N,sun);if(nl>.02&&D<60.){float len=mix(.07,.9,smoothstep(.6,14.,D)),th=len*.45+.02;vec3 q=P+N*(.004+D*.0022);for(int i=0;i<10;i++){float k=(float(i)+n2)/10.;vec3 s=q+sun*len*k*k;vec4 c=P4*vec4(s,1.);vec2 w=c.xy/c.w*.5+.5;if(any(lessThan(w,vec2(0.)))||any(greaterThan(w,vec2(1.))))break;float e=-s.z+vp(w).z;if(e>.003+D*.0012&&e<th){cs=smoothstep(.5,1.,k)*.8;break;}}cs=mix(cs,1.,smoothstep(40.,60.,D));}
      o=vec4(A,D,cs,1.);}`,{d:T(),ip:{value:new THREE.Matrix4()},P4:{value:new THREE.Matrix4()},pj:{value:new THREE.Vector4()},px:{value:new THREE.Vector2()},fr:{value:0},sun:{value:new THREE.Vector3()}});
    this.blur=pass(`uniform sampler2D t;uniform vec2 dir;void main(){vec3 c=texture(t,uv).rgb;vec2 s=c.xz;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec3 q=texture(t,uv+dir*float(i)).rgb;float k=exp(-float(i*i)*.18)*max(0.,1.-abs(q.y-c.y)/(c.y*.04+.02));s+=q.xz*vec2(k,k*(abs(i)<3?1.:.4));w+=k;}o=vec4(s.x/w,c.y,min(1.,s.y/w),1.);}`,{t:T(),dir:{value:new THREE.Vector2()}});
    // unpack what the surfaces left in alpha, and give still objects the velocity the camera causes
    this.aux=pass(`uniform sampler2D t,d,m;uniform mat4 C,P;void main(){ivec2 p=ivec2(gl_FragCoord.xy);float a=clamp(texelFetch(t,p,0).a,0.,31.99),i=floor(a);vec3 v=texelFetch(m,p,0).xyz;if(v.z<.5){vec4 n=vec4(vec3(uv,texelFetch(d,p,0).r)*2.-1.,1.),c=C*n,q=P*n;v.xy=(c.xy/c.w-q.xy/q.w)*.5;}o=vec4(v.xy,i/31.,min(1.,(a-i)/.98));}`,{t:T(),d:T(),m:T(),C:{value:new THREE.Matrix4()},P:{value:new THREE.Matrix4()}});
    // occlusion only touches indirect light, contact shadows only touch sunlight
    this.comp=pass(`uniform sampler2D t,x,ao;uniform float on;void main(){vec4 c=texelFetch(t,ivec2(gl_FragCoord.xy),0);float amb=clamp(texelFetch(x,ivec2(gl_FragCoord.xy),0).z,0.,1.);vec3 a=texture(ao,uv).rgb;float A=mix(1.,pow(a.x,1.25),on);o=vec4(min(c.rgb,vec3(200.))*mix(mix(1.,a.z,on),A,amb),1.);}`,{t:T(),x:T(),ao:T(),on:{value:1}});
    // temporal anti-aliasing: jittered frames accumulate along per-object velocity; stale colour is clipped to what is on screen now
    this.taa=pass(`uniform sampler2D t,x,d,hs;uniform vec2 px,jt;uniform float cut;
      vec3 to(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
      vec3 fr(vec3 c){c=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);c=max(c,0.);return c/max(1e-4,1.-max(c.r,max(c.g,c.b)));}
      vec3 H(vec2 u){vec2 s=1./px,p=u*s-.5,f=fract(p),b=(floor(p)+.5)*px;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);vec2 w12=w1+w2,m=b+w2/w12*px,a=b-px,c=b+2.*px;
        vec3 r=(textureLod(hs,vec2(m.x,a.y),0.).rgb*w0.y+textureLod(hs,vec2(m.x,c.y),0.).rgb*w3.y+textureLod(hs,m,0.).rgb*w12.y)*w12.x+textureLod(hs,vec2(a.x,m.y),0.).rgb*w0.x*w12.y+textureLod(hs,vec2(c.x,m.y),0.).rgb*w3.x*w12.y;float W=(w0.y+w3.y+w12.y)*w12.x+(w0.x+w3.x)*w12.y;return max(r/W,0.);}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy),mx=textureSize(t,0)-1;vec3 m1=vec3(0.),m2=vec3(0.),cc=vec3(0.),mn=vec3(9.),mxc=vec3(-9.),F=vec3(0.);float zb=2.,W=0.,sv=0.;ivec2 q=p;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 e=clamp(p+ivec2(i,j),ivec2(0),mx);vec3 c=to(texelFetch(t,e,0).rgb);m1+=c;m2+=c*c;sv+=texelFetch(x,e,0).w;mn=min(mn,c);mxc=max(mxc,c);float z=texelFetch(d,e,0).r;if(z<zb){zb=z;q=e;}vec2 o2=vec2(i,j)-jt;float w=exp(-2.2*dot(o2,o2));F+=c*w;W+=w;}
        cc=F/W;sv/=9.;if(cut>.5){o=vec4(fr(cc),sv);return;}vec2 v=texelFetch(x,q,0).xy,u=uv-v;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))){o=vec4(fr(cc),sv);return;}
        m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.)),lo=max(mn,m1-sg*1.25),hi=min(mxc,m1+sg*1.25);vec3 h=to(H(u)),ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,dl=h-ce,k=abs(dl/ex);float K=max(k.x,max(k.y,k.z));if(K>1.)h=ce+dl/K;
        float sp=length(v/px),a=mix(.07,.16,smoothstep(2.,30.,sp));a=mix(a,.22,smoothstep(1.,4.,K)*.6);float hs0=textureLod(hs,u,0.).a;a=max(a,smoothstep(.10,.45,abs(hs0-sv))*.75);o=vec4(fr(mix(h,cc,a)),mix(hs0,sv,max(a,.2))); /* a moving shadow has no velocity of its own: when sun visibility changes, let go of the past */}`,{t:T(),x:T(),d:T(),hs:T(),px:{value:new THREE.Vector2()},jt:{value:new THREE.Vector2()},cut:{value:1}});
    // velocity motion blur: fastest motion per tile, spread to neighbours, then a depth-aware gather
    this.tile=pass(`uniform sampler2D x;uniform float amt;uniform vec2 rs;void main(){ivec2 b=ivec2(gl_FragCoord.xy)*20,mx=textureSize(x,0)-1;vec2 m=vec2(0.);float l=0.;for(int j=1;j<20;j+=3)for(int i=1;i<20;i+=3){vec2 v=texelFetch(x,min(b+ivec2(i,j),mx),0).xy*amt*rs;float q=dot(v,v);if(q>l){l=q;m=v;}}float L=sqrt(l);o=vec4(m*min(1.,40./max(L,1e-3)),0.,1.);}`,{x:T(),amt:{value:.3},rs:{value:new THREE.Vector2()}});
    this.nei=pass(`uniform sampler2D t;void main(){ivec2 p=ivec2(gl_FragCoord.xy),mx=textureSize(t,0)-1;vec2 m=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 v=texelFetch(t,clamp(p+ivec2(i,j),ivec2(0),mx),0).xy;if(dot(v,v)>dot(m,m))m=v;}o=vec4(m,0.,1.);}`,{t:T()});
    this.mb=pass(IGN+`uniform sampler2D t,x,d,n;uniform vec2 px;uniform float amt,near,fr;
      float lin(vec2 u){float z=textureLod(d,u,0.).r*2.-1.;return 2.*near*4e4/(4e4+near-z*(4e4-near));}
      vec2 vel(vec2 u){vec2 v=textureLod(x,u,0.).xy*amt/px;float L=length(v);return v*min(1.,40./max(L,1e-3));}
      void main(){vec3 c=textureLod(t,uv,0.).rgb;float j=ign(gl_FragCoord.xy+fr*5.588238)-.5;vec2 vn=textureLod(n,uv+j*px*14.,0.).xy;float ln=length(vn);if(ln<1.){o=vec4(c,1.);return;}
        vec2 vc=vel(uv);float lc=max(length(vc),.5),zc=lin(uv),W=1./lc;vec3 s=c*W;for(int i=0;i<12;i++){float k=(float(i)+j+.5)/12.-.5;vec2 dr=(i&1)==1&&lc>1.?vc:vn,u=uv+dr*k*px;float r=abs(k)*length(dr),z=lin(u),lv=max(length(vel(u)),.5),sc=.02+zc*.04;
          float f=clamp(1.-(z-zc)/sc,0.,1.),b=clamp(1.-(zc-z)/sc,0.,1.);float w=f*clamp(1.-r/lv,0.,1.)+b*clamp(1.-r/lc,0.,1.)+(1.-smoothstep(.95*lv,1.05*lv,r))*(1.-smoothstep(.95*lc,1.05*lc,r))*2.;s+=min(textureLod(t,u,0.).rgb,vec3(60.))*w;W+=w;}
        o=vec4(s/W,1.);}`,{t:T(),x:T(),d:T(),n:T(),px:{value:new THREE.Vector2()},amt:{value:.3},near:{value:.05},fr:{value:0}});
    // bloom without a threshold: a small, energy-preserving share of light scatters in the lens
    this.down=pass(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(float x,float y){return min(textureLod(t,uv+vec2(x,y)*px,0.).rgb,vec3(80.));}float K(vec3 c){return first>.5?1./(1.+dot(c,vec3(.3,.6,.1))):1.;}
      void main(){vec3 a=g(-2.,-2.),b=g(0.,-2.),c=g(2.,-2.),d=g(-2.,0.),e=g(0.,0.),f=g(2.,0.),h=g(-2.,2.),i=g(0.,2.),j=g(2.,2.),k=g(-1.,-1.),l=g(1.,-1.),m=g(-1.,1.),n=g(1.,1.);vec3 q[5];q[0]=(k+l+m+n)*.25;q[1]=(a+b+d+e)*.25;q[2]=(b+c+e+f)*.25;q[3]=(d+e+h+i)*.25;q[4]=(e+f+i+j)*.25;vec3 s=vec3(0.);float W=0.;for(int z=0;z<5;z++){float w=(z==0?.5:.125)*K(q[z]);s+=q[z]*w;W+=w;}o=vec4(s/W,1.);}`,{t:T(),px:{value:new THREE.Vector2()},first:{value:0}});
    this.up=pass(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 s=texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+vec2(px.x,-px.y)).rgb+texture(t,uv-vec2(px.x,-px.y)).rgb;s+=2.*(texture(t,uv+vec2(px.x,0.)).rgb+texture(t,uv-vec2(px.x,0.)).rgb+texture(t,uv+vec2(0.,px.y)).rgb+texture(t,uv-vec2(0.,px.y)).rgb)+4.*texture(t,uv).rgb;o=vec4(mix(texture(b,uv).rgb,s/16.,.62),1.);}`,{t:T(),b:T(),px:{value:new THREE.Vector2()}});
    // the camera's own exposure: slow, limited, centre weighted
    this.exp=pass(`uniform sampler2D t,p;uniform float k;void main(){float s=0.,W=0.;for(int j=0;j<8;j++)for(int i=0;i<12;i++){vec2 u=(vec2(i,j)+.5)/vec2(12.,8.);vec2 q=u-.5;float w=exp(-dot(q,q)*5.);s+=log2(max(dot(textureLod(t,u,0.).rgb,vec3(.2126,.7152,.0722)),.003))*w;W+=w;}float e=clamp(pow(.36/exp2(s/W),.45),.80,1.45);o=vec4(mix(texelFetch(p,ivec2(0),0).r,e,k),0.,0.,1.);}`,{t:T(),p:T(),k:{value:1}});
    this.fin=pass(`uniform sampler2D t,bl,dp,ex;uniform vec2 px,ext;uniform float ha,k,asp,time,expo,fade,sunV,hurt,blood,bseed;uniform vec2 sun;uniform vec2 opx;
      vec2 warp(vec2 u){vec2 p=(u*2.-1.)*vec2(1.,1./asp);float r=length(p)+1e-5;float th=min(r*ha,1.45);float R=tan(th)*k+r*tan(ha)*(1.-k);return p/r*R/ext*.5+.5;}
      vec3 cr(vec2 u){vec2 s=1./px,p=u*s-.5,f=fract(p),b=(floor(p)+.5)*px;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);vec2 w12=w1+w2,o12=w2/w12;vec2 a=b-px,c=b+2.*px,m=b+o12*px;
        vec3 r=(textureLod(t,vec2(m.x,a.y),0.).rgb*w0.y+textureLod(t,vec2(m.x,c.y),0.).rgb*w3.y+textureLod(t,m,0.).rgb*w12.y)*w12.x+textureLod(t,vec2(a.x,m.y),0.).rgb*w0.x*w12.y+textureLod(t,vec2(c.x,m.y),0.).rgb*w3.x*w12.y;float W=(w0.y+w3.y+w12.y)*w12.x+(w0.x+w3.x)*w12.y;return max(r/W,0.);}
      // ACES filmic display transform (Hill fit of the reference curve) with a light daylight grade
      vec3 tone(vec3 c){c*=expo;const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        vec3 v=A*(c*vec3(1.02,1.,.84));v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);v=clamp(B*v,0.,1.);float l=dot(v,vec3(.2126,.7152,.0722));return clamp(l+(v-l)*1.06,0.,1.);}
      vec3 oetf(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
      float h1(float n){return fract(sin(n*91.345+bseed*7.13)*47453.5453);}
      // blood on the lens: out-of-focus drops that bend the picture, heavier ones run down the glass
      vec4 lens(vec2 u){vec2 q=u*vec2(asp,1.);float m=0.,th=0.;vec2 of=vec2(0.);for(int i=0;i<56;i++){float f=float(i)+1.,on=smoothstep(f/56.,f/56.+.04,blood);if(on<=0.)break;vec2 p=vec2(h1(f)*asp,h1(f+80.));float s=h1(f+190.),r=(.0025+.034*s*s*s*s)*(.5+.5*on);
          float run=s>.72?(.05+.34*h1(f+330.))*smoothstep(0.,.55,blood-f/56.):0.;if(run<r*3.2)run=0.;vec2 d=q-p;float y=run>0.?clamp(-d.y/run,0.,1.):0.;
          float wd=run>0.?mix(1.,.26,smoothstep(0.,.22,y))+.42*smoothstep(.86,1.,y):1.;vec2 e=d+vec2(sin(y*7.+f)*.005*y,y*run);float an=atan(e.y,e.x),rr=r*wd*(run>0.?1.:1.+.10*sin(an*2.+f)+.05*sin(an*3.+f*1.7));
          float L=length(e),a=1.-smoothstep(rr*.55,rr*1.15,L);if(a>m){m=a;of=e*a*1.1;th=1.-smoothstep(0.,rr,L);}}return vec4(of/vec2(asp,1.),m,th);}
      void main(){vec2 c=uv-.5;float r2=dot(c*vec2(1.,1./asp),c*vec2(1.,1./asp));vec4 bl0=blood>0.?lens(uv):vec4(0.);vec2 w=warp(uv-bl0.xy);vec3 col=cr(w);
        vec2 ca=c*r2*.0034;if(r2>.05){col.r=textureLod(t,warp(uv+ca),0.).r*.75+col.r*.25;col.b=textureLod(t,warp(uv-ca),0.).b*.75+col.b*.25;}
        vec3 s=textureLod(t,warp(uv+vec2(opx.x,0.)),0.).rgb+textureLod(t,warp(uv-vec2(opx.x,0.)),0.).rgb+textureLod(t,warp(uv+vec2(0.,opx.y)),0.).rgb+textureLod(t,warp(uv-vec2(0.,opx.y)),0.).rgb;col=max(col+clamp((min(col,3.)-min(s*.25,vec3(3.)))*.24,-.12,.12),0.);
        col*=textureLod(ex,vec2(.5),0.).r;col=mix(col,texture(bl,w).rgb*textureLod(ex,vec2(.5),0.).r,.042);
        col=mix(col,col*vec3(.46,.016,.010)*(1.-.55*bl0.w)+vec3(.045,.0010,.0008),bl0.z*.95);
        float sv=0.;if(sunV>0.){for(int i=0;i<9;i++){float an=float(i)*2.4;vec2 q=warp(sun+vec2(cos(an),sin(an)*asp)*.0016*float(i));sv+=(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))?1.:step(.999999,textureLod(dp,q,0.).r);}sv*=sunV/9.;}
        if(sv>0.){vec2 a=vec2(asp,1.);vec2 S=sun,q=uv;float ds=length((q-S)*a);col+=sv*vec3(1.,.93,.82)*(.22*exp(-ds*3.4)+.8*exp(-ds*15.));
          vec2 ax=vec2(.5)-S;float g=0.;vec3 G=vec3(0.);vec2 p1=S+ax*1.42,p2=S+ax*1.62,p3=S+ax*2.3;float d1=length((q-p1)*a),d2=length((q-p2)*a),d3=length((q-p3)*a);G+=vec3(.45,.62,.80)*smoothstep(.019,.0165,d1)*.17;G+=vec3(.20,.42,.36)*smoothstep(.030,.026,d2)*.13;G+=vec3(.75,.30,.20)*smoothstep(.09,.03,d3)*.05;col+=G*sv;}
        vec3 y=oetf(tone(col*(1.-.20*smoothstep(.08,.42,r2))));
        float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453);y+=(n-.5)*.016*(1.-y.g*.6);y=mix(y,vec3(dot(y,vec3(.3,.6,.1)))*vec3(1.,.93,.9),hurt*.55)*(1.-hurt*.12);y=mix(y,y*vec3(.62,.05,.04),clamp(hurt*1.5,0.,1.)*smoothstep(.10,.36,r2)*.8);o=vec4(y*fade,1.);}`,
      {t:T(),bl:T(),dp:T(),ex:T(),px:{value:new THREE.Vector2()},opx:{value:new THREE.Vector2()},ext:{value:new THREE.Vector2()},ha:{value:1},k:{value:LENS.k},asp:{value:1},time:{value:0},expo:{value:1.22},fade:{value:1},sun:{value:new THREE.Vector2()},sunV:{value:0},hurt:{value:0},blood:{value:0},bseed:{value:0}});
    if(MOBILE)this.light();
    this.near=null;this.resize(w,h,q);}
  // light path: one pass does what aux, comp and taa do, with five neighbours instead of nine; no extra velocity pass.
  // Whatever is within arm's reach moves with the bike, everything else stands still.
  light(){for(const k of ['ao','blur','aux','comp','tile','nei','mb'])this[k]=null;const H5=this.taa.fragmentShader.match(/vec3 H\(vec2 u\)[^\n]*\n[^\n]*\n/)[0].replace('return max(r/W,0.);','ha=textureLod(hs,m,0.).a;return max(r/W,0.);');
    this.taa=pass(`uniform sampler2D t,d,hs;uniform vec2 px,jt;uniform float cut,near;uniform mat4 C,P,B;float ha;
      vec3 to(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
      vec3 fr(vec3 c){c=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);c=max(c,0.);return c/max(1e-4,1.-max(c.r,max(c.g,c.b)));}
      ${H5}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy),mx=textureSize(t,0)-1;vec3 m1=vec3(0.),m2=vec3(0.),mn=vec3(9.),mxc=vec3(-9.),F=vec3(0.);float zb=2.,W=0.,sv=0.;
        for(int i=0;i<5;i++){ivec2 f=i==0?ivec2(0):i==1?ivec2(1,0):i==2?ivec2(-1,0):i==3?ivec2(0,1):ivec2(0,-1),e=clamp(p+f,ivec2(0),mx);vec4 s=texelFetch(t,e,0);vec3 c=to(min(s.rgb,vec3(200.)));sv+=min(1.,fract(clamp(s.a,0.,31.99))/.98);m1+=c;m2+=c*c;mn=min(mn,c);mxc=max(mxc,c);zb=min(zb,texelFetch(d,e,0).r);vec2 o2=vec2(f)-jt;float w=exp(-2.2*dot(o2,o2));F+=c*w;W+=w;}
        vec3 cc=F/W;sv*=.2;vec4 n=vec4(uv*2.-1.,zb*2.-1.,1.),c0=C*n,q=(near>0.&&.1/(1.-n.z)<near?B:P)*n;vec2 v=(c0.xy/c0.w-q.xy/q.w)*.5,u=uv-v;
        if(cut>.5||any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))){o=vec4(fr(cc),sv);return;}
        m1*=.2;vec3 sg=sqrt(max(m2*.2-m1*m1,0.)),lo=max(mn,m1-sg*1.3),hi=min(mxc,m1+sg*1.3);vec3 h=to(H(u)),ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,dl=h-ce,k=abs(dl/ex);float K=max(k.x,max(k.y,k.z));if(K>1.)h=ce+dl/K;
        float sp=length(v/px),a=mix(.08,.18,smoothstep(2.,30.,sp));a=max(a,smoothstep(.30,.70,abs(ha-sv))*.7);o=vec4(fr(mix(h,cc,a)),mix(ha,sv,max(a,.2)));}`,
      {...this.taa.uniforms,C:{value:new THREE.Matrix4()},P:{value:new THREE.Matrix4()},B:{value:new THREE.Matrix4()},near:{value:0}});
    const R=(a,b)=>{if(!this.fin.fragmentShader.includes(a))throw new Error('fin '+a);this.fin.fragmentShader=this.fin.fragmentShader.replace(a,b)};
    R('vec3 col=cr(w);','vec3 col=textureLod(t,w,0.).rgb;vec2 sx=dFdx(w),sy=dFdy(w);');const f=this.fin.fragmentShader,i=f.indexOf('vec2 ca=c*r2'),j=f.indexOf('col=max(col+clamp(');this.fin.fragmentShader=f.slice(0,i)+'vec3 s=textureLod(t,w+sx,0.).rgb+textureLod(t,w-sx,0.).rgb+textureLod(t,w+sy,0.).rgb+textureLod(t,w-sy,0.).rgb;'+f.slice(j)}
  resize(w,h,q=this.q){this.q=q;this.w=w;this.h=h;(this.rts||[]).forEach(t=>t.dispose());const L=this.lens=lensSetup(w/h);const rh=Math.round(h*q.scale*1.12),rw=Math.round(rh*L.aspect);this.rw=rw;this.rh=rh;
    const L0=(a,b,o)=>MOBILE?null:mk(a,b,o),mk=(a,b,o={})=>new THREE.WebGLRenderTarget(Math.max(1,a|0),Math.max(1,b|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});
    this.main=mk(rw,rh,{depthBuffer:true});this.main.depthTexture=new THREE.DepthTexture(rw,rh,THREE.UnsignedIntType);const near={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter};this.vel=L0(rw,rh,{...near,depthBuffer:true});if(this.vel)this.vel.depthTexture=this.main.depthTexture;this.x1=L0(rw,rh,near);
    this.a1=L0(rw/2,rh/2);this.a2=L0(rw/2,rh/2);this.c1=L0(rw,rh);this.c2=L0(rw,rh);this.hist=[mk(rw,rh),mk(rw,rh)];this.tl=L0(Math.ceil(rw/20),Math.ceil(rh/20));this.tn=L0(Math.ceil(rw/20),Math.ceil(rh/20));this.ev??=[mk(1,1),mk(1,1)];this.bl=[];for(let i=0,a=rw/(MOBILE?4:2),b=rh/(MOBILE?4:2);i<(MOBILE?5:7);i++,a/=2,b/=2)this.bl.push(mk(a,b));this.bu=this.bl.map(t=>mk(t.width,t.height));this.rts=[this.main,this.vel,this.x1,this.a1,this.a2,this.c1,this.c2,...this.hist,this.tl,this.tn,...this.bl,...this.bu].filter(Boolean);}
  // nudge the projection by a sub-pixel so successive frames sample different points
  jitter(cam,i){const n=i%16+1,x=halton(n,2)-.5,y=halton(n,3)-.5;cam.updateProjectionMatrix();G.uPj.value.copy(cam.projectionMatrix);cam.projectionMatrix.elements[8]+=x*2/this.rw;cam.projectionMatrix.elements[9]+=y*2/this.rh;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();return[-x,-y]}
  cam3(c){c.fov=this.lens.vfov;c.aspect=this.lens.aspect;c.updateProjectionMatrix();}
  // hand every pass to the driver at once so they compile side by side
  compile(){const m=[];for(const k in this){const p=this[k];if(!p?.isMaterial)continue;this.quad.material=p;this.r.setRenderTarget(p===this.fin?null:this.hist[0]);this.r.compile(this.scene,this.cam);m.push(p)}this.r.setRenderTarget(null)}
  go(m,t){this.quad.material=m;this.r.setRenderTarget(t);this.r.render(this.scene,this.cam);}
  render(scene,cam,o){const r=this.r,F=this.fr=((this.fr??-1)+1)%64,px=[1/this.rw,1/this.rh],q=this.q;let u;
    cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();if(o.cut||!this.pv){this.pv??=new THREE.Matrix4();this.pv.copy(cam.matrixWorldInverse)}
    const jt=this.jitter(cam,F),cp=cam.matrixWorld.elements;G.uPVr.value.copy(this.pv).multiply(this.tm??=new THREE.Matrix4());{const e=G.uPVr.value;e.copy(this.pv).multiply(this.tm.makeTranslation(cp[12],cp[13],cp[14]))}
    for(const m of movers)m.pm.value.multiplyMatrices(this.pv,o.cut?m.o.matrixWorld:m.w);G.uNoise.value=F;G.uSoft.value=q.soft?1:0;
    r.setRenderTarget(this.main);r.clear();r.render(scene,cam);const col=this.main.texture,dep=this.main.depthTexture;let lit;const [hw,hr]=this.hist;const R0=(this.tm2??=new THREE.Matrix4()).copy(cam.matrixWorld).setPosition(0,0,0);
    if(MOBILE){u=this.taa.uniforms;u.C.value.copy(G.uPj.value).multiply(cam.projectionMatrixInverse);u.P.value.copy(G.uPj.value).multiply(G.uPVr.value).multiply(R0).multiply(cam.projectionMatrixInverse);const N=this.near;u.near.value=N&&!o.loose?1.05:0;if(N){const M=N.o.matrixWorld;if(o.cut||!N.w)(N.w??=new THREE.Matrix4()).copy(M);u.B.value.copy(G.uPj.value).multiply(this.pv).multiply(N.w).multiply((N.i??=new THREE.Matrix4()).copy(M).invert()).multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse);N.w.copy(M)}
      this.pv.copy(cam.matrixWorldInverse);u.t.value=col;u.d.value=dep;u.hs.value=hr.texture;u.px.value.set(...px);u.jt.value.set(...jt);u.cut.value=o.cut?1:0;this.go(this.taa,hw);this.hist.reverse();lit=hw}else{const aux=this.x1.texture;
    r.setRenderTarget(this.vel);r.setClearColor(0,0);r.clear(true,false,false);if(movers.length){const L=cam.layers.mask,A=scene.matrixWorldAutoUpdate,S=r.shadowMap.enabled;cam.layers.set(3);scene.matrixWorldAutoUpdate=false;for(const m of movers){m.k=m.o.material;m.o.material=m.m}r.render(scene,cam);for(const m of movers)m.o.material=m.k;cam.layers.mask=L;scene.matrixWorldAutoUpdate=A;void S}
    u=this.aux.uniforms;u.t.value=col;u.d.value=dep;u.m.value=this.vel.texture;{const R=R0;u.C.value.copy(G.uPj.value).multiply(cam.projectionMatrixInverse);u.P.value.copy(G.uPj.value).multiply(G.uPVr.value).multiply(R).multiply(cam.projectionMatrixInverse)}this.go(this.aux,this.x1);
    for(const m of movers)m.w.copy(m.o.matrixWorld);this.pv.copy(cam.matrixWorldInverse);
    if(q.ao){u=this.ao.uniforms;u.d.value=dep;u.ip.value.copy(cam.projectionMatrixInverse);u.P4.value.copy(cam.projectionMatrix);u.pj.value.set(cam.projectionMatrix.elements[0],cam.projectionMatrix.elements[5],0,0);u.px.value.set(...px);u.fr.value=F;u.sun.value.copy(sunDir).transformDirection(cam.matrixWorldInverse);this.go(this.ao,this.a1);
      u=this.blur.uniforms;u.t.value=this.a1.texture;u.dir.value.set(2*px[0],0);this.go(this.blur,this.a2);u.t.value=this.a2.texture;u.dir.value.set(0,2*px[1]);this.go(this.blur,this.a1);}
    u=this.comp.uniforms;u.t.value=col;u.x.value=aux;u.ao.value=this.a1.texture;u.on.value=q.ao?1:0;this.go(this.comp,this.c1);
    u=this.taa.uniforms;u.t.value=this.c1.texture;u.x.value=aux;u.d.value=dep;u.hs.value=hr.texture;u.px.value.set(...px);u.jt.value.set(...jt);u.cut.value=o.cut?1:0;this.go(this.taa,hw);this.hist.reverse();lit=hw;
    const amt=Math.min(1,(1/250)/Math.max(o.dt||1/60,1/240)); // a fixed 1/250 s shutter, whatever the frame rate
    if(q.mb&&!o.cut){u=this.tile.uniforms;u.x.value=aux;u.amt.value=amt;u.rs.value.set(this.rw,this.rh);this.go(this.tile,this.tl);this.nei.uniforms.t.value=this.tl.texture;this.go(this.nei,this.tn);
      u=this.mb.uniforms;u.t.value=hw.texture;u.x.value=aux;u.d.value=dep;u.n.value=this.tn.texture;u.px.value.set(...px);u.amt.value=amt;u.near.value=cam.near;u.fr.value=F;this.go(this.mb,this.c2);lit=this.c2}}
    let src=lit;u=this.down.uniforms;for(let i=0;i<this.bl.length;i++){const w2=MOBILE&&!i?2:1;u.t.value=src.texture;u.px.value.set(w2/src.width,w2/src.height);u.first.value=i?0:1;this.go(this.down,this.bl[i]);src=this.bl[i]}
    u=this.up.uniforms;for(let i=this.bl.length-2;i>=0;i--){u.t.value=src.texture;u.b.value=this.bl[i].texture;u.px.value.set(1/src.width,1/src.height);this.go(this.up,this.bu[i]);src=this.bu[i]}
    const [ew,er]=this.ev;u=this.exp.uniforms;u.t.value=this.bl[MOBILE?3:4].texture;u.p.value=er.texture;u.k.value=o.cut||this.nev!==1?1:1-Math.exp(-(o.dt||1/60)*1.6);this.nev=1;this.go(this.exp,ew);this.ev.reverse();
    u=this.fin.uniforms;u.ex.value=ew.texture;u.t.value=lit.texture;u.bl.value=src.texture;u.dp.value=dep;u.px.value.set(...px);u.opx.value.set(1/this.w,1/this.h);u.ext.value.set(this.lens.tx,this.lens.ty);u.ha.value=this.lens.a;u.asp.value=this.w/this.h;u.time.value=o.time;u.fade.value=o.fade??1;u.hurt.value=o.hurt??0;u.blood.value=o.blood??0;u.bseed.value=o.bseed??0;
    const s=sunDir.clone().transformDirection(cam.matrixWorldInverse);u.sunV.value=0;if(s.z<0){const R=Math.hypot(s.x,s.y)/-s.z;let rr=0;for(let i=0;i<24;i++){const m=i/16;const f=Math.tan(Math.min(m*this.lens.a,1.45))*LENS.k+m*Math.tan(this.lens.a)*(1-LENS.k);if(f<R)rr=m}const l=Math.hypot(s.x,s.y);u.sun.value.set(s.x/l*rr*.5+.5,s.y/l*rr*(this.w/this.h)*.5+.5);const e=Math.max(Math.abs(u.sun.value.x-.5),Math.abs(u.sun.value.y-.5));u.sunV.value=(o.sunOcc??1)*THREE.MathUtils.smoothstep(.62-e,0,.12);}
    this.go(this.fin,null);}
}
