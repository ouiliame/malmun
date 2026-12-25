// The inks and the press: every surface is a flat colour in one of two tones, printed with a keyline and paper grain.
import * as THREE from "three";
import { HUTS, POOLS, STREAM } from "../sim/island";
THREE.ColorManagement.enabled = false;
export const col = (h: string) => new THREE.Color(h);
export const INK = { line: "#182449", paper: "#f3e8cf", red: "#d8492f", ochre: "#c98f3c", straw: "#dcb868", moss: "#7c9a52", pine: "#2f5f55", sand: "#ecd8a8", wet: "#c9a878", rock: "#7d8296", rockd: "#555c78", wood: "#b07b4c", woodd: "#7d5236", skin: "#e8c193", indigo: "#2b4a86", sky: "#7fb0c4", teal: "#3f8a86", yellow: "#ffc93a", white: "#fbf4e2" };

type Key = { at: number; top: string; low: string; light: string; shade: string; deep: string; shallow: string; night: number };
const KEYS: Key[] = [
  { at: 0.0, top: "#0a1433", low: "#2c4f80", light: "#8fabdc", shade: "#33457a", deep: "#0d2150", shallow: "#28568a", night: 1 },
  { at: 0.19, top: "#101c44", low: "#3c5c90", light: "#8fa8d8", shade: "#39497f", deep: "#10265a", shallow: "#2f5f90", night: 1 },
  { at: 0.255, top: "#4a6aa2", low: "#f6b898", light: "#ffdcc0", shade: "#8583b0", deep: "#33588f", shallow: "#b3b9c0", night: 0.35 },
  { at: 0.34, top: "#4f8fbd", low: "#f3e4c6", light: "#fff5de", shade: "#8fa0c6", deep: "#1f5f95", shallow: "#8cc3bb", night: 0 },
  { at: 0.62, top: "#4787b8", low: "#f4e2be", light: "#fff3d8", shade: "#8c9ac2", deep: "#1f5c92", shallow: "#86beb6", night: 0 },
  { at: 0.735, top: "#3b4c8c", low: "#f08a56", light: "#ffc48c", shade: "#77689e", deep: "#2d427f", shallow: "#d1917c", night: 0.3 },
  { at: 0.81, top: "#141d4a", low: "#7a5a8c", light: "#9aa6d6", shade: "#3c477e", deep: "#142659", shallow: "#465f94", night: 0.9 },
  { at: 1.0, top: "#0a1433", low: "#2c4f80", light: "#8fabdc", shade: "#33457a", deep: "#0d2150", shallow: "#28568a", night: 1 },
];
export const U = {
  uTime: { value: 0 }, uSea: { value: 0 }, uTide: { value: 1 }, uRain: { value: 0 }, uNight: { value: 0 },
  uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
  uLine: { value: col(INK.line) }, uPaper: { value: col(INK.paper) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) },
  uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uFog: { value: 1 },
};
const a = new THREE.Color(), b = new THREE.Color();
export function hour(tod: number, rain: number) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].at <= tod) i++;
  const p = KEYS[i], q = KEYS[i + 1], k = (tod - p.at) / (q.at - p.at), t = k * k * (3 - 2 * k);
  const mix = (u: { value: THREE.Color }, n: "top" | "low" | "light" | "shade" | "deep" | "shallow", grey: string, g = 0.45) => u.value.copy(a.set(p[n]).lerp(b.set(q[n]), t)).lerp(b.set(grey).multiplyScalar(1 - U.uNight.value * 0.65), rain * g);
  U.uNight.value = p.night + (q.night - p.night) * t;
  mix(U.uTop, "top", "#6d7f96", 0.7); mix(U.uLow, "low", "#c3c5bd", 0.7); mix(U.uLight, "light", "#c9d0d2"); mix(U.uShade, "shade", "#8592ac"); mix(U.uDeep, "deep", "#3f6180"); mix(U.uShallow, "shallow", "#8fa9a8");
  U.uRain.value = rain;
}
export const NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const HEAD = /* glsl */ `uniform vec3 uLight,uShade,uLow,uTop; uniform float uNight,uTime,uSea,uFog; uniform vec4 uLamp[8]; varying vec3 vWp; ${NOISE}`;
export const LAMPS = /* glsl */ `
float lampAt(vec3 p){float w=0.;for(int i=0;i<8;i++){vec4 L=uLamp[i];if(L.w<=0.)continue;float d=distance(p,L.xyz)+vn(p.xz*2.+uTime*1.5)*.22;w=max(w,step(d,L.w)*.42+step(d,L.w*.62)*.3+step(d,L.w*.17)*.28);}return w;}`;

