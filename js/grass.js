import * as THREE from 'three';
import { CFG } from './config.js';
import { setInst, rand } from './util.js';
import { mergeParts, part } from './geo.js';

const T = CFG.world.tile;
const N = CFG.world.grassCount;

// 草丛：位置在 [0,T)² 的方块里随机，渲染时以玩家为中心做环形回绕，
// 所以地面看起来无限延展，但实例数固定。
export function createGrass(scene) {
  const geo = mergeParts([
    part(new THREE.ConeGeometry(0.13, 0.95, 3), 0xffffff, 0, 0.47, 0),
    part(new THREE.ConeGeometry(0.11, 0.7, 3), 0xffffff, 0.2, 0.35, 0.08),
    part(new THREE.ConeGeometry(0.11, 0.76, 3), 0xffffff, -0.18, 0.38, -0.1),
    part(new THREE.ConeGeometry(0.1, 0.6, 3), 0xffffff, 0.04, 0.3, -0.22),
    part(new THREE.ConeGeometry(0.1, 0.66, 3), 0xffffff, -0.06, 0.33, 0.22),
  ]);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const bx = new Float32Array(N), bz = new Float32Array(N);
  const rot = new Float32Array(N), sc = new Float32Array(N);
  const cut = new Float32Array(N);     // 0 = 完好，1 = 刚被割掉
  const regrow = new Float32Array(N);  // 距离开始重新生长还有多久

  const greens = [0x4f9a35, 0x5fae3d, 0x46892f, 0x74bd4a, 0x3f7d2b, 0x86c552];
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    bx[i] = Math.random() * T;
    bz[i] = Math.random() * T;
    rot[i] = Math.random() * Math.PI * 2;
    sc[i] = rand(0.75, 1.45);
    mesh.setColorAt(i, c.set(greens[(Math.random() * greens.length) | 0]));
  }
  scene.add(mesh);

  const arr = mesh.instanceMatrix.array;
  const wrapX = (i, x) => bx[i] + T * Math.round((x - bx[i]) / T);
  const wrapZ = (i, z) => bz[i] + T * Math.round((z - bz[i]) / T);

  function update(dt, px, pz, time) {
    for (let i = 0; i < N; i++) {
      let h = 1;
      if (cut[i] > 0) {
        regrow[i] -= dt;
        if (regrow[i] <= 0) cut[i] = Math.max(0, cut[i] - dt * 0.6);
        h = 1 - cut[i] * 0.9;
      }
      const s = sc[i];
      setInst(arr, i, wrapX(i, px), 0, wrapZ(i, pz), rot[i] + Math.sin(time * 1.8 + i) * 0.08, s, s * h, s);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // 斩击扫过的草被割掉，过一会儿重新长出来
  function mow(x, z, r) {
    const r2 = r * r;
    for (let i = 0; i < N; i++) {
      const dx = wrapX(i, x) - x, dz = wrapZ(i, z) - z;
      if (dx * dx + dz * dz < r2) {
        cut[i] = 1;
        regrow[i] = rand(9, 14);
      }
    }
  }

  function reset() {
    cut.fill(0);
    regrow.fill(0);
  }

  return { update, mow, reset };
}
