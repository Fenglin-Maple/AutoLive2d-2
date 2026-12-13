# 开发与发布

[首页](../README.md)　[版本记录](../CHANGELOG.md)　[操作手册](USAGE.md)

## 每轮维护

根据用户约定，每轮结束时把相关模型、测试和文档整理为一次本地提交，具体见 [AGENTS.md](../AGENTS.md)。若算法、参数含义、文件入口或已知局限发生变化，同步更新[实现思路与原理](PRINCIPLES.md)。版本记录保留对照时间点和测量范围，方便复核结果。

## Git 范围

本地仓库从 `v0.6.0` 开始记录。Git 保存程序、依赖锁、白模和标注、原画、口型图集、回归测试、文档以及封闭网格测试用的 V4 OBJ。相同素材在不同目录的相同内容由 Git 去重。工作目录中的 `node_modules`、`tmp`、离线 ZIP、个人绑定、追踪模型和大部分 `output` 导出物由忽略规则隔离。旧版文档中的视频、PSD 与检查图链接指向各自版本的本地导出物，原始源码快照和新版离线包不含全部历史媒体。

- `git log --oneline --decorate` 查看版本，`git diff v0.6.0..v0.7.0 -- public/mouth.js` 对比口型代码。
- 用 `git archive --format=zip -o Lin-Studio-source-v6.zip v0.6.0` 可以在不切换当前分支的情况下导出旧版源码，在另一个目录解压后执行首页的启动步骤。旧版和新版默认占用同一端口，并排验证时可在另一个 PowerShell 窗口将 `$env:PORT = '4131'` 后运行 `npm start`。
- `public/version.js` 管理绑定版本、浏览器存储和默认导出前缀。版本切换时同步修改包版本和页面标识，按需冻结上版对照页所需的渲染模块。旧版对照页保留原始导入路径，避免使用新算法回放旧版本。

## 从源码复现

```powershell
npm ci
npm run models
npm test
npm start
```

