# Lin Studio · LinF V13

本地运行的单角色 2.5D 半身模型。支持九点头部绑定、WebGL 2 实时渲染、摄像头面部及单手追踪、OBS 透明和绿幕输出。

[工作室](http://127.0.0.1:4126/)　[发束与光影](http://127.0.0.1:4126/hair.html)　[逐项分解](http://127.0.0.1:4126/review.html#locks)　[正抬头对照](http://127.0.0.1:4126/lift.html)　[五官光影对照](http://127.0.0.1:4126/review.html#looks)　[实现思路与原理](docs/PRINCIPLES.md)　[操作手册](docs/USAGE.md)　[版本记录](CHANGELOG.md)　[开发与发布](docs/DEVELOPMENT.md)

![左右转头，上排 V12，下排 V13。观察额角和中央月牙形刘海](docs/linf-v13.png)

## 启动

Windows 安装 Node.js 20 或更新版本后，双击 **Start.cmd**，用支持 WebGL 2 的 Edge 或 Chrome 打开编辑器。保留服务窗口，结束时按 Ctrl+C。离线包已带所需依赖和追踪模型。

从 Git 源码启动时，在仓库根目录运行以下命令。首次下载依赖和模型需要网络，日常运行只使用本地资源。

```powershell
npm ci
npm run models
npm start
```

每次打开或刷新工作室都自动套用当前推荐的角色预设，现为 **K 发束惯性 + B 混合下颌**。顶部「发型」显示当前方案，点它可直接切换。临时对照、自定义发型或导入旧绑定后，再次刷新会恢复推荐预设。手工网格、五官光影与脸部阴影开关保留。[刷新规则与斜低头对照](art/V13-startup.md)

## 面捕预览与流畅度

「追踪」默认用黑底显示青色面部点和可选的橙色手部点。勾选「显示摄像头实际画面」才会在本机预览中显示原画，停止或重启面捕后自动关闭。OBS 输出页只显示角色。

常规直播先用「均衡」，快速动作试「灵敏」，轻微晃动较多时试「平稳」，与游戏争用算力时试「轻量」。可单独调节头部幅度、表情幅度、头部平滑和识别上限。[操作说明](docs/USAGE.md#面捕预览与流畅度)　[识别点示例与验证](art/V13-tracking.md)

## K · 发束惯性

[播放 J / K 对照](http://127.0.0.1:4126/inertia.html#motion)　[急转特写](http://127.0.0.1:4126/inertia.html#turn)　[半速动图](output/LinF-inertia/turn.webp)　[24 秒同轨视频](output/LinF-inertia/inertiaMotion.mp4)

![急转中的同一帧，左 J、右 K。橙点标出原位置，蓝点标出 K 的发梢位置](docs/linf-inertia.png)

转头时，中央刘海先跟上，眉前细丝和耳边浮发再收住。刷新工作室后，直接到「参考转头 → 回放片段」选「发束随动」。停稳后保留 J 的轮廓。[操作手册](docs/USAGE.md)　[制作与测量](art/V13-inertia.md)

## J · 呆毛与鬓发

[正低头](http://127.0.0.1:4126/arch.html#down)　[左鬓](http://127.0.0.1:4126/arch.html#left)　[右鬓](http://127.0.0.1:4126/arch.html#right)　[动态回摆](http://127.0.0.1:4126/arch.html#motion)　[24 秒同轨视频](output/LinF-arch/archMotion.mp4)

![正低头，左 I、右 J。观察呆毛离开发旋时的角度和弧顶到头发的间距](docs/linf-arch.png)

低头时呆毛从发根处向上拱，转头时两侧主发束的描线保留。刷新工作室，在「光影 → 发束与衣领」选择「J 呆毛与鬓发」。可分别调节「低头起翘」和「鬓发遮挡修正」。旧 JSON 可按原值导入。[操作手册](docs/USAGE.md)　[制作与测量](art/V13-arch.md)

## I · 独立呆毛

[发顶对照](http://127.0.0.1:4126/crest.html)　[动态回摆](http://127.0.0.1:4126/crest.html#motion)　[透明单层](http://127.0.0.1:4126/crest.html#solo)　[24 秒视频](output/LinF-crest/crestMotion.mp4)　[单层 PNG](output/LinF-crest/crestLayer.png)

![从左到右是 H、I 与隐藏呆毛后的发顶。上排正面，下排向左低头](docs/linf-crest.png)

从发旋向画面左边伸出的细发有了独立网格。发根固定，弧顶和发梢能分别弯曲并先后回落。在「光影 → 发束与衣领」选择「I 独立呆毛」，或只打开「独立呆毛」保留现有发型设置。可在「绑定 → 前发」单独修形。原有 88 个部件与 H 继续保留。[操作](docs/USAGE.md)　[制作与验证](art/V13-crest.md)

## H · 鬓发重力与远眼透视

[右下对照](http://127.0.0.1:4126/gravity.html#rightdown)　[从较小角度右转](http://127.0.0.1:4126/gravity.html#rightmid)　[左下](http://127.0.0.1:4126/gravity.html#leftdown)　[重力回放](http://127.0.0.1:4126/gravity.html#motion)　[24 秒视频](output/LinF-gravity/gravityMotion.mp4)

![左栏 G，右栏 H。向右低头时，额角下层头发延伸到鬓发下面，远眼外侧靠近脸缘](docs/linf-gravity.png)

H 复用额角底束遮住长条露肤。远眼随转向逐步收窄，眼角到脸缘的距离也随之减小。每侧鬓发使用两节带阻尼的摆，歪头时会朝下垂，急停后有短暂回摆。工作室「光影 → 发束与衣领」选择「H 重力与透视」，三个新增参数可分别调节。旧 JSON 可按原值导入。[操作手册](docs/USAGE.md)　[制作与验证](art/V13-gravity.md)

## 俯视 G · 低头时的鬓发与远眼

[左下对照](http://127.0.0.1:4126/bow.html#leftdown)　[右下对照](http://127.0.0.1:4126/bow.html#rightdown)　[正中低头](http://127.0.0.1:4126/bow.html#down)　[24 秒视频](output/LinF-bow/bowMotion.mp4)　[远眼分层检查](output/LinF-bow/eyeStudy.png)

![左栏 F，右栏 G。观察远侧鬓发、上睫毛和近侧发根](docs/linf-bow.png)

G 沿用 F 的发束。斜低头时远侧鬓发垂开，近侧发根沿头顶向后贴。眼球和外眼角在脸缘内转弯，只有上睫毛尖能伸过轮廓。工作室「光影 → 发束与衣领」新增「G 俯视修形」，三项可独立调节。旧绑定保留原值。[操作手册](docs/USAGE.md)　[制作与验证](art/V13-bow.md)

## 鬓发 F · 从额角绕到耳前

[比较 E 和 F](http://127.0.0.1:4126/sidelock.html#left)　[反向](http://127.0.0.1:4126/sidelock.html#right)　[左下](http://127.0.0.1:4126/sidelock.html#leftdown)　[右下](http://127.0.0.1:4126/sidelock.html#rightdown)　[24 秒视频](output/LinF-sidelock/sidelockMotion.mp4)　[七组定格](output/LinF-sidelock/sidelock.png)

![左列 E，右列 F。观察眼尾上方的发束宽度、与刘海的交界和耳前收尖](docs/linf-sidelock.png)

F 继承 E 的发旋和 D 的鬓发主弧。转头时两侧从额角逐渐展宽，中段最明显，接近发尖分叉时回到原宽。鬓发有各自的弧面、投影和回摆。在工作室「光影 → 发束与衣领」选择「F 立体鬓发」。导入已有绑定时保留原值。[操作与对照](docs/USAGE.md)　[制作和测量记录](art/V13-sidelock.md)

## 发旋 E · 从额前到头顶

[左转对照](http://127.0.0.1:4126/whorl.html#left)　[右转对照](http://127.0.0.1:4126/whorl.html#right)　[斜低头](http://127.0.0.1:4126/whorl.html#diagonal)　[24 秒视频](output/LinF-whorl/whorlMotion.mp4)　[七组定格](output/LinF-whorl/whorl.png)

![左列 D，右列 E。上排向左，下排向右。观察额前开口上方的发缝、发旋和后发轮廓](docs/linf-whorl.png)

E 保留 D 从额角到鬓发末端的造型，让头顶发旋在转头时落后于额前开口，后发从下面托住游丝。点「标出发缝」看两端怎样错开。工作室在「光影 → 发束与衣领」里选择「E 发旋纵深」，可单独关闭「发根明暗」。导入已有绑定时保留原值。[制作与测量记录](art/V13-whorl.md)

## 鬓发 D · 主弧与发尾

[左下对照](http://127.0.0.1:4126/root.html#cd)　[右下对照](http://127.0.0.1:4126/root.html#rightdown)　[侧转对照](http://127.0.0.1:4126/root.html#side)　[24 秒视频](output/LinF-temple-curve/curveMotion.mp4)　[七组高清定格](output/LinF-temple-curve/curve.png)

![左右为 C 与 D，上排左下，下排右下。观察耳朵上方的转折和贴近脸颊的发尾](docs/linf-temple-curve.png)

沿用 C 的发根弧面和六片侧发。D 让主发束从额角顺着脸缘弯下来，侧转时再沿耳边略微下垂。刷新工作室，在「光影 → 发束与衣领」选择「D 顺弧垂落」。可以分别调节「主弧顺滑」和「发尾下垂」。对照页的「叠加弧线」和「发尾落点」可用来检查形状。[制作和验证记录](art/V13-temple-curve.md)

## 发旋与鬓发实验

[原版 A 与 C](http://127.0.0.1:4126/root.html#ac)　[弧面 B 与 C](http://127.0.0.1:4126/root.html#bc)　[只看新增层](http://127.0.0.1:4126/root.html#layers)　[标出露出范围](http://127.0.0.1:4126/root.html#mask)

![从左到右为原版、弧面发根、弧面配合鬓发绕转](docs/linf-temple-arc.png)

B 在 V13 发根上引入曲面。C 再增加六片独立投影的底发，让外侧刘海和鬓发绕太阳穴移动。在工作室点击顶部「发型」，选「C 原弧」即可复现旧方案。更新前已打开的工作室和输出页需要刷新。

[实验记录](art/V13-root-arc.md) · [本机同轨视频](output/LinF-root-arc/templeMotion.mp4) · [高清对照](output/LinF-root-arc/temples.png) · [22 层正面前发 PSD](output/LinF-root-arc/frontLayers.psd) · [22 层侧转前发 PSD](output/LinF-root-arc/sideLayers.psd)。实验在当前源码中，已发布的 v0.13.0 离线包保持原样。

## 体验这一版

- [固定光源，转动头部](http://127.0.0.1:4126/hair.html)。左图 V12，右图 V13。默认暂停在 1.25 秒。看中央月牙束如何滑过下层，勾选「标出遮挡」看哪些地方发生了前后交换。
- [固定头姿，移动光源](http://127.0.0.1:4126/hair.html#glow)。切换左右侧光和「动态发丝高光」，区分原有笔触和随光移动的亮部。[长发与衣领](http://127.0.0.1:4126/hair.html#motion)可在换向、回弹和歪头时查看发梢与领结。
- 工作室选「参考转头 → 刘海慢转」复现第一段，在「光影 → 发束与衣领」调整发束厚度、交叠遮挡、绕领让位和动态发丝高光。设置跟随绑定保存并传给 OBS。详见 [V13 制作记录](art/V13.md)。
- [发束分解图](docs/linf-v13-locks.png)按列展示每项变化。V13 沿用 88 个部件，新增的侧面跟随原发束修形。

## 下颌和脸部光影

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

先读[实现思路与原理](docs/PRINCIPLES.md)。它以同一帧串起素材、姿态、物理、网格、GPU 遮挡和 OBS 输出，附排查表及可运行示例。用 `npm run inspect:pose -- comb 1.25` 查看五个发尖的位移，用 `npm run inspect:pose -- lift 1.32` 查看正仰接缝。每轮维护约定见 [AGENTS.md](AGENTS.md)。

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
| 24 秒，60 FPS | [单角色演示](output/LinF-v13-demo.mp4) · [V12 / V13 同轨对比](output/LinF-v13-dual.mp4) |
| 发束特写 | [慢转循环预览](output/LinF-v13-turn.webp) · [逐项分解](output/LinF-v13-locks.png) |
| 88 层静态素材 | [PSD](output/LinF-v13.psd) · [分层 PNG 与坐标](output/LinF-v13-layers.zip) |
| 姿态和表情 | [九宫格](output/LinF-v13-nine-poses.png) · [口型](output/LinF-v13-mouth.png) · [同姿态对照](output/LinF-v13-comparison.png) · [八种表情](output/LinF-v13-expressions.png) |
| 光影 | [四种设置对照](output/LinF-v13-looks.png) · [白模](output/LinF-v13-clay.png) · [光向](output/LinF-v13-light.png) · [深度和法线](output/LinF-v13-maps.png) |

绑定 JSON 只保存相对修正值，依赖当前图集和渲染器。PSD 为静态分层文件。此项目未提供 Cubism 格式导出。
