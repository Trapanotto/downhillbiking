import * as THREE from 'three';
import {REGION,MID,FAR,buildCourse} from './course.js'; import {G,std,depthMat,cascade,SHADOW_REACH} from '../render/lighting.js'; import AVG from './terrain-avg.json'; import {MOBILE,TUNE} from '../tier.js'; import {grid,light,raw,layer} from '../loader.js'; import {HQ} from './codec.js';
const NX=REGION.w/REGION.res,NZ=REGION.h/REGION.res;
const MN=MOBILE?MID.n/2:MID.n,FN=MOBILE?FAR.n/2:FAR.n,MR=MID.size/MN,FR=FAR.size/FN; // phones use half the resolution away from the trail
export let H,MH,K; // CPU copies: physics + scatter
const at=(A,nx,nz,u,v)=>{u=u<0?0:u>nx-1.001?nx-1.001:u;v=v<0?0:v>nz-1.001?nz-1.001:v;const i=u|0,j=v|0,a=u-i,b=v-j,k=j*nx+i;return (A[k]*(1-a)+A[k+1]*a)*(1-b)+(A[k+nx]*(1-a)+A[k+nx+1]*a)*b};
export function height(x,z){const u=(x-REGION.x0)*4,v=(z-REGION.z0)*4;if(u<0||v<0||u>NX-1||v>NZ-1)return at(MH,MN,MN,(x-MID.x0)/MR-.5,(z-MID.z0)/MR-.5);return at(H,NX,NZ,u,v)}
export function normal(x,z,o,e=.3){const a=height(x-e,z)-height(x+e,z),b=height(x,z-e)-height(x,z+e);return o.set(a,2*e,b).normalize()}
export function mask(x,z,c){const i=Math.round((x-REGION.x0)*2),j=Math.round((z-REGION.z0)*2);if(i<0||j<0||i>=NX/2||j>=NZ/2)return c===3?90:0;return K[(j*NX/2+i)*4+c]}
export let AO;export function aoAt(x,z){const i=Math.round((x-REGION.x0)*2),j=Math.round((z-REGION.z0)*2);if(i<0||j<0||i>=NX/2||j>=NZ/2)return 1;return AO[(j*NX/2+i)*2+1]/255}
const tex=(d,w,h,f,t,o={})=>{const x=new THREE.DataTexture(d,w,h,f,t);x.minFilter=o.mip?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;x.magFilter=THREE.LinearFilter;x.generateMipmaps=!!o.mip;x.wrapS=x.wrapT=THREE.ClampToEdgeWrapping;x.needsUpdate=true;return x};
function normalMap(renderer,h,nx,nz,res,sk=1){nx/=sk;nz/=sk;res*=sk; // rg = normal.xz, b = curvature
  const rt=new THREE.WebGLRenderTarget(nx,nz,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});rt.texture.anisotropy=MOBILE?1:8;
  const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{h:{value:h},r:{value:res},sk:{value:sk}},vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`precision highp float;precision highp sampler2D;uniform sampler2D h;uniform float r;uniform int sk;out vec4 o;float g(ivec2 p,int x,int y){return texelFetch(h,clamp((p+ivec2(x,y))*sk,ivec2(0),textureSize(h,0)-1),0).r;}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);float dx=(g(p,-1,-1)+2.*g(p,-1,0)+g(p,-1,1)-g(p,1,-1)-2.*g(p,1,0)-g(p,1,1))/8.,dz=(g(p,-1,-1)+2.*g(p,0,-1)+g(p,1,-1)-g(p,-1,1)-2.*g(p,0,1)-g(p,1,1))/8.;vec3 n=normalize(vec3(dx,r,dz));
    float c=g(p,0,0)-.125*(g(p,-3,0)+g(p,3,0)+g(p,0,-3)+g(p,0,3)+g(p,-2,-2)+g(p,2,2)+g(p,-2,2)+g(p,2,-2));o=vec4(n.x,n.z,c/r,1.);}`,depthTest:false});
  const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),m));renderer.setRenderTarget(rt);renderer.render(s,new THREE.Camera());renderer.setRenderTarget(null);return rt.texture;}
