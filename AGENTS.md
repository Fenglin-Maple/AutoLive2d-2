# Lin Studio 维护约定

项目为 LinF 原创角色提供本地 2.5D 渲染、面捕和 OBS 输出。新接手时先读 [项目首页](README.md) 和 [实现思路与原理](docs/PRINCIPLES.md)，再看 [版本记录](CHANGELOG.md) 与最近的制作记录。当前渲染器入口在 `public/renderer.js`，姿态绑定在 `public/rig.js`，历史版本目录用于对照。

用户希望每轮开发完成后维护一次本地 Git 和项目文档。

- 开始时查看 `git status -sb` 和近期提交，将本轮改动与用户已有改动区分开。
- 按实际变化更新 README、操作手册、开发说明和 CHANGELOG。算法或设计选择发生变化时，同步维护 `docs/PRINCIPLES.md` 中的原理、限制和可复现实例。新版本的素材、参数与验证结果另记在 `art/V版本号.md`。
- 用 `npm test` 与 `git diff --check` 复核代码。涉及画面时，使用同一输入比较新旧版本。导出、PSD 校验和打包方法见 [开发与发布](docs/DEVELOPMENT.md)。
- 在本轮结束时把相关代码、测试和文档整理为一次本地提交。发布版本使用带注释的版本标签。不要把个人绑定、登录数据、临时目录和大型导出物提交到源码仓库。远端同步由用户另行决定。
