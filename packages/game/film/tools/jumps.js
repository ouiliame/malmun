// film/shoot SHOT --jumps: plays the shot without a picture and lists whoever is somewhere else from one step of the game to the next: [second, who and what, centimetres].
// Motion blur shows such a jump as two pictures of the same hand. A jump that nobody can see, in the dark or outside the frame, is all right.
(async () => { const S = stage, N = S.shot.seconds * 60 | 0, was = new Map(), out = []; const J = ['handL','handR','footL','footR','head','hips'];
 S.after(t => { if (t < 0) return; const put = (k, p, lim) => { const w = was.get(k); if (w) { const d = Math.hypot(p[0]-w.p[0], p[1]-w.p[1], p[2]-w.p[2]); if (d > lim && d > 5 * w.d + 0.004) out.push([+t.toFixed(3), k, +(d*100).toFixed(1)]); w.p = p; w.d = d; } else was.set(k, { p, d: 0 }); };
  for (const p of S.cast.values()) { if (p.h.hidden || !p.h.fig) continue; for (const j of J) { let q; try { q = p.h.joint(j); } catch { continue; } if (q) put(p.name + '.' + j, [...q], 0.012); } }
  S.v.scene.children.forEach((g, i) => { if (/^people (dish|thing|bun|cup|glass|coin|newspaper|kid|bread|photo|boat|cushion)/.test(g.name) && g.visible) put(g.name + i, [g.position.x, g.position.y, g.position.z], 0.02); });
 }); S.samples = 0; for (let i = 0; i < N; i++) { S.frame(i); } return JSON.stringify(out.slice(0, 60)); })()
