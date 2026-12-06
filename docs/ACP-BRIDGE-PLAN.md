# dsh-acp-bridge 合并计划

> 状态（2026-12-06）：PR-1 至 PR-5 已在分支 `chore/acp-bridge-identity` 落地
> （基线 `main@8d430bb`，0.1.0 → 0.2.0，DSH `>=0.2.3-alpha.2 <0.3.0-0`），PR-6 收尾。
> 所有 PR 的 unit / pack / 构建确定性验证已通过；live（真浏览器界面）验证待 operator
> 重启桌面 app 后补做，因为运行中的桌面 app 是单实例，第二 profile 起不了 web/headless。
> 方向修正（2026-12-05）：四个上游只作参考，代码全部进本包，之后按本包自己的节奏迭代，不再以依赖形式引用上游。

> 运行时契约修正（0.2.1，2026-12-06）：真机首启报
> `client-modules: could not load "dsh-acp-bridge": ... loaded without registering "dsh-acp-bridge" via __ModuleLoader__.load`。
> 原因是 DSH 按包名建 boot row，执行该包 `client.js` 后要求它注册与包名相同的 id；
> PR-3..PR-5 的「一个文件多次 load」只满足静态拼接，不满足这条契约。0.2.1 改为：
> 构建期用临时 `window.__ModuleLoader__.load` 截获三个子系统的注册，在
> `id: 'dsh-acp-bridge'` 的单一工厂里回放它们的 factory 与 apply；
> `inject` 取三者的并集（slots、sessions、uiWorkspace、locale、layout）。
> 子系统的槽位 id、localStorage 键、路由前缀均未改动。

## 0. 合并后长什么样

一个包 `dsh-acp-bridge`、一次安装、一个插件行，内含四块能力。四块都是本包代码：

| 子系统 | 来源 | 进入方式 | 保留的行为 |
| --- | --- | --- | --- |
| ACP 桥 | dsh-agy-bridge 0.1.0 | 本包代码 | agy acp 热会话池、`agy_web_search`、`subagent_agy_ui`、`read_image_agy`、`agy_image`、全局信号量、防套娃、账单保护 |
| 会话管理 | dsh-sessions-manager 3.8.2 | 本包代码 | `/archived-sessions/*` 路由、设置页「会话管理」节、归档 / 恢复 / 删除 / 移动 / 标签 / 收藏 |
| ZCode 界面 | dsh-zui 0.7.2 | 本包代码 | 状态胶囊遮蔽 Todo dock、子代理卡片、权限配色、模型座位、GLM 额度环 |
| Islands 皮肤 | dsh-islands-ui 1.3.0 | 本包代码（`vendor/islands/client.js` 逐字复制） | 浮岛布局、常驻左侧栏、置顶聚合、工作区图标、强调色、兼容门禁与让位 |

不动的：better-sidebar 与第三方插件生态；`agy_*` 工具名与 `agy-acp` providerId；zui、sessions-manager、islands-ui 的存储格式、路由前缀、设置节 id；四包 LICENSE / NOTICE 全文。

替换关系（最终 profile）：移除 `dsh-agy-bridge`、`dsh-zui`、`dsh-sessions-manager`、`dsh-islands-ui` 四个直接依赖与 bundle 行，加入 `dsh-acp-bridge`。本包不依赖任何上游包。

代价明说：本包从此自己维护这四个子系统，上游只作参考。islands 的 422 KB client 进仓库，上游改动只能手工 diff / cherry-pick，不能 bump 版本解决。换来的是一条插件行、一次安装，以及四块能力可以互相改接口。设置页仍会有多个节（ACP Bridge 配置、会话管理、Islands UI），这是功能区分的需要，不是多包残留。

## 1. 勘察结论（本轮已核实）

