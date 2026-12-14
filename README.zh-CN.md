<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-zh-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/wordmark-zh-light.svg" />
    <img src="docs/assets/wordmark-zh-light.svg" alt="缺氧计算画布" height="52" />
  </picture>
</h1>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

如果你玩《缺氧》时经常一边开着计算器、一边翻 Wiki 核对耗水、耗电和产热，**缺氧计算画布**就是为这件事做的。

可以直接在浏览器里打开使用：<https://onicanvas.com/>（支持简体中文和英文界面）。

![缺氧计算画布界面预览](docs/assets/preview-zh.jpg)

> 这是一个由玩家独立开发和维护的开源非官方项目，与 Klei Entertainment 没有关联，也未获得其认可或背书。《缺氧》名称、游戏内容及相关素材的权利归各自权利人所有。

## 这张画布怎么用

你可以在无限画布上把建筑、物质、复制人、植物、小动物和火箭摆在一起，连成一条完整的生产链。给任意一端定好供给、需求或建筑台数，画布会把整张图的流量、台数、热量和电力一起算出来。我们尽量不做黑盒——点一下任意一条连线，就能看到背后引用了哪条游戏数据、经过了哪些公式和单位换算。

平时规划里常碰到的需求也都尽量顺手：流量可以按周期或按秒查看，热量和温度单位可以按自己的习惯切换，不会改动画布里的原始数值；玩《眼冒金星》时可以直接在画布里拼装火箭模块，顺便算清每周期推进资源、巡航速度和航程（详见[火箭计算说明](docs/rocketry.zh-CN.md)）；生产链变大之后，可以用带方向和优先级的运输频道跨区域调配物料，用平衡断点切开供需边界（详见[运输与迁移说明](docs/pool-model.zh-CN.md)），或者把一整块子图折叠起来复用。画布支持 JSON 导入导出、带水印的 PNG 导出，以及有效期 180 天的分享链接。

如果你只想先点开感受一下，可以直接看看这几张现成的示例画布——在里面随便拖动或修改都只留在你的本地浏览器里：

[霸王鹦养殖](https://onicanvas.com/c/raptor) · [五调谐火山](https://onicanvas.com/c/volcano) · [原油裂化](https://onicanvas.com/c/oil) · [汉堡星舰](https://onicanvas.com/c/burger)

刚上手也可以翻翻站内这几篇简短指南：[电脑端快速入门](https://onicanvas.com/#docs/quick-start-desktop)、[手机端快速入门](https://onicanvas.com/#docs/quick-start-mobile)、[平衡断点](https://onicanvas.com/#docs/balance-breakpoint) 和 [不关心的输入输出](https://onicanvas.com/#docs/ignored-ports)。

## 反馈与交流

画布的机制覆盖还在持续补全，算出的结果适合用来辅助规划，最终还是建议以游戏内实测为准。如果你在使用时发现某条公式算得不对、某个交互不够顺手，或者希望加入新的计算场景，随时可以点网站右上角的「反馈与交流」，也可以到 [GitHub Issues](https://github.com/jadevo1ce/onicanvas/issues)、[GitHub Discussions](https://github.com/jadevo1ce/onicanvas/discussions)，或者去 B 站的[开发者专栏](https://www.bilibili.com/read/readlist/rl1087225)和[反馈动态](https://www.bilibili.com/opus/1281564747323408422)聊聊。遇到算错的情况，附上一张能稳定复现的最小画布会帮很大忙。

## 本地运行与部署

开发直接从 `main` 分支开始，仓库已附带 `20261124-u60-b6fab52` 发布版所需的数据和素材。使用 Node.js `24.12.0`（可在根目录通过 [`.nvmrc`](.nvmrc) 运行 `nvm use`）和 pnpm `11.5.3`：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

启动后前端地址为 `http://localhost:5173`，本地 API 在 `http://localhost:8787`。常用检查与构建命令：

```sh
pnpm typecheck       # TypeScript 类型检查
pnpm test:server     # 后端测试
pnpm check           # 完整检查（类型、双语审计、仓库卫生与求解回归）
pnpm build           # 构建生产产物
pnpm start           # 启动生产托管与 API（默认端口 8787）
```

如果想核对构建产物是否与线上版本 `20261124-u60-b6fab52`（提交 `b6fab525f642b04c3754f1c14ccc9dbc8c562ebc`）完全一致，可在 `pnpm build` 后运行 `node scripts/check-production-build.mjs`。自部署、反馈后台与反向代理配置见 [`docs/feedback-service.zh-CN.md`](docs/feedback-service.zh-CN.md)，线上升级与回退流程见 [`docs/solver-release-runbook.md`](docs/solver-release-runbook.md)。

## 参与贡献

无论是帮忙报 Bug、核对游戏数值、润色中英文翻译，还是直接提代码 PR，都非常欢迎。提交前可以先看一眼 [`CONTRIBUTING.zh-CN.md`](CONTRIBUTING.zh-CN.md) 和 [`CODE_OF_CONDUCT.zh-CN.md`](CODE_OF_CONDUCT.zh-CN.md)。提交请用 `git commit -s` 带上 [DCO 1.1](DCO.txt) 签署行，不需要额外签 CLA。

## 许可协议、素材边界与其他说明

项目原创代码采用 **GNU Affero General Public License v3.0 only（[`AGPL-3.0-only`](LICENSE)）** 发布；如果你修改后通过网络向他人提供服务，AGPL 第 13 条通常要求向用户提供对应版本的完整源码。

《缺氧》的图标、名称、游戏文本、官方本地化、运行时导出数据、Wiki 衍生内容以及包含这些素材的截图仍受各自权利人条款约束，**不在** AGPL 授权范围内。维护者已就公开仓库分发事宜联系 Klei Entertainment，目前仍在等待实质性回复。详情见 [`THIRD_PARTY_ASSETS.zh-CN.md`](THIRD_PARTY_ASSETS.zh-CN.md)、[`DATA_SOURCES.zh-CN.md`](DATA_SOURCES.zh-CN.md) 和 [`NOTICE.zh-CN.md`](NOTICE.zh-CN.md)。

如果你公开运营独立分支或镜像站点，请更换能区分于「缺氧计算画布」「ONI Canvas」与 `onicanvas.com` 的名称和标识（详见 [`TRADEMARKS.zh-CN.md`](TRADEMARKS.zh-CN.md)）。关于官方站点的隐私处理、安全漏洞私下报告和近期版本变化，请查看 [`PRIVACY.zh-CN.md`](PRIVACY.zh-CN.md)、[`SECURITY.zh-CN.md`](SECURITY.zh-CN.md) 与 [`CHANGELOG.zh-CN.md`](CHANGELOG.zh-CN.md)。

---

Copyright (c) 2026 ONI Canvas contributors.