const v2 = (p: { x: number; z: number }) => `vec2(${p.x.toFixed(2)},${p.z.toFixed(2)})`, rgb = (h: string) => { const c = col(h); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; };
/** Which block of colour the ground is printed with, decided per point so that the edges are cut clean. */
const GROUND = /* glsl */ `
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
vec3 ground(vec3 w,float ny){
  vec2 p=w.xz; float y=w.y, wob=(vn(p*1.3)-.5)*.7+(vn(p*4.)-.5)*.22, k=sin(p.x*.31+sin(p.y*.23)*2.)+sin(p.y*.37+sin(p.x*.19)*2.4)+wob*.5;
  float sd=1e3; ${STREAM.slice(1).map((q, i) => `sd=min(sd,seg(p,${v2(STREAM[i])},${v2(q)}));`).join("")}
  float yard=length(p-vec2(0.,5.))-5.6-k*.45; ${HUTS.map((h) => `yard=min(yard,length(p-${v2({ x: h.x * 0.84, z: h.z * 0.84 + 0.8 })})-2.5);`).join("")}
  float path=min(seg(p,vec2(0.,9.),vec2(1.5,24.)),min(seg(p,vec2(5.,3.),vec2(12.,-4.6)),seg(p,vec2(-6.,6.),vec2(-22.,8.5))))+wob*.9;
  if(length(p-vec2(-29.,8.5))<7.3+wob){ ${POOLS.map((q) => `if(length(p-${v2(q)})<${(q.r * 1.1).toFixed(2)}+wob*.25) return ${rgb("#5b7f94")};`).join("")} return k>.3?${rgb("#a7a1a0")}:${rgb("#97929a")}; }
  if(length(p-vec2(-3.8,-29.))<5.8+wob||length(p-vec2(23.,-19.))<5.4+wob) return k>.2?${rgb("#8b8fa3")}:${rgb("#7d8296")};
  if(sd<1.75+wob*.6&&y>.6) return ${rgb("#b79a6c")};
  if(y<1.5+k*.12) return ${rgb(INK.sand)};
  if(yard<wob) return ${rgb("#dcc08c")};
  if(path<.62&&y<6.) return ${rgb("#cdb57c")};
  if(y>9.2+k*.4) return ${rgb("#d3a35a")};
  if(ny<.70&&y>3.) return k>0.?${rgb("#8a7f86")}:${rgb("#7b7484")};
  if(y>6.+k*.7) return ${rgb("#4f7f67")};
  if(y<1.95+k*.2) return ${rgb("#b6b267")};
  return k>.75?${rgb("#93a957")}:k<-.8?${rgb("#6a9059")}:${rgb(INK.moss)};
}`;
/** `cut`: shadow is carved in as parallel gouges that follow the form. `faint`: no heavy keyline (grass, smoke). */
export interface InkOpts { sway?: number; land?: boolean; glow?: boolean; cut?: boolean; faint?: boolean; color?: string; side?: THREE.Side }
/** Flat ink on any mesh: lit or not, with gouged lines between the two, and lamp light in hard rings. */
export function ink(o: InkOpts = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: o.color ?? "#ffffff", vertexColors: true, side: o.side ?? THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp; varying float vNy; uniform float uTime;`).replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 w0=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w0=instanceMatrix*w0;
      #endif
      w0=modelMatrix*w0; vNy=normal.y;
      ${o.sway ? `transformed*=1.-smoothstep(13.,19.,distance(cameraPosition,w0.xyz)); float sw=max(0.,position.y)*${o.sway.toFixed(2)}; transformed.x+=sin(uTime*1.7+w0.x*.6+w0.z*.4)*sw; transformed.z+=cos(uTime*1.3+w0.x*.5)*sw*.5;` : ""}
      vWp=w0.xyz;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vNy;\n${HEAD}\n${LAMPS}\n${o.land ? GROUND : ""}`).replace("#include <opaque_fragment>", `
      vec3 alb=diffuseColor.rgb;
      ${o.land ? `alb=ground(vWp,vNy); float wetl=uSea+.22+vn(vWp.xz*.9)*.16; if(vWp.y<wetl&&vWp.y<1.35) alb*=vec3(.80,.77,.76);
      float gr=vn(vec2(vWp.x*.55+vWp.z*.2,vWp.z*3.2)); alb*=1.-.07*step(.62,gr);` : `float gr=vn(vec2(vWp.x*3.+vWp.z*3.,vWp.y*.9)*3.); alb*=1.-.05*step(.6,gr);`}
      ${o.glow ? `outgoingLight=alb;` : `
      float lit=dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(diffuseColor.rgb,vec3(1.)),.001);
      float tone=smoothstep(.20,.24,lit)*.72+smoothstep(.62,.66,lit)*.28;
      ${o.cut || o.land ? `{ float far=smoothstep(15.,30.,vViewPosition.z); float co=(vWp.y*.94+(vWp.x-vWp.z)*.30+vn(vWp.xz*1.1+vWp.y)*.34)*${o.land ? "3.1" : "5.2"};
        float f=abs(fract(co)-.5)*2., aa=fwidth(co)*2.2, breakup=vn(vec2(floor(co)*7.3,(vWp.x+vWp.z)*1.7)); float deep=1.-smoothstep(.14,.52,lit+(breakup-.5)*.2); deep*=step(.12,deep);
        float cutl=1.-smoothstep(deep-aa,deep+aa,f+.02); float carved=mix(1.-cutl,smoothstep(.29,.33,lit),far); ${o.land ? "tone=mix(tone,carved,smoothstep(.93,.84,vNy));" : "tone=carved;"} }` : ""}
      vec3 c=alb*mix(uShade,uLight,tone);
      float w=lampAt(vWp)*uNight;
      c=mix(c,alb*vec3(1.06,.84,.48)+vec3(.15,.075,0.),w*.92);
      float fz=smoothstep(26.,120.,vViewPosition.z)*uFog; outgoingLight=mix(c,uLow,fz*.75);`}
      #include <opaque_fragment>
      ${o.faint ? "gl_FragColor.a=.12;" : ""}`);
  };
  m.customProgramCacheKey = () => JSON.stringify(o, (k, v) => (k === "color" ? undefined : v));
  return m;
}

