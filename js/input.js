// 键盘 + 触屏输入。axis() 返回归一化的移动方向，takeSpin() 是一次性的旋风斩触发。
export function createInput() {
  const keys = new Set();
  const handlers = [];
  let spin = false;

  const joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  const R = 58;   // 摇杆最大半径（像素）

  const zone = document.getElementById('joy-zone');
  const base = document.getElementById('joy-base');
  const knob = document.getElementById('joy-knob');
  const spinBtn = document.getElementById('btn-spin');

  const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  // 触屏设备：一开始就把旋风斩按钮摆到右下角（不必等第一次触摸画面）
  if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
    document.body.classList.add('touch');
  }
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') document.body.classList.add('touch');
  }, true);

  window.addEventListener('keydown', (e) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') spin = true;
    for (const h of handlers) h(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    endJoy();
  });

  function endJoy() {
    joy.active = false;
    joy.id = -1;
    joy.x = 0;
    joy.y = 0;
    base.classList.remove('on');
    knob.style.transform = 'translate(0px, 0px)';
  }

  // 鼠标点画面 = 旋风斩；手指按住 = 摇杆
  zone.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      spin = true;
      return;
    }
    if (joy.active) return;
    document.body.classList.add('touch');
    joy.active = true;
    joy.id = e.pointerId;
    joy.ox = e.clientX;
    joy.oy = e.clientY;
    try { zone.setPointerCapture(e.pointerId); } catch { /* 忽略 */ }
    base.style.left = e.clientX + 'px';
    base.style.top = e.clientY + 'px';
    base.classList.add('on');
    knob.style.transform = 'translate(0px, 0px)';
    e.preventDefault();
  });

  zone.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const l = Math.hypot(dx, dy);
    if (l > R) {
      dx = (dx / l) * R;
      dy = (dy / l) * R;
    }
    joy.x = dx / R;
    joy.y = dy / R;
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  });

  const onUp = (e) => {
    if (joy.active && e.pointerId === joy.id) endJoy();
  };
  zone.addEventListener('pointerup', onUp);
  zone.addEventListener('pointercancel', onUp);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());

  spinBtn.addEventListener('pointerdown', (e) => {
    spin = true;
    e.preventDefault();
    e.stopPropagation();
  });

  const out = { x: 0, z: 0 };
  // 屏幕上方 = 世界 -Z，屏幕右方 = 世界 +X
  function axis() {
    let x = 0, z = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (joy.active) {
      x = joy.x;
      z = joy.y;
    }
    const l = Math.hypot(x, z);
    if (l > 1) {
      x /= l;
      z /= l;
    }
    out.x = x;
    out.z = z;
    return out;
  }

  return {
    axis,
    takeSpin() {
      const s = spin;
      spin = false;
      return s;
    },
    on(fn) {
      handlers.push(fn);
    },
  };
}
