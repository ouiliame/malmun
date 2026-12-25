// Six ways to cut water: rows for the tide, rings for standing water, threads for the stream, drops, rain strokes, claws.
import * as THREE from "three";
import { POOLS, STREAM, WATERS, land } from "../sim/island";
import { LAMPS, NOISE, U } from "./ink";
const HEAD = /* glsl */ `uniform vec3 uDeep,uShallow,uPaper,uLow,uLight,uShade,uSun,uMoon,uTop; uniform float uTime,uSea,uTide,uNight,uRain; uniform vec4 uLamp[8]; varying vec3 vWp; ${NOISE} ${LAMPS}
// Lamplight never tints water. It is printed as separate dashes in yellow and ochre, thick under the lamp and drawn out towards the eye.
vec3 lampOn(vec3 c){ float y=0.,o=0.; vec2 e=cameraPosition.xz; for(int i=0;i<8;i++){ vec4 L=uLamp[i]; if(L.w<=0.) continue; vec2 d=vWp.xz-L.xz; if(dot(d,d)>400.) continue; vec2 v=normalize(e-L.xz+1e-3); float s=dot(d,v),t=dot(d,vec2(-v.y,v.x));
    float a=s>0.?s/(L.w*2.6):-s/(L.w*.7); float w=L.w*(.17+.12*min(1.,a)); float den=(1.-smoothstep(.0,1.,a))*(1.-smoothstep(.35,1.,abs(t)/w)); float row=s*2.6+sin(t*1.3+uTime*1.1)*.16; float id=floor(row);
    float cut=vn(vec2(t*1.15+id*5.7+uTime*.35*(h21(vec2(id,3.))-.5),id*3.1)); float on=step(1.-den*.93,cut+.05)*(1.-smoothstep(.26,.34,abs(fract(row)-.5))); y=max(y,on*step(.42,den+cut*.3)); o=max(o,on); }
  return mix(mix(c,vec3(.80,.52,.22),o*uNight),vec3(1.,.80,.30),y*uNight); }`;
