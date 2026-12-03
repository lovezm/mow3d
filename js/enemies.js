import * as THREE from 'three';
import { CFG } from './config.js';
import { setInst } from './util.js';
import { mergeParts, part } from './geo.js';

const MAX = CFG.enemy.max;
const TYPES = CFG.enemy.types;

// 怪物互相推开用的均匀网格（只覆盖玩家周围一圈）
const CELL = 2.5;
const GRID = 30;
const CELLS = GRID * GRID;

function bodyGeo() {
  return mergeParts([
    part(new THREE.SphereGeometry(0.55, 9, 7), 0xffffff, 0, 0.55, 0, 1, 0.95, 1),
    part(new THREE.ConeGeometry(0.13, 0.36, 5), 0x3a2a2a, -0.26, 1.08, 0.05),
    part(new THREE.ConeGeometry(0.13, 0.36, 5), 0x3a2a2a, 0.26, 1.08, 0.05),
  ]);
}

function eyesGeo() {
  return mergeParts([
    part(new THREE.SphereGeometry(0.13, 8, 6), 0xffffff, -0.2, 0.68, 0.44),
    part(new THREE.SphereGeometry(0.13, 8, 6), 0xffffff, 0.2, 0.68, 0.44),
    part(new THREE.SphereGeometry(0.065, 6, 5), 0x111111, -0.2, 0.68, 0.55),
    part(new THREE.SphereGeometry(0.065, 6, 5), 0x111111, 0.2, 0.68, 0.55),
  ]);
}

