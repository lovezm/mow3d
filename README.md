# 疾风割草 · 3D 网页割草小游戏（第一版）

纯静态网页游戏：Three.js r187（已本地化到 `vendor/`，不依赖任何 CDN）+ 原生 ES 模块，没有构建步骤。

## 玩法

- 在无限延展的草地上被成群怪物围追，靠近怪物自动挥刀横扫（割草）。
- 击杀掉落经验宝石，拾取后升级，每次升级三选一强化。
- `空格` / 点击画面：旋风斩（360° 横扫，有冷却）。
- 怪物越来越密、越来越硬，每 45 秒出一只精英。血量归零即结束。
- 挥刀扫过的草真的会被割掉，过一会儿再长出来。

## 操作

| 平台 | 移动 | 旋风斩 | 其他 |
|---|---|---|---|
| 桌面 | `WASD` / 方向键 | `空格` / 鼠标点击 | `1` `2` `3` 选强化，`P` 暂停，`M` 静音 |
| 手机 | 按住屏幕拖动（虚拟摇杆） | 右下角圆形按钮 | 右上角暂停 / 静音 |

## 本地运行

需要用 HTTP 服务打开（ES 模块不能走 `file://`）：

```bash
cd mow3d
python3 -m http.server 8765
# 浏览器打开 http://127.0.0.1:8765/
```

网址后加 `?fps` 可显示帧率和怪物数量。

## 目录

```
index.html        页面骨架、HUD、浮层
css/style.css     界面样式
js/config.js      所有可调数值（改手感只动这里）
js/main.js        主循环、对局状态、事件绑定
js/world.js       渲染器、相机、灯光、地面
js/player.js      主角与挥剑动画
js/enemies.js     怪物群（结构化数组 + InstancedMesh + 网格分离）
js/gems.js        经验宝石
js/grass.js       草丛（环形回绕 + 割草/重生）
js/fx.js          斩击弧光、碎片、伤害数字、镜头震动
js/ui.js          HUD 与浮层
js/input.js       键盘 + 触屏摇杆
js/audio.js       WebAudio 合成音效
js/upgrades.js    强化项
vendor/           three.module.js / three.core.js（MIT，见 THREE-LICENSE.txt）
```

## 第三方

- [three.js](https://threejs.org/) r187，MIT 许可，文件原样拷贝，未修改。
