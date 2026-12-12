# DeepSeek Island · 桌面灵动岛

DeepSeek Harness 的桌面灵动岛插件：像 iPhone 灵动岛一样停在屏幕边缘，实时显示 Agent 在做什么——思考、回答、执行工具、等你确认；展开后是任务控制台，可以看计划进度、上下文占用和用量、停止任务，直接批准权限请求、回答 Agent 的提问，任务完成时预览回复；另有按时间、模型、会话、轮次统计的用量窗口，并按 DeepSeek 官方价格估算费用。

> 社区插件，非 DeepSeek 官方产品。DeepSeek 名称与鲸鱼标志归其所有者。

![十一种状态](docs/states.png)

| 任务控制台 | 在灵动岛回答提问 |
| --- | --- |
| ![任务控制台](docs/console.png) | ![回答提问](docs/ask.png) |

| 批准权限请求 | 有新回复 |
| --- | --- |
| ![批准权限请求](docs/approval.png) | ![有新回复](docs/reply.png) |

![用量统计](docs/stats.png)

![Harness 设置 › 灵动岛](docs/settings.png)

[动画录屏（mp4）](docs/motion.mp4)

## 安装

需要 Windows 版 **DeepSeek Harness Desktop**，插件声明的兼容范围为 `>=0.2.2-rc.1 <0.3.0`。一键安装使用宿主自己的版本检查，包括预发布版本。

- **在 Harness 里安装**：侧栏「插件」→「添加插件」，输入 `dsh-island`，安装后启用。
- **命令行**：先从托盘退出 Harness，再运行 `dsh plugin --profile desktop add dsh-island`。
- **从源码**：克隆本仓库，双击 **安装到 Harness.cmd**。

装好后，位置、大小等选项在 Harness 的「设置 › 灵动岛」中调整。

