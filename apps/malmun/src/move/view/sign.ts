import * as THREE from 'three/webgpu';
/** Lettering painted on a plate. Sizes in metres. */
export function plate(w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, opt: { lit?: number; scale?: number; clear?: boolean } = {}): THREE.Mesh {
  const c = document.createElement('canvas'), k = opt.scale ?? 220; c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; const m = opt.lit ? new THREE.MeshBasicNodeMaterial({ map: t }) : new THREE.MeshLambertNodeMaterial({ map: t }); if (opt.lit) m.color.setScalar(opt.lit); if (opt.clear) { m.transparent = true; m.alphaTest = 0.02; } const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); return q;
}
export const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", "Helvetica Neue", Arial, sans-serif';
export function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, weight = 700): void { let s = size; do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > max && s > 8); g.fillText(text, x, y); }