- client 半边同构。zui `client.js:612`、sessions `lib/client.js` 首行、islands `client.js` 首行都是 `window.__ModuleLoader__.load({ id, factory })`。合并后仍是单文件单入口，文件里放三个 load 调用；PR-3 第一步用 scratch profile 冒烟证实。
- inject 会传染。sessions 的必需服务（webServer、workspaceRegistry、sessionPersistence、sessionQuery、storageDomain）若进合并包顶层 inject，缺服务的主机连 ACP 桥都起不来。顶层 inject 只保留 `llm, tools, web, subagents, systemPrompt`；sessions 服务走 `ctx.inject` 可选注入，缺席则该子系统不挂载。
- 身份要稳住。设置命名空间沿用 `agy-bridge`（`settingsNs` 默认值不变），否则已有设置读不到；工具名、provider 显示名、zui 的额度路由 `/api/dsh-zui/quota` 都不改。
- 兼容地板与上限。`dsh >=0.2.3-alpha.2` 满足四包当前需求；islands 声明 `>=0.2.2-rc.1 <0.3.0-0`，合并包必须一起写上限 `<0.3.0-0`，否则 DSH 0.3 会允许安装而皮肤门禁拒绝加载。
- Islands 的 host 半边是空的。`index.js` 只有 `export function apply() {}`，所以收编它只收 client 半边；client 422 KB / 6809 行，注册 `settings.section` id `islands-ui` order 30，写 body 标记 `data-islands-ui`，偏好存 `dsh-islands-ui:*` 本地存储，自带兼容门禁（结构探测失败自动停用）与让位状态机（争抢侧栏时退出、梯度试探恢复）。
- Islands client 是自足的，可以逐字搬。只 require `react`、`react-dom`、`@deepseek-ai/dsh-client-ui-primitives`；中英文文案以 `COPY.zh` / `COPY.en` 内联在文件里；没有 `import(`、没有 `fetch(`、没有 `new URL` 或运行时读取 `locale/` 与 `assets/`。因此 vendor 只需要 `client.js` 一个文件，`locale/*.json`、`skin.json`、`icon.svg`、4.6 MB 宣传图都不进包。
- Islands 与 zui 的冲突面小且能自仲裁。islands 的模型选择器覆写默认关闭（1.2.7 起），皮肤让位时把 `conversation.input.model` 交还原生；`src/60-peers.css` 显式适配 better-sidebar 的底部面板与右侧栏层级。剩余待看的只有 Todo dock 遮蔽与状态胶囊的视觉叠放。
- 聚合行（依赖 + patch 行）已实测可行（/tmp/acp-probe，tarball 安装、hoisted 链接器），但按本轮方向不采用：它会留下第二条插件行与一次外部升级节奏。记录只为说明备选路径，不是计划的一部分。`link:` 安装不装依赖的事实仍然成立，文档里开发调试之外的安装方式只写 tarball / npm。
- 构建现状：`dist/` 入库、CI 校验 dist 一致性、无 AGENTS.md / CLAUDE.md。

## 2. 落地顺序与依赖图

```
PR-1 → PR-2 → PR-3 → PR-4 → PR-6
                    └→ PR-5 ─↗
```

PR-5（收编 Islands）要用 PR-3 建立的 `scripts/build-client.mjs` 与 `client.js` 入口，所以排在 PR-3 之后；与 PR-4 无先后要求，但两者都改 `client.js`，串行落避免冲突。PR-4、PR-5 是交互变更，等 operator 评审后合。

| PR | 标题 | 依赖 | 评审门控 |
| --- | --- | --- | --- |
| PR-1 | `chore(rename): dsh-acp-bridge 身份切换与上游登记` | trunk | 否 |
| PR-2 | `refactor(driver): 抽出 AgentDriver，agy 降为第一个 driver` | PR-1 | 否 |
| PR-3 | `feat(sessions): 收编会话管理` | PR-2 | 是 |
| PR-4 | `feat(ui): 收编 zui 状态胶囊与额度环` | PR-3 | 是 |
| PR-5 | `feat(ui): 收编 Islands 皮肤` | PR-3 | 是 |
| PR-6 | `docs(release): 合并文档与 0.2.0 迁移` | PR-4、PR-5 | 否 |

## 3. PR 明细

### PR-1 `chore(rename)` 身份切换与上游登记

