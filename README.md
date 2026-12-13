# Lin Studio · LinF V7

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[口型与下颌对照](http://127.0.0.1:4126/speech.html)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![左为 V6，右为 V7。相同侧转输入下的口腔、下颌与颈部投影](docs/linf-v7.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

## 体验这一版

- 编辑器里点「参考转头」，将「回放片段」切换到「口型与下颌」。这是 8 秒无声练习。
- [双版本对照](http://127.0.0.1:4126/speech.html) 可以逐帧对照 V6、V7。点「闭唇」看 4.30 秒时嘴唇合拢，点「侧转」看 5.25 秒时下颌后收和颈部投影。
- [定格口型](http://127.0.0.1:4126/speech.html#static) 支持切换闭口和 A、I、U、E、O，并独立调节左右、俯仰、闭唇力度。[白模测量](http://127.0.0.1:4126/speech.html#study) 展示八组标注，见 [V7 制作记录](art/V7.md)。
- 旧版研究页仍可查看 [眼神与遮挡](http://127.0.0.1:4126/gaze.html)、[前发分层](http://127.0.0.1:4126/fringe.html)、[头部拟合](http://127.0.0.1:4126/fit.html)。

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
| 24 秒，60 FPS | [单角色演示](output/LinF-v7-demo.mp4) · [V6 / V7 同轨对比](output/LinF-v7-dual.mp4) |
| 73 层静态素材 | [PSD](output/LinF-v7.psd) · [分层 PNG 与坐标](output/LinF-v7-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v7-nine-poses.png) · [口型](output/LinF-v7-mouth.png) · [同姿态对照](output/LinF-v7-comparison.png) · [八种表情](output/LinF-v7-expressions.png) |
| 光影 | [白模](output/LinF-v7-clay.png) · [光向](output/LinF-v7-light.png) · [深度和法线](output/LinF-v7-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
