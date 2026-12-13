# LinF V13 · 发旋与鬓发实验

2026-12-13　[同姿势对照](http://127.0.0.1:4126/root.html)　[操作手册](../docs/USAGE.md)　[原理 5.7](../docs/PRINCIPLES.md)　[前一轮发束记录](V13.md)

![同姿势左图原版、右图弧面。注意分缝、两侧额角和发梢的相对位置](../docs/linf-root-arc.png)

## 定位

用户标出的区域从发旋延伸到额角，包围中央刘海的上缘。V13 已给单束刘海增加截面厚度，但上方的共用发根在转头时仍容易和刘海连成同一个平面。第一轮 B 使用原有图集和网格。追加的 C 方案增加六张取样网格，原有 88 个可编辑部件仍保留。发根和鬓发两项滑杆默认 0%，没有改写现有绑定或覆盖已发布的离线包。

按截图中发旋、分缝、刘海尖、五官与下巴的位置估计了一个相近的静止姿势。归一化的水平、俯仰和歪头参数分别为 −0.90、0.075、0.012。截图没有原始动作数据，姿态用于复现视觉问题。原始截图未加入仓库。

## 处理与取舍

1. 在头部局部坐标上给发顶和前发上端增加同一段深度回退，令近侧舒展、远侧收窄。分缝附近变化很小，刘海末梢不变。原有头骨、脸部和后脑网格保持不变。
2. 最初让整个额角都获得相同强度。斜仰最大角度时远侧有三角形翻折，近侧长发上端也被带出一个鼓包。最终在斜仰时减弱远侧修正，向外侧与发梢平滑衰减。
3. 发顶受光根据额角曲面调整，受动态发丝高光和主光总量控制。关闭动态受光可以检查几何。正面直接用原版网格和着色路径。
4. 这是有界的局部投影，沿用原画遮挡和 V13 发梢。大角度下不能补出任意视点的背面。头饰、发型或九点修形大幅变动后，应复查外缘和下层的连接。

## 复核

使用 `node scripts/check-roots.mjs`。从发顶层沿原画弧线取 19 个点，通过实际网格三角形投影。下表量的是分缝中央到左右端点的横向距离，取整数模型单位。分缝的原始笔触左右不完全对称。

| 定格 | 原版左 / 右 | 弧度 100% 左 / 右 |
| --- | ---: | ---: |
| 1.28 秒 · 截图方向 | 157 / 128 | 135 / 155 |
| 4.97 秒 · 反向 | 136 / 150 | 163 / 129 |
| 0 秒 · 正面 | 172 / 164 | 172 / 164 |
| 2.38 秒 · 左上 | 159 / 95 | 154 / 118 |

- 两次独立输出中，去掉标题条后，正面两格的像素差均为零。转头各格下方检查区域没有超过 4 级的 RGBA 差异。上述数字只验证这组固定输入。
- `npm test` 在追加 C 后通过 105 项。覆盖旧绑定、正面恒等、左右对称的附加位移、重叠层接缝、运动连续性、最大参数急转的网格绕序及输出重连。
- 独立端口验证弧度 0% 到 100%、刷新恢复、发顶转向和绿幕页同步。本轮未使用真人摄像头或 OBS 客户端录制。
- [高清对照](../output/LinF-root-arc/roots.png) 四行，单格 1080 × 1080。[同轨视频](../output/LinF-root-arc/rootMotion.mp4) 16 秒、1920 × 1080、60 FPS，共 960 帧，已完整解码。[循环预览](../output/LinF-root-arc/turn.webp) 为前 8 秒特写。大型媒体仅保留在本机。

## C · 从发旋拱向鬓发的底层

![左起为 A 原版、B 弧面发根和 C 弧面加鬓发。近侧发束转过太阳穴，耳廓仍在底发前](../docs/linf-temple-arc.png)

用户提出让鬓发也跟着转过去，并从单独的前发拆出更多层。将 [fringe.png](../public/assets/fringe.png) 单独复制到临时目录，作为两次 Antigravity CLI 图像调用的唯一参考。CLI 选择 `gemini-4-neon-medium`，使用内置 image-generator。两次结果均未提供可核实的图像后端名称。原始角色图、红色标注截图与白模均未作为这些拆图的输入。

| 新图集 | 尺寸 | 用途 |
| --- | --- | --- |
| [arcsides.png](../public/assets/arcsides.png) | 1024 × 1024 | 左右弧形底发。各自从发旋绕到鬓角，保留较宽的隐藏底色 |
| [arcdetails.png](../public/assets/arcdetails.png) | 864 × 1152 | 上排两根发旋游丝，下排两片卷鬓。按返回的 3:4 画幅取样 |

![左为正面前发，右为截图方向的侧转前发](../docs/linf-temple-parts.png)

第一张的透明中缝有倾斜，在 79 至 144 行之间横向从 532 逐渐过渡到 519。第二张为四个彼此隔开的窗口。这六片只补转头时露出的短缺区域。原前发保留主要高光、正面分缝、中央刘海和细发尖。使用椭圆的投影支撑距离让额角、鬓发和新底层在转动中产生不同位移。原理及限制见[第 5.8 节](../docs/PRINCIPLES.md)。

首版的上方游丝投影过高，低头时出现三道并列弧线。对极端俯仰测量三角形面积时，发现上方窄截面的投影斜率过大。现在使用有界的纵深变化，压低新增游丝，减弱耳后卷发的宽度。大角度下，耳后细线仍比 B 更密集。可关闭「鬓发细束」只保留弧形底发。

### 对照与文件

- [B 与 C](http://127.0.0.1:4126/root.html#bc)共用根部曲率。[A 与 C](http://127.0.0.1:4126/root.html#ac)看全部改动。[拆层](http://127.0.0.1:4126/root.html#layers)暂时显示隐藏侧，[粉色标记](http://127.0.0.1:4126/root.html#mask)显示实际露出区域。近侧额角在 1.28 秒较明显，4.97 秒的另一边被金色头饰遮住一部分。
- [三版图](../output/LinF-root-arc/temples.png)每格 1080 × 1080，最后一行是正面。在这一份导出中，正面 B 与 C 去除标题后的最大通道差为 1/255。正面不施加几何位移，不显示新增底层。[同轨视频](../output/LinF-root-arc/templeMotion.mp4)为 1920 × 1080，60 FPS，24 秒，完整解码 1,440 帧。0–8 秒 B/C，8–16 秒 A/C，最后 8 秒看分层和遮挡。[循环预览](../output/LinF-root-arc/temple-turn.webp)截取 A/C 段。
- [正面 PSD](../output/LinF-root-arc/frontLayers.psd)及[透明 PNG 与坐标](../output/LinF-root-arc/frontLayers.zip)，[侧转 PSD](../output/LinF-root-arc/sideLayers.psd)及[透明 PNG 与坐标](../output/LinF-root-arc/sideLayers.zip)。两份都是 1800 × 1800，六片新增层在原 16 层前发之下。正面六片隐藏，侧转时近侧三片显示。每层像素、位置、名称与可见性通过回读，重新叠加后平均预乘误差分别为 0.1204 和 0.2732。可见性按这两帧保存，动态遮挡仍由工作室控制。
- 工作室同时开启发根和鬓发形变，在独立端口复核保存、刷新及绿幕输出。未访问真人摄像头，未在 OBS 桌面端录制。实验未覆盖已发布的 V13 包。静态前发分层与原整人文件分开提供。

### 拆图提示词

两次均要求只参考同一张透明前发，保持线条与渐变。以下为交给 CLI 的原始提示词，便于复现素材制作过程。

**弧形底发**

```text
Please perform exactly one image edit with your built-in image_generator (Nano Banana 3 if available). Use ONLY @fringe.png in the current directory as reference. It is the original separate front-hair layer of my own ice-blue anime OC. Produce a carefully registered Live2D parts sheet of JUST TWO DISJOINT LEFT AND RIGHT hair pieces (no central bangs). Split off the outer arched shell above the forehead from the original fringe and cleanly reconstruct its hidden underside. The two pieces grow from the crown parting at the top, sweep ABOVE the inner crescent seam of the bangs in a wide rounded arc, continue down the temples, taper and curl in slightly below the cheek. Left piece shaped like a broad rounded left parenthesis, root at top near center, curving to far left and down. Right piece mirrors this sweeping to the right. Draw each as ONE solid full-width long panel of hair including the material behind the top locks, with smooth continuous pale shading, one or two fine longitudinal strand lines and the original glossy white highlight. Keep the curves as in the reference. Leave a small vertical transparent gap separating the two pointed roots at top center. Large inverted U-shaped empty transparent opening in the middle extends all the way from just below the roots to bottom, everything between panels removed. Exactly two cutouts on one SQUARE canvas. No inner fringe/bangs left between them. No extra wisps crossing the center. Preserve the reference's fine delicate blue pencil outlines, extremely light icy sky blue, lavender blue cool shadow undersides and broken white cel highlight arcs. Do NOT include head, face, skin, ears, headgear, accessories, neck or background. High resolution true transparent RGBA PNG. Absolutely NO baked checkerboard, grey/white background, guides, writing or labels. Keep every tip intact within canvas. Save as arcSides.png here if possible, otherwise return the full local artifact path. Do not change any existing file. Do not use scripts, web, shell, code, external APIs, unrelated files, or any tools besides the built-in image generator. If unavailable give exact error and stop. No extra calls. Report actual backend only when explicit in the metadata.
```

**发旋游丝与卷鬓**

```text
Please perform exactly one image edit with your built-in image_generator (Nano Banana 3 if available). Use ONLY @fringe.png in the current directory as reference. It is the original separate front-hair layer of my own ice-blue anime OC. Extract delicate SEPARATE pieces from this exact hair illustration for multi-layer rigging. Make one transparent portrait 4:5 atlas of exactly FOUR physical SEPARATE locks as a clean 2 x 2 grid with an empty gutter through the center, ONE item in each quadrant. Top-left: isolate the thin raised ribbon that grows from the crown parting towards the viewer's left, arching above the left outer side of the bangs. Include its blue underside. A slim curved loose strand with both ends tapered, like a rounded up-and-over arc. Top-right: its matching narrow arched lock from the parting toward the viewer's right. Bottom-left: isolate one airy S-shaped LEFT temple lock from the side of the original front hair, a slim long parenthesis shape curving around the outside of the cheek, curling in with two pointed tips below the cheek. Bottom-right: matching RIGHT temple lock curling in at lower end. Preserve thin white highlight streaks on all four. Each piece has more than a single line of width but is slim. The two pieces on the top are flatter sweeping arches, the two below curve down the cheek. Keep every zone separated with generous transparent margins and no additional elements. Draw just those four detail layers and nothing else, particularly no whole hair cap, central bangs, or complete head. Preserve the reference's fine delicate blue pencil outlines, extremely light icy sky blue, lavender blue cool shadow undersides and broken white cel highlight arcs. Do NOT include head, face, skin, ears, headgear, accessories, neck or background. High resolution true transparent RGBA PNG. Absolutely NO baked checkerboard, grey/white background, guides, writing or labels. Keep every tip intact within canvas. Save as arcDetails.png here if possible, otherwise return the full local artifact path. Do not change any existing file. Do not use scripts, web, shell, code, external APIs, unrelated files, or any tools besides the built-in image generator. If unavailable give exact error and stop. No extra calls. Report actual backend only when explicit in the metadata.
```