- [x] 依赖：无，从 trunk 切分支。
- [x] 文件：`package.json`、`cordis.patch.yml`、`README.md`、`src/index.ts`（`name` 与 `settingsNs` 默认值）、`src/cli.ts`（bin 文案）、`upstreams.json`、`scripts/check-upstreams.mjs`、`THIRD-PARTY-NOTICES.md`、`NOTICE.md`、`LICENSES/ZCode-APACHE-2.0.txt`、`docs/ACP-BRIDGE-PLAN.md`、`dist/`。
- [x] 唯一变更：包名 `dsh-acp-bridge`、loader 行 id `acp-bridge`、bin 改名；`settingsNs` 钉为常量 `agy-bridge`（不再取 entry id，改名后新旧 profile 都读同一命名空间）；upstreams.json 新增 dsh-zui（DanMo661/DSH-Zui@v0.7.2，MIT）、dsh-sessions-manager（TOBYCAI/dsh-sessions-manager@v3.8.2，MIT）、dsh-islands-ui（DawnCHL/dsh-islands-ui@v1.3.0，MIT），commit 用 40 位 sha 钉住，`watch: false`，`check-upstreams.mjs` 跳过 `watch: false` 的条目；搬入 zui 的 NOTICE.md 与 `LICENSES/ZCode-APACHE-2.0.txt`。
- [x] 可见结果：安装后 loader 出现 `acp-bridge` 一行；provider 显示名、四个工具、设置项与 PR-1 前一致；`pnpm run doctor` 通过。
- [x] 验证 unit：`pnpm test` 全绿（现有 3 个 test 文件）；`git diff --exit-code -- dist` 干净。
- [x] 验证 live：`npm pack` 出 tarball，`DSH_HOME=$(mktemp -d) dsh plugin --profile smoke add /abs/path/dsh-acp-bridge-0.1.0.tgz`，`DSH_HOME=... dsh --profile smoke web`；`dsh --profile smoke plugin list` 含 `acp-bridge`；doctor 通过；desktop profile 不动。
- [x] 验证 perf：无新增运行路径，不设指标；只记 `npm pack --dry-run` 体积变化（licenses 约 +15 KB）。


> 已落地：分支 `chore/acp-bridge-identity`（提交见 `git log` 首条）。`pnpm test` 12/12 通过；`npm pack` 166.2 kB；tarball 装 scratch profile 后 `--dump-config` 出现 `- id: acp-bridge / name: dsh-acp-bridge`，headless 启动无 did-not-activate 警告；`pnpm run doctor` OK（agy 1.5.22，Google AI Pro，8 条模型路由）。
> 注：`pnpm doctor` 会被 pnpm 内建命令遮蔽，必须写 `pnpm run doctor`。

### PR-2 `refactor(driver)` AgentDriver

- [x] 依赖：PR-1。
- [x] 文件：新增 `src/driver.ts`、`src/drivers/agy.ts`、`test/driver.test.mjs`；改 `src/binary.ts`、`src/catalog.ts`、`src/acp-client.ts`、`src/adapter.ts`、`src/worker-pool.ts`、`src/index.ts`、`dist/`。
- [x] 唯一变更：引入 `AgentDriver`（`discoverBinary` / `sanitizeEnv` / `classifyInBandError` / `listModels` / `capabilities` / `argv`），agy 实现在 `src/drivers/agy.ts` 内委托现有模块；工具名、配置项、spawn argv、env 消毒、错误文案逐字不变。
- [x] 行为契约（先写测试，后改实现）：`createSanitizedAgyEnv` 输入输出快照（含 GEMINI_API_KEY / GOOGLE_API_KEY / AGY_ADC_AUTH / DSH_AGY_LOCAL_KEY / 大小写代理变量）；`classifyInBandAgyApiError` 对 auth / quota / policy 三类横幅的消息快照；`agy acp --stdio` argv 与子进程 env 子集；catalog 为空时的默认模型与 `agy login` 提示。
- [x] 可见结果：无。doctor 输出、工具列表、设置面板与 PR-1 一致。
- [x] 验证 unit：`pnpm test` 全绿；表征测试与基线逐字一致；`git diff --exit-code -- dist` 干净。
- [x] 验证 live：scratch profile 里发一条主对话消息，工具列表仍有四个 `agy_*` 工具；agy 未登录时 `agy_web_search` 的报错文案与基线逐字相同。
- [x] 验证 perf：无新增 I/O 与 spawn；doctor 冷启动耗时与基线差 < 100ms（同机三次取中位）。

> 已落地：`pnpm test` 20/20（12 旧 + 8 新表征测试）；`pnpm run doctor` 经 driver 真实拉起 `agy 1.5.22`，8 条模型路由与 PR-1 一致；`dist` 连续两次构建字节相同。接线点为 `AcpWorkerClient` / `AgyWorkerPool` / `AgyModelCatalog` / `AgyAcpAdapter` / `runAgyDoctor` / `agy_image` / `AgySearchProvider`，全部默认 `agyDriver`，第二个 agent 只需实现一个 `AgentDriver` 对象。

