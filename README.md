# dsh-acp-bridge

一个插件，四块能力：**ACP 桥**（本机官方 `agy` 二进制接入 DSH）、**会话管理**
（归档 / 恢复 / 回收站 / 移动）、**ZCode 界面**（状态胶囊、模型与权限座位、GLM 额度环）、
**Islands 皮肤**（浮岛布局）。

> ACP 桥底层 100% 使用官方 `agy acp --stdio` 协议与官方 `agy` CLI；不抓取 OAuth Token、
> 不请求 Google 私有 API、不篡改设备指纹、不模拟多账号。登录态完全来自用户本机的 `agy login`。

本文档同时是 **0.2.0 合并版** 的手册：`dsh-acp-bridge` 从 0.2.0 起收编了
`dsh-sessions-manager`、`dsh-zui`、`dsh-islands-ui` 的代码，四个包合成一个安装单元，
槽位 id、路由前缀、localStorage 键与设置命名空间全部保持不变。迁移步骤见
[从旧插件迁移](#从旧插件迁移)。

## 官方安全边界（TOS-safe）

| 边界 | 实现 |
| --- | --- |
| 唯一传输通道 | 主对话/搜索/子代理/识图全部走官方 `agy acp --stdio` ACP；生图走官方 `agy` CLI 的 `generate_image` 内置工具 |
| 认证 | 只复用本机 `agy login` 的官方登录态；插件不读取、不复制、不刷新任何 Token |
| 私有 API | 0 个。源码中没有任何 Google 私有端点、抓包、OAuth 换取或账号池逻辑 |
| 设备指纹 / 多账号 | 0 处。只有一个本机 `agy` 安装与一个登录用户 |
| 账单保护 | 启动 `agy` 前剥离 `GEMINI_API_KEY`、`GOOGLE_API_KEY`、`AGY_ADC_AUTH`、`DSH_AGY_LOCAL_KEY`，强制使用订阅 OAuth，避免静默转按量计费 |
| 网络监听 | 仅 `127.0.0.1:0` 上的回环 MCP 桥（随机端口 + 每会话随机 Token），供 `agy` 反向调用 DSH 原生工具；不对外监听 |
| 文件/终端工具 | 不在插件内执行。`agy` 通过 Eager MCP 反向桥调用 DSH 工具，权限审批、沙箱与审计仍留在 DSH |
| 代理 | `proxy` 默认留空 = 直连；设置后只注入给 `agy` 子进程的官方代理环境变量 |
| 生图权限 | 使用官方 CLI 的 `--dangerously-skip-permissions`（仅关闭本机 CLI 的交互式确认，不绕过 Google 认证或配额） |

## 架构

```
DSH agent loop
  └─ AgyAcpAdapter (src/adapter.ts)
       └─ AgyWorkerPool (src/worker-pool.ts)  ← 全局 Semaphore(poolSize)
            ├─ 主对话：ACP 热会话（session/load 恢复、空闲回收）
            ├─ 深度搜索：agy_web_search → ACP 辅助轮次
            ├─ 子代理：subagent_agy_ui → DSH subagent → 同一 Adapter
            ├─ 识图：read_image_agy / 粘贴图中继 → ACP image part
            └─ 生图：agy_image → 官方 `agy -p ... stream-json` CLI

agy acp --stdio  ←→  LoopbackMcpBridge (127.0.0.1, 随机 Token)
                         └─ DSH 原生工具（文件/终端/审批）

浏览器半边（单文件 client.js，一个包模块内挂载三个子系统）
  ├─ 合并设置页    → 设置导航「ACP Bridge」一节，内含四个标签
  ├─ 会话管理      → 设置页「会话管理」标签 + /archived-sessions 路由
  ├─ ZCode 界面    → 状态胶囊 / 模型座位 / 权限座位 / GLM 额度环
  └─ Islands 皮肤  → 浮岛皮肤、强调色、皮肤总开关（模型选择器已退役）
```

| 模块 | 职责 |
| --- | --- |
| `src/acp-client.ts`、`src/mcp-bridge.ts` | 官方 `agy acp --stdio` JSON-RPC 与回环 MCP 反向桥 |
| `src/adapter.ts`、`src/worker-pool.ts` | DSH 模型适配、同一会话串行执行、跨后端并发调度 |
| `src/acp-transport.ts`、`src/session-runtime.ts` | ACP 连接、进程替换、会话恢复、空闲回收 |
| `src/turn-queue.ts`、`src/turn-usage.ts` | 流式事件队列与逐步用量统计 |
| `src/model-discovery.ts`、`src/acp-models.ts` | 模型目录刷新、失败重试与 ACP 模型选项解析 |
| `src/session-sync.ts`、`src/trajectory-db.ts` | 多轮上下文同步与轨迹恢复 |
| `src/catalog.ts`、`src/binary.ts` | 模型目录发现、官方二进制定位与账单保护环境 |
| `src/tools/*` | 深度搜索、子代理/委派指南、识图与官方 CLI 生图 |
| `src/concurrency.ts`、`src/config.ts`、`src/index.ts` | 全局信号量、统一配置、工具编排与设置热切换 |
| `src/driver.ts`、`src/drivers/agy.ts` | AgentDriver 边界：二进制发现、环境消毒、错误分类、模型目录、argv |
| `src/sessions/**`、`src/session-manager.ts` | 会话管理 host 半边（上游 3.8.2 逐字复制）与可选挂载缝 |
| `src/ui/zui-host.js`、`src/zui.ts` | GLM 额度路由 `GET /api/dsh-zui/quota` 与可选挂载缝 |
| `scripts/build-client.mjs`、`scripts/build-sessions.mjs`、`scripts/build-ui.mjs` | 生成 `client.js`（sessions → zui → islands）并拷贝非 TS 的 host 半边 |

## 构建与安装

GitHub 仓库名为 `dsh-agy-bridge`，安装后的包名和命令均为 `dsh-acp-bridge`。支持版本见[兼容性说明](docs/compatibility.md)。

The GitHub repository is `dsh-agy-bridge`. The installed package and CLI are both named `dsh-acp-bridge`. Supports DSH `>=0.2.3-alpha.2 <0.3.0-0 || 0.3.0-alpha.1`. See [compatibility](docs/compatibility.md).

```bash
cd dsh-agy-bridge
pnpm install
pnpm build
```

构建产物在 `dist/`，并且**已纳入版本控制范围**（`.gitignore` 不再忽略它）。因此从本地目录或 GitHub 直接安装时，目标机不需要再安装 TypeScript 或执行构建。兼容 DSH `>=0.2.3-alpha.2 <0.3.0-0 || 0.3.0-alpha.1`（构建使用 `0.2.3-alpha.3` 类型；peer 范围同时接受运行中的 `0.2.3-alpha.2`）。

**从 GitHub 安装**（仓库已提交 `dist/`，无需允许构建脚本）：

```bash
dsh plugin --profile desktop add github:Chaleyu/dsh-agy-bridge
```

生产环境建议固定 commit，避免后续推送改变实际运行的代码：

```bash
dsh plugin --profile desktop add github:Chaleyu/dsh-agy-bridge#<commit-sha>
```

本地开发使用链接安装：

```bash
dsh plugin --profile desktop add link:$(pwd)
```

`cordis.patch.yml` 会把 `acp-bridge` 行插入 profile。启用后在 DSH 模型选择器中选择
`Antigravity (...)`，并确保本机已执行过 `agy login`。

浏览器半边由 `dsh.client` 声明，随插件一起加载；`client.js` 已在仓库与 npm 包里预构建，
安装时不需要 esbuild 或 TypeScript。

加载契约：DSH 为每个包建一条 boot row，执行该包的 `client.js` 后要求它用
`window.__ModuleLoader__.load({ id: '<包名>' })` 注册自己。所以合并包只注册
`dsh-acp-bridge` 一个 id，三个子系统的 `load()` 在构建期被截获，在同一个工厂里回放；
槽位 id、路由前缀与 localStorage 键仍是各子系统自己的。

### 从旧插件迁移

0.2.0 起不再需要单独安装 `dsh-agy-bridge`、`dsh-zui`、`dsh-sessions-manager`、
`dsh-islands-ui`。四个包同时存在会让两个 client 各自加载同一份代码，槽位、样式与路由重复注册，
所以必须先删旧行再加新行：

```bash
# 1. 移除旧依赖（也是旧的 bundle 行来源）
dsh plugin --profile desktop remove dsh-agy-bridge
dsh plugin --profile desktop remove dsh-zui
dsh plugin --profile desktop remove dsh-sessions-manager
dsh plugin --profile desktop remove dsh-islands-ui

# 2. 安装合并版
dsh plugin --profile desktop add github:Chaleyu/dsh-agy-bridge
# 或 npm / tarball
# dsh plugin --profile desktop add dsh-acp-bridge@0.2.0
```

3. 重启 DSH（配置与 client 在 profile 启动时加载）。

4. 自检：
   - `dsh plugin --profile desktop list` 里 `acp-bridge` 只出现一次，四个旧 id 都不在；
   - 插件管理器里与 Antigravity / 会话管理 / Islands 相关的条目只剩一个 `dsh-acp-bridge`；
   - 模型选择器有 `Antigravity (...)`，主对话可发；
   - 设置页只剩一行「ACP Bridge」，里面是「桥接配置 / 会话管理 / 界面 / 本地 Agent」四个标签；
   - 输入框上方的状态胶囊出现，模型面板是 zui 的双栏面板，展开后能看到「启用智能体团队协作」；
   - `GET /api/dsh-zui/quota` 返回 JSON（未配置凭据时 `configured:false`）。

设置命名空间是 bundle patch 里的 loader entry id `acp-bridge`（profile 的配置本来就存在
这个键下，所以重装不丢）；会话存储格式未变，旧归档数据直接可读。

### 版本控制与发布

- `dist/` **随仓库提交**，GitHub / `link:` 安装直接使用预构建产物；如果本目录尚未初始化 Git，`git init && git add .` 会一并纳入 `dist/`。
- 修改 `src/` 后必须执行 `pnpm build`，并将 `dist/` 与源码一起提交，否则仓库中的运行产物会过期。
- `pnpm test` 会先构建再跑测试；发布到 npm 时 `prepack` 仍会重新构建并打包 `dist/`。
- `.gitignore` 只忽略 `node_modules/`、`*.tsbuildinfo`、`.DS_Store`，不再忽略 `dist/`。

### 诊断

```bash
pnpm doctor                 # 或 node dist/cli.js doctor
node dist/cli.js doctor --json
node dist/cli.js doctor --all --json
```

诊断只做 ACP 握手与 `session/new`，不消耗模型 Token。`--all` 检查 agy 和全部已检测到的 ACP 后端。任一检查失败时返回非零退出码，并保留其他结果。

Use `doctor --all --json` to check agy and all detected ACP backends without sending a model prompt. A failed check sets a nonzero exit code and keeps the other results.

## 统一配置 Schema

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `providerId` | `agy-acp` | DSH provider 路由 ID |
| `providerName` | `Antigravity (AGY ACP)` | 选择器显示名（有订阅层级时自动附加层级） |
| `agyPath` | `''` | 官方 `agy` 路径；空 = 自动发现（`~/.local/bin/agy`、PATH 等） |
| `workingDirectory` | `''` | `agy acp` 工作目录；空 = 隔离临时目录 |
| `poolSize` | `2` | **全局**并发上限，主对话/搜索/子代理/识图/生图共享 |
| `defaultModel` | `''` | 辅助调用默认模型族；空 = `agy acp` 发现的第一个模型 |
| `defaultEffort` | `medium` | 默认思考档：`low` / `medium` / `high` / `xhigh` |
| `idleMinutes` | `60` | 空闲回收分钟数；`0` = 常驻 |
| `batchWindowMs` | `25` | MCP 并行工具调用合批窗口 |
| `startupTimeoutMs` | `30000` | ACP 启动/`session/new` 超时 |
| `requestTimeoutMs` | `0` | 单轮超时；`0` = 交给 DSH 取消 |
| `maxToolOutputBytes` | `0` | MCP 工具输出字节上限；`0` = 不限 |
| `maxContextWindow` | `500000` | 对外声明的上下文窗口，先于 `agy` ~500k 内部检查点触发 DSH 压缩 |
| `resumeSessions` | `true` | 允许 `session/load` 无损恢复 |
| `proxy` | `''` | 可选 HTTP(S) 代理；空 = 直连（不继承环境代理） |
| `searchOverride` | `true` | 注册全局搜索 provider，并把 `tool-web.searchTimeoutMs` 提到 `300000` |
| `delegationGuide` | `true` | 注入子代理委派指南 |
| `registerSubagentTools` | `true` | 注册 `subagent_agy_ui` |
| `readImageAgy` | `true` | 注册 `read_image_agy` 并启用粘贴图中继 |
| `agyImageTool` | `true` | 注册官方 CLI `agy_image` 生图工具 |
| `imageModel` | `''` | 生图驱动模型；空 = `defaultModel` / 目录默认 |
| `imageEffort` | `''` | 生图思考档；空 = `defaultEffort` |
| `imageTimeoutMs` | `240000` | 单次生图总超时 |
| `imageMaxBytes` | `20971520` | 接受的最大产物字节数（20 MiB） |
| `imageOutputDir` | `''` | 生图默认复制目录；空 = 保留 `agy` brain 目录路径 |
| `sessionsEnabled` | `true` | 会话管理（「会话管理」设置节 + `/archived-sessions` 路由）；**下次启动生效** |
| `uiEnabled` | `true` | ZCode 界面 host 半边（`/api/dsh-zui/quota` 额度路由）；**下次启动生效** |
| `quotaEndpoint` | `''` | 额度上游地址；空 = `https://open.bigmodel.cn` |
| `quotaApiKeyRef` | `''` | 额度凭据引用名；空 = `ZAI_CODING_CN_API_KEY` |
| `quotaApiKey` | `''` | 额度 key 明文兜底（不推荐，优先用引用名） |
| `quotaMinIntervalSec` | `0` | 额度刷新最小间隔；`0` = 上游默认 60 秒（下限 30） |

除这六个浏览器半边字段外，其余 ACP 字段均为 volatile：设置面板改动即时生效。
`sessionsEnabled` 与 `uiEnabled` 只在 profile 启动时读取一次，改动后需重启；
这不是疏漏，因为两块挂载需要预先声明的服务依赖。

浏览器半边的配色、Todo dock 遮蔽、皮肤开关由合并设置页直接控制（写入 localStorage），
不经过上面的 Config。

## 设置页

DSH 的设置导航是扁平列表，没有分组 API，所以本包只注册一个 `settings.section`
（id `acp-bridge`，label `ACP Bridge`），页内自己切标签：

| 标签 | 内容 |
| --- | --- |
| 桥接配置 | 本文件的 Schema，用官方 `SettingsForm` 渲染，保存即时生效 |
| 会话管理 | 上游 sessions-manager 的归档/搜索面板 |
| 界面 | 界面美化总开关、强调色、模型选择器是否用美化面板、平滑输入光标 |
| 本地 Agent | 扫描 PATH 与常见安装目录，列出可接入 DSH 的 ACP agent（`GET /api/dsh-acp-bridge/agents`，支持 `?force=1`） |

界面 tab 用官方 `Switch` 与主题令牌排版，和 DSH 原生设置节一致；vendor 里的两个上游
皮肤只通过 `window.__DSH_ACP_BRIDGE_SKIN__` 暴露读写口，品牌词不再出现在界面文案里，
只在源码注释和本文件保留。

Islands 自带的模型选择器已退役：`conversation.input.model` 座位只留给双栏面板，
因此「启用智能体团队协作」等原生选项随面板恢复。旧设置的「覆写模型选择器」开关
不再显示，其 localStorage 键保留但不再生效。

双栏面板可按提供商名称、模型名称或 ID 搜索。支持切换模型的子代理使用自己的模型目录。侧栏显示 GLM 返回的所有额度窗口，未知用量显示为 `--`，刷新失败时标明缓存可能过期。

Search the two-column picker by provider, model name or ID. Supported continuable subagents use their own model directory. The sidebar lists all GLM quota windows, marks unknown usage as `--` and flags stale data if a refresh fails.

模型选择器偏好存于 `acp-bridge:model-picker`（`panel` | `native`）。切到 `native` 时
座位卸载，composer 回到 DSH 原生选择器，并触发 `acp-bridge:model-picker` 事件让改动
即时生效，不需要重载。

双栏面板不再自己画「启用智能体团队协作」。座位把 `conversation.input.model.options` 与
`conversation.input.model.pane` 子槽位里其它插件的注册投影进菜单，并补上官方 owner 控件
（`locked` / `dismiss` / `reportFailure` / `openPane`），所以 agent-team 的开关行与二次确认
面板、pstack 的 Poteto 工作流开关都以原生组件出现，行为与原生选择器一致。子槽位不能由
本插件重新声明（SlotCore 会抛 already declared），这里是投影而不是接管。

## 多个 ACP 后端共存

agy 不是唯一的 ACP 后端。Host 半边启动时会扫描 PATH（含 `/opt/homebrew/bin`、
`~/.local/bin`、`~/.npm-global/bin`、`~/.bun/bin`），把每个能自己说 ACP 的二进制
分别挂成一个 provider 路由：

| 探测到 | provider 路由 | ACP 启动方式 |
| --- | --- | --- |
| `agy` | `agy-acp` | `agy acp --stdio` |
| `codex-acp` | `codex-acp` | 直接 stdio（`@agentclientprotocol/codex-acp`） |
| `opencode` | `opencode-acp` | 直接 stdio |
| `claude-code-acp` / `claude-agent-acp` | `claude-acp` | 直接 stdio |

每个后端有独立的连接、会话和模型缓存。所有后端共用 `poolSize` 控制的并发额度。
`additionalAcpAgents` 留空时自动挂载所有可用后端，填写 `['codex']` 时额外挂载 Codex，
填写 `['none']` 时只挂载 agy。

首次打开菜单会立即显示磁盘缓存，并在后台查询后端。没有缓存时，菜单最多等待 250 毫秒。
查询完成后，菜单自动更新。目录在最近一次成功更新 5 分钟后自动刷新。
连接失败时保留上一次的列表，15 秒后自动重试，连续失败时等待时间逐次翻倍，最长 5 分钟。
后端明确返回空目录时，会清除失效模型和订阅标识。图片输入能力以 ACP 握手结果为准。

工具层（`agy_web_search` / `read_image_agy` / `agy_image` / `subagent_agy_ui`）
仍然只走 agy；其它后端作为主对话模型使用。

## 模型与思考档位

模型菜单合并 `models` 和 `configOptions`。例如，`x[low]` 和 `x[high]` 在菜单中归入 `x`，
可以通过推理档位切换。若后端同时提供 `x[high]` 和 `x-high`，选择 High 会使用 `x[high]`，
也可单独选择 `x-high`。后端提供基础模型时，未指定档位且未配置默认档位的请求会使用基础模型。
当前会话收到 `config_option_update` 后会同步可用模型和选择器。

## 工具

| 工具 | 用途 | 并发 |
| --- | --- | --- |
| `agy_web_search` | AGY 深度搜索（1-3 个 query，阅读来源后综合回答并给出来源） | 每个 query 占一个全局槽位 |
| `subagent_agy_ui` | 专职前端/UI 子代理（后台优先、可继续会话） | 子代理轮次占全局槽位 |
| `read_image_agy` | 任意文本模型通过 AGY 视觉读图/转述（磁盘路径或附件引用） | 占一个全局槽位 |
| `agy_image` | 官方 CLI `generate_image` 生图/改图，返回校验后的本地路径 | 占一个全局槽位 |
| 粘贴图中继 | 文本主模型收到图片时自动转述为文本；历史图片同样处理 | 转述时占全局槽位 |

### 深度搜索接管

`searchOverride = true` 时：
1. 注册 provider id `agy`；
2. 通过 DSH `configEditor` 把 `web.searchProvider` 指向 `agy`；
3. 把 `tool-web.searchTimeoutMs` 提升到 `300000`（已有更大值不压低）；
4. 关闭时按相反顺序还原，并保留用户自己配置的更大超时值。

`agy_web_search` 工具始终可用，即使接管关闭也不会消失。

### 生图说明

`agy_image` 不调用任何 Google 私有接口。它把固定的桥接提示词交给官方 `agy` CLI，
要求模型调用内置 `generate_image`，然后由插件在本地校验产物：
magic bytes（PNG/JPEG/WebP/GIF/BMP）、真实尺寸、请求宽高比（3% 容差）、字节上限。
校验失败会明确报错，不会把任意文件当成图片返回。

## 全局并发与防套娃

- 一个 `Semaphore(poolSize)` 贯穿全部入口；`poolSize` 每次获取时实时读取，面板修改即时生效。
- 主对话只有在 `agy` 真正处理 prompt 时占槽；一旦产生 tool-call 结束帧，槽位在交给 DSH 执行工具**之前**释放。
  因此搜索/识图工具回调同一热池时不会自锁，即使 `poolSize = 1`。
- `poolSize` 统计的是并发的 `agy` 调用，而不是 DSH 会话数；ACP 传输仍由热池复用。
- **防套娃**：`subagent_agy_ui` 在 `exec.agent.model.current().provider === providerId` 时直接拒绝；
  同时委派指南带唯一标记，Antigravity 适配器在发送前无条件剥离，避免主模型自我委派。
- 子代理本身也运行在 Antigravity 路由上，因此其内部再次调用委派工具同样会被拒绝。

## 排障

| 现象 | 处理 |
| --- | --- |
| `official agy CLI executable not found` | 安装 Antigravity CLI 并确认 `agy --version` 可用，或设置 `agyPath` |
| 模型列表为空 | 在终端执行 `agy login`，再运行 `pnpm doctor` |
| `state directory is not writable` | 修复 `~/.gemini/antigravity-cli` 权限（`agy` 刷新 Token 需要写入） |
| 搜索仍走旧 provider | 确认 `searchOverride` 开启，并检查 `tool-web.searchTimeoutMs` 是否被更高层 profile patch 覆盖 |
| 子代理被抑制 | 这是防套娃设计：当前主模型已是 Antigravity，请直接在当前会话继续 |
| 生图找不到产物 | 确认账号支持 `generate_image`；查看 `agy` CLI 输出或 `~/.gemini/antigravity-cli/brain/<conversationId>/` |

## 开发

```bash
pnpm typecheck   # tsc --noEmit
pnpm build       # tsc → dist/ → 会话客户端 → 设置 UI → 合并 client.js
pnpm test        # 构建后跑 node:test 单元测试
node scripts/install-local.mjs <profile-dir> <tarball>   # 装入 dsh profile，并对齐依赖、bundle 顺序与锁文件
```

代理在本仓库工作时须遵守 [AGENTS.md](./AGENTS.md)。

## 许可

本项目以 MIT 许可证发布。第三方开源组件的版权声明与许可证文本见
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md)。

被收编的 `dsh-zui` 界面派生自 ZCode（Apache-2.0）：改编说明见 [NOTICE.md](./NOTICE.md)，
许可证全文见 [LICENSES/ZCode-APACHE-2.0.txt](./LICENSES/ZCode-APACHE-2.0.txt)，
两者都必须随分发保留。

## 致谢

本项目的架构与工具设计受益于以下 MIT 开源项目：

- [dsh-agy-native](https://github.com/weijiafu14/dsh-agy-native)
- [dsh-llm-agy](https://github.com/flg1217/dsh-llm-agy)
- [dsh-agy-link](https://github.com/amlyczz/dsh-agy-link)
- [dsh-sessions-manager](https://github.com/TOBYCAI/dsh-sessions-manager)
- [dsh-zui](https://github.com/DanMo661/DSH-Zui)
- [dsh-islands-ui](https://github.com/DawnCHL/dsh-islands-ui)

感谢这些项目的贡献者。完整的版权声明与许可证文本见
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md)。
