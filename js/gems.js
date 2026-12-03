import * as THREE from 'three';
import { CFG } from './config.js';
import { setInst, rand } from './util.js';

const MAX = CFG.gem.max;
const TIERS = [new THREE.Color(0x34e0a1), new THREE.Color(0x5ab0ff), new THREE.Color(0xffc93c)];

// 经验宝石：值越大越值钱（绿 < 蓝 < 金）
const tierOf = (v) => (v >= 30 ? 2 : v >= 6 ? 1 : 0);

export function createGems(scene) {
  const mesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0x2a2a2a }),
    MAX,
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < MAX; i++) mesh.setColorAt(i, white);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

  const x = new Float32Array(MAX), z = new Float32Array(MAX);
  const val = new Float32Array(MAX), spd = new Float32Array(MAX);
  const pulled = new Uint8Array(MAX);
  let n = 0;

  function paint(i, v) {
    const c = TIERS[tierOf(v)];
    const a = mesh.instanceColor.array, o = i * 3;
    a[o] = c.r; a[o + 1] = c.g; a[o + 2] = c.b;
    mesh.instanceColor.needsUpdate = true;
  }

  function spawn(px, pz, value) {
    if (n >= MAX) {
      // 场上已经堆满：并进最早的一颗，不浪费经验
      val[0] += value;
      paint(0, val[0]);
      return;
    }
    const i = n++;
    x[i] = px + rand(-0.35, 0.35);
    z[i] = pz + rand(-0.35, 0.35);
    val[i] = value;
    spd[i] = 0;
    pulled[i] = 0;
    paint(i, value);
  }

  function remove(i) {
    const l = --n;
    if (i === l) return;
    x[i] = x[l]; z[i] = z[l]; val[i] = val[l]; spd[i] = spd[l]; pulled[i] = pulled[l];
    const a = mesh.instanceColor.array, p = i * 3, q = l * 3;
    a[p] = a[q]; a[p + 1] = a[q + 1]; a[p + 2] = a[q + 2];
  }

  function update(dt, px, pz, time, pickupR, onCollect) {
    const pr2 = pickupR * pickupR;
    const arr = mesh.instanceMatrix.array;
    for (let i = n - 1; i >= 0; i--) {
      const dx = px - x[i], dz = pz - z[i];
      const d2 = dx * dx + dz * dz;
      if (!pulled[i] && d2 < pr2) pulled[i] = 1;

      if (pulled[i]) {
        const d = Math.sqrt(d2) || 0.001;
        spd[i] = Math.min(34, spd[i] + 70 * dt);
        const step = spd[i] * dt;
        if (d <= Math.max(CFG.gem.collectR, step)) {
          onCollect(val[i]);
          remove(i);
          continue;
        }
        x[i] += (dx / d) * step;
        z[i] += (dz / d) * step;
      }

      const tier = tierOf(val[i]);
      const s = tier === 2 ? 1.7 : tier === 1 ? 1.3 : 1;
      const y = 0.45 + Math.sin(time * 4 + i) * 0.12;
      setInst(arr, i, x[i], y, z[i], time * 3 + i, s, s * 1.25, s);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function clear() {
    n = 0;
    mesh.count = 0;
  }

  return {
    get count() { return n; },
    spawn, update, clear,
  };
}