const TEX=/*glsl*/`
precision highp sampler2DArray;
uniform vec4 uRegion;uniform vec3 uMid;uniform sampler2D uNearN,uNearA;
uniform sampler2D uNearH,uMidH,uFarH,uMidN,uFarN,uMaskK;uniform sampler2DArray uCol,uNor;uniform vec3 uFar;uniform vec3 uAvg[8];
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
#ifdef MOBILE
// the same smooth noise, but from a small table: one lookup instead of four hashes
uniform sampler2D uNz;float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(uNz,(i+f+.5)*.00390625,0.).r*2.-1.;}
#else
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y)*2.-1.;}
#endif
#ifdef MOBILE
float fb(vec2 p){return vn(p)*.62+vn(p*2.13+7.1)*.34;}
#else
float fb(vec2 p){return vn(p)*.55+vn(p*2.13+7.1)*.28+vn(p*4.31-3.7)*.17;}
#endif
// some phones cannot filter float textures, so blend the four heights by hand
#ifdef HAND_FILTER
float hT(sampler2D s,vec2 u){ivec2 n=textureSize(s,0),m=n-1;vec2 p=u*vec2(n)-.5,f=fract(p);ivec2 i=ivec2(floor(p));return mix(mix(texelFetch(s,clamp(i,ivec2(0),m),0).r,texelFetch(s,clamp(i+ivec2(1,0),ivec2(0),m),0).r,f.x),mix(texelFetch(s,clamp(i+ivec2(0,1),ivec2(0),m),0).r,texelFetch(s,clamp(i+1,ivec2(0),m),0).r,f.x),f.y);}
#else
float hT(sampler2D s,vec2 u){return textureLod(s,u,0.).r;}
#endif
vec2 nuv(vec2 p){return (p-uRegion.xy)/uRegion.zw;}
float nearW(vec2 p,float b){vec2 u=nuv(p);vec2 e=min(u,1.-u)*uRegion.zw;return smoothstep(1.,b,min(e.x,e.y));}
float midW(vec2 p){vec2 u=(p-uMid.xy)/uMid.z;vec2 e=min(u,1.-u)*uMid.z;return smoothstep(20.,320.,min(e.x,e.y));}
`;
const VPARS=TEX+/*glsl*/`
attribute vec4 iPatch; // x, z, size, morphEnd
attribute vec4 iLip;uniform vec4 uLips[48];uniform float uLipW[48]; // take-off / landing edges: vertices snap onto them so the lip stays a clean line at every LOD
float snapLip(inout vec2 p,float c){float hit=0.;for(int k=0;k<4;k++){int i=int(iLip[k]);if(i<0)break;vec4 L=uLips[i];vec2 r=p-L.xy;float a=dot(r,L.zw),b=abs(dot(r,vec2(-L.w,L.z)));if(b<uLipW[i]&&abs(a)<.5*c*(abs(L.z)+abs(L.w))){p-=L.zw*a;hit=1.;}}return hit;}
uniform vec3 uCamT;varying float vDist;varying vec3 vBase;
float terrH(vec2 p){float w=nearW(p,20.);if(w>=1.)return hT(uNearH,nuv(p)+.125/uRegion.zw);
  float m=midW(p);float h=0.;if(m<1.)h=hT(uFarH,(p-uFar.xy)/uFar.z);if(m>0.)h=mix(h,hT(uMidH,(p-uMid.xy)/uMid.z),m);if(w>0.)h=mix(h,hT(uNearH,nuv(p)+.125/uRegion.zw),w);return h;}
vec3 terrPos(){vec2 g=position.xz;float s=iPatch.z;vec2 p=iPatch.xy+g*s;float d=distance(vec3(p.x,terrH(p),p.y),uCamT);
  float k=clamp((d/iPatch.w-.72)/.24,0.,1.);vec2 fr=fract(g*GRIDN*.5)/(GRIDN*.5);p-=fr*s*k;float hit=iLip.x<0.?0.:snapLip(p,s/GRIDN*(1.+k));float h=terrH(p);vec3 P=vec3(p.x,h,p.y);vBase=P;vDist=distance(P,uCamT);
  float nw=nearW(p,20.);if(vDist<70.&&nw>0.){ // real geometric relief: crumbling ledges on steeps, stones on loose ground
    vec3 q=textureLod(uNearN,nuv(p)+.125/uRegion.zw,1.).rgb;vec3 n=vec3(q.x,sqrt(max(0.,1.-dot(q.xy,q.xy))),q.y);vec4 K=textureLod(uMaskK,nuv(p)+.25/uRegion.zw,0.);
    float st=smoothstep(.80,.52,n.y)*(1.-K.r),fade=smoothstep(70.,34.,vDist)*nw;
    vec3 a=abs(n);vec2 su=a.x>a.z?P.zy:P.xy;float hr=textureLod(uNor,vec3(su*.26,3.),6.).b-.45; // sampled no finer than the mesh, or columns zigzag
    float led=vn(vec2(P.y*.75+vn(P.xz*.35)*.8,dot(P.xz,vec2(.43,.51))))*.5;
    float hg=textureLod(uNor,vec3(P.xz*.42,1.),2.).b-.4,ht=textureLod(uNor,vec3(P.xz*.33,0.),2.5).b-.5;
    P+=normalize(vec3(n.x,n.y*.25,n.z)+1e-4)*st*(hr*.55+led*.34)*fade*(1.-hit*.8);
    P.y+=fade*(1.-st)*((1.-K.r)*(.07+.13*K.a)*hg+K.r*.022*ht);}
  return P;}
`;
const FPARS=TEX+/*glsl*/`
varying float vDist;varying vec3 vBase;float tRough,tAO;vec3 tN;
vec3 cl(vec4 c,float l){return c.rgb/uAvg[int(l)];}
#ifdef MOBILE
void layer(vec2 uv,float l,float macro,out vec3 c,out vec4 n){vec4 a=texture(uCol,vec3(uv,l));n=texture(uNor,vec3(uv,l));c=a.rgb/uAvg[int(l)];n.xy=(n.xy*2.-1.)*1.3;}
#define SCRUB 1
#else
#define SCRUB 3
void layer(vec2 uv,float l,float macro,out vec3 c,out vec4 n){ // two rotated scales break up tiling
  vec4 a=texture(uCol,vec3(uv,l),-.7);n=texture(uNor,vec3(uv,l),-.7);vec2 u2=mat2(.788,-.615,.615,.788)*uv*.31+vec2(.37,.71);
  vec3 b=texture(uCol,vec3(u2,l),-.7).rgb;vec4 n2=texture(uNor,vec3(u2,l),-.7);vec3 A=a.rgb/uAvg[int(l)],B=b/uAvg[int(l)];
  c=mix(A*mix(vec3(1.),B,.55),B,macro);n.xy=n.xy*2.-1.;n2.xy=n2.xy*2.-1.;n.xy=mix(n.xy+n2.xy*.6,n2.xy*.8,macro);n.z=mix(n.z,n2.z,.35+.5*macro);}
#endif
vec3 bands(float y,vec2 p,out float cream){ // Moenkopi-like strata
  float w=y+fb(p*.012)*5.+fb(p*.09)*.7;float b1=vn(vec2(w*.115,3.7)),b2=vn(vec2(w*.41,9.1)),b3=vn(vec2(w*1.7,1.3));
  cream=smoothstep(.38,.44,b1+b2*.30+b3*.05);vec3 c=mix(vec3(.30,.110,.052),vec3(.38,.165,.085),b2*.5+.5);c=mix(c,vec3(.19,.070,.040),smoothstep(.15,.5,-b1+b3*.2)*.7);c=mix(c,vec3(.56,.40,.265),cream*.6);float sm=vn(vec2(w*4.6,5.1));c*=1.-.34*smoothstep(.30,.55,sm);c=mix(c,vec3(.44,.23,.13),.5*smoothstep(.30,.42,vn(vec2(w*.93,2.2))));return c*(1.+b3*.16);}
void surface(vec3 P,vec3 N,float crv,out vec3 alb,out float rough,out float ao,out vec3 nrm){
  float w=nearW(P.xz,20.);vec4 K=w>0.?texture2D(uMaskK,nuv(P.xz)+.25/uRegion.zw):vec4(0.,0.,0.,.4);K.rgb*=w;float d9=w>0.?texture2D(uNearA,nuv(P.xz)+.25/uRegion.zw).b*18.2-9.1:9.;
  float mac=smoothstep(34.,190.,vDist),n1=fb(P.xz*.13),n2=fb(P.xz*.021+4.);float slope=1.-N.y,bc=0.;vec3 band=vec3(.33,.13,.065);if(slope>.055)band=bands(P.y,P.xz,bc);
  float steep=smoothstep(.115,.22,slope+n1*.05),cliff=smoothstep(.26,.44,slope+n1*.05);
  float cream=clamp(K.g*1.25+bc*.62*(1.-K.r)*smoothstep(.10,.34,slope)*w,0.,1.),grey=K.b;
  // ---- ground
  vec3 cg=vec3(1.),cg2=vec3(1.);vec4 ng=vec4(0.,0.,.5,.5),ngb=ng;
  #ifdef MOBILE
  if(K.r*(1.-smoothstep(.27,.42,slope))<.86) // fully covered by the packed trail otherwise
  #endif
  {layer(P.xz*.42,1.,mac,cg,ng);layer(P.xz*.36+.3,7.,mac,cg2,ngb);}float mixg=smoothstep(-.25,.25,n1+(ngb.z-ng.z)*.7+.1-K.a*.5);
  vec3 gT=mix(vec3(.335,.135,.062),vec3(.44,.215,.105),clamp(n2+.5,0.,1.));gT=mix(gT,band*1.12,.4*smoothstep(.06,.3,slope));gT=mix(gT,vec3(.60,.45,.30),cream*.8);gT=mix(gT,vec3(.34,.265,.20),grey*.75);
  alb=gT*mix(mix(cg,cg2,mixg),vec3(1.),.12);vec4 nn=mix(ng,ngb,mixg);vec3 T1=vec3(1,0,0);
  vec3 dn=vec3(nn.x,0.,-nn.y)*1.15;rough=mix(.86,1.,nn.w);ao=mix(.45,1.,smoothstep(.05,.6,nn.z));
  // ---- steep rock, triplanar on the two side planes
  if(steep>.001){vec3 a=pow(abs(N),vec3(4.));{vec3 g=abs(normalize(cross(dFdx(P),dFdy(P))+vec3(0.,1e-9,0.)));a.xz*=.002+smoothstep(vec2(.10),vec2(.38),g.xz);} // never project along the real face
    float ax=a.x/(a.x+a.z+1e-6);float L1=mix(6.,3.,step(.5,cliff)),L2=cream>.45?5.:3.;vec3 c1=vec3(0.),t;vec4 m1=vec4(0.),tn;
    vec2 ux=vec2(P.z,P.y),uz=vec2(P.x,P.y);float sc=.30;
    if(ax>.03){layer(ux*sc,L2,mac,t,tn);c1+=t*ax;m1+=vec4(tn.xy,tn.zw)*ax;dn=mix(dn,vec3(0.,tn.y,tn.x)*1.3,steep*ax);}
    if(ax<.97){layer(uz*sc,L2,mac,t,tn);c1+=t*(1.-ax);m1+=tn*(1.-ax);dn=mix(dn,vec3(tn.x,tn.y,0.)*1.3,steep*(1.-ax));}
    vec3 soilc=vec3(0.);if(ax>.03){layer(ux*.3+.5,6.,mac,t,tn);soilc+=t*ax;}if(ax<.97){layer(uz*.3+.5,6.,mac,t,tn);soilc+=t*(1.-ax);}
    vec3 rT=mix(band,vec3(.62,.46,.305),K.g*.75);rT=mix(rT,vec3(.32,.25,.19),grey*.6);{float v2=fb(vec2(P.y*.9,dot(P.xz,vec2(.07,.05))));rT*=1.+.35*v2;}vec3 rc=rT*mix(mix(soilc,vec3(1.),.35),mix(c1,vec3(1.),.15),cliff*.6+.4);
    float hb=smoothstep(.25,.75,steep+(m1.z-nn.z)*.45*(1.-steep));alb=mix(alb,rc,hb);ao*=mix(1.,mix(.4,1.,smoothstep(.02,.55,m1.z)),hb);rough=mix(rough,.94,hb);}
  // ---- packed riding line
  float edge=K.r*(1.-smoothstep(.27,.42,slope));if(edge>.003){vec3 ct;vec4 nt;layer(P.xz*.62,1.,mac*.7,ct,nt);
  #ifndef MOBILE
  {vec3 c2;vec4 n2;layer(P.xz*.21+.4,2.,mac,c2,n2);ct=mix(ct,c2,.35);}
  #endif
  vec3 cd;vec4 nd;layer(P.xz*.8,7.,mac,cd,nd);
    float s=P.z*.35+P.x*.12;float r1=vn(vec2(d9*5.2+vn(vec2(s*.7,2.))*.7,s*.33)),r2=vn(vec2(d9*15.+vn(vec2(s,5.))*.8,s*.8)),r3=vn(vec2(d9*34.,s*2.1));float rb=smoothstep(-.35,.45,fb(vec2(s*.55,d9*.35)+20.));float gr1=0.;{float dd=d9+vn(vec2(s*.16,8.))*1.3;for(int k=0;k<SCRUB;k++){float c0=(float(k)-1.)*.55+vn(vec2(s*.11+float(k)*4.,3.))*.9;float q=(dd-c0)/.075;gr1-=exp(-q*q)*smoothstep(-.25,.25,vn(vec2(s*.23,float(k)*7.+1.)));}}float rut=(r1*.55+r2*.34*rb+r3*.14*rb)*mix(.35,1.,rb)+gr1*.55;float damp=smoothstep(.02,.55,fb(vec2(d9*.42+3.,s*.10)+vn(P.xz*.6)*.25)+.10);
    vec3 tT=mix(vec3(.47,.225,.098),vec3(.56,.30,.145),clamp(n2*.8+.5+rut*.35,0.,1.));tT=mix(tT,vec3(.31,.135,.062),smoothstep(.1,.75,fb(P.xz*.33+9.)+.12)*.45);
    tT*=vec3(1.06,.87,.76);tT=mix(tT,vec3(.67,.43,.265),K.g*.68);float pk=smoothstep(1.75,.35,abs(d9+vn(vec2(s*.13,31.))*.9))*(1.-damp*.4);tT=mix(tT,vec3(.37,.285,.215),K.b*.85);
    tT=mix(tT,tT*vec3(.66,.56,.50),damp*.85);vec3 tc=tT*mix(ct,vec3(1.),.18+.42*pk)*(1.+rut*.20);float grit=smoothstep(.62,.9,nd.z+K.a*.22+fb(P.xz*1.3)*.25)*(.25+.6*smoothstep(.7,2.4,abs(d9)))*(1.-pk*.75);tc=mix(tc,tT*cd*.82,grit);
    float hb=smoothstep(.22,.62,edge+(.5-nn.z)*.36*(1.-abs(edge*2.-1.))+n1*.1);
    vec3 tdn=vec3(nt.x,0.,-nt.y)*.8+vec3(nd.x,0.,-nd.y)*grit*.9;tdn*=1.-.58*pk;float e=.02;
    if(vDist<45.){float dr=(vn(vec2((d9+e)*5.2,s*.33))-vn(vec2((d9-e)*5.2,s*.33)))*.9+(vn(vec2((d9+e)*15.,s*.8))-vn(vec2((d9-e)*15.,s*.8)))*.38;tdn.x-=dr*.34*rb*smoothstep(45.,18.,vDist);}
    alb=mix(alb,tc,hb);dn=mix(dn,tdn,hb);ao=mix(ao,mix(.8,1.,nt.z),hb);rough=mix(rough,.90,hb);}
  // crest wear and hollow dirt from curvature
  alb*=1.+clamp(crv*.35,-.32,.22)*w;alb*=1.+n2*.12+n1*.07;
  // distant scrub: speckle that resolves into real bushes up close
  float far=smoothstep(110.,260.,vDist);if(far>0.){vec2 q=P.xz;float dens=(.10+.90*smoothstep(-.25,.30,fb(q*.006+2.)+fb(q*.031+7.)*.75))*(1.-steep);float sp=0.;for(int k=0;k<SCRUB;k++){float sz=k==0?.34:k==1?.19:.085;vec2 g=q*sz+float(k)*3.3,i=floor(g),f=fract(g)-.5;vec2 o=(vec2(h1(i),h1(i+7.7))-.5)*.6;float rr=(.05+.33*h1(i+3.1)*h1(i+3.1))*step(1.-dens*.85,h1(i+11.));float aa=fwidth(g.x)+fwidth(g.y);sp=max(sp,rr*rr*3.6*smoothstep(.2,1.6,aa)+smoothstep(rr+aa*.6,rr-aa*.3,length(f-o))*step(.01,rr)*(1.-smoothstep(.2,1.6,aa)));}
    alb=mix(alb,vec3(.080,.066,.036),clamp(sp,0.,.85)*far*(1.-K.r));float pl=far*(1.-w)*(1.-steep);alb=mix(alb,alb*mix(vec3(1.),vec3(.62,.60,.62),smoothstep(-.3,.35,fb(q*.0031+11.)+fb(q*.021)*.35)),pl);{float a1=fb(q*.0024+3.),a2=fb(q*.0085+17.);alb=mix(alb,alb*vec3(1.22,.80,.62),pl*.75*smoothstep(.05,.22,a1+a2*.35));alb=mix(alb,alb*vec3(1.22,1.24,1.18),pl*.8*smoothstep(.08,.26,-a1+a2*.4));alb=mix(alb,vec3(.55,.44,.32),pl*.45*smoothstep(.02,-.10,crv)*smoothstep(700.,250.,vDist)*0.+pl*.30*smoothstep(.03,.0,abs(fb(q*.0045+31.)))*(1.-steep));}float rd=9.;for(int k=0;k<2;k++){vec2 u=q*(k==0?.00115:.0019)+float(k)*5.7;float v=vn(u)+.18*vn(u*3.1),g=length(vec2(dFdx(v),dFdy(v)))+1e-7;float m=abs(v-.08)/(k==0?.00115:.0019);rd=min(rd,max(m*1.1-1.9,abs(v-.08)/g*.75-.6));}alb=mix(alb,vec3(.50,.33,.21),pl*.62*(1.-smoothstep(0.,1.6,rd))*(1.-smoothstep(900.,2600.,vDist)));}
  {float fr=smoothstep(140.,900.,vDist);float nb=clamp((alb.b/max(alb.r,.01)-.22)*2.6,0.,1.);alb*=mix(mix(vec3(1.10,1.13,1.42),vec3(.98,.97,.94),nb),vec3(.80,.93,1.02),fr);float l=dot(alb,vec3(.3,.6,.1));alb=mix(vec3(l)*vec3(1.12,.98,.80),alb,.86);}
  float ds=1.-smoothstep(30.,260.,vDist)*.75;nrm=normalize(N+dn*ds*.85);ao=mix(1.,ao,ds);}
`;
const clamp1=(v,a,b)=>v<a?a:v>b?b:v;
function lipLines(){const C=buildCourse(),o=[];for(const g of C.gaps)for(const s of [g.s0,g.s1]){const P=g.line.pts||C.lines?.find(l=>l.id===g.line)?.pts||C[g.line]?.pts;if(!P){console.warn('no line',g.line);continue}let p=P[0];for(const q of P)if(Math.abs(q.s-s)<Math.abs(p.s-s))p=q;const d=s-p.s;o.push({v:[p.x+p.tx*d,p.z+p.tz*d,p.tx,p.tz],w:p.w+1.2})}if(o.length>48)console.warn('too many lips',o.length);return o}
export const LEV=14,RATIO=MOBILE?3.4:5.2,LEAF=4,GRIDN=MOBILE?16:32;
// starts every download at once; heights resolve first so the plants can be placed while textures still arrive
export function startTerrain(){
  const near=Promise.all([grid('near_h.bin.gz',NX,NZ,HQ.near),grid('mid_h.bin.gz',MN,MN,HQ.mid),raw('near_k.bin.gz'),light('near_a.bin.gz',NX/2,NZ/2)]).then(([h,m,k,a])=>{H=h;MH=m;K=k;AO=a});
  const far=Promise.all([grid('far_h.bin.gz',FN,FN,HQ.far),light('mid_a.bin.gz',MN,MN),raw('near_d.bin.gz')]);
  const S=MOBILE?1024:2048,n=8,col=new Uint8Array(S*S*4*n),nor=new Uint8Array(S*S*4*n),layers=Promise.all([...Array(n).keys()].map(i=>layer(i,S).then(([c,m])=>{col.set(c,i*S*S*4);nor.set(m,i*S*S*4)}))).then(()=>({S,n,col,nor}));
  for(const p of [near,far,layers])p.catch(()=>{});return{near,far,layers}}
