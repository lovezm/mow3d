export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const easeOut = (t) => 1 - (1 - t) * (1 - t);

// 从角度 a 转到 b 的最短有符号差值，范围 (-π, π]
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return d;
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

// 直接写实例矩阵：先绕 Y 轴转 ry，再缩放 (sx, sy, sz)，最后平移 (x, y, z)。
// 比每帧 new Matrix4 / compose 快得多，几百上千个实例也不掉帧。
export function setInst(arr, i, x, y, z, ry, sx, sy, sz) {
  const o = i * 16;
  const c = Math.cos(ry), s = Math.sin(ry);
  arr[o] = c * sx;      arr[o + 1] = 0;  arr[o + 2] = -s * sx; arr[o + 3] = 0;
  arr[o + 4] = 0;       arr[o + 5] = sy; arr[o + 6] = 0;       arr[o + 7] = 0;
  arr[o + 8] = s * sz;  arr[o + 9] = 0;  arr[o + 10] = c * sz; arr[o + 11] = 0;
  arr[o + 12] = x;      arr[o + 13] = y; arr[o + 14] = z;      arr[o + 15] = 1;
}