### PR-3 `feat(sessions)` 收编会话管理

- [x] 依赖：PR-2。
- [x] 第一步（冒烟，不写生产代码）：scratch profile 临时包，client 文件 = zui `client.js` + sessions `lib/client.js` 字节拼接（524438 字节），node stub 执行后收集到 `[dsh-zui, dsh-sessions-manager]`，一个文件里两次 `load()` 都注册。真实 UI 未观测：运行的桌面 app 单实例吞掉第二 profile 的 `web`/`headless`（无监听、无输出），结论记在此处。
- [x] 文件：`src/sessions/**`（逐字复制上游 `src/` 24 文件 7106 行，保留 .js/.jsx）、`src/session-manager.ts`（挂载缝：`mountSessionManager(ctx, load, services?)`，`SESSION_MANAGER_SERVICES` 五个服务）、`scripts/build-sessions.mjs`（dist/sessions 拷贝，剔掉 client/）、`scripts/build-client.mjs`（esbuild 打 `src/sessions/client/index.jsx`，包进 `window.__ModuleLoader__.load` 的 CJS 工厂，react/react-dom/jsx-runtime/ui-primitives external）、`client.js`（生成产物，入库 276.2 KiB）、`package.json`（`dsh.client`、`./client` 导出、`files` 增 client.js、devDep esbuild ^0.28.2、build/prepack 串上两个脚本）、`src/index.ts`、`src/config.ts`、`src/types.ts`、`test/sessions.test.mjs`、`test/session-manager.test.mjs`、`scripts/verify-pack.mjs`（把 client.js 与 dist/sessions/index.js 列为必需）、`dist/`、`cordis.patch.yml`（保持 `config: {}`，默认即开）。
- [x] 唯一变更：会话管理的 host 与 client 半边进入本包；路由前缀 `/archived-sessions`、设置节 id `session-manager` order 90 label「会话管理」、`settings.section.icon` 配对、localStorage 键与索引格式不变。与计划的两处偏差：(1) 开关是扁平字段 `sessionsEnabled`（本包配置全扁平，不用嵌套 `sessions.enabled`）；(2) `mountSessionManager` 保留上游 apply 原样，只做「可选 ctx.inject + 动态 import」适配，不重写 apply 体。开关读取一次，改动下次 profile 启动生效。
- [x] 可见结果：设置页出现「会话管理」节（id `session-manager`）；`sessionsEnabled=false` 时不注册路由、不挂载设置节。静态等价证据：同一 DOM stub 下，上游 `lib/client.js` 与重建 `client.js` 的注册结果逐字段相同（`settings.section.icon` id session-manager、`settings.section` id session-manager order 90 label 会话管理）。
- [x] 验证 unit：`pnpm test` 28/28。`test/sessions.test.mjs`：host 半边身份（name/apply/inject）、真实 import 后 `inject` 五服务、client.js 只注册 `dsh-sessions-manager`、`sessionsEnabled` 默认开/可关。`test/session-manager.test.mjs`：inject 服务表、apply 收到注入 scope、apply 抛错与模块加载失败都只记 warn 不外抛。路由级 CRUD 没做单测：需要宿主五个会话服务，夹具成本高于收益，改由 live 验证覆盖。
- [ ] 验证 live（等 operator 重启桌面 app 后评审）：装 tarball → 重启 → 设置页「会话管理」出现，建 3 个会话 → 归档 2 → 恢复 1 → 回收站清空；`sessionsEnabled=false` 重启后该节消失、`/archived-sessions/list` 404。
- [ ] 验证 perf：同上，冷启动 +150ms/+10% 与设置页 50 会话打开 < 500ms，需要可启动的第二实例才能测。
- 装包证据：`npm pack` 111 entries 通过 `verify-pack.mjs`；tarball 装 `/tmp/acp-pr3-install` 的 smoke profile 后 `--dump-config` 出现 `- id: acp-bridge / name: dsh-acp-bridge`；安装目录里 `dist/sessions/index.js` 可直接 import（name/apply/inject 正确），`client.js` 注册 `dsh-sessions-manager`。

### PR-4 `feat(ui)` 收编 zui