模型校验值和下载地址见 [models.mjs](../scripts/models.mjs)。`npm test` 只运行正式的 `test/*.test.mjs`。测试包含运动回放、网格绕序、局部投影、版本兼容、面捕映射和临时端口上的 WebSocket 重连。检查预设时从 [形变检查](http://127.0.0.1:4126/review.html) 开始。任意手调控制点可能打破默认网格约束。

| 命令 | 输入与输出 |
| --- | --- |
| `npm run calibrate` | 重建头发深度数据和口唇曲线 |
| `npm run fit` | 从整人白模重建中立头部、标注数据和 OBJ |
| `npm run validate:head` | 重新计算头部验证结果 |
| `npm run fit:fringe` | 从八张整头白模标注和 V12 投影估计三组发梢深度修正，重建 fringe-fit.js |
| `npm run inspect:pose -- comb 1.25` | 看左转时五个发尖相对发束厚度为零的位移，右转用 4.76 |
| `npm run check:hair` | 用最终投影复核发尖标注，读取发束分解 PNG 检查各项效果 |
| `npm run fit:eyes` | 从眼部标注重建 orbitfit.js |
| `npm run inspect:pose -- lift 1.32` | 查看 B 的正仰接缝中心、权重与有效参数。左上、右上用 2.62、5.06 |
| `npm run check:lift` | 读取已导出的五官光影图，在同姿势上检查五处接缝和带外像素 |
| `npm run inspect:pose -- profile 1.94` | 固定 V11 原版的完整回收，在同一组 X 上比较颏底高度和手绘线误差。右上角用 4.22 |
| `npm run inspect:pose -- side 0.89` | 同帧开关侧脸透视，查看眼角、腮红与嘴角位置 |
| `npm run inspect:pose -- light 3` | 查看主光和第 56 行的脸缘斜率。与 1 秒时的光向比较 |
| `npm run inspect:pose -- dialogue 3.53` | 比较同帧开关两项联动时的眉眼、脸颊和嘴角，换用 5.98 观察收笑 |
| `npm run inspect:pose -- corners 6.04` | 单独核对近、远腮线与下巴中心，左上用 1.12，正低头用 4.85 |
| `npm run inspect:pose -- torso 3.72` | 在同一姿态切换衣饰惯性，比较肩缝、胸针与飘带位置，再用 4.07 检查回弹 |
| `npm run inspect:pose -- hair 1.99` | 查看指定帧的姿态、网格点和消息大小，换用 turn、acting 或 speech 可检查其他轨迹 |
| `npm run fit:drape` | 从六组长发标注重建 drapefit.js |
| `npm run fit:speech` | 从八组成对白模的手工标注重建 speechfit.js |

执行重新拟合后用 `git diff` 核对自动生成文件。替换白模后还需要校正图像坐标。拟合程序不会自动重新标注。

## 复核工作室启动方案

- 在 [studio-rig.js](../public/studio-rig.js) 的发型列表末尾追加最新方案，和 [index.html](../public/index.html) 中的预设按钮保持同序。新增发型参数时在 `hairPreset` 中同时列出旧方案对应的关闭值。基础绑定和老版本对照仍使用 `newRig()`。
- 运行 `node --test test/studio.test.mjs`，检查末项、重载、还原、自定义设置和两个低头角的弧线。运行 `npm run export` 后点击「C / K 斜低头 PNG」，对照同样输入下左右两鬓。当前检查图存放在本机 `output/LinF-inertia/diagonal.png`。
- 用独立端口选 C 和 A、关闭脸部阴影再刷新。应显示 K 和 B，阴影保持关闭，Ctrl+Z 能回到 C 和 A。再改一个发型参数确认「自定义」和刷新行为。[制作记录](../art/V13-startup.md)

## 复核发束惯性 K

1. 运行 `node --test test/inertia.test.mjs test/gravity.test.mjs test/server.test.mjs`，再运行 `npm test`。全套测试包含最大强度下 320 帧转头、俯仰和歪头叠加的三角形朝向检查。
2. 用[同轨对照页](http://127.0.0.1:4126/inertia.html#motion)查看同一个 8 秒片段。固定相机和时刻，把三个滑杆都调为 0%，两栏应重合。恢复默认后检查急停前后、点头和斜低头。工作室回放与导出复用 [inertia-study.js](../public/inertia-study.js)。
3. 运行 `npm run export`，在本机导出页依次点「发束惯性 PNG」和「发束惯性 MP4」。将带时间戳的文件分别整理为 `output/LinF-inertia/inertia.png` 和 `output/LinF-inertia/inertiaMotion.mp4`。视频依次展示完整头部、带标记的刘海特写和半身，每段 8 秒。
4. 运行 `node scripts/check-inertia.mjs output/LinF-inertia/inertia.png` 检查八个定格的图像差异、几何位移及消息大小。省略路径可跳过图像检查。只测帧率收敛时用 `node --test --test-name-pattern="same head trajectory" test/inertia.test.mjs`。保持角度输入相同，排除上游面捕平滑的影响。
5. 检查输出时另开 PowerShell，使用 `$env:PORT = '4128'` 后运行 `npm start`。在该端口打开工作室，选 K 与「发束随动」，再看同端口的 `/output?bg=green`。对照页本身不发送直播数据。[测量结果和复现命令](../art/V13-inertia.md)

## 复核呆毛与鬓发 J

- 用[专用对照](http://127.0.0.1:4126/arch.html)检查低头和左右鬓发。分别看合成、遮挡标记和单独外束，不要只看面部合成的不透明度。I 与 J 共用 [arch-study.js](../public/arch-study.js) 的相机与输入。
- 先运行 `node --test test/arch.test.mjs test/crest.test.mjs test/server.test.mjs`，再运行 `npm test`。覆盖固定段、倾角、极限卷曲、回弹、两组 480 帧轨迹和绑定读取。
- 用 `npm run export` 选择「呆毛起翘 PNG」「鬓发遮挡 PNG」「起翘同轨 MP4」。分别保存为本机 `output/LinF-arch/` 下的 `arch.png`、`templeInk.png`、`archMotion.mp4`。后两列外束有透明通道，检查前不能铺背景或缩放。
- `node scripts/check-arch.mjs output/LinF-arch/arch.png output/LinF-arch/templeInk.png` 验证角度、原尺寸定格与遮挡。省略图片参数可仅测量几何。[制作记录](../art/V13-arch.md)列出取样范围与结果。

## 复核独立呆毛 I

1. [发顶对照](http://127.0.0.1:4126/crest.html)检查 H、I、隐藏和单层效果。回放时比较有无回弹。重点看发梢经过发饰和斜仰时的发根。工作室单独验证图层选择、九点修形、撤销、隐藏和重载。
2. 运行 `node --test test/crest.test.mjs test/server.test.mjs` 复核透明区、发根、三角形绕序、运动、绑定和数据中继。用 `npm test` 跑全套。替换图集需要重标 [crest.js](../public/crest.js) 中的透明分界与横截面。
3. 运行 `npm run export`，使用「呆毛对照 PNG」「呆毛单层 PNG」「呆毛同轨 MP4」。本地目录 `output/LinF-crest/` 对应 `crest.png`、`crestLayer.png` 和 `crestMotion.mp4`。定格为三列九排。用 `node scripts/check-crest.mjs output/LinF-crest/crestLayer.png output/LinF-crest/crest.png` 验证单层连通性和九组可见性。省略两张图时只检查几何与运动。
4. 常规分层包仍按原有 88 个部件编排。独立层在 `editableParts` 中，工作室单层导出与专用导出页都能取到。详见[制作记录](../art/V13-crest.md)。

## 复核重力与透视 H

- 先在[静态对照](http://127.0.0.1:4126/gravity.html#rightmid)比较右斜下至右下和对侧，再看[重力轨迹](http://127.0.0.1:4126/gravity.html#motion)。前者沿用 G 的 8 秒输入，后者使用 [gravity-study.js](../public/gravity-study.js) 的两轮预演。不要用两个不同的回放时刻推断透视。
- `node --test test/gravity.test.mjs test/performance.test.mjs test/server.test.mjs` 覆盖角度扫描、长度约束、阻尼收敛、急停、帧率、绑定迁移和输出端重连。完整检查运行 `npm test`。改动运动量后检查每个姿势包仍小于 4096 字节。
- `npm run export` 选择「重力对照 PNG」「太阳穴连续检查 PNG」「重力同轨 MP4」。输出整理到 `output/LinF-gravity/`，分别命名为 `gravity.png`、`templeScan.png` 和 `gravityMotion.mp4`。视频前两段为头部和远眼，最后 8 秒为重力轨迹。
- 用 `node scripts/check-gravity.mjs output/LinF-gravity/gravity.png output/LinF-gravity/templeScan.png` 检查几何、回放与像素。省略图片参数可单独做几何和运动检查。额头色差检查只适合当前原画及固定相机。更换图集或裁剪后需要重设区域和阈值。[本轮测量](../art/V13-gravity.md)

## 复核低头与远眼 G

- [对照页](http://127.0.0.1:4126/bow.html)与工作室共用 [bow-study.js](../public/bow-study.js) 的 8 秒输入。检查 1.65、5.31 秒的左右低头，2.51、4.45 秒的中间角度，以及 3.48 秒的正中低头。逐项归零测试。隐藏前发后保持原始头骨和眼锚，逐个切换眼睑。
- `node --test test/bow.test.mjs test/performance.test.mjs test/server.test.mjs` 覆盖九点姿势以外的过渡角度、眨眼、网格绕序、快速换向及绑定中继。用 `npm test` 跑全套。
- 运行 `npm run export`，选择「低头对照 PNG」「远眼检查 PNG」「低头同轨 MP4」。本地成品放在 `output/LinF-bow/`，分别命名为 `bow.png`、`eyeStudy.png` 和 `bowMotion.mp4`。两张无损图分别为 2160 × 9720、2280 × 2600。
- 用 `node scripts/check-bow.mjs output/LinF-bow/bow.png output/LinF-bow/eyeStudy.png` 复核实际网格位移、弧线及像素。两个图像参数可省略。像素检查跳过顶部标题，使用固定相机与裁剪，更新画稿或布局后要重新核对暗色像素是否仍落在外眼角上。[制作记录](../art/V13-bow.md)

## 复核立体鬓发 F

1. 打开[对照](http://127.0.0.1:4126/sidelock.html#left)，组合「标出宽度」「只看展宽」「恢复默认」与「关闭动态受光」。分别检查平转、斜低头与抬头时的内外弧线、耳廓、眼角及发饰。打开「惯性换向」看过正中时的发尖，两个滑杆归零后两栏应一致。
2. 运行 `node --test test/sidelock.test.mjs test/performance.test.mjs test/server.test.mjs` 检查网格、预设、旧绑定和输出中继。运行 `npm test` 复核全套。用 `node scripts/check-sidelock.mjs` 读出两侧宽度、近侧五个截面的增量和最大反弯。
3. 运行 `npm run export`，选择「鬓发分束 PNG」「鬓发分束 MP4」。本地成品分别放在 `output/LinF-sidelock/sidelock.png` 和 `output/LinF-sidelock/sidelockMotion.mp4`。前者是两列七行的原尺寸定格，后者是 24 秒 1080p60 视频。定格图用 `node scripts/check-sidelock.mjs output/LinF-sidelock/sidelock.png` 检查，跳过顶部标签，允许正面有一个通道级别的舍入差。
4. 对照与工作室共用 [sidelock-study.js](../public/sidelock-study.js) 的 8 秒转头。涉及轨迹、横截面或着色器的改动，同时回归 [D / E](http://127.0.0.1:4126/whorl.html) 与 [C / D](http://127.0.0.1:4126/root.html#cd)。详见[本轮记录](../art/V13-sidelock.md)。

## 复核发旋 E

- 打开[对照](http://127.0.0.1:4126/whorl.html#right)。勾选「标出发缝」「关闭动态受光」，检查方点相对圆点的位移。切到左右斜低头，确认后发接在细发下方。把纵深设为 0% 检查与 D 是否重合。对照页不连接工作室。
- 运行 `node --test test/whorl.test.mjs test/performance.test.mjs test/server.test.mjs` 检查 23 × 23 姿态、8 秒轨迹、高增益快速换向、旧绑定读写及输出端重连。用 `npm test` 复核全套。
- 运行 `node scripts/check-whorl.mjs`，读取发缝前端减后端的水平与垂直投影差、额前漂移和最小纵向间距。几何量均用模型单位。对照页、定格和脚本使用 [whorl-study.js](../public/whorl-study.js) 的同一条轨迹及同一组取样点。
- `npm run export` 的「发旋对照 PNG」导出左右两列、七行共 2160 × 7560 的对照。「发旋同轨 MP4」导出 24 秒 1080p60。将本地成品放到 `output/LinF-whorl/`，命名为 `whorl.png` 和 `whorlMotion.mp4`。用 `node scripts/check-whorl.mjs output/LinF-whorl/whorl.png` 复核无损像素，跳过每格顶部 88 行的标签，正面最大通道差容许 1 级，其余姿势要求超过 1000 像素有大于 5 级的变化。比较前不要缩放或压缩。
- 本轮沿用 V13 图集与绑定格式。大图、视频与循环预览留在本地。若修改网格密度或替换原画，先核对 [制作记录](../art/V13-whorl.md) 中的两端和图集坐标。

## 复核鬓发 D

- 在[对照页](http://127.0.0.1:4126/root.html#cd)查看 3.28 和 6.96 秒的两侧斜低头。打开弧线与发尾标记，切换「截图方向」「反向」「左上」「右上」，比较脸颊、眼角和鬓发末梢。旧的 A/B/C 入口仍保留。
- 运行 `node --test test/temple-curve.test.mjs test/performance.test.mjs test/server.test.mjs`。覆盖 23 × 23 姿态、两段连续回放、C 和 D 在高增益下快速反转、单独开启顺滑时的细发网格以及输出端重连。再跑 `npm test` 复核全套。
- `node scripts/check-temple-curve.mjs` 输出两侧主发线向内偏离的最大距离和发尾下移量。像素校验另传原尺寸图路径，如 `node scripts/check-temple-curve.mjs output/LinF-temple-curve/curve.png`。几何单位为模型单位，与视频分辨率无关。
- 用 `npm run export` 导出「顺弧对照 PNG」「顺弧同轨 MP4」。定稿保存在 `output/LinF-temple-curve/`，文件名为 `curve.png` 和 `curveMotion.mp4`。视频依次为 8 秒近景转头、8 秒有惯性的半身换向、8 秒慢放。历史 v0.13.0 离线包保持原样。

## 复核发旋与鬓发实验

- 运行 `node --test test/root-arc.test.mjs test/temple-arc.test.mjs test/performance.test.mjs test/server.test.mjs`。检查 V13 旧绑定、正面恒等、左右弧线、上层连接、快速反转的网格绕序和输出重连。
- [发顶实验页](http://127.0.0.1:4126/root.html)使用 [root-study.js](../public/root-study.js) 的同一轨迹和取景。回放 1.28 秒对照截图方向，4.97 秒查看镜像头姿。开启「叠加弧线」复核额角，关闭动态受光检查纯几何。通过工作室「发顶转向」验证输出。
- `npm run export` 启动导出服务。在导出页选择「发顶对照 PNG」「发顶转向 MP4」。本机定稿文件放在 `output/LinF-root-arc/` 下，分别命名为 `roots.png`、`rootMotion.mp4`。运行 `node scripts/check-roots.mjs` 检查原尺寸 PNG，也可以将带时间戳的文件路径传作首个参数。对照板共四行，依次为截图方向、反向、正面和左上。每格 1080 × 1080，忽略顶端标题条。视频前后各 8 秒，采用发顶特写与完整头部两种取景。
- 这项实验使用可选数值字段 `rootArc`、`templeWrap`，范围 0–1，另有布尔字段 `templeDetails`。默认 V13 外观不变。上轮的 `hair.html` 继续使用默认 0 进行两版头发对照。

### C 方案与前发分层导出

在同一导出页选择「鬓发三版 PNG」「鬓发同轨 MP4」「正面前发 ZIP」「侧转前发 ZIP」，本机定稿名为 `temples.png`、`templeMotion.mp4`、`frontLayers.zip` 和 `sideLayers.zip`。在项目根目录执行以下命令。输出目标已经存在时，请给实验副本指定其他文件名。

```powershell
node scripts/psd.mjs output/LinF-root-arc/frontLayers.zip output/LinF-root-arc/frontLayers.psd
node scripts/check-stack.mjs output/LinF-root-arc/frontLayers.zip output/LinF-root-arc/frontLayers.psd
node scripts/psd.mjs output/LinF-root-arc/sideLayers.zip output/LinF-root-arc/sideLayers.psd
node scripts/check-stack.mjs output/LinF-root-arc/sideLayers.zip output/LinF-root-arc/sideLayers.psd
```

前发包通过清单中的 `study` 值选取 22 层的顺序。普通整人包沿用 88 层。检查前发时使用[三版结果](../output/LinF-root-arc/temples.png)，5 行依次是截图方向、反向、左上、右下、正面。视频依次比较 B/C、A/C、未遮挡的六片与实际遮挡，每段 8 秒。素材和提示词见 [V13 实验](../art/V13-root-arc.md)。

## 复核 V13

- 运行 `node --test test/strand.test.mjs test/fringe.test.mjs test/performance.test.mjs test/drape.test.mjs`。重点看零增益复现、控制网格变动、发尖边界、斜低头急转时三角形绕序、后发与发根的位置。旧版对照依赖 `public/v12`，其中包含复现 B 下颌与正抬头所需的模块。
- [固定光源](http://127.0.0.1:4126/hair.html)看 1.25、2.38、4.76、5.92 秒，切「标出遮挡」核对局部区域。[固定头姿](http://127.0.0.1:4126/hair.html#glow)比较左右侧光。看[长发与衣领](http://127.0.0.1:4126/hair.html#motion)的 1.99、2.35 和 6.19 秒。工作室「光影」页改动后需复核刷新与输出同步。
- 改图集后先核对 [fringe-points.mjs](../scripts/fringe-points.mjs) 的五个发尖、白模同名点和 SHA-256。标定命令报告沿深度轴的估计。最终误差请用 `npm run check:hair`，它还包括远侧、斜俯仰和躲眼的修正。两个复核角度参与过视觉调参。结果不可当作独立泛化测试。
- 在导出页生成「发束分解 PNG」。用 `npm run check:hair -- output/文件名.png` 可先检查带时间戳的原始图。每格 660 × 660，排除顶部标题条。相邻两列对比中，任一 RGB 通道差大于 5 的像素计为有变化。这个检查可发现某一步未启用或遮挡超出局部范围，最终效果仍需看视频。
- WebGL 纹理单元 6 存发束边界与月牙束补色行，7 供脸颈合成，8 为三组交叠深度。前置绘制时解绑被写入的纹理，结束时恢复混合方程、颜色写入、视口和主纹理单元。主画面、导出和输出共用渲染器。
- 同轨视频 0–8 秒固定光源，8–16 秒固定头姿换光，16–24 秒绕领与急停。单角色演示后两段依次为长发动作和手势换光。短循环可选用 `ffmpeg -t 8 -i output/LinF-v13-dual.mp4 -vf "fps=20,crop=1920:1002:0:0,scale=800:418:flags=lanczos" -c:v libwebp -quality 82 -loop 0 output/LinF-v13-turn.webp`。该文件存在时打入离线包。

## 复核 V12

- `node --test test/lift.test.mjs test/server.test.mjs` 覆盖旧绑定迁移、两种开关的四种组合、A/B/V11、8 秒抬头回放和输出重连。运行源码测试无需导出物。
- 在[正抬头对照](http://127.0.0.1:4126/lift.html)点「颈部特写」，将正仰柔化从 0 调到 100%。观察 1.32 秒正仰、3.84 秒经过中央和 6.48 秒张口，再比较两侧极限。粉色应只覆盖脸与脖子相接的皮肤。保留 V11 五官光影，单独切脸部阴影，再反过来做一次。工作室切换后刷新检查保存，也要在输出页看开关是否同步。
- 在导出页生成「五官光影 PNG」，定名后运行 `npm run check:lift`，也可以用 `npm run check:lift -- output/文件名.png` 直接检查带时间戳的图。使用导出器的原尺寸图，勿用视频截图。比较第一排相同头姿下的亮度极差。第 1、2 列在颈部范围外应一致。测量窗口与局限见 [V12 记录](../art/V12.md)。
- 同轨视频前 8 秒看正仰与左右转向，8–16 秒看侧脸说话。后 8 秒固定正仰，右图先关 V11 五官光影，再恢复它并单独关脸部阴影。单人视频最后 8 秒展示手势和移动光源。
- 保留 `public/v11` 中与 `v0.11.0` 同源的模块。历史实验页 `neck.html`、`jaw.html` 和 `portrait.html` 使用固定版本。新接缝合成与旧实验共用带状几何和着色器，改动时需同时复核。对照页不连接控制 WebSocket。

## 复核历史下颌候选

- 运行 `node --test test/jaw-choice.test.mjs`。检查 V10 的原轮廓、三种混合量、两段 60 Hz 轨迹和五官锚点。浏览器内打开 [jaw.html](http://127.0.0.1:4126/jaw.html) 验证模块映射及 WebGL 显示。Node 直接测试 V11 投影，未执行浏览器的模块映射。
- [jaw.html](../public/jaw.html) 的导入映射只对 `/v10/rig.js` 解析 `/v10/volume.js` 时生效，指向固定快照 `/v11/volume.js`。必须通过本地服务加载。A 传入零修形，B 传入所选比例。若浏览器未启用映射，初始化检查会显示提示。改动后复核右图与参考截图。
- 桌面端可用「相同柔化」配合 B 修形量为零复核两侧重合。复查本轮左图时，使用 868 像素的正方形画布及相同的 `framing`，比较上轮中间图和本轮左图。避开分隔线、标题与背景边缘，容许 8 位通道舍入差异。
- 本轮录制片段依次为侧转与仰头 8 秒、说话与歪头 8 秒、V11 五官光影半速复看 8 秒。最后两段半速素材分别来自侧转 1.20–3.20 秒及说话 4.98–6.98 秒。视频与原尺寸输出保存在本机 `output/LinF-jaw-choice/`。源码仅附静帧预览。

## 复核独立的 V10 柔化实验

运行 `node --test test/neck.test.mjs`，再启动本地服务，打开[实验页](http://127.0.0.1:4126/neck.html)。在「侧转与仰头」的 1.94 和 4.22 秒切换三种预设，在「说话与歪头」的 5.22 秒检查张嘴。勾选「显示作用区」，观察粉色区域有没有越过颈部边界。用「保存对照图」留存当前检查帧。

- [contact.js](../public/neck/contact.js) 计算交线和取样带，[soften.js](../public/neck/soften.js) 在专属 V10 画布上完成局部调色。[study.js](../public/neck/study.js) 把原始帧及处理后的画面分别保存到两个展示画布。右图固定调用 V11 渲染器。[静态截图](linf-neck-lab.png)保留本轮的三版对照。
- 复核像素可在调用 `createStudy(868)` 后以 `draw(pose, standard, 'neck')` 渲染，比较 `images[0]` 和 `images[1]` 的 RGBA。交线的模型坐标通过 `framing` 换算为画布坐标。在关掉两项处理、正抬头及低头时，前两张应一致。实验沿用 88 个部件，不引入新绑定或 PSD 版本。
- V10 为独立的历史快照。若以后改变其渲染顺序、模板位或 WebGL 资源分配，需重新核对模板位 4、纹理单元 7、预乘颜色和绘制状态恢复。

## 复核 V11

- 运行 `node --test test/portrait.test.mjs` 复核颏底、手绘线、五官映射、强度上限、左右镜像与旧版绑定。在[下颌对照](http://127.0.0.1:4126/portrait.html)勾选「下颌对照线」和「隐藏颌影」。只有左右斜仰的定格位置有手绘参考。头部标定、参考图比例或相机变化时需重新注册手绘点。
- [换光检查](http://127.0.0.1:4126/portrait.html#light)利用同一头姿两次换光。观察皮肤和眼窝的明暗，检查法线预览是否随歪头转动。面部网格目前有 80 个纵向区间，修改时同步更新 `rimSlopes`、顶点着色器数组与对照线采样。
- 同轨视频 0–8 秒为侧转与仰头，8–16 秒为侧脸说话，16–24 秒为侧脸换光。时间点、偏差数据及已知限制见 [V11 记录](../art/V11.md)。

## 复核 V10

- 在 [侧脸与神态对照](http://127.0.0.1:4126/performance.html)看 V9 与 V10。打开下颌对照线检查颏底和耳下转折。关闭局部特写检查后脑、发根和头顶。选择[说话与微笑](http://127.0.0.1:4126/performance.html#dialogue)检查曲线拖动、连续播放与慢放。
- 运行 `node --test test/performance.test.mjs` 可单独复核本轮的几何、状态、迁移、时间采样与快速换向。在 [V10 制作记录](../art/V10.md) 查看校验值、限制和演示时刻。关闭新参数只消除对应的算法贡献，完整旧版使用 `public/v9` 渲染。
- 耳朵按模板位 1 分两次绘制。若出现漏层，在整人、仅看本层、PSD 预览中分别复现。检查写入皮肤的绘制顺序、内侧淡入权重以及发根裁切。麦克风不参与表情推理。
- 比对时注意 V10 的 24 秒视频顺序。0–8 秒为仰头与侧转，8–16 秒为说话和笑容。同轨版尾段截取两组 2 秒画面分别半速播放。单角色版尾段为手势和灯光。

## 复核 V9

- V9 对照页固定使用 `public/v8` 和 `public/v9`，旧版长发页固定到 V7 与 V8。冻结快照后不要批量替换历史目录的导入。V8 与 V9 共用原衣服图，V9 在上传纹理时生成分区。
- 运行 `node --test test/torso.test.mjs` 可单查肩颈与四角回归。看[四角](http://127.0.0.1:4126/torso.html)时，检查远侧重合、近侧饱满、正低头不变。看[换向](http://127.0.0.1:4126/torso.html#torso)时，观察条纹在领尖接合、星形胸针位置和三条飘带。用[版本记录](../art/V9.md)的时间点比对视频。
- 绑定页中饰件继承衣服的手调网格。投影再叠加自己的网格。新增贴图片区必须留透明采样边距，同步核对 `patch`、原始 `uv` 和归一化高度。生成 PSD 后检查单独图层以及整体回读。
- 本轮界面验证包括衣饰单层编辑、半身取景和输出同步。修改控制字段时，别漏掉 `rest()`、导入范围、旧配置迁移、编辑器刷新和消息长度测试。

## 导出与离线包

1. 运行 `npm run export`，打开 [导出页](http://127.0.0.1:4127/)，选择检查图、视频与分层包。浏览器使用 WebGL 2 和 WebCodecs H.264。使用内置绑定，导出结果带时间戳，保存在 `output`。
2. 定稿时将入选文件名末尾的时间戳去掉。把 `sheet` 改为 `nine-poses`。当前前缀为 `LinF-v13-`，所需后缀在 [pack.mjs](../scripts/pack.mjs) 的 media 数组内。拟合报告沿用历史头部拟合结果，可选导出。
3. `npm run psd` 从标准命名的分层 ZIP 生成 PSD，目标已存在时不会覆盖。试验时可用 `npm run psd -- output/选定图层.zip output/新文件.psd`。用 `npm run check:stack` 回读标准命名的两份文件，核对逐层像素和整体合成误差。
4. 更新文档和测试，运行 `npm test` 与 `git diff --check`，提交准备发布的源文件。运行 `npm run pack:offline` 校验模型与静态图层，将已跟踪文件、当前版本的导出物、两个追踪模型与锁文件对应的已安装依赖装入离线 ZIP。脚本检查已跟踪文件的改动，包内 `release.json` 记录提交和文件哈希。离线包无需 Git 环境即可运行，重新打包需要 Git 工作目录。已有同名 ZIP 时可以传入 `npm run pack:offline -- Lin-Studio-local.zip`。
5. 复核视频、发布包和 `git status`，用带注释的 Git 标签标记验证过的提交。本地标签不自动上传。

## 文件

| 路径 | 用途 |
| --- | --- |
| [art/master.png](../art/master.png) | 内置生图工具根据四张参考图绘制的正面原画 |
| [art/prompts.md](../art/prompts.md) | 最初的分层参考关系及提示词 |
| [public/assets](../public/assets) | 部件、原画、整人白模、深度、法线与口型图集 |
| [art/antigravity.md](../art/antigravity.md) | Antigravity CLI 的四组提示词及图像使用记录 |
| [public/strand.js](../public/strand.js) | 发束侧带、原画透明度边缘和局部遮挡纹理 |
| [public/hair-study.js](../public/hair-study.js) 与 [hair-view.js](../public/hair-view.js) | 固定头姿换光、慢转与衣领对照 |
| [scripts/fit-fringe.mjs](../scripts/fit-fringe.mjs) 与 [check-hair.mjs](../scripts/check-hair.mjs) | 发尖深度校准、最终投影复测和分步检查图 |
| [public/look.js](../public/look.js) | 下颌形态、接缝强度与两个独立的光影选项 |
| [public/neck-band.js](../public/neck-band.js) 与 [neck-pass.js](../public/neck-pass.js) | 当前轮廓求交、接缝区域采样和局部着色 |
| [public/lift.js](../public/lift.js) 与 [lift-view.js](../public/lift-view.js) | 正抬头、侧转、开口与 V11 同轨对照 |
| [scripts/check-lift.mjs](../scripts/check-lift.mjs) | 同姿势下的接缝亮度与带外差异检查 |
| [public/jaw-guide.js](../public/jaw-guide.js) | 用户手绘线的数值参考和固定 X 的底缘误差 |
| [public/portrait.js](../public/portrait.js) 与 [radiance.js](../public/radiance.js) | 五官局部曲面、脸缘导数和面部光影 |
| [public/studio-light.js](../public/studio-light.js) 与 [portrait-view.js](../public/portrait-view.js) | 大角度说话、移动光源与版本对照 |
| [public/profile.js](../public/profile.js) 和 [volume.js](../public/volume.js) | 分侧耳廓遮挡、发壳下缘和下颌修形 |
| [public/expression.js](../public/expression.js) 和 [dialogue.js](../public/dialogue.js) | 笑肌联动、说话神态与两条检查轨迹 |
| [public/performance-view.js](../public/performance-view.js) | 版本对照、下颌叠线与表情时序曲线 |
| [public/parts.js](../public/parts.js) | 88 个部件，头部相关 69 个。头发 28 层，口型 10 层，合计 64,318 个三角形 |
| [public/anatomy.js](../public/anatomy.js) 和 [headmodel.js](../public/headmodel.js) | 颅骨、脸颊和下颌的三维截面以及可见轮廓计算 |
| [public/fringe.js](../public/fringe.js) 和 [volume.js](../public/volume.js) | 前发分束、曲面深度和头部轮廓修形 |
| [public/orbit.js](../public/orbit.js) 和 [orbitfit.js](../public/orbitfit.js) | 眼睛透视、眼睑、鼻尖及测量记录 |
| [public/rig.js](../public/rig.js) | 部件局部曲面投影和九点修形插值 |
| [public/materials.js](../public/materials.js) 、[ink.js](../public/ink.js) 和 [mouth.js](../public/mouth.js) | 皮肤、分束遮罩、下颌阴影、眼部反光和口型 |
| [public/renderer.js](../public/renderer.js) | WebGL 2 蒙版、混合与动态口型等 |
| [public/motion.js](../public/motion.js) | 惯性、演示路径、眨眼与参数平滑 |
| [public/tracking.js](../public/tracking.js) 与 [vision-worker.js](../public/vision-worker.js) | 摄像头生命周期、本地 MediaPipe 和参数映射 |
| [server.mjs](../server.mjs) | 仅监听本机回环地址，转发绑定和姿态参数 |
| [public/torso.js](../public/torso.js) 和 [wardrobe.js](../public/wardrobe.js) | 胸廓与呼吸、衣服分区、领尖及饰件的几何与动力学 |
| [public/turns.js](../public/turns.js) 和 [torso-view.js](../public/torso-view.js) | 四角和转肩演示、对照页与轮廓叠线 |
| [test/torso.test.mjs](../test/torso.test.mjs) | 远侧脸缘一致性、极端姿态、锚点、限幅与绑定迁移 |
| [public/locks-motion.js](../public/locks-motion.js)、[public/drape.js](../public/drape.js) | 长发动力学、躯干接触和投影 |
| [public/sway.js](../public/sway.js)、[public/drape-view.js](../public/drape-view.js) | 换向演示、轨迹和白模测量 |
| [public/jaw.js](../public/jaw.js)、[public/speech.js](../public/speech.js) | 下颌关节、颈部投影和口型练习 |
| [scripts/fit-speech.mjs](../scripts/fit-speech.mjs) | 白模坐标与幅度估计 |

## 复核面捕预览

1. 运行 `node --test test/tracking.test.mjs test/server.test.mjs`。检查默认黑底、原画开关、迟到帧、重启、镜像、停用手势、帧率上限和角度平滑。完整回归用 `npm test`。
2. 按下方「追踪资料」准备两个公开样本，启动本机服务，执行 `node scripts/check-tracking.mjs`。打开 [样本测试页](http://127.0.0.1:4126/fixture-check.html)，等待 PASS。测试用画布生成本地视频流，走真实的模型识别、点阵绘制、勾选与取消、关闭重启流程，无需摄像头。完成后可删除生成的 `public/fixture-check.html`。
3. 在工作室「追踪」选档，再手调一项并刷新。四个数值可保留，原画开关应关闭。追踪偏好使用独立的 `lin-tracking-v1`，禁止把图像、识别点、原画开关或权限写入该项。
4. [本地诊断](http://127.0.0.1:4126/diagnostics.html) 另测空白帧、透明和绿幕像素。公开样本无法衡量实际摄像头的曝光、驱动限速与真实直播延迟。[本轮记录](../art/V13-tracking.md)

## 追踪资料

- 第一版曾额外使用 MediaPipe 的 [肖像样本](https://storage.googleapis.com/mediapipe-assets/portrait.jpg) 与 [手势样本](https://storage.googleapis.com/mediapipe-assets/victory.jpg) 做了正例推理。复测时将两个样本按原名保存到 tmp，再运行 `node scripts/check-tracking.mjs`，打开本地服务的 `/fixture-check.html`。生成的测试页包含样本，完成后可删除。
- 追踪依赖 [MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker) 和 [Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)。下载地址和校验值位于 [scripts/models.mjs](../scripts/models.mjs)。图标使用 [Lucide](https://lucide.dev/)。
