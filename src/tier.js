// Two render paths. The light one (smaller files, fewer triangles and draw calls, simpler shaders) is for phones, tablets and
// computers without a real graphics card. ?mobile=1 / ?mobile=0 forces it; the Light setting in the pause menu chooses it.
const p=new URLSearchParams(location.search).get('mobile'),n=navigator,get=k=>{try{return JSON.parse(localStorage.getItem('rr.'+k))}catch{return null}};
export const TOUCH=n.maxTouchPoints>0&&(matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|iPod/i.test(n.userAgent));
export const PHONE=/Android|iPhone|iPad|iPod/i.test(n.userAgent)||(/Mac/.test(n.platform)&&n.maxTouchPoints>1);
export function gpuName(){try{const g=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'}),e=g.getExtension('WEBGL_debug_renderer_info'),s=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER));g.getExtension('WEBGL_lose_context')?.loseContext();return s}catch{return''}}
// 0 integrated or software, 1 older or entry level, 2 anything else
export const rate=s=>/SwiftShader|llvmpipe|softpipe|Basic Render|Mali|Adreno|PowerVR|Intel(?!.*Arc.*[AB]\d{3})|Radeon(\(TM\)|™)? (Graphics|Vega|HD|R[2-9])|GeForce (GT |MX|(GTX )?[2-8]\d\dM?\b|9[1-4]0M)/i.test(s)?0:/Radeon(\(TM\)|™)? \d{3}M|Radeon (RX )?[45][5-8]0|GeForce (GTX )?(9[5-6]0|10[3-5]0|16[35]0)|Quadro|Arc/i.test(s)?1:2;
const q=get('q'),ask=p===null&&!PHONE;export const GPU=ask?rate(gpuName()):2;
export const MOBILE=p!==null?p!=='0':PHONE||(q?q==='mobile':GPU===0||get('weak')===1);
// how far detail reaches; lowered while riding if even a small picture is too slow
export const TUNE={lod:1};