// 怪物群：结构化数组 + InstancedMesh，360 只也只占 3 次 draw call
export function createEnemies(scene) {
  const body = new THREE.InstancedMesh(
    bodyGeo(),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    MAX,
  );
  const eyes = new THREE.InstancedMesh(eyesGeo(), new THREE.MeshBasicMaterial({ vertexColors: true }), MAX);
  const shGeo = new THREE.CircleGeometry(1, 14);
  shGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.InstancedMesh(
    shGeo,
    new THREE.MeshBasicMaterial({ color: 0x0b1a08, transparent: true, opacity: 0.28, depthWrite: false }),
    MAX,
  );

  for (const m of [body, eyes, shadow]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < MAX; i++) body.setColorAt(i, white);
  body.instanceColor.setUsage(THREE.DynamicDrawUsage);

  const typeColor = TYPES.map((t) => new THREE.Color(t.color));

  const x = new Float32Array(MAX), z = new Float32Array(MAX);
  const kx = new Float32Array(MAX), kz = new Float32Array(MAX);   // 击退速度
  const hp = new Float32Array(MAX), flash = new Float32Array(MAX);
  const atkCd = new Float32Array(MAX), dmg = new Float32Array(MAX), yaw = new Float32Array(MAX);
  const type = new Uint8Array(MAX);

  const cellOf = new Int32Array(MAX);
  const cellStart = new Uint16Array(CELLS + 1);
  const cursor = new Uint16Array(CELLS + 1);
  const sorted = new Uint16Array(MAX);
  let n = 0;

  function spawn(t, px, pz, hpMul, dmgMul) {
    if (n >= MAX) return false;
    const i = n++;
    x[i] = px; z[i] = pz; kx[i] = 0; kz[i] = 0;
    type[i] = t;
    hp[i] = TYPES[t].hp * hpMul;
    flash[i] = 0;
    atkCd[i] = 0.4;
    dmg[i] = TYPES[t].dmg * dmgMul;
    yaw[i] = 0;
    return true;
  }

  // 用最后一个元素填补空位（遍历时倒序调用，不会漏掉元素）
  function remove(i) {
    const l = --n;
    if (i === l) return;
    x[i] = x[l]; z[i] = z[l]; kx[i] = kx[l]; kz[i] = kz[l];
    hp[i] = hp[l]; flash[i] = flash[l]; atkCd[i] = atkCd[l]; dmg[i] = dmg[l];
    yaw[i] = yaw[l]; type[i] = type[l];
  }

  function separate(px, pz) {
    if (n < 2) return;
    const half = (GRID * CELL) / 2;
    cellStart.fill(0);
    for (let i = 0; i < n; i++) {
      const cx = Math.floor((x[i] - px + half) / CELL);
      const cz = Math.floor((z[i] - pz + half) / CELL);
      if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID) { cellOf[i] = -1; continue; }
      const c = cz * GRID + cx;
      cellOf[i] = c;
      cellStart[c + 1]++;
    }
    for (let k = 1; k <= CELLS; k++) cellStart[k] += cellStart[k - 1];
    cursor.set(cellStart);
    for (let i = 0; i < n; i++) {
      const c = cellOf[i];
      if (c >= 0) sorted[cursor[c]++] = i;
    }
    for (let i = 0; i < n; i++) {
      const c = cellOf[i];
      if (c < 0) continue;
      const cx = c % GRID, cz = (c / GRID) | 0;
      const ri = TYPES[type[i]].radius;
      for (let oz = -1; oz <= 1; oz++) {
        const nz = cz + oz;
        if (nz < 0 || nz >= GRID) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = cx + ox;
          if (nx < 0 || nx >= GRID) continue;
          const cc = nz * GRID + nx;
          for (let k = cellStart[cc]; k < cellStart[cc + 1]; k++) {
            const j = sorted[k];
            if (j <= i) continue;
            const dx = x[j] - x[i], dz = z[j] - z[i];
            const rr = ri + TYPES[type[j]].radius;
            const d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr) continue;
            if (d2 < 1e-6) { x[j] += 0.02; continue; }
            const d = Math.sqrt(d2);
            const push = (rr - d) * 0.5, ux = dx / d, uz = dz / d;
            x[i] -= ux * push; z[i] -= uz * push;
            x[j] += ux * push; z[j] += uz * push;
          }
        }
      }
    }
  }

  function update(dt, player, time, onHurt) {
    const px = player.x, pz = player.z, pr = player.radius;
    const kd = Math.exp(-dt * 7);

    for (let i = 0; i < n; i++) {
      const T = TYPES[type[i]];
      let dx = px - x[i], dz = pz - z[i];
      const d = Math.hypot(dx, dz);
      if (d > 1e-4) { dx /= d; dz /= d; } else { dx = 0; dz = 1; }
      x[i] += (dx * T.speed + kx[i]) * dt;
      z[i] += (dz * T.speed + kz[i]) * dt;
      kx[i] *= kd;
      kz[i] *= kd;
      yaw[i] = Math.atan2(dx, dz);
      if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - dt * 7);
      if (atkCd[i] > 0) atkCd[i] -= dt;
    }

    separate(px, pz);

    const bArr = body.instanceMatrix.array;
    const eArr = eyes.instanceMatrix.array;
    const sArr = shadow.instanceMatrix.array;
    const cArr = body.instanceColor.array;

    for (let i = 0; i < n; i++) {
      const T = TYPES[type[i]];
      const rr = T.radius + pr;
      const dx = x[i] - px, dz = z[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        // 贴到玩家身上：推出去并造成接触伤害
        const d = Math.sqrt(d2) || 0.001;
        const push = rr - d;
        x[i] += (dx / d) * push;
        z[i] += (dz / d) * push;
        if (atkCd[i] <= 0) {
          atkCd[i] = CFG.enemy.contactCd;
          onHurt(dmg[i]);
        }
      }

      const s = T.scale;
      const f = flash[i];
      const sx = s * (1 + f * 0.22);
      const sy = s * (1 + Math.sin(time * 9 + i * 1.7) * 0.09);
      setInst(bArr, i, x[i], 0, z[i], yaw[i], sx, sy, sx);
      setInst(eArr, i, x[i], 0, z[i], yaw[i], sx, sy, sx);
      setInst(sArr, i, x[i], 0.03, z[i], 0, T.radius * 1.15, 1, T.radius * 1.15);

      const c = typeColor[type[i]];
      const o = i * 3;
      cArr[o] = c.r + (1 - c.r) * f;
      cArr[o + 1] = c.g + (1 - c.g) * f;
      cArr[o + 2] = c.b + (1 - c.b) * f;
    }

    body.count = eyes.count = shadow.count = n;
    body.instanceMatrix.needsUpdate = true;
    eyes.instanceMatrix.needsUpdate = true;
    shadow.instanceMatrix.needsUpdate = true;
    body.instanceColor.needsUpdate = true;
  }

  // 扇形/圆形范围伤害。cosHalf <= -1 表示整圈。
  // rollDmg() 返回 { dmg, crit }；onHit(dmg, crit, x, z)；onKill(typeIdx, x, z)
  function hitArc(cx, cz, range, dx, dz, cosHalf, rollDmg, knock, onHit, onKill) {
    let hits = 0;
    for (let i = n - 1; i >= 0; i--) {
      const T = TYPES[type[i]];
      const ex = x[i] - cx, ez = z[i] - cz;
      const d2 = ex * ex + ez * ez;
      const reach = range + T.radius;
      if (d2 > reach * reach) continue;
      const d = Math.sqrt(d2);
      if (cosHalf > -1 && d > 0.9 && (ex * dx + ez * dz) / d < cosHalf) continue;

      hits++;
      const r = rollDmg();
      hp[i] -= r.dmg;
      flash[i] = 1;
      const inv = d > 1e-3 ? 1 / d : 0;
      const k = (knock * (r.crit ? 1.4 : 1)) / T.scale;   // 大块头更抗击退
      kx[i] += ex * inv * k;
      kz[i] += ez * inv * k;
      onHit(r.dmg, r.crit, x[i], z[i]);
      if (hp[i] <= 0) {
        onKill(type[i], x[i], z[i]);
        remove(i);
      }
    }
    return hits;
  }

  const nearestOut = { x: 0, z: 0 };
  function nearest(cx, cz, maxR) {
    let best = maxR * maxR, found = false;
    for (let i = 0; i < n; i++) {
      const dx = x[i] - cx, dz = z[i] - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        nearestOut.x = x[i];
        nearestOut.z = z[i];
        found = true;
      }
    }
    return found ? nearestOut : null;
  }

  function clear() {
    n = 0;
    body.count = eyes.count = shadow.count = 0;
  }

  return {
    get count() { return n; },
    spawn, update, hitArc, nearest, clear,
  };
}
