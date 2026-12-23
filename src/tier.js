// Phones and tablets get their own light path: smaller files, fewer triangles, simpler shaders. ?mobile=1 / ?mobile=0 forces it.
const p=new URLSearchParams(location.search).get('mobile'),n=navigator;
export const TOUCH=n.maxTouchPoints>0&&(matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|iPod/i.test(n.userAgent));
export const MOBILE=p!==null?p!=='0':/Android|iPhone|iPad|iPod/i.test(n.userAgent)||(/Mac/.test(n.platform)&&n.maxTouchPoints>1);
