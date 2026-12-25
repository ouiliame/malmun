import * as THREE from 'three/webgpu';
import { exp, float, getViewPosition, luminance, mix, pass, renderOutput, screenCoordinate, screenUV, smoothstep, step, uniform, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { air, noise, type N } from '../../look/air';

/** How a remembered childhood is printed: more light, warm where the light falls, plum in the shade, and a soft halo round what is bright. */
export function makePrint(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const light = uniform(1.4) as N, inside = uniform(0) as N, sleepy = uniform(0) as N, pool = { at: uniform(new THREE.Vector3()) as N, wide: uniform(1.6) as N, deep: uniform(0) as N }, back = uniform(camera.projectionMatrixInverse) as N, stand = uniform(camera.matrixWorld) as N; let pipe: THREE.RenderPipeline | null = null, main: N = null, drawn = -1;
  const self = {
    /** 2 everything, 1 no halo, 0 plain. */ level: 2, light, inside, /** 1 with the eyes shut. */ sleepy,
    /** One lamp in the evening: where it hangs, how far it reaches in metres, and how much darker the rest of the room is, 0..1. */ pool,
    draw() { if (!self.level) { renderer.render(scene, camera); return; } ready(); pipe!.render(); },
    async warm() { const all: THREE.Object3D[] = []; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; all.push(o); } }); try { if (self.level) { ready(); await main.compileAsync(renderer); } else await renderer.compileAsync(scene, camera); } finally { for (const o of all) o.frustumCulled = true; } },
  };
  const ready = () => { if (drawn !== self.level) { pipe?.dispose(); pipe = build(); drawn = self.level; } };
  const build = (): THREE.RenderPipeline => {
    const p = new THREE.RenderPipeline(renderer), seen: N = (main = pass(scene, camera)), c: N = seen.getTextureNode('output'), lit: N = self.level > 1 ? c.rgb.add(bloom(c, 0.34, 0.7, 1.12).rgb) : c.rgb, at: N = stand.mul(vec4(getViewPosition(screenUV, seen.getTextureNode('depth').r, back), 1)).xyz, off: N = at.sub(pool.at).mul(vec3(1, 0.8, 1)), fall: N = exp(off.dot(off).div(pool.wide.mul(pool.wide)).negate()), lamp: N = mix(vec3(1), mix(vec3(0.42, 0.36, 0.42), vec3(1.2, 1.05, 0.84), fall), pool.deep), x: N = lit.mul(light).mul(lamp);
    // Shade is a colour. By day it leans to plum out of doors and to honey in a room; by night it goes back to ink.
    const l = luminance(x), shade = mix(mix(vec3(1.05, 0.985, 1.0), vec3(1.12, 0.97, 0.88), inside), vec3(0.9, 0.97, 1.16), (air.dark as N).mul(0.8).mul(float(1).sub(inside))), sun = vec3(1.055, 1.0, 0.925), toned = x.mul(mix(shade, sun, smoothstep(0.06, 0.62, l)));
    const lifted = toned.add(vec3(0.020, 0.014, 0.026).mul(smoothstep(0.32, 0, l)).mul(float(1).sub((air.dark as N).mul(0.6)))), rich = mix(vec3(luminance(lifted)), lifted, mix(float(1.2), float(1.12), inside)).max(0).pow(1.05);
    const from: N = screenUV.sub(0.5), r2 = from.dot(from), edge = mix(vec3(1), vec3(0.8, 0.74, 0.76), smoothstep(0.16, 0.62, r2)), lid = smoothstep(float(0.62).sub(sleepy.mul(0.72)), float(0.5).sub(sleepy.mul(0.72)), from.y.abs()), paper = noise(screenCoordinate.xy.div(256)).b.sub(0.5).mul(0.03).add(noise(screenCoordinate.xy.div(610)).g.sub(0.5).mul(0.024)).add(1);
    const y = rich.mul(edge).mul(paper).mul(lid), knee = 0.62, soft = mix(y, float(1).sub(exp(y.sub(knee).max(0).div(1 - knee).negate())).mul(1 - knee).add(knee), step(knee, y));
    p.outputColorTransform = false; p.outputNode = renderOutput(vec4(soft, 1), THREE.NoToneMapping, THREE.SRGBColorSpace); return p;
  };
  return self;
}
export type Print = ReturnType<typeof makePrint>;
