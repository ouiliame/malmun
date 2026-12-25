import { expect, it } from 'vitest';
import { MeshBasicNodeMaterial, type BatchedMesh, type InstancedBufferGeometry } from 'three/webgpu';
import { EACH, makeBatch } from '../../src/people/bodies/batch';
import { model } from '../../src/people/bodies/shape';
type Inside = { _instanceInfo: { visible: boolean; geometryIndex: number }[]; _maxVertexCount: number };
const seen = (m: BatchedMesh) => (m as unknown as Inside)._instanceInfo.flatMap((x, i) => (x.visible ? [[Math.floor(i / EACH), x.geometryIndex]] : []));
it('draws each person in their own clothes, by row, and forgets what they took off', () => {
  const b = makeBatch('test', 4, 200, new MeshBasicNodeMaterial()); for (const k of ['tee', 'coat', 'hands'] as const) b.add(k, model(k, 0.3)); // Two hundred points is too few on purpose: it has to grow.
  b.begin(); b.wear(2, 'tee'); b.wear(2, 'hands'); b.wear(0, 'coat'); b.end(); expect(seen(b.mesh)).toEqual([[0, 1], [2, 0], [2, 2]]); expect(b.shown).toBe(3); expect(b.mesh.visible).toBe(true);
  b.begin(); b.wear(2, 'coat'); b.end(); expect(seen(b.mesh)).toEqual([[2, 1]]); b.begin(); b.end(); expect(seen(b.mesh)).toEqual([]); expect(b.mesh.visible).toBe(false);
  const g = model('coat', 0.3) as InstancedBufferGeometry, r = b.mesh.getGeometryRangeAt(1)!, all = b.mesh.geometry.getAttribute('position').array; expect([...all.slice(r.vertexStart * 3, r.vertexStart * 3 + 30)]).toEqual([...g.getAttribute('position').array.slice(0, 30)]);
});