- [x] 依赖：PR-3（client 入口已建立）。
- [x] 文件：`vendor/zui/client.js`（逐字复制，241684 字节，sha256 `35933dbc…b263c3` 与上游一致）、`src/ui/zui-host.js`（逐字复制上游 `index.js`，11910 字节，sha256 `1f6a59be…45a8ce`，含它自己的 Config 校验）、`src/ui/zui-host.d.ts`（给 tsc 的类型声明）、`src/zui.ts`（`mountZui(ctx, quota)` 挂载缝，服务表 `ZUI_SERVICES = ['connection','credentials']`）、`src/index.ts`、`src/config.ts` / `src/types.ts`（配额配置）、`scripts/build-ui.mjs`（把 `src/ui` 拷进 `dist/ui`）、`scripts/build-client.mjs`（末尾拼接 vendor zui，并校验它仍是 `const PLUGIN_ID = 'dsh-zui';`）、`client.js`（524 KB 量级）、`package.json`（build/prepack 串上 build-ui、`dsh.client.inject` 增 ui-conversation）、`scripts/verify-pack.mjs`、`test/ui.test.mjs`、`dist/`。THIRD-PARTY-NOTICES.md 与 NOTICE.md 在 PR-1 已收 zui 段，无需再改。
- [x] 唯一变更：zui 的两半并入；额度路由仍是 `GET /api/dsh-zui/quota`（client 逐字不改，一条路由；缺 connection 服务时按上游行为 warn 并跳过）；`uiEnabled=false` 时不挂载 host 半边。与计划的两处偏差：(1) 配置走本包扁平字段 `uiEnabled` / `quotaEndpoint` / `quotaApiKeyRef` / `quotaApiKey` / `quotaMinIntervalSec`，不引入嵌套 `quota: {...}` 段（空串在挂载前被丢掉，交给上游默认值）；(2) host 通过 `ctx.inject(['connection','credentials'])` 挂载，与上游 `inject` 完全同源，profile 缺服务时静默不激活而不是报错。开关读一次，改动下次 profile 启动生效。
- [x] 可见结果：状态胶囊、Todo dock 遮蔽、模型座位、权限座位、额度环全部由 client 半边提供，随 client.js 一起加载；`uiEnabled=false` 时额度环因路由 404 自行隐藏，其余 UI 不受影响。
- [x] 验证 unit：`pnpm test` 34/34（新增 ui 6 条：host 身份与路由常量、路由注册形状 method/path/buffered、缺 connection 时 warn 且不注册、挂载缝声明两个服务且确实注册、client.js 顺序注册 `dsh-sessions-manager` 与 `dsh-zui`、`uiEnabled` 与配额字段默认值/空串归一）。注册等价性用 DOM stub 对比：上游 `dsh-zui/client.js` 与本包 `client.js` 的 zui 部分各 6 条注册逐字段相同（`conversation.input.dock` id `todo` priority -1、两个 `tool.call.toolview` priority -1、`conversation.chat.node` key `turn-trigger` priority -1、`conversation.input.permission` priority -2、`conversation.input.model` priority -2，locale 均 `dsh-zui` 或 `permission.access`）。
- [x] 验证 pack：`npm pack --json --ignore-scripts` 116 entries 过 verify-pack；`pnpm build` 两次 dist 哈希同为 `120974b8f136e56381950c6654d8b3acde3055a811884eb4307e1fc638f50eec`；tarball 装 `/tmp/acp-pr4-install` 的 smoke profile 后 `--dump-config` 仍是单条 `- id: acp-bridge / name: dsh-acp-bridge`，安装目录 `exports['./client'] = './client.js'`、`dsh.client.inject` 四个 ui 包。
- [ ] 验证 live（等 operator 重启桌面 app 后评审）：control-ui 依次验证胶囊三态、子代理卡片实时计时、权限配色、模型座位切换、额度环与面板；`uiEnabled=false` 重启后额度路由 404、环不出现、其余 UI 正常；截图留档。
- [ ] 验证 perf：client.js 体积 517 KB（sessions 276 + zui 241），页面首屏不慢于 trunk 基线 +150ms；胶囊动画无 > 50ms 长任务。两项都需要可启动的第二实例。

### PR-5 `feat(ui)` 收编 Islands 皮肤

