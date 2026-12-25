import * as THREE from 'three/webgpu';

/** Everybody who shares a material, drawn in one call however many coats and haircuts they wear.
 *  Each person owns EACH places in the list, so the number of a drawn piece divided by EACH is the person's row in the table of bones. */
export const EACH = 20;
export interface Batch { mesh: THREE.BatchedMesh; has(id: string): boolean; add(id: string, g: THREE.BufferGeometry): void; /** Between begin and end, name what each person wears. */ begin(): void; wear(row: number, id: string): void; end(): void; readonly shown: number }
export function makeBatch(name: string, people: number, vertices: number, material: THREE.Material): Batch {
  const mesh = new THREE.BatchedMesh(people * EACH, vertices, vertices * 6, material), ids = new Map<string, number>(), worn = new Int16Array(people * EACH).fill(-1), want = new Int16Array(people * EACH), fill = new Uint8Array(people), made: number[] = []; let room = vertices, used = 0, shown = 0;
  mesh.name = `people ${name}`; mesh.perObjectFrustumCulled = false; mesh.sortObjects = false; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.matrixAutoUpdate = false;
  return {
    mesh, has: id => ids.has(id), get shown() { return shown; },
    add(id, g) {
      const n = g.getAttribute('position').count; if (used + n > room) { room = Math.ceil((used + n) * 1.4); mesh.setGeometrySize(room, room * 6); } used += n; ids.set(id, mesh.addGeometry(g)); g.dispose();
      if (!made.length) for (let i = 0; i < people * EACH; i++) { made.push(mesh.addInstance(0)); mesh.setVisibleAt(i, false); }
    },
    begin() { want.fill(-1); fill.fill(0); shown = 0; },
    wear(row, id) { const g = ids.get(id); if (g === undefined || fill[row] >= EACH) return; want[row * EACH + fill[row]++] = g; shown++; },
    end() {
      for (let i = 0; i < want.length; i++) { const w = want[i], was = worn[i]; if (w === was) continue; if (w < 0) mesh.setVisibleAt(i, false); else { mesh.setGeometryIdAt(i, w); if (was < 0) mesh.setVisibleAt(i, true); } worn[i] = w; }
      mesh.visible = shown > 0;
    },
  };
}
