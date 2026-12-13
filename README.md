# Lin Studio · LinF V12

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[正抬头对照](http://127.0.0.1:4126/lift.html)　[五官光影对照](http://127.0.0.1:4126/review.html#looks)　[实现思路与原理](docs/PRINCIPLES.md)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![同一正抬头姿势，从左到右为 V11 原版、B 默认、B 单独关闭脸部阴影](docs/linf-v12.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

## 体验这一版

- **B 混合**是默认下颌。左右斜仰时采用一半的 V11 修形量，正抬头保留原有下巴形状，沿颈部接缝柔化描线与肤色。右侧顶部随时可切回「A 柔和」或「V11 原版」。
- **V11 五官光影**和**脸部阴影**各有一个开关。想保留眼睛、鼻梁和唇角的透视，又喜欢平涂效果，可只关「脸部阴影」。这两个开关都跟随绑定保存，同步给 OBS。
- 打开[正抬头对照](http://127.0.0.1:4126/lift.html)，从 1.32 秒开始看。点「颈部特写」或「显示柔化区域」检查交界。工作室选「参考转头 → 正抬头与转向」回放，在「绑定 → 下颌与颈部」里调整「正仰柔化」。详见 [V12 制作记录](art/V12.md)。
- 历史研究页保留[V11 下颌轮廓](http://127.0.0.1:4126/portrait.html)、[侧脸说话](http://127.0.0.1:4126/portrait.html#speech)、[侧脸换光](http://127.0.0.1:4126/portrait.html#light)、[V10 侧脸与神态](http://127.0.0.1:4126/performance.html)、[V9 四角与肩颈](http://127.0.0.1:4126/torso.html)、[长发与肩颈](http://127.0.0.1:4126/drape.html)、[口型与下颌](http://127.0.0.1:4126/speech.html)、[眼神与遮挡](http://127.0.0.1:4126/gaze.html)、[前发分层](http://127.0.0.1:4126/fringe.html)和[头部拟合](http://127.0.0.1:4126/fit.html)。

## 历史实验 · A 与 B

[打开 A/B 对照](http://127.0.0.1:4126/jaw.html)　[说话与歪头](http://127.0.0.1:4126/jaw.html#talk)　[同帧截图](docs/linf-jaw-choice.png)

A 使用 V10 柔和过渡。B 先做部分 V11 下颌修形，再做颈部柔化。V12 采纳了 B 中度，并另加正抬头过渡。它在侧仰说话时保留下巴弧度，同时淡化脸颈的分割线。勾选「相同柔化」可只比较几何变化。两套方案都可以套用 V11 五官光影。这个页面不修改现有工作室、绑定或 OBS。

## 独立实验 · V10 下颌与颈部

打开[三版同轨对照](http://127.0.0.1:4126/neck.html)，检查同一帧的 V10 原版、V10 柔和过渡和 V11 轮廓修形。实验保留 V10 的下巴形状，只在斜仰时调和下颌与颈部相接的描线、肤色和阴影。可在「线色融合」与「只淡线」之间切换。[查看实验截图](docs/linf-neck-lab.png)。实验页保留当时的斜仰触发条件。

## 开发者和 AI 从这里开始

先读[实现思路与原理](docs/PRINCIPLES.md)。它以同一帧串起素材、姿态、物理、网格、GPU 遮挡和 OBS 输出，附排查表及可运行示例。用 `npm run inspect:pose -- lift 1.32` 查看正仰接缝，用 `npm run inspect:pose -- profile 1.94` 查看 V11 斜仰颌线，用 `npm run inspect:pose -- side 0.89` 查看侧脸说话时五官的位移。每轮维护约定见 [AGENTS.md](AGENTS.md)。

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
| 24 秒，60 FPS | [单角色演示](output/LinF-v12-demo.mp4) · [V11 / V12 同轨对比](output/LinF-v12-dual.mp4) |
| 88 层静态素材 | [PSD](output/LinF-v12.psd) · [分层 PNG 与坐标](output/LinF-v12-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v12-nine-poses.png) · [口型](output/LinF-v12-mouth.png) · [同姿态对照](output/LinF-v12-comparison.png) · [八种表情](output/LinF-v12-expressions.png) |
| 光影 | [四种设置对照](output/LinF-v12-looks.png) · [白模](output/LinF-v12-clay.png) · [光向](output/LinF-v12-light.png) · [深度和法线](output/LinF-v12-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
