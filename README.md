# Lin Studio · LinF V9

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[四角脸型](http://127.0.0.1:4126/torso.html)　[肩颈与衣服](http://127.0.0.1:4126/torso.html#torso)　[实现思路与原理](docs/PRINCIPLES.md)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![上排 V8，下排 V9。左上、右上、左下、右下的耳前和腮线变化](docs/linf-v9.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

## 体验这一版

- [四角脸型对照](http://127.0.0.1:4126/torso.html)可以定格左右斜仰、斜低头和正低头。勾选「脸缘对照线」看右侧画面，橙色虚线是 V8，蓝色实线是 V9。斜低头只补靠近镜头的腮部。朝左下看时补画面右腮，朝右下看时补画面左腮。
- [肩颈与衣服](http://127.0.0.1:4126/torso.html#torso)可看呼吸、急转与侧倾。点「换向」和「回弹」检查水手领、胸针和三条飘带。对照页不驱动 OBS。
- 工作室点「参考转头」后选「四角与正低头」或「肩颈与衣服」。脸型参数在「绑定」，衣服参数在「动作 → 动态效果」。详见 [V9 制作记录](art/V9.md)。
- 历史研究页保留[长发与肩颈](http://127.0.0.1:4126/drape.html)、[口型与下颌](http://127.0.0.1:4126/speech.html)、[眼神与遮挡](http://127.0.0.1:4126/gaze.html)、[前发分层](http://127.0.0.1:4126/fringe.html)和[头部拟合](http://127.0.0.1:4126/fit.html)。

## 开发者和 AI 从这里开始

先读[实现思路与原理](docs/PRINCIPLES.md)。它以同一帧串起素材、姿态、物理、网格、GPU 遮挡和 OBS 输出，附排查表及可运行示例。用 `npm run inspect:pose -- corners 6.04` 查看左下脸缘，用 `npm run inspect:pose -- torso 3.72` 查看胸针与飘带的位置。每轮维护约定见 [AGENTS.md](AGENTS.md)。

## 面捕和 OBS

正视镜头，放松下颌，点「开启面捕」后在「追踪」里校准。若内置浏览器没有摄像头权限，可以用系统浏览器打开同一地址。摄像头帧由浏览器本地处理。当前支持单手腕位置和两种手势，舌位由预设或滑杆驱动。可用[本地诊断](http://127.0.0.1:4126/diagnostics.html)测试空白帧及背景像素。

| OBS 浏览器源 | 地址 |
| --- | --- |
| 透明 | `http://127.0.0.1:4126/output` |
| 纯绿，配合色度键 | `http://127.0.0.1:4126/output?bg=green` |

选「OBS 输出 → 半身构图」可保留飘带末端。对应[半身透明](http://127.0.0.1:4126/output?shot=torso)和[半身绿幕](http://127.0.0.1:4126/output?bg=green&shot=torso)两种地址。建议 1920 × 1080。最后打开的编辑器接管实时驱动。对照页不会接管 OBS。

## 导出文件

工作目录和离线包的 `output` 下提供以下文件。Git 源码仅保留测试用的 OBJ 和上方预览图，重新导出见[开发文档](docs/DEVELOPMENT.md)。

| 内容 | 文件 |
| --- | --- |
| 24 秒，60 FPS | [单角色演示](output/LinF-v9-demo.mp4) · [V8 / V9 同轨对比](output/LinF-v9-dual.mp4) |
| 88 层静态素材 | [PSD](output/LinF-v9.psd) · [分层 PNG 与坐标](output/LinF-v9-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v9-nine-poses.png) · [口型](output/LinF-v9-mouth.png) · [同姿态对照](output/LinF-v9-comparison.png) · [八种表情](output/LinF-v9-expressions.png) |
| 光影 | [白模](output/LinF-v9-clay.png) · [光向](output/LinF-v9-light.png) · [深度和法线](output/LinF-v9-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