> **还需要一个 Electron 运行环境**（安装归档不含、也不会自动下载）：装好悬浮球插件 **dsh-orb** 后本插件会复用它下载的运行时；或者自备任意 Electron，把环境变量 `DSH_ISLAND_ELECTRON` 指向 `electron.exe`。找不到运行环境时灵动岛不会出现，插件会说明原因并自动重试，见下文「[灵动岛没有出现？](#灵动岛没有出现)」。

## 形态

| 形态 | 尺寸（适中） | 何时出现 |
| --- | --- | --- |
| 待机 | 118 × 32 | 没有任务：只有鲸鱼和一颗呼吸的蓝点 |
| 紧凑 | 212 × 36 | 任务进行中：鲸鱼 · 状态文字 · 动态指示器，多任务时显示数量 |
| 弹出 | 312 × 66 | 新任务开始、等待确认、完成、异常时自动弹出几秒，显示任务标题；完成时显示回复开头 |
| 展开 | 360 × 自适应 | 鼠标停留约 0.7 秒或单击打开任务控制台，长内容可滚动 |
| 竖向 | 32 × 78 / 36 × 104 | 停靠在左侧或右侧居中时变为竖条，悬停或提醒时横向舒展 |

尺寸、圆角、鲸鱼和指示器的位置都随形态一起用带轻微回弹的弹簧曲线过渡；状态切换时文字和图标做模糊交叉淡入。

任务进行中，鲸鱼外圈是**上下文占用环**：按当前上下文占模型窗口的比例描边，70% 以下绿色，70% 起黄色，90% 起红色并轻轻呼吸，提示快要整理上下文了。

## 使用

- 鼠标在灵动岛上停留片刻即展开任务控制台，移开后自动收起；悬停展开后再单击可固定，不随鼠标离开收起。可在设置中关闭悬停展开。
- 单击胶囊展开或收起，按 Esc 或点击灵动岛以外的任何地方收起；单击展开的面板在鼠标离开 6 秒后也会自动收起。提问卡里没提交的草稿会保留，重新展开可以接着答。
- “打开 Harness”回到主窗口；面板底部的柱状图按钮或托盘菜单「用量统计」打开用量窗口。
- “隐藏”只隐藏灵动岛，点系统托盘的蓝色鲸鱼可重新显示；右键托盘可选显示器或退出。
- 透明区域不拦截鼠标；窗口置顶但出现时不抢输入焦点。

## 任务控制台（展开面板）

| 什么时候 | 显示什么 |
| --- | --- |
| 有任务进行中 | 任务标题与计时；Agent 计划的进度条（如 4/7）和当前步骤；最近几步工具（读取文件、编辑、终端…）；模型、上下文占用（如 412K / 1.0M (39%)）、缓存命中率、工具次数、输出 tokens；其他同时进行的任务；**停止任务**按钮 |
| 刚结束 | **有新回复**：Agent 最后一条回复的开头（点击回到 Harness 看全文）；结果、最终计划进度、本次用量 |
| 空闲 | 今天完成的任务数、工作时长、DeepSeek 账户余额（未登录账号时显示今日 tokens）；过去 24 小时每小时的 token 柱状图、缓存命中率和今日估算费用；最近几个任务（结果、时长、多久以前） |

**停止任务**只对正在运行的顶层任务生效。第一次点击后按钮变红，3 秒内再点一次确认。任务切换、新一轮开始、面板收起或失焦都会取消确认。宿主执行前会再次核对会话和轮次。若消息接收方与当前展示的任务不同，停止按钮会暂时隐藏。

用量数据来自 Harness 的会话记录（`ctx.sessionQuery`）。启用后在后台补算最近 30 天创建的会话，之后跟随实时事件更新。汇总保存在 `%USERPROFILE%\.dsh\dsh-island\usage.json`，包含会话标题、每轮的模型、时间、结果、调用与工具次数、token 数和估算费用，保留 35 天。桌面窗口另有一份最近完成记录 `history.json`，也包含标题。关闭「显示任务内容」会隐藏这些信息，本地记录仍会保留。

账户余额通过 Harness 自己的账户服务读取（与「设置 › 账户」相同），只在用 DeepSeek 账号登录时可用；灵动岛看不到任何令牌或 API Key。打开面板时最多每分钟刷新一次，另外每 10 分钟刷新一次。

## 在灵动岛给 Agent 发消息

展开面板顶部是对话卡：上面是这个任务最近一次的回复（最多 4000 字，可滚动、可复制），下面是输入框，**不用打开 Harness 就能接着聊**。Enter 发送，Shift+Enter 换行，中文输入法选字时按 Enter 不会误发。

- 默认发给当前任务，空闲时发给最近一个顶层任务。多任务时可在 **发给** 下拉框切换接收方。每个会话的草稿单独保留在窗口内存中，其他任务的进度更新不会改变正在输入的接收方。若原任务已离开列表，可以复制草稿回 Harness。
- 空闲时点 **发送** 开始新一轮；任务进行中点 **排队**（这一轮结束后发送），或点 **插话**（插入正在进行的这一轮，Agent 下一步就会看到）。
- 消息由 Harness 的 `sessionController.prompt` 接收。收到明确确认后，只清空原会话对应的草稿。发送失败或超时会保留原文，状态不明时请先到 Harness 查看是否已收到。
- 暂不支持新建对话和发送图片、文件，这些仍在 Harness 中操作。可在设置中关闭「在灵动岛给 Agent 发消息」。

## 在灵动岛回答提问

Agent 用 `ask_user_question` 提问时，灵动岛自动展开提问卡：单选、多选、自己输入、跳过都可以，多个问题逐个回答后一次提交。Harness 窗口里的提问卡照常可用，**哪边先答用哪边**；灵动岛先答时，Harness 里的那张卡会随之关闭。没有打开 Harness 窗口时，灵动岛就是回答入口。问题超时后转为“继续”状态，仍可在灵动岛回答，回答作为一条回复送回 Agent，与 Harness 的处理方式相同。

题干和选项可滚动，底部的「上一题」「跳过」和「提交」按钮保持可见。选项按原文提交。计划审阅、带详情的问题和无法区分的选项请在 Harness 中处理。可在设置中关闭「在灵动岛回答提问」。

## 在灵动岛批准权限请求

审批卡显示请求的工具、原因和操作内容。完整展示的受支持操作可选 **允许一次** 或 **拒绝**。命令超过 600 个字符、路径或网址超过 300 个字符、缺少详情、参数未全部展示或无法确认操作时，只能拒绝或打开 Harness 核对。每张卡片在面板可见后约 0.6 秒才可操作，切换请求会重新计时并回到详情顶部。

Harness 和灵动岛两边都可以处理，先做出的决定生效。灵动岛仅在窗口就绪、可见且开启内容显示时参与审批和提问。窗口隐藏、退出、失去响应或关闭相关开关后，已有的 Harness 卡片仍然有效。如果两个窗口都不可用，插件会向宿主交还请求。

“始终允许”等持久授权不在灵动岛提供，仍在 Harness 中设置；子智能体的请求也在 Harness 中处理。可在设置中关闭「在灵动岛批准权限请求」。

## 用量统计

从面板底部的柱状图按钮或托盘菜单打开，范围可选 **今天**（按小时）、**7 天**、**30 天**（按天）：

- 概览：总 tokens、估算费用、缓存命中率、轮次（完成/其他）、工作时长。
- 堆叠柱状图：缓存命中 / 未命中输入 / 输出，悬停查看每段的数量、费用和轮次。
- 按模型：tokens、估算费用、轮次。
- 按会话：每个会话的轮次、tokens、费用，点开看每一轮的结束时间、模型、调用与工具次数、各类 tokens 和费用。

费用按 [DeepSeek 官方价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing)（2026-10-27 查询，人民币/百万 tokens）逐次调用估算：

| 模型 | 时段 | 缓存命中输入 | 未命中输入 | 输出 |
| --- | --- | --- | --- | --- |
| deepseek-flash | 空闲 / 高峰 | 0.02 / 0.04 | 1 / 2 | 4 / 8 |
| deepseek-v4-pro | 空闲 / 高峰 | 0.15 / 0.30 | 4.5 / 9 | 13.5 / 27 |

高峰时段为北京时间工作日 9:00–12:00、14:00–18:00（法定节假日无法识别，按工作日计）。写入缓存的输入按未命中价，输出含思考内容；已下线的 `deepseek-v4-flash` 按 Flash 价计；没有官方价格的模型不计入费用。估算仅供参考，实际扣费以 DeepSeek 账单为准。

## 在 Harness 中设置

位置、大小等选项在 Harness 的 **设置 › 灵动岛** 中，修改后立即生效，无需重启：

| 选项 | 说明 |
| --- | --- |
| 停靠位置 | 在示意屏幕上点选：左上、顶部居中、右上、左侧居中、右侧居中、底部居中 |
| 显示灵动岛 | 关闭即隐藏；打开时会重新显示 |
| 大小 | 小巧、适中、舒展 |
| 弹出提醒 | 任务开始、完成、需要确认或出错时短暂放大 |
| 显示任务内容 | 关闭后只显示状态和任务数量，统计窗口只显示汇总与图表。消息、停止、提问与审批均回到 Harness 处理 |
| 在灵动岛回答提问 | Agent 提问时自动展开提问卡，可直接回答 |
| 在灵动岛批准权限请求 | 详情完整时可允许一次或拒绝 |
| 在灵动岛给 Agent 发消息 | 面板里显示输入框，接着当前或最近的任务对话 |
| 悬停展开面板 | 鼠标停留即展开，移开收起；关闭后需要单击 |
| 显示账户余额 | 空闲时显示 DeepSeek 账户余额 |
| 减少动态效果 | 关闭循环动画和弹性过渡（也跟随系统设置） |

这些选项保存在 Harness 的 desktop profile 配置中（插件条目 `dsh-island`）。显示器选择和“隐藏”状态仍由托盘菜单在本地保存。

## 状态与动效

| 状态 | 主色 | 动效 |
| --- | --- | --- |
| 随时待命 | 品牌蓝 | 鲸鱼缓慢漂浮，蓝点呼吸 |
| 正在思考 | 靛蓝 | 三颗光点彗尾追逐；文字流光；底边光带滑过；鲸鱼游动 |
| 正在回答 | 亮蓝 | 五条节奏各异的声波 |
| 正在执行 | 蓝紫 | 伸缩弧环旋转、内核跳动；显示工具名 |
| 等待你确认 | 琥珀 | 双层涟漪扩散，外圈光晕呼吸，鲸鱼轻轻探头；有提问时显示“有问题等你回答”并展开提问卡 |
| 已完成 | 绿 | 圆盘弹出、对勾描画，鲸鱼跃起并喷出水花，胶囊轻弹 |
| 已暂停 | 灰 | 双竖线依次落定 |
| 需要留意 | 柔红 | 圆标弹出，整个胶囊左右轻摇（像输错密码） |
| 正在重试 | 琥珀 | 两颗光点交换位置 |
| 整理上下文 | 紫 | 三层线条收拢再展开 |
| 连接已断开 | 灰 | 斜杠圆，鲸鱼褪色 |

竖向停靠时，中间细脊会有光点自上而下流过。支持系统“减少动态效果”和插件自己的动效开关（打开后所有动画立即停止）。完成、暂停约 6.5 秒后收回待机；错误提醒显示 15 秒。多任务时优先显示待确认和异常，其次是进行中的任务。

## 从源码安装与卸载

0.6.5 已在 Windows 的 Harness Desktop 0.2.2-rc.5 内置环境验证版本判断与事件接口。可先执行只读检查，期间不会打包、退出 Harness 或改动已安装插件。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-harness.ps1 -CheckOnly
```

双击项目里的 **安装到 Harness.cmd** 即可（会先询问是否关闭 Harness，装完自动重新打开；会在常见安装位置和正在运行的 Harness 中查找 `dsh.cmd`）。也可以先从托盘退出 Harness，然后运行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-desktop.ps1
```

重新打开 Harness 即显示。卸载：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-desktop.ps1 -Action Remove
```

安装由官方 `dsh plugin --profile desktop add` 完成。本插件不修改悬浮球插件或宿主安装目录，不增加开机自启。设置保存在 `%USERPROFILE%\.dsh\dsh-island\settings.json`。退出 Harness 或停用插件后，窗口随宿主关闭。

运行环境按顺序查找：环境变量 `DSH_ISLAND_ELECTRON` → `%USERPROFILE%\.dsh\dsh-orb\electron-runtime\electron.exe`（dsh-orb 下载完成后会写 `.complete-*` 标记，用于区分下载中的残留）。它不是独立安装包：安装归档不含 Electron，不会自动下载运行环境。可用 `DSH_HOME` 指定 Harness 数据根目录。

## 灵动岛没有出现？

插件已启用、设置页也正常，但屏幕上没有灵动岛：几乎都是找不到 Electron 运行环境（Harness 自带的 Electron 有自己的 `app.asar` 和单实例锁，不能复用）。这时插件不会静默失败：

- Windows 上弹出一次提示框，点「是」用记事本打开完整说明；
- 说明文件：`%USERPROFILE%\.dsh\dsh-island\runtime-help.txt`；状态文件：`%USERPROFILE%\.dsh\dsh-island\runtime-status.json`（失败原因、已查找的路径、Electron 最后的输出）；
- Harness 日志里同时有一条 error，内容一样。

解决办法（任选其一）：

1. 安装悬浮球插件 dsh-orb，它会下载 Electron，本插件自动复用；
2. 自备任意 Electron（43 及以上），把用户环境变量 `DSH_ISLAND_ELECTRON` 设为 `electron.exe` 的完整路径。

改完不必重启 Harness：插件会在 15 秒、1 分钟、5 分钟后各重试一次；也可以在「设置 › 灵动岛」里改动任意选项立刻重试。

## 动画预览

```powershell
npm run preview
```

预览窗口每 4.5 秒循环一个状态，面板里是标明“示例数据”的演示内容；展开后可手动切换，位置和大小在托盘菜单里调。也可双击项目里的“打开动画预览.cmd”。它明确标注“预览模式”，不代表真实任务。预览设置与正式插件分开保存在项目 `.preview` 目录。

## 开发与验证

代码无需打包器和运行时 npm 依赖。`src/host.js` 订阅 Cordis 事件，通过父子进程 IPC 向隔离的 Electron 页面发送状态。`src/settings.js` 声明动态配置，`web/client.js` 提供 Harness 设置页。插件没有新增 HTTP 监听端口。

开启内容显示时，窗口可以收到任务标题、计划、工具和模型名、用量、账户余额、待回答的问题和选项、审批原因和操作摘要（可能包含命令、文件路径或网址），以及已完成的回复。关闭后，宿主在发送前过滤这些字段，统计窗口仅接收汇总数据。聊天草稿只保留在窗口内存中，发送时通过 IPC 交给 Harness。

```powershell
npm test
npm run test:host
npm run test:renderer
npm run test:desktop
npm run pack:plugin
```

交互检查使用 Playwright，先运行 `npm install` 安装开发依赖，也可设置 `DSH_TEST_DEPS` 指向已有的 `node_modules`。`test:renderer` 使用模拟桌面通信，可用 `npx playwright install chromium` 准备浏览器，或将 `DSH_BROWSER_CHANNEL` 设为 `chrome` 使用本机 Chrome。`test:desktop` 使用真实 Electron 和 Windows 鼠标。`DSH_HOST_EXECUTABLE` / `DSH_HOST_PACKAGE` 可指定另一处 Harness 安装以检查版本兼容。

真实模型任务、网络重试和确认流程的完整现场验收与合成事件测试不同；具体已验证范围见 `VALIDATION.md`。

## 发布

走 npm 的 **Trusted Publisher（OIDC）**：CI 里不放 token、不输验证码，发布记录带 provenance。推一个 `v<version>` 标签，或在 GitHub Actions 里手动运行 `publish` workflow 即可；workflow 会先检查标签与 `package.json` 版本一致，再跑 `npm test`，最后 `npm publish --provenance`。

一次性配置在 npmjs.com → **dsh-island** → Settings → **Trusted publishing** → GitHub Actions：

| 字段 | 值 |
| --- | --- |
| Organization/user | `a961282799-crypto` |
| Repository | `dsh-island` |
| Workflow filename | `publish.yml` |
| Allowed actions | `npm publish` |

也可以用命令行建这条信任关系（需要 npm 11.15+，会要一次 OTP）：

```powershell
npm trust github dsh-island --file publish.yml --repo a961282799-crypto/dsh-island --allow-publish
```

`scripts/publish.ps1` 里的本地发布路径仍然可用，但账号开了「auth-and-writes」两步验证后，`npm publish` 会要求一次性验证码。

## 支持作者

项目免费开源、没有广告，也不打算加。如果这个插件让你少盯了几次终端，欢迎请我喝杯咖啡——完全自愿，不影响任何功能，也不影响后续更新。

<div align="center">

<img src="https://raw.githubusercontent.com/a961282799-crypto/dsh-island/main/assets/donate-wechat.jpg" width="220" alt="微信赞赏码">

<sub>手机上：长按图片保存 → 微信「扫一扫」→ 从相册选取</sub>

</div>

## 致谢

面板中的余额、24 小时 token 柱状图、缓存命中率和在灵动岛回答提问参考了 [Agent HUD](https://github.com/jazzenchen/agent-hud-native-open)（Apache-2.0）的设计思路；本项目未使用其代码。
