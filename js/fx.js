import * as THREE from 'three';
import { CFG } from './config.js';
import { setInst, easeOut, rand } from './util.js';

// 打击反馈：斩击弧光、碎片粒子、伤害数字、镜头震动
export function createFx(scene, camera, layer) {
  // ---- 斩击弧光 ----
  const arcGeoCache = new Map();
  function arcGeo(half) {
    const key = Math.round(half * 100);
    let g = arcGeoCache.get(key);
    if (!g) {
      g = new THREE.RingGeometry(0.35, 1, half >= Math.PI - 1e-3 ? 48 : 28, 1, -half, half * 2);
      g.rotateX(-Math.PI / 2);   // 放平到 XZ 平面，扇形中心朝 +X
      arcGeoCache.set(key, g);
    }
    return g;
  }

  const arcs = [];
  for (let i = 0; i < CFG.fx.slashes; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(arcGeo(1), mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    arcs.push({ mesh, mat, t: 0, dur: 0.2, range: 1, active: false });
  }
  let arcCursor = 0;

  function slash(x, z, dx, dz, range, half, color, dur) {
    const a = arcs[arcCursor];
    arcCursor = (arcCursor + 1) % arcs.length;
    a.mesh.geometry = arcGeo(half);
    a.mesh.position.set(x, 0.55, z);
    a.mesh.rotation.y = Math.atan2(-dz, dx);   // 让扇形中心指向 (dx, dz)
    a.mat.color.set(color);
    a.t = 0; a.dur = dur; a.range = range; a.active = true;
    a.mesh.visible = true;
  }

  // ---- 碎片粒子 ----
  const P = CFG.fx.particles;
  const pMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    P,
  );
  pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pMesh.frustumCulled = false;
  pMesh.count = 0;
  scene.add(pMesh);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < P; i++) pMesh.setColorAt(i, white);
  pMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

  const px = new Float32Array(P), py = new Float32Array(P), pz = new Float32Array(P);
  const vx = new Float32Array(P), vy = new Float32Array(P), vz = new Float32Array(P);
  const life = new Float32Array(P), maxLife = new Float32Array(P);
  let pn = 0;
  const tmpColor = new THREE.Color();

  function burst(x, y, z, color, count, speed) {
    tmpColor.set(color);
    const ca = pMesh.instanceColor.array;
    for (let k = 0; k < count && pn < P; k++) {
      const i = pn++;
      const a = Math.random() * Math.PI * 2, s = rand(0.4, 1) * speed;
      px[i] = x; py[i] = y; pz[i] = z;
      vx[i] = Math.cos(a) * s; vz[i] = Math.sin(a) * s; vy[i] = rand(3, 7);
      life[i] = maxLife[i] = rand(0.35, 0.7);
      const o = i * 3;
      ca[o] = tmpColor.r; ca[o + 1] = tmpColor.g; ca[o + 2] = tmpColor.b;
    }
    pMesh.instanceColor.needsUpdate = true;
  }

  // ---- 伤害数字（DOM 池）----
  const nums = [];
  for (let i = 0; i < CFG.fx.numbers; i++) {
    const el = document.createElement('span');
    el.className = 'dmg';
    el.style.display = 'none';
    layer.appendChild(el);
    nums.push({ el, x: 0, y: 0, z: 0, t: 0, dur: 0.6, active: false });
  }
  let numCursor = 0;

  function number(x, y, z, text, crit) {
    const o = nums[numCursor];
    numCursor = (numCursor + 1) % nums.length;
    o.x = x + rand(-0.3, 0.3);
    o.y = y;
    o.z = z + rand(-0.3, 0.3);
    o.t = 0;
    o.dur = crit ? 0.8 : 0.6;
    o.active = true;
    o.el.textContent = text;
    o.el.className = crit ? 'dmg crit' : 'dmg';
    o.el.style.display = 'block';
  }

  const v = new THREE.Vector3();

  let trauma = 0;
  function shake(a) {
    trauma = Math.min(1, trauma + a);
  }

  function update(dt) {
    for (const a of arcs) {
      if (!a.active) continue;
      a.t += dt;
      const p = a.t / a.dur;
      if (p >= 1) {
        a.active = false;
        a.mesh.visible = false;
        continue;
      }
      a.mesh.scale.setScalar(a.range * (0.5 + 0.5 * easeOut(p)));
      a.mat.opacity = 0.9 * (1 - p);
    }

    const arr = pMesh.instanceMatrix.array;
    const ca = pMesh.instanceColor.array;
    for (let i = pn - 1; i >= 0; i--) {
      life[i] -= dt;
      if (life[i] <= 0) {
        const l = --pn;
        if (i !== l) {
          px[i] = px[l]; py[i] = py[l]; pz[i] = pz[l];
          vx[i] = vx[l]; vy[i] = vy[l]; vz[i] = vz[l];
          life[i] = life[l]; maxLife[i] = maxLife[l];
          ca[i * 3] = ca[l * 3]; ca[i * 3 + 1] = ca[l * 3 + 1]; ca[i * 3 + 2] = ca[l * 3 + 2];
        }
        continue;
      }
      vy[i] -= 22 * dt;
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      if (py[i] < 0.1) {
        py[i] = 0.1;
        vy[i] *= -0.35;
        vx[i] *= 0.7; vz[i] *= 0.7;
      }
      const s = 0.35 + 0.65 * (life[i] / maxLife[i]);
      setInst(arr, i, px[i], py[i], pz[i], life[i] * 9, s, s, s);
    }
    pMesh.count = pn;
    pMesh.instanceMatrix.needsUpdate = true;
    pMesh.instanceColor.needsUpdate = true;

    const w = window.innerWidth, h = window.innerHeight;
    for (const o of nums) {
      if (!o.active) continue;
      o.t += dt;
      const p = o.t / o.dur;
      if (p >= 1) {
        o.active = false;
        o.el.style.display = 'none';
        continue;
      }
      v.set(o.x, o.y + p * 1.4, o.z).project(camera);
      const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
      o.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%) scale(${(1 + (1 - p) * 0.25).toFixed(2)})`;
      o.el.style.opacity = (1 - p * p).toFixed(2);
    }

    trauma = Math.max(0, trauma - dt * 2.2);
  }

  function clear() {
    for (const a of arcs) { a.active = false; a.mesh.visible = false; }
    for (const o of nums) { o.active = false; o.el.style.display = 'none'; }
    pn = 0;
    pMesh.count = 0;
    trauma = 0;
  }

  return {
    get trauma() { return trauma; },
    slash, burst, number, shake, update, clear,
  };
}
