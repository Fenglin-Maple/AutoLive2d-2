# LinF · B 站第二期封面

2026-12-14　[电脑端 JPG](covers/LinF-02-PC-16x9.jpg)　[移动端 JPG](covers/LinF-02-Mobile-4x3.jpg)　[角色原画](master.png)

沿用第一期的四行标题和白、青、黄配色。把旧封面的魔法书交给穿水手服的 LinF，让「的研究」右侧的「2」呼应她的金边蓝宝石胸针。两版维持同一表情、动作和服装。移动版扩展了上方发旋与下方魔法书周围的画面。

| 用途 | 最终尺寸 | 生成原图 | 缩略图检查 |
| --- | --- | --- | --- |
| 电脑 16∶9 | 1920 × 1080 | [1672 × 941](../output/LinF-Bilibili-02/LinF-02-PC-original.png) | 400 × 225 |
| 手机 4∶3 | 1440 × 1080 | [1448 × 1086](../output/LinF-Bilibili-02/LinF-02-Mobile-original.png) | 320 × 240 |

两张图使用内置 GPT Image 工具生成，字形和数字直接绘入图像。首张参考用户提供的第一期 `cover.jpg` 和项目中的 `art/master.png`，第二张参考已完成的电脑端原图。最后整幅缩放到目标尺寸，以 JPEG 质量 95 导出。PNG 原图和[四文件压缩包](../output/LinF-Bilibili-02/LinF-02-covers.zip)仅保留在本机。

## 电脑端提示词

```text
Use case: style-transfer. Design the actual final, full-bleed 16:9 widescreen Bilibili video thumbnail for the sequel to reference image 1. Landscape, 2048 × 1152 or similar exact 16:9. ONE finished illustration with integrated Chinese typography, edge to edge.
Image 1 is the artist's original episode-one cover. Match its series branding, its fantastic dark-blue grimoire library setting, lively left-side title typography, hierarchy, color, energy and composition closely. Image 2 is the canonical character portrait for this episode. Replace the old witch completely with the original character in image 2, in her own outfit and hairstyle. Show ONLY that new character. No witch hat, no wings, no eyepatch, no cloak.
Typography matters most. Reproduce exactly the following FOUR lines of the old cover in simplified Chinese and lowercase Latin. Read them as one headline. The first glyph is 让. No spaces or punctuation, no new wording.
让codex
自动生成
live2d皮套
的研究
Set this as ONE enormous, tightly interlocked four-line, slightly counterclockwise tilted and forward-slanted thumbnail title on the left, filling about 51% of the width and 80% of the height. Chunky ultra-heavy angular sans Chinese display type, Latin lowercase bold italic, broad continuous deep ink-navy keyline and hard offset shadow like the reference. First two lines and 皮套 are brilliant white, live2d is brilliant cyan, 的研究 is rich golden yellow. All characters must read clearly even when very small. Absolutely no glyph cropped. Leave at least 4% clear outer safety for important elements. Frame the block with the reference's crisp cyan and violet lightning slashes. Only addition is ONE distinctive arabic numeral "2" immediately to the right of the golden 的研究. Make it a beautiful glittering, slanted, dimensional faceted sapphire-to-cyan glass number, thin polished gold bevel, small four-point sparkle, a fine orbital swoosh around its foot, like her brooch. Slightly larger than the last line's glyphs, emphatically clear as a sequel icon; not a circle badge or extra caption. Keep the 2 in live2d unchanged.
On the right, a gorgeous, lively waist-up Japanese anime key illustration of exactly image 2's ice blue-haired LinF. Make her face noticeably large, crisp, airy and charming, both big sparkling blue gradient eyes with the tiny dark diamond pupils open, looking warmly toward the viewer, subtle rosy cheeks, sweet delighted smile. Slight three-quarter turn toward the left, with her long pale sky-blue hair flowing to the right in the wind. Preserve her delicate arc-shaped ahoge, distinctive bangs, curved cheek locks and pale rose tips, the single gold ornament with sapphire jewel and long navy feathers at the viewer's LEFT side of her hair, white and cobalt sailor blouse with double white stripes, navy and crimson ribbon with cyan diamond brooch. Beautiful clean variable-weight fine colored ink, high detail soft cel shading and luminous highlights true to the second reference. No costume redesign. She is holding the open navy magic tome from the first cover just below her collar. Its gilded cover has the single small clean word "codex" and an exquisite gold astrolabe motif. Delicately drawn hands, one supports the book, the other gently guiding a stream of magic. Soft cyan-violet magical light from the pages illuminates her hair and fingers. Behind her: rich midnight indigo bookshelves, a few floating pages, glowing blue-violet magic circles with delicate geometric lines, little glints, a subtle suggestion of luminous mesh nodes. Keep effects behind the face and off the words. Strong clean silhouette, spacious enough to read, exquisite professional anime game promotional illustration. No additional words, no UI, no watermark, no borders. Do not show a mockup or a comparison.
```

## 移动端提示词

```text
Use case: precise-object-edit. Deliver ONE final 4:3 LANDSCAPE Bilibili mobile thumbnail, exactly four units wide by three tall, e.g. 1536 × 1152. Image 1 is my finished 16:9 desktop cover. Recompose it into a taller 4:3 horizontal mobile cover of the SAME episode while preserving the specific artwork and every letter. Full bleed, all four edges alive, no border or inset.
Keep LinF on the right in precisely this confident open-mouth smile, head tilt, gaze, blue diamond eyes, gold & navy feather hair clip on the viewer's LEFT of her hair, white and royal blue sailor costume, cyan brooch, navy and red bow, long sky-blue hair with hints of pink. Keep the codex spellbook, guiding fingers, fine anime game illustration, violet magic rings, dark midnight library, cyan lighting, and sparkling lightning decoration. Keep the same vibrant colors, finish, typography, inking and composition as close as possible. The goal is just a second aspect ratio of this same finished cover, instantly identifiable as the same scene. No redesign. Do not squeeze horizontally or center-crop. Rebalance vertical space for a 4:3 canvas, gently adjusting the title, book, hair and shoulders to fit, with a little extra room above the top hair curl, and extend the library at the bottom as needed. Keep the face large at the upper right and the book lower right so neither blocks the words. The cute arc of hair above her head must be fully inside the frame.
Preserve the big forward italic four-line Chinese title verbatim with exceptional crisp legibility. Let the lines fill the left half, large like in Image 1, very thick dark navy outline, tilted up toward the right. Leftmost lettering has about 4% margin. Copy these exact FOUR lines:
让codex
自动生成
live2d皮套
的研究
Keep codex and live2d lowercase. First two lines and 皮套 white, live2d bright cyan, 的研究 golden yellow with the exact same single faceted blue sapphire number 2 in a gold bevel, sparkle and orbit directly after it. Keep that sequel numeral visibly separate from the 2 in live2d. The sole other readable text is "codex" in gold on the book. No new words or symbols. No split screen. Output only the 4:3 mobile cover art.
```