- [x] 依赖：PR-3（client 入口与拼接脚本）。PR-4 已落，`client.js` 里已有两个 load 调用；PR-5 追加第三个。
- [x] 文件：`vendor/islands/client.js`（上游 1.3.0 逐字复制，422169 字节，sha256 `54fae4ec…caf9f8` 与上游一致）、`scripts/build-client.mjs`（拼接顺序 sessions → zui → islands，并校验 `id: 'dsh-islands-ui'`）、`client.js`（重新生成，946646 字节，入库）、`package.json`（`engines.dsh` 上限写死 `>=0.2.3-alpha.2 <0.3.0-0`）、`test/ui.test.mjs`（改为断言三个 load id）、`docs/ACP-BRIDGE-PLAN.md`。与计划的偏差：`files` 不必加 `vendor`，因为 vendor 只在构建期读取，产物已内联进 `client.js`；`THIRD-PARTY-NOTICES.md` 的 islands MIT 段在 PR-1 已写，无需再改。
- [x] 唯一变更：islands 的 client 半边进入本包，load id 保持 `dsh-islands-ui`（不改内部 id，避免 localStorage 键、槽位 id 与插件身份脱节）；host 半边为空，不新增 host 代码；不依赖 `dsh-islands-ui` 包，不插额外 loader 行。locale / skin.json / icon / 4.6 MB 宣传图仍留在上游，本包不带。
- [x] 可见结果：插件管理器只有「ACP Bridge」一条；刷新页面浮岛皮肤生效；设置页有 Islands UI 节，其开关即时生效；关闭皮肤后界面回默认，其余三块能力不受影响。
- [x] 验证 unit：`pnpm test` 34/34；`client.js` 含三个 `window.__ModuleLoader__.load` 调用且顺序为 `dsh-sessions-manager`、`dsh-zui`、`dsh-islands-ui`；`pnpm build` 两次 dist 哈希同为 `120974b8…f50eec`；`npm pack --json --ignore-scripts` 116 entries 通过 verify-pack，条目里无 `vendor/`、无 islands 的 locale / skin.json / assets。注册等价性没能用 DOM stub 比出来：上游与本包都在 `body.style.removeProperty is not a function` 处失败（stub 的 DOM 太薄，islands 皮肤直接操作样式表与 body），改由 live 截图覆盖。
- [ ] 验证 live（等 operator 重启桌面 app 后评审）：装 tarball → 启动无 `did not activate`；control-ui 截图核对浮岛布局、Todo dock、状态胶囊、置顶聚合、设置页、强调色；关掉皮肤开关后再截图，确认 ACP 桥与会话管理仍可用；`dsh plugin list` 里 `acp-bridge` 只出现一次。
- [ ] 验证 perf：启动到首屏相对 PR-4 基线不超过 +100ms；皮肤 CSS 注入不产生 > 50ms 长任务；client.js 946646 字节，等于 sessions 产物 + zui 241684 + islands 422169。
- [x] 回滚：皮肤出问题先用 Islands 设置页自带的总开关即时关闭（只写 localStorage，不重启）；要彻底移除则撤回本 PR 重建 `client.js`，其余三块不受影响。

### PR-6 `docs(release)` 文档与迁移

- [x] 依赖：PR-4、PR-5。
- [x] 文件：`README.md`（四块能力、架构图含浏览器半边、迁移步骤、配置表补 6 个字段、许可证段补 ZCode）、`docs/ACP-BRIDGE-PLAN.md`（本文件，改为完成状态）、`docs/MERGE-PLAN.md`（顶部加一段指向本计划）、`package.json`（`version: 0.2.0`，`engines.dsh` 已在 PR-5 写上上限）、`src/drivers/agy.ts` 与 `src/mcp-bridge.ts` 的 clientInfo/serverInfo 版本、`dist/`。
- [x] 唯一变更：文档写清合并后形态、配置项、开关、限制与迁移步骤；版本 0.2.0。
- [x] 迁移步骤（写进 README「从旧插件迁移」）：`dsh plugin --profile desktop remove` 四个旧包（`dsh-agy-bridge`、`dsh-zui`、`dsh-sessions-manager`、`dsh-islands-ui`）→ 加 `dsh-acp-bridge` → 重启 → 自检插件行只有一条、模型选择器有 `Antigravity (…)`、设置页两节与状态胶囊正常。终端用户走 npm/GitHub/tarball；`add link:` 仍写在开发调试段落。
- [x] 可见结果：README 的安装 / 迁移命令逐条可执行（命令形态与本机 `dsh plugin --help` 一致）。
- [x] 验证 unit：`pnpm test`；`npm pack --json --ignore-scripts` 清单含 `dist`、`client.js`、`NOTICE.md`、`LICENSES`、`cordis.patch.yml`，不含 `vendor/`，也不含 islands 的 locale / skin.json / assets。
- [ ] 验证 live（operator 手动执行）：按 README 在 scratch profile 从零安装、迁移 desktop profile；新旧 profile 各跑一条主对话、一次会话归档、一次皮肤开关；迁移后 `dsh plugin list` 无重复 id。与 PR-3/4/5 的 live 检查合并成一次评审。
- [x] 验证 perf：本 PR 无运行路径变化。

