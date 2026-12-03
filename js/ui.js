import { fmtTime } from './util.js';

// HUD 与浮层。所有写入都做了缓存，数值没变就不碰 DOM。
export function createUI() {
  const $ = (id) => document.getElementById(id);
  const el = {
    hud: $('hud'),
    hpFill: $('hp-fill'), hpText: $('hp-text'),
    xpFill: $('xp-fill'), lv: $('lv'),
    time: $('time'), kills: $('kills'),
    banner: $('banner'),
    spin: $('btn-spin'), spinCd: $('spin-cd'),
    cards: $('cards'),
    overTitle: $('over-title'), overStats: $('over-stats'),
    best: $('best'),
    vignette: $('vignette'),
    mute: $('btn-mute'),
    fps: $('fps'),
  };
  const ov = { menu: $('ov-menu'), level: $('ov-level'), pause: $('ov-pause'), over: $('ov-over') };

  const cache = {};
  const put = (key, node, prop, v) => {
    if (cache[key] === v) return;
    cache[key] = v;
    if (prop === 'text') node.textContent = v;
    else node.style[prop] = v;
  };

  function show(name) {
    for (const k in ov) ov[k].hidden = k !== name;
  }

  function setHp(hp, max) {
    const frac = Math.max(0, Math.min(1, hp / max));
    put('hpw', el.hpFill, 'width', (frac * 100).toFixed(1) + '%');
    put('hpt', el.hpText, 'text', `${Math.max(0, Math.ceil(hp))} / ${max}`);
    const low = frac < 0.3 && hp > 0;
    if (cache.low !== low) {
      cache.low = low;
      el.vignette.classList.toggle('low', low);
    }
  }

  function setXp(xp, need, level) {
    put('xpw', el.xpFill, 'width', (Math.min(1, xp / need) * 100).toFixed(1) + '%');
    put('lv', el.lv, 'text', 'Lv ' + level);
  }

  function setTime(t) {
    put('time', el.time, 'text', fmtTime(t));
  }

  function setKills(n) {
    put('kills', el.kills, 'text', String(n));
  }

  // frac：剩余冷却比例（0 = 可用）
  function setSpin(frac) {
    put('spinc', el.spinCd, 'transform', `scaleX(${Math.max(0, Math.min(1, frac)).toFixed(3)})`);
    const ready = frac <= 0;
    if (cache.spinReady !== ready) {
      cache.spinReady = ready;
      el.spin.classList.toggle('ready', ready);
    }
  }

  function banner(text) {
    el.banner.textContent = text;
    el.banner.classList.remove('on');
    void el.banner.offsetWidth;   // 强制重排，让动画重新播放
    el.banner.classList.add('on');
  }

  function hurtFlash() {
    el.vignette.classList.remove('hit');
    void el.vignette.offsetWidth;
    el.vignette.classList.add('hit');
  }

  function menu(best) {
    el.best.textContent = best.time > 0
      ? `最佳纪录：存活 ${fmtTime(best.time)} · 击杀 ${best.kills} · Lv ${best.level}`
      : '最佳纪录：暂无';
    show('menu');
  }

  function levelUp(options, levels, onPick) {
    el.cards.textContent = '';
    options.forEach((u, i) => {
      const cur = levels[u.id] || 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      const add = (cls, text) => {
        const s = document.createElement('span');
        s.className = cls;
        s.textContent = text;
        b.appendChild(s);
      };
      add('card-key', String(i + 1));
      add('card-icon', u.icon);
      add('card-name', u.name);
      add('card-desc', u.desc);
      add('card-lv', `Lv ${cur} → ${cur + 1}`);
      b.addEventListener('click', () => onPick(u));
      el.cards.appendChild(b);
    });
    show('level');
  }

  function gameOver(s, best, isNew) {
    el.overTitle.textContent = isNew ? '新纪录！' : '被淹没了';
    el.overStats.textContent = '';
    const rows = [
      ['存活时间', fmtTime(s.time)],
      ['击杀', String(s.kills)],
      ['等级', 'Lv ' + s.level],
      ['最佳纪录', fmtTime(best.time)],
    ];
    for (const [k, v] of rows) {
      const box = document.createElement('div');
      box.className = 'stat-box';
      const a = document.createElement('span');
      a.className = 'k';
      a.textContent = k;
      const b = document.createElement('span');
      b.className = 'v';
      b.textContent = v;
      box.append(a, b);
      el.overStats.appendChild(box);
    }
    show('over');
  }

  function pause() {
    show('pause');
  }

  function hud(on) {
    el.hud.hidden = !on;
  }

  function setMuted(m) {
    el.mute.textContent = m ? '🔇' : '🔊';
  }

  function setFps(text) {
    el.fps.textContent = text;
  }

  function resetCache() {
    for (const k in cache) delete cache[k];
    el.vignette.classList.remove('hit', 'low');
  }

  return {
    el, show, hud, setHp, setXp, setTime, setKills, setSpin, banner, hurtFlash,
    menu, levelUp, gameOver, pause, setMuted, setFps, resetCache,
  };
}