const V = /* glsl */ `varying vec3 vWp; varying vec2 vUv; void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const mat = (frag: string, extra: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: HEAD + frag, uniforms: { ...U, ...extra }, ...o });

export function makeWater(scene: THREE.Scene) {
  const N = 256, S = 48, data = new Uint16Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) data[j * N + i] = THREE.DataUtils.toHalfFloat(land(((i + 0.5) / N) * 2 * S - S, ((j + 0.5) / N) * 2 * S - S));
  const tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  // --- sea
  const g = new THREE.PlaneGeometry(700, 700, 1, 1); g.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(g, mat(/* glsl */ `
    uniform sampler2D tH; varying vec2 vUv;
    void main(){
      vec2 p=vWp.xz; vec2 uv=p/${(2 * S).toFixed(1)}+.5; float r=length(p); float inb=step(max(abs(p.x),abs(p.y)),${(S - 1).toFixed(1)});
      float h=mix(-4.5,texture2D(tH,uv).x,inb); float d=uSea-h; if(d<-.02) discard;
      float n=vn(p*.35+uTime*.05);
      float band=smoothstep(.42,.46,d+n*.25)*.38+smoothstep(1.25,1.3,d+n*.5)*.34+smoothstep(2.9,3.,d+n*.7)*.28;
      vec3 c=mix(uShallow,uDeep,band);
      // rows that follow the shore, and walk with the tide
      float ph=d*2.6+uTide*uTime*.32+vn(p*.5)*.5; float row=abs(fract(ph)-.5); float cut=vn(vec2(atan(p.y,p.x)*26.,floor(ph)*3.7));
      float near=1.-smoothstep(1.1,2.1,d); float line=(1.-smoothstep(.06,.10,row))*step(.38,cut)*near;
      // open water: short gouged strokes in rows
      float far=smoothstep(1.4,2.6,d); vec2 dir=p/max(r,.01); float q=r*.42+sin(atan(p.y,p.x)*9.+floor(r*.42)*1.7+uTime*.35)*.28+vn(p*.12)*.5; float id=floor(q);
      float s=abs(fract(q)-.5); float gate=vn(dir*(r*.16)+vec2(id*7.3+uTime*.09,id*2.1)); float w=mix(.05,.16,smoothstep(.6,.85,gate));
      float stroke=(1.-smoothstep(w,w+.05,s))*step(.6,gate)*far*(1.-smoothstep(70.,190.,r))*smoothstep(5.,15.,length(cameraPosition-vWp));
      // sun or moon laid on the water in dashes
      vec3 L=mix(uSun,uMoon,step(.5,uNight)); vec3 v=normalize(cameraPosition-vWp); vec2 vd=normalize(-v.xz),ld=normalize(L.xz+1e-4); float path=smoothstep(.985-.02*vn(vec2(p.y,p.x*.2)),.999,dot(vd,ld))*step(.45,vn(vec2(p.x*.25+uTime*.1,p.y*1.3+uTime*.4)))*smoothstep(8.,30.,length(cameraPosition-vWp));
      vec3 foam=mix(uPaper,uPaper*vec3(.62,.74,.98),uNight*.75);
      c=mix(c,mix(uShallow,foam,.55),stroke*.8); c=mix(c,foam,line*.85);
      c=mix(c,mix(vec3(1.,.93,.75),vec3(.95,.97,.86),uNight),path*.8);
      float shelf=step(length(p-vec2(-29.,8.5)),7.6); float edge=(1.-.8*shelf)*(.10+.07*sin(uTime*.9+atan(p.y,p.x)*9.)+.08*vn(p*1.7+uTime*.2)); float f=1.-step(edge,d); c=mix(c,foam,f);
      if(uRain>.05){vec2 gq=p*1.4; vec2 gi=floor(gq); float ph2=fract(uTime*1.3+h21(gi)); float rr=length(fract(gq)-.5); c=mix(c,foam,(1.-smoothstep(.02,.05,abs(rr-ph2*.42)))*(1.-ph2)*uRain*step(.5,h21(gi+3.)));}
      c=lampOn(c); float fz=smoothstep(60.,300.,length(cameraPosition-vWp)); c=mix(c,uLow,fz*.8);
      gl_FragColor=vec4(c,mix(.62,1.,smoothstep(.0,.9,d+f)));
    }`, { tH: { value: tex } }, { transparent: true }));
  seaMesh.renderOrder = 2; seaMesh.frustumCulled = false; scene.add(seaMesh);
  // --- stream
  const pts: { x: number; z: number; l: number }[] = []; let L = 0;
  for (let i = 0; i < STREAM.length - 1; i++) { const p = STREAM[i], q = STREAM[i + 1], len = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(len / 0.5); for (let k = 0; k < n; k++) { const t = k / n; pts.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, l: L + len * t }); } L += len; }
  const pos: number[] = [], uvs: number[] = [], idx: number[] = []; let yy = 99;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], n = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / n, nz = (b.x - a.x) / n, w = 1.35; yy = Math.min(yy, land(p.x, p.z) + 0.3); for (const s of [-1, 1]) { pos.push(p.x + nx * w * s, yy, p.z + nz * w * s); uvs.push(p.l, s * w); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); sg.setIndex(idx);
  const stream = new THREE.Mesh(sg, mat(/* glsl */ `varying vec2 vUv; void main(){ if(vWp.y<uSea+.02) discard;
    float v=vUv.y+sin(vUv.x*.8)*.12; float lane=floor(v*3.); float f=abs(fract(v*3.)-.5); float g=vn(vec2(vUv.x*.55-uTime*2.2-lane*3.1,lane*5.));
    vec3 c=mix(uShallow,uDeep,.32); vec3 foam=mix(uPaper,uPaper*vec3(.62,.74,.98),uNight*.75); c=mix(c,foam,smoothstep(.03,-.03,f-.2*smoothstep(.45,.75,g))*step(.45,g)*(1.-smoothstep(16.,30.,length(cameraPosition-vWp))*.8)); c=lampOn(c); gl_FragColor=vec4(c,1.);}`, {}, { side: THREE.DoubleSide })); scene.add(stream);
  // --- standing water
  const ring = (drip: boolean) => mat(/* glsl */ `varying vec2 vUv; uniform float uSeed; void main(){ if(vWp.y<uSea+.01) discard; vec2 p=vUv-.5; float r=length(p)*2.; if(r>1.) discard;
    vec3 c=mix(uShallow,uDeep,.18+.25*step(r,.62)); vec3 foam=mix(uPaper,uPaper*vec3(.62,.74,.98),uNight*.75);
    ${drip ? `float ph=fract(uTime/1.15); float R=ph*1.0; float k=(1.-smoothstep(.02,.05,abs(r-R)))+(1.-smoothstep(.02,.045,abs(r-R*.55)))*.8; c=mix(c,foam,min(1.,k)*(1.-ph));` : `float k=1.-smoothstep(.0,.035,abs(fract(r*3.2-uTime*.02+uSeed)-.5)-.0); float a=atan(p.y,p.x); k*=step(.35,vn(vec2(a*2.+floor(r*3.2)*4.,uSeed*9.))); c=mix(c,foam,k*.75);`}
    c=lampOn(c); gl_FragColor=vec4(c,1.);}`, { uSeed: { value: Math.random() } });
  for (const p of POOLS) { const m = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.98, 40), ring(false)); m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.56, p.z); scene.add(m); }
  const dp = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), ring(true)); dp.rotation.x = -Math.PI / 2; dp.position.set(WATERS.tiki.x, land(WATERS.tiki.x, WATERS.tiki.z) + 0.05, WATERS.tiki.z); scene.add(dp);
  // --- drops from the roof of the cave
  const flat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09, 0).scale(1, 2.4, 1), flat, 5); drops.frustumCulled = false; scene.add(drops);
  // --- claws on the breaking rocks
  const clawG = new THREE.ConeGeometry(0.3, 1.7, 6, 5).translate(0, 0.75, 0), cp = clawG.attributes.position; for (let i = 0; i < cp.count; i++) { const y = Math.max(0, cp.getY(i)); cp.setX(i, cp.getX(i) + y * y * 0.34); cp.setY(i, cp.getY(i) - y * y * y * 0.06); }
  const claws = new THREE.InstancedMesh(clawG, new THREE.MeshBasicMaterial({ color: "#ffffff" }), 90); claws.frustumCulled = false; scene.add(claws);
  // --- rain
  const rainN = 420, rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 1.5, 0.025), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75 }), rainN); rain.frustumCulled = false; rain.renderOrder = 4; scene.add(rain);
  const R = Array.from({ length: rainN }, () => [Math.random() * 40 - 20, Math.random() * 14, Math.random() * 40 - 20]);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler(), foam = new THREE.Color();
  const rocks = [[27, -22.5], [29.4, -19], [24.6, -26], [31, -23.6], [29, -26]];
  return {
    update(t: number, sea: number, focus: THREE.Vector3, wet: number) {
      seaMesh.position.y = sea; foam.set("#f3e8cf").lerp(new THREE.Color("#93add8"), U.uNight.value * 0.75);
      (claws.material as THREE.MeshBasicMaterial).color.copy(foam); flat.color.copy(foam).lerp(U.uShallow.value, 0.3); (rain.material as THREE.MeshBasicMaterial).color.copy(foam);
      const y0 = land(WATERS.tiki.x, WATERS.tiki.z);
      for (let i = 0; i < 5; i++) { const per = i ? 2.3 + i * 0.37 : 1.15, k = ((t + i * 0.7) / per) % 1, fall = k < 0.45 ? 0 : (k - 0.45) / 0.55, x = WATERS.tiki.x + (i ? Math.sin(i * 2.4) * 1.9 : 0), z = WATERS.tiki.z + (i ? Math.cos(i * 2.4) * 1.5 : 0); P.set(x, y0 + 4.3 - fall * fall * 4.3, z); const s = k < 0.45 ? k / 0.45 : 1; Z.set(s, s, s); drops.setMatrixAt(i, M.compose(P, Q.identity(), Z)); }
      drops.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 90; i++) {
        const r = rocks[i % 5], sp = ((i * 7919) % 97) / 97, ph = (t * 0.3 + (i % 5) * 0.23) % 1, late = Math.min(1, Math.max(0, ph * 1.5 - sp * 0.12)), an = Math.atan2(r[1], r[0]) + (sp - 0.5) * 2.7, up = Math.sin(late * Math.PI), rad = 1.75 + ((i * 13) % 11) / 11 * 0.7;
        P.set(r[0] + Math.cos(an) * rad, sea - 0.25, r[1] + Math.sin(an) * rad); const s = Math.max(0.001, up * (0.55 + ((i * 31) % 17) / 17 * 0.95)); Z.set(s * 0.95, s * 1.25, s * 0.95); E.set(0, -an + Math.PI, 0.25 - late * 0.75, "YXZ"); claws.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), Z));
      }
      claws.instanceMatrix.needsUpdate = true;
      rain.visible = wet > 0.05; if (rain.visible) { const n = Math.floor(rainN * wet); rain.count = n; for (let i = 0; i < n; i++) { const q = R[i]; P.set(focus.x + q[0], focus.y - 3 + ((q[1] - t * 19) % 14 + 14) % 14, focus.z + q[2]); Z.set(1, 1, 1); E.set(0, 0, 0.09); rain.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), Z)); } rain.instanceMatrix.needsUpdate = true; }
    },
  };
}