## 4. 风险与对策

- Islands 更新快（1.2.7 → 1.3.0 相隔 6 天，CHANGELOG 46 KB），而我们要自己迭代：上游改动只能手工 diff / cherry-pick，合并冲突自己消化。这是本轮方向接受的成本；不做自动同步，upstreams 条目只钉参考 commit。
- Islands 引擎上限 `<0.3.0-0`：合并包写同一上限；DSH 升到 0.3 前必须先升 islands，否则本包声明与皮肤门禁不一致。
- 重复注册：迁移时若保留 `dsh-islands-ui` 直接依赖，页面会同时加载上游 client 与本包 vendor 的同一份代码，槽位与样式重复注册。迁移清单必须删旧条目；PR-5 的 live 检查里加一条「`dsh plugin list` 每个 id 只出现一次」。
- 视觉叠放：islands 的浮岛布局与 zui 的胶囊 / 底部 Todo 遮蔽都改同一批元素。islands 自带让位状态机与 peer 适配，实测（PR-5 live）确认；若 Todo dock 出现双重绘制，把 zui 的 `todo` 槽位降级为 `ui.todoDock=false` 开关，不改 islands。
- DSH UI 内部接口变动（slot id、`__ModuleLoader__`、`--dsw-alias-*` 令牌）：PR-3 / PR-4 / PR-5 的 live 检查覆盖；每次升 DSH 版本重跑。
- 许可证：zui 的 ZCode 衍生界面是 Apache-2.0，NOTICE 与许可证全文必须随包分发；sessions、zui 本体、islands 是 MIT，写进 THIRD-PARTY-NOTICES。islands 代码进包后要保留它的版权行与 MIT 全文，不能再写「随它的包走」。
- 单 client 文件：无法按子系统拆包，zui 241 KB + islands 422 KB 逐字复制会让 diff 很大；接受，因为四块要互相改接口，整体替换比补丁更可控。
- 设置命名空间沿用 `agy-bridge`：设置页标题可以叫 ACP Bridge，但存储键不动；若将来改名，先写迁移。

## 5. 未决问题

- 三个 `load` 调用在同一文件的注册顺序与 inject 就绪时序：PR-3 先验两个，PR-5 补第三个后再验一次。
- sessions host 的 apply 体抽 `mountSessions()` 时，上游对 `ctx.webServer` 的调用方式需逐行核对（PR-3 第一个 commit 里只做搬运，不改语义）。
- 核心是否在任何地方读取 `skin.json` / `./icon` 元数据：本机 grep `bodyAttr`、`skin.json` 只命中 islands 自己的文件，未发现消费者。因此 vendor 先不带 `skin.json` 与图标；PR-5 的 live 检查确认插件详情页与设置节图标正常，若缺再补最小元数据。
- GitHub 仓库改名、npm 发布、desktop profile 迁移是外部可见动作，由 operator 执行或明确授权后执行。

## 6. 本文不覆盖的事

- 不改 better-sidebar；本次就是四包代码合成一个包。
- 不自动跟随上游：vendor 之后上游新版本只作参考，不建同步流程。
- 不迁移 sessions-manager 的旧存储数据（格式不变，天然兼容）。
- 不做 ACP 协议层多后端（driver 抽象只把 agy 收进边界，第二个 driver 另行立项）。

## 7. 0.2.2 追加：设置收编与模型座位修复

目标来自两条现场反馈：设置页把三块能力拆成三行太散；Islands 接管模型选择器后
「启用智能体团队协作」消失。

- [x] 单一设置标签：只注册 `settings.section` id `acp-bridge`（order 20），页内四个标签
      「桥接配置 / 会话管理 / 界面 / 本地 Agent」。sessions 与 islands 不再各自注册设置行，
      改为把页面组件推进 `window.__DSH_ACP_BRIDGE_UI__`，由合并页渲染。
