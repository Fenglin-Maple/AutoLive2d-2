# Lin Studio · LinF V10

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[侧转与仰头](http://127.0.0.1:4126/performance.html)　[说话与微笑](http://127.0.0.1:4126/performance.html#dialogue)　[实现思路与原理](docs/PRINCIPLES.md)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![上排 V9，下排 V10。左右斜仰和水平转头时的下颌、耳廓和后脑发层](docs/linf-v10.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

## 体验这一版

- 在[侧脸对照](http://127.0.0.1:4126/performance.html)点「左上」或「右上」，勾选「下颌对照线」看耳下到颏尖的转折。关闭局部特写，比较水平侧转时的耳廓与后脑轮廓。
- [说话与微笑](http://127.0.0.1:4126/performance.html#dialogue)有一段 8 秒无声回放。拖动曲线，对照开口、侧笑和收笑时眉眼与脸颊的先后变化。对照页不驱动 OBS。
- 工作室点「参考转头」，在回放菜单选「侧转与仰头」或「说话与微笑」。在「绑定」调整仰头颌线、耳后弧度，在「动作 → 动态效果」调整笑肌联动、说话神态。详见 [V10 制作记录](art/V10.md)。
- 历史研究页保留[V9 四角与肩颈](http://127.0.0.1:4126/torso.html)、[长发与肩颈](http://127.0.0.1:4126/drape.html)、[口型与下颌](http://127.0.0.1:4126/speech.html)、[眼神与遮挡](http://127.0.0.1:4126/gaze.html)、[前发分层](http://127.0.0.1:4126/fringe.html)和[头部拟合](http://127.0.0.1:4126/fit.html)。

## 开发者和 AI 从这里开始

先读[实现思路与原理](docs/PRINCIPLES.md)。它以同一帧串起素材、姿态、物理、网格、GPU 遮挡和 OBS 输出，附排查表及可运行示例。用 `npm run inspect:pose -- profile 1.94` 查看斜仰颌线，用 `npm run inspect:pose -- dialogue 3.53` 查看表情联动的贡献。每轮维护约定见 [AGENTS.md](AGENTS.md)。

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
| 24 秒，60 FPS | [单角色演示](output/LinF-v10-demo.mp4) · [V9 / V10 同轨对比](output/LinF-v10-dual.mp4) |
| 88 层静态素材 | [PSD](output/LinF-v10.psd) · [分层 PNG 与坐标](output/LinF-v10-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v10-nine-poses.png) · [口型](output/LinF-v10-mouth.png) · [同姿态对照](output/LinF-v10-comparison.png) · [八种表情](output/LinF-v10-expressions.png) |
| 光影 | [白模](output/LinF-v10-clay.png) · [光向](output/LinF-v10-light.png) · [深度和法线](output/LinF-v10-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