// ---- the press: keylines from depth, then paper
const PRESS_V = `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`;
/** Line: thin on inner edges, heavy round the outside and heavier on the side away from the light, thinner with distance.
 *  Colour is printed a pixel or so out of register with it. Top of the sky: one more pass of dark, wiped by hand. */
const PRESS_F = /* glsl */ `
varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 uPx,uAway; uniform float uNear,uFar,uW,uTime,uFade,uNight; uniform vec3 uLine,uTop,uLow,uBlank; uniform vec4 uMark; uniform vec3 uUp; uniform float uTwo,uTan; ${NOISE}
float z(vec2 u){float d=texture2D(tD,u).x; return uNear*uFar/(uFar-d*(uFar-uNear));}
void main(){
  vec2 px=uPx*uW; vec2 j=(vec2(vn(vUv/uPx*.05),vn(vUv/uPx*.05+9.))-.5)*uPx*1.6; vec2 u=vUv+j;
  float c=z(u),l=z(u-vec2(px.x,0)),r=z(u+vec2(px.x,0)),t=z(u+vec2(0,px.y)),b=z(u-vec2(0,px.y));
  float e=(l+r+t+b-4.*c)/c; float n=min(min(l,r),min(min(t,b),c));
  float k=smoothstep(.035,.075,e)*.8+smoothstep(.05,.1,-e)*.6;
  float press=.7+.8*vn(vUv/uPx*.018+3.); vec2 R=px*2.3*press*clamp(15./n,.4,1.15); vec2 o=u+uAway*R*.62;
  float nn=1e6; vec2 at=o; for(int i=0;i<8;i++){float a=float(i)*.7854; vec2 q=o+vec2(cos(a),sin(a))*R; float d=z(q); if(d<nn){nn=d;at=q;}}
  float ink=texture2D(tC,at).a; k=max(k*mix(.5,1.,texture2D(tC,u).a),smoothstep(.10,.2,(c-nn)/nn)*(1.-smoothstep(28.,70.,nn)*.55))*mix(.3,1.,ink);
  k*=1.-smoothstep(45.,95.,min(n,nn)); k=min(1.,k);
  vec3 col=texture2D(tC,vUv+uPx*uW*vec2(1.,-.8)).rgb;
  float dry=vn(vUv/uPx*.35); k*=mix(.72,1.,step(.25,dry));
  if(c>250.) col=mix(col,uTop*mix(.62,.5,uNight),clamp(distance(col,uLow)/(distance(uTop,uLow)+.01),0.,1.)*smoothstep(.70,1.04,vUv.y+(vn(vec2(vUv.x*7.,vUv.y*60.))-.5)*.05)*.45);
  if(uTwo>.5){ // the notebook's small prints: ink and paper, and red for what was meant
    vec3 p=vec3((vUv*2.-1.)*vec2(uTan*uPx.y/uPx.x,uTan),-1.)*c; vec3 q=p-uMark.xyz; float h=dot(q,uUp); float hit=step(length(q),uMark.w)*step(-uMark.w*.46,h)*step(0.001,uMark.w);
    float lum=dot(col,vec3(.3,.59,.11)); float s=abs(fract((vUv.y/uPx.y+vUv.x/uPx.x*.35)*.2)-.5)*2.; float dark=step(lum,.30)+step(.30,lum)*step(lum,.52)*step(s,.42);
    vec3 pic=mix(vec3(.965,.925,.835),mix(vec3(.30,.38,.58),uLine,.35),min(1.,dark)); if(c>120.) pic=vec3(.88,.87,.82); pic=mix(pic,mix(vec3(.85,.28,.18),vec3(.62,.16,.12),min(1.,dark)),hit); gl_FragColor=vec4(mix(pic,uLine,k),1.); return; }
  col=mix(col,uLine*(1.-uNight*.45),k*.94);
  vec2 g=vUv/uPx/max(1.,uW*.8); float fib=vn(vec2(g.x*.06,g.y*.9))*.5+vn(g*.55)*.5; float speck=step(.965,h21(floor(g*.5)));
  col*=1.-(fib-.5)*.075; col=mix(col,col*1.10+.015,speck*(.5-uNight*.3));
  // fading out leaves bare paper by day and bare indigo by night, taken off along the grain
  float wipe=smoothstep(uFade*1.25-.25,uFade*1.25,vn(vec2(vUv.x*5.,vUv.y*46.))*.55+vUv.y*.45); col=mix(uBlank*(1.-(fib-.5)*.06),col,uFade<=0.?1.:wipe);
  gl_FragColor=vec4(col,1.);
}`;
export class Press {
  target: THREE.WebGLRenderTarget; private q: THREE.Mesh; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private scene = new THREE.Scene();
  u = { tC: { value: null as THREE.Texture | null }, tD: { value: null as THREE.Texture | null }, uPx: { value: new THREE.Vector2() }, uNear: { value: 0.5 }, uFar: { value: 400 }, uW: { value: 1 }, uTime: U.uTime, uFade: { value: 0 }, uLine: U.uLine, uNight: U.uNight, uTop: U.uTop, uLow: U.uLow, uAway: { value: new THREE.Vector2(0.7, -0.7) }, uBlank: { value: col(INK.paper) }, uTwo: { value: 0 }, uTan: { value: 1 }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uMark: { value: new THREE.Vector4() } };
  constructor() {
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: PRESS_V, fragmentShader: PRESS_F, uniforms: this.u, depthTest: false, depthWrite: false }));
    this.q.frustumCulled = false; this.scene.add(this.q);
  }
  size(w: number, h: number, ratio: number) { this.target.setSize(w, h); this.u.uPx.value.set(1 / w, 1 / h); this.u.uW.value = Math.max(0.8, ratio * 0.95); }
  print(r: THREE.WebGLRenderer, s: THREE.Scene, c: THREE.PerspectiveCamera, to: THREE.WebGLRenderTarget | null = null) {
    this.u.uNear.value = c.near; this.u.uFar.value = c.far; r.setRenderTarget(this.target); r.render(s, c); r.setRenderTarget(to);
    this.u.tC.value = this.target.texture; this.u.tD.value = this.target.depthTexture; r.render(this.scene, this.cam); r.setRenderTarget(null);
  }
}