- [x] 配置标签复用官方表单：`SettingsFormModel` + `settingsTextField`/`settingsNumberField`，
      inject face 形如 `{ hooks: { acpConfig: store }, save, discard, edit, resetField }`，
      与 `ui-settings-agent-loop` 的注册方式一致。
- [x] 本地 ACP agent 探测：`src/agents.ts` 扫 PATH 与 homebrew / local / npm / bun 目录，
      `--version` 探测，30 秒缓存；路由 `GET /api/dsh-acp-bridge/agents`（`?force=1` 强制刷新）。
      只做发现与状态标注（ready / adapter / missing），不发起 ACP 会话。
- [x] 移除 Islands 模型选择器：`vendor/islands/client.js` 里 `modelOverride` 常量化 false，
      删掉「覆写模型选择器」设置行；`conversation.input.model` 只剩 zui 的双栏面板，
      团队协作开关随面板恢复。localStorage 旧键保留但不生效。
- [x] 验证 unit：`pnpm test` 38/38（新增 `test/agents.test.mjs`；UI 断言改为单 settings 行 +
      两个 registry 面板）。
- [ ] 验证 live（operator 重启后）：设置导航只有一行 ACP Bridge；四个标签可切换；
      团队协作开关可见可开；模型面板是 zui 双栏；本地 Agent 列出 agy 与其它已装 CLI。

检测能力不改变第 6 节「不做 ACP 协议层多后端」的边界：现在只是列出候选，
接入新后端仍需各自的 driver。

## 8. 0.2.6：原生设置面、投影式模型菜单、多 ACP 后端

目标来自四条现场反馈：美化面板与原生选择器不兼容（团队协作关不掉、pstack 工作流
不出现）；设置页四个标签不够科学，且沿用 Islands 观感；输入框的 GLM 额度环要去掉，
改到工作区栏顶端；agy 不应该是唯一能接入的 ACP 后端。

- [x] 设置面按功能分三栏：ACP 桥接 / 会话管理 / 界面美化，改用官方 `SegmentedTabs`、
      `Switch`、`Button`、`SettingsForm`、`SettingsValueField` 与 `--dsw-alias-*` 令牌。
- [x] 模型菜单投影原生子槽位：`conversation.input.model.options` 与 `.pane` 的其它插件注册
      以原生 owner 控件（`locked`/`dismiss`/`reportFailure`/`openPane`）渲染，agent-team 的
      开关与二次确认、pstack 的 Poteto 行因此回到美化面板；子槽位不能重复声明，走投影而非接管。
- [x] 厂商栏改图标：`VendorLogo` 用品牌色 + 几何标记，DeepSeek 复用 primitives 的 fish 路径。
- [x] 额度卡迁移：输入框圆环删除，`shell.overlay` + portal 到 `[data-sidebar-workspace-header]`
      父节点首个子元素；`acp-bridge:sidebar-quota` = `off` 关闭。
- [x] 多后端：`src/agents.ts` 增加 `detectAcpCapableAgents()`，`src/drivers/generic.ts` 用候选的
      argv 造 driver；Host 为每个探测到的后端注册 `<id>-acp` provider，共用 adapter 与信号量。
      `additionalAcpAgents` 空 = 全部自动挂载，填 id 列表 = 只挂这些。
- [x] 验证 unit：`pnpm test` 43/43（新增 generic driver 3 条；UI 断言改为投影后没有
      `TEAM_TOGGLE` 全局、`shell.overlay` 注册 id 为 `acp-bridge-sidebar-quota`）。
- [x] 验证 ACP 握手（实测）：`codex-acp` 2.13.0 对 `initialize` 返回 protocolVersion 1、
      loadSession、image、mcp acp/http，argv 为空即 stdio 服务；`detectAcpCapableAgents()`
      在本机返回 agy（`acp --stdio`）与 codex（`codex-acp`，空 argv）。
- [ ] 验证 live（operator 重启 Host + Cmd+R）：三栏设置、图标栏与原生选项行、侧栏额度卡、
      以及模型选择器里出现 `Codex (ACP)` provider。

本节推翻第 6 节「不做 ACP 协议层多后端」的边界：接入新后端不再需要写 driver，只要它
按 ACP 说话并出现在 PATH 上。
