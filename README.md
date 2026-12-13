# Lin Studio · LinF V8

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[长发与肩颈对照](http://127.0.0.1:4126/drape.html)　[实现思路与原理](docs/PRINCIPLES.md)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![左为 V7，右为 V8。换向时肩前主束和肩后外束的遮挡变化](docs/linf-v8.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

## 体验这一版

- 在工作室点「参考转头」，在「回放片段」选「长发与肩颈」。在「动作 → 动态效果」调节长发摆幅和绕肩幅度，在「光影」调节长发投影。
- 打开[长发对照](http://127.0.0.1:4126/drape.html)，勾选「肩部特写」「发梢轨迹」。1.99 秒处看换向，2.35 秒处看回弹，6.19 秒处看歪头急停。对照页不接管 OBS。
- [白模测量](http://127.0.0.1:4126/drape.html#study) 展示六组半身白模，见 [V8 制作记录](art/V8.md)。旧版研究页仍提供[口型与下颌](http://127.0.0.1:4126/speech.html)、[眼神与遮挡](http://127.0.0.1:4126/gaze.html)、[前发分层](http://127.0.0.1:4126/fringe.html)和[头部拟合](http://127.0.0.1:4126/fit.html)。

## 开发者和 AI 从这里开始

先读[实现思路与原理](docs/PRINCIPLES.md)。它以同一帧串起素材、姿态、物理、网格、GPU 遮挡和 OBS 输出，附排查表及可运行示例。用 `npm run inspect:pose -- hair 1.99` 复现上图附近的发束偏移。每轮维护约定见 [AGENTS.md](AGENTS.md)。

## 面捕和 OBS

正视镜头，放松下颌，点「开启面捕」后在「追踪」里校准。若内置浏览器没有摄像头权限，可以用系统浏览器打开同一地址。摄像头帧由浏览器本地处理。当前支持单手腕位置和两种手势，舌位由预设或滑杆驱动。可用[本地诊断](http://127.0.0.1:4126/diagnostics.html)测试空白帧及背景像素。

| OBS 浏览器源 | 地址 |
| --- | --- |
| 透明 | `http://127.0.0.1:4126/output` |
| 纯绿，配合色度键 | `http://127.0.0.1:4126/output?bg=green` |

建议 1920 × 1080。最后打开的编辑器接管实时驱动。对照页不会接管 OBS。

## 导出文件

工作目录和离线包的 `output` 下提供以下文件。Git 源码仅保留测试用的 OBJ 和上方预览图，重新导出见[开发文档](docs/DEVELOPMENT.md)。

| 内容 | 文件 |
| --- | --- |
| 24 秒，60 FPS | [单角色演示](output/LinF-v8-demo.mp4) · [V7 / V8 同轨对比](output/LinF-v8-dual.mp4) |
| 76 层静态素材 | [PSD](output/LinF-v8.psd) · [分层 PNG 与坐标](output/LinF-v8-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v8-nine-poses.png) · [口型](output/LinF-v8-mouth.png) · [同姿态对照](output/LinF-v8-comparison.png) · [八种表情](output/LinF-v8-expressions.png) |
| 光影 | [白模](output/LinF-v8-clay.png) · [光向](output/LinF-v8-light.png) · [深度和法线](output/LinF-v8-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
