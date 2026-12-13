# Lin Studio · LinF V11

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[下颌轮廓](http://127.0.0.1:4126/portrait.html)　[侧脸说话](http://127.0.0.1:4126/portrait.html#speech)　[侧脸换光](http://127.0.0.1:4126/portrait.html#light)　[实现思路与原理](docs/PRINCIPLES.md)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![上排 V10，下排 V11。按用户手绘弧线重新连接下巴和耳下轮廓](docs/linf-v11.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

## 体验这一版

- 在[下颌对照](http://127.0.0.1:4126/portrait.html)点「左上」或「右上」，勾选「下颌对照线」。红点为本轮手绘参考，橙色虚线为 V10，蓝色实线为 V11。拖动「颏底回收」只改变右图。
- [侧脸说话](http://127.0.0.1:4126/portrait.html#speech)展示远眼、鼻梁和唇角的透视。[侧脸换光](http://127.0.0.1:4126/portrait.html#light)固定头姿后移动主光，可切到「右图面部法线」查看脸颊和眼窝。对照页不驱动 OBS。
- 工作室在「参考转头」中选「侧转与仰头」或「侧脸说话」。在「绑定」调节颏底回收和侧脸透视，在「光影」调节面部受光。见 [V11 制作记录](art/V11.md)。
- 历史研究页保留[V10 侧脸与神态](http://127.0.0.1:4126/performance.html)、[V9 四角与肩颈](http://127.0.0.1:4126/torso.html)、[长发与肩颈](http://127.0.0.1:4126/drape.html)、[口型与下颌](http://127.0.0.1:4126/speech.html)、[眼神与遮挡](http://127.0.0.1:4126/gaze.html)、[前发分层](http://127.0.0.1:4126/fringe.html)和[头部拟合](http://127.0.0.1:4126/fit.html)。

## 下颌主线候选对照

[打开 A/B 对照](http://127.0.0.1:4126/jaw.html)　[说话与歪头](http://127.0.0.1:4126/jaw.html#talk)　[同帧截图](docs/linf-jaw-choice.png)

A 为上轮的 V10 柔和过渡。B 试用部分 V11 下颌修形，再做颈部柔化。推荐 B 中度作为后续主线候选。它在侧仰说话时保留下巴弧度，同时淡化脸颈的分割线。勾选「相同柔化」可只比较几何变化。两套方案都可以套用 V11 五官光影。这个页面不修改现有工作室、绑定或 OBS。

## 独立实验 · V10 下颌与颈部

打开[三版同轨对照](http://127.0.0.1:4126/neck.html)，检查同一帧的 V10 原版、V10 柔和过渡和 V11 轮廓修形。实验保留 V10 的下巴形状，只在斜仰时调和下颌与颈部相接的描线、肤色和阴影。可在「线色融合」与「只淡线」之间切换。[查看实验截图](docs/linf-neck-lab.png)。工作室与 OBS 沿用 V11。

## 开发者和 AI 从这里开始

先读[实现思路与原理](docs/PRINCIPLES.md)。它以同一帧串起素材、姿态、物理、网格、GPU 遮挡和 OBS 输出，附排查表及可运行示例。用 `npm run inspect:pose -- profile 1.94` 查看斜仰颌线，用 `npm run inspect:pose -- side 0.89` 查看侧脸说话时五官的位移。每轮维护约定见 [AGENTS.md](AGENTS.md)。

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
| 24 秒，60 FPS | [单角色演示](output/LinF-v11-demo.mp4) · [V10 / V11 同轨对比](output/LinF-v11-dual.mp4) |
| 88 层静态素材 | [PSD](output/LinF-v11.psd) · [分层 PNG 与坐标](output/LinF-v11-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v11-nine-poses.png) · [口型](output/LinF-v11-mouth.png) · [同姿态对照](output/LinF-v11-comparison.png) · [八种表情](output/LinF-v11-expressions.png) |
| 光影 | [白模](output/LinF-v11-clay.png) · [光向](output/LinF-v11-light.png) · [深度和法线](output/LinF-v11-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