export async function finishTerrain(renderer,job){
  await job.near;const [FHt,ma,d]=await job.far,{S,n,col,nor}=await job.layers;
  const F=THREE.FloatType,R=THREE.RedFormat,U=THREE.UnsignedByteType,fl=!!renderer.getContext().getExtension('OES_texture_float_linear');
  const tH=tex(H,NX,NZ,R,F),tM=tex(MH,MN,MN,R,F),tF=tex(FHt,FN,FN,R,F);if(!fl)for(const t of [tH,tM,tF])t.minFilter=t.magFilter=THREE.NearestFilter;
  const arr=(d,srgb)=>{const t=new THREE.DataArrayTexture(d,S,S,n);t.format=THREE.RGBAFormat;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=MOBILE?2:8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
  {const D8=new Int8Array(d),q=new Uint8Array(AO.length*2);for(let i=0;i<D8.length;i++){q[i*4]=AO[i*2];q[i*4+1]=AO[i*2+1];q[i*4+2]=D8[i]+128;q[i*4+3]=255}G.uNearA.value=tex(q,NX/2,NZ/2,THREE.RGBAFormat,U,{mip:1});}G.uMidA.value=tex(ma,MN,MN,THREE.RGFormat,U,{mip:1});
  G.uNearN.value=normalMap(renderer,tH,NX,NZ,.25,MOBILE?2:1);G.uMidN.value=normalMap(renderer,tM,MN,MN,MR);G.uFarN.value=normalMap(renderer,tF,FN,FN,FR);
  const uniforms={uNearH:{value:tH},uMidH:{value:tM},uFarH:{value:tF},uMaskK:{value:tex(K,NX/2,NZ/2,THREE.RGBAFormat,U,{mip:1})},
    uCol:{value:arr(col,true)},uNor:{value:arr(nor)},uFar:{value:new THREE.Vector3(FAR.x0,FAR.z0,FAR.size)},uAvg:{value:AVG.map(v=>new THREE.Vector3(...v))},uCamT:{value:new THREE.Vector3()}};
  if(MOBILE){const z=new Uint8Array(65536);let s=7;for(let i=0;i<z.length;i++){s=(s*16807)%2147483647;z[i]=(s>>8)&255}const t=tex(z,256,256,R,U);t.wrapS=t.wrapT=THREE.RepeatWrapping;uniforms.uNz={value:t}}
  // the graphics card has its own copy after the first use; give the memory back
  for(const t of [uniforms.uCol.value,uniforms.uNor.value,tF,G.uNearA.value])t.onUpdate=()=>{t.image={data:null,width:t.image.width,height:t.image.height,depth:t.image.depth};t.onUpdate=null};
  const g=new THREE.InstancedBufferGeometry(),N=GRIDN,V=[],I=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)V.push(i/N,0,j/N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const q=j*(N+1)+i;I.push(q,q+N+1,q+1,q+1,q+N+1,q+N+2)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(V.map((_,i)=>i%3===1?1:0),3));g.setIndex(I);
  const MAX=2400,ip=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('iPatch',ip);const il=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('iLip',il);
  const DEFS=`#define GRIDN ${GRIDN}.\n${fl?'':'#define HAND_FILTER\n'}`,lips=lipLines();uniforms.uLips={value:[...Array(48)].map((_,i)=>new THREE.Vector4(...(lips[i]?.v||[0,0,1,0])))};uniforms.uLipW={value:[...Array(48)].map((_,i)=>lips[i]?.w||0)};const lipHit=new Map(),lipsOf=(x,z,s)=>{const key=x+','+z+','+s;let r=lipHit.get(key);if(!r){r=[];if(s<=64)lips.forEach((l,i)=>{const cx=clamp1(l.v[0],x,x+s)-l.v[0],cz=clamp1(l.v[1],z,z+s)-l.v[1];if(i<48&&r.length<4&&cx*cx+cz*cz<(l.w+1)**2)r.push(i)});while(r.length<4)r.push(-1);lipHit.set(key,r)}return r};
  const mat=std({roughness:.95},{key:'terrain',defs:DEFS,uniforms,vpars:VPARS,vbegin:'transformed=terrPos();',fpars:FPARS,
    edit:(v,f)=>{
      f=f.replace('#include <common>','#include <common>').replace('#include <map_fragment>',`
      { vec2 p=vBase.xz;float w=nearW(p,20.),m=midW(p);vec3 q=vec3(0.);if(m<1.)q=texture2D(uFarN,(p-uFar.xy)/uFar.z).rgb;if(m>0.)q=mix(q,texture2D(uMidN,(p-uMid.xy)/uMid.z).rgb,m);if(w>0.)q=mix(q,texture2D(uNearN,nuv(p)+.125/uRegion.zw).rgb,w);
        vec3 N=normalize(vec3(q.x,sqrt(max(.02,1.-dot(q.xy,q.xy))),q.y));vec3 al;surface(vWPos,N,q.z,al,tRough,tAO,tN);diffuseColor.rgb=al;
        #ifdef DBGTER
        #endif
      }`).replace('#include <roughnessmap_fragment>','float roughnessFactor=tRough;').replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(tN,0.)).xyz);');
      f='#define LOCAL_AO tAO\n'+f;return[v,f]}});
  // remove duplicate uniform declarations that the shared lighting chunk also makes
  const old=mat.onBeforeCompile;mat.onBeforeCompile=s=>{old(s);const i=s.fragmentShader.indexOf('#include <shadowmap_pars_fragment>');s.fragmentShader=s.fragmentShader.replace('#include <shadowmap_pars_fragment>',THREE.ShaderChunk.shadowmap_pars_fragment.replace('uniform sampler2D uNearA,uMidA,uNearN;uniform vec4 uRegion;uniform vec3 uMid;','uniform sampler2D uMidA;'));};
  const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.receiveShadow=true;mesh.castShadow=!MOBILE; // on phones the baked sun map already holds the terrain's own shadow
  mesh.customDepthMaterial=depthMat({key:'terrain',defs:DEFS,uniforms,vpars:VPARS,vbegin:'transformed=terrPos();'},{side:THREE.DoubleSide});
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),box=new THREE.Box3(),X0=-16384,Z0=-18912;
  // per-node height bounds
  const bounds=new Map();const hb=(x,z,s)=>{const key=x+','+z+','+s;let b=bounds.get(key);if(b)return b;let lo=1e9,hi=-1e9;const n=s>=512?12:8;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const X=x+i*s/n,Z=z+j*s/n;const u=(X-MID.x0)/MR,v=(Z-MID.z0)/MR;const h=u>=0&&v>=0&&u<MN&&v<MN?height(X,Z):at(FHt,FN,FN,(X-FAR.x0)/FR-.5,(Z-FAR.z0)/FR-.5);if(h<lo)lo=h;if(h>hi)hi=h}const pad=s>=512?s*.12:3+s*.12;b=[lo-pad,hi+pad];bounds.set(key,b);return b};
  let count=0;const cam=uniforms.uCamT.value;
  // near nodes are kept even when out of view: they still cast shadows into it
  // nearest first, so a shadow layer can stop where nothing further away can throw a shadow into it
  const L=[],reach=[0,0,0],put=(x,z,s,r,d)=>{if(L.length<MAX)L.push([x,z,s,r,d])},flush=()=>{L.sort((a,b)=>a[4]-b[4]);const A=ip.array;reach.fill(0);count=L.length;for(let i=0;i<count;i++){const e=L[i],o=i*4;A[o]=e[0];A[o+1]=e[1];A[o+2]=e[2];A[o+3]=e[3];il.array.set(lipsOf(e[0],e[1],e[2]),o);for(let k=0;k<3;k++)if(e[4]<SHADOW_REACH[k])reach[k]=i+1}L.length=0};
  mesh.onBeforeShadow=(a,b,c,sc)=>{g.instanceCount=reach[cascade(sc)]};mesh.onAfterShadow=()=>{g.instanceCount=count};
  let RT=RATIO;const visit=(x,z,l)=>{const s=LEAF*2**l,b=hb(x,z,s);box.min.set(x,b[0],z);box.max.set(x+s,b[1],z+s);const dist=box.distanceToPoint(cam);if(dist>90&&!fr.intersectsBox(MOBILE?box.expandByScalar(dist*.06):box))return;
    if(l>0&&dist<LEAF*2**(l-1)*RT){const h=s/2;visit(x,z,l-1);visit(x+h,z,l-1);visit(x,z+h,l-1);visit(x+h,z+h,l-1)}else put(x,z,s,LEAF*2**l*RT,dist)};
  let odd=0;mesh.update=(camera,force=true)=>{cam.copy(camera.position);if(MOBILE&&!force&&(odd^=1))return;pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fr.setFromProjectionMatrix(pm);count=0;RT=RATIO*(.55+.45*TUNE.lod);visit(X0,Z0,LEV-1);flush();g.instanceCount=count;ip.clearUpdateRanges();ip.addUpdateRange(0,count*4);ip.needsUpdate=true;il.clearUpdateRanges();il.addUpdateRange(0,count*4);il.needsUpdate=true;mesh.patches=count};
  mesh.uniforms=uniforms;return mesh;
}
