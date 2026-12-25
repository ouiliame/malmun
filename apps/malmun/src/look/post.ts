import * as THREE from 'three/webgpu';
import { exp, float, luminance, mix, pass, renderOutput, screenCoordinate, screenUV, smoothstep, step, uniform, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { air, noise, type N } from './air';

/** The last printing: lights bloom, shadows take one cool ink, and the paper shows a little.
 *  draw() is what the engine calls in place of a plain render. */
export interface Press { /** 2 everything, 1 no bloom and fewer pixels, 0 plain. */ level: number; draw(): void; /** Builds the shaders of everything in the scene without stopping the page. */ warm(): Promise<void>; indoors: N; wake: N }
export function makePress(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera): Press {
  let pipe: THREE.RenderPipeline | null = null, drawn = -1, main: N = null; const ready = () => { if (drawn !== press.level) { pipe?.dispose(); pipe = build(renderer); drawn = press.level; } };
  const press: Press = { level: 2, indoors: uniform(0), wake: uniform(1), draw() {
    if (!press.level) { renderer.render(scene, camera); return; }
    ready(); pipe!.render();
  }, async warm() {
    const culled: THREE.Object3D[] = []; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    try { if (press.level) { ready(); await main.compileAsync(renderer); } else await renderer.compileAsync(scene, camera); } finally { for (const o of culled) o.frustumCulled = true; }
  } };
  const build = (r: THREE.WebGPURenderer): THREE.RenderPipeline => {
    const p = new THREE.RenderPipeline(r), seen: N = (main = pass(scene, camera)), c: N = seen.getTextureNode('output'), lit = press.level > 1 ? c.rgb.add(bloom(c, 0.34, 0.55, 0.92).rgb) : c.rgb, l = luminance(lit), ink = mix(air.shade, vec3(0.16, 0.18, 0.3), 0.35);
    const shaded = mix(lit, ink.mul(l.mul(1.5).add(0.012)), smoothstep(0.22, 0, l).mul((air.dark as N).mul(0.14).add(0.08)).mul(float(1).sub(press.indoors.mul(0.6)))), rich = mix(vec3(luminance(shaded)), shaded, 1.14).max(0).pow(1.1).mul(1.06), from: N = screenUV.sub(0.5), edge = float(1).sub(from.dot(from).mul((air.dark as N).mul(0.12).add(0.08))), paper = noise(screenCoordinate.xy.div(256)).b.sub(0.5).mul(0.028).add(noise(screenCoordinate.xy.div(610)).g.sub(0.5).mul(0.022)).add(1);
    // The engine's neutral curve takes the grey out of dark colours and turns brick to orange. This one leaves the palette alone and only bends what is brighter than paper.
    const x = rich.mul(edge).mul(paper).mul(press.wake), knee = 0.66, soft = mix(x, float(1).sub(exp(x.sub(knee).max(0).div(1 - knee).negate())).mul(1 - knee).add(knee), step(knee, x)); p.outputColorTransform = false; p.outputNode = renderOutput(vec4(soft, 1), THREE.NoToneMapping, THREE.SRGBColorSpace); return p;
  };
  return press;
}
