# 合并计划与安全审计记录

> 历史文档：本文记录 0.1.0 阶段把 `dsh-agy-native` / `dsh-llm-agy` / `dsh-agy-link` 合成
> `dsh-agy-bridge` 的映射与安全审计。0.2.0 起的第二轮合并（收编 `dsh-sessions-manager`、
> `dsh-zui`、`dsh-islands-ui`）见 [ACP-BRIDGE-PLAN.md](./ACP-BRIDGE-PLAN.md)。

## 1. 文件映射

| dsh-agy-bridge | 来源 | 合并方式 |
| --- | --- | --- |
| `src/binary.ts` | `dsh-agy-native/src/binary.ts` | 原样迁移；`createSanitizedAgyEnv` 增加可选 proxy 注入，空值强制直连 |
| `src/acp-client.ts` | `dsh-agy-native/src/acp-client.ts` | 原样迁移；新增 `proxy` 参数与 bridge clientInfo |
| `src/mcp-bridge.ts` | `dsh-agy-native/src/mcp-bridge.ts` | 原样迁移；回环 HTTP + 随机 Token + Eager MCP |
| `src/session-sync.ts` | `dsh-agy-native/src/session-sync.ts` | 原样迁移；系统提示提取时剥离委派指南标记 |
| `src/trajectory-db.ts` | `dsh-agy-native/src/trajectory-db.ts` | 原样迁移（多轮历史重建、session/load） |
| `src/catalog.ts` | `dsh-agy-native/src/catalog.ts` | 原样迁移；新增 `defaultModelId()`（不硬编码模型 id） |
| `src/worker-pool.ts` | `dsh-agy-native/src/worker-pool.ts` | 保留热池；新增全局 Semaphore、`runText`/`runVision` 辅助轮次、tool-call 前释放槽位 |
| `src/adapter.ts` | `dsh-agy-native/src/adapter.ts` | 保留 LlmAdapter；暴露 pool/limiter/runText/runVision/defaultModelId |
| `src/doctor.ts`、`src/cli.ts` | `dsh-agy-native/src/*` | 原样迁移；仅品牌更名 |
| `src/tools/search-provider.ts` | `dsh-llm-agy/src/search.ts` | 重写执行后端：`AgySearchProvider.search` → `adapter.runText` → 热池 |
| `src/tools/search-tool.ts` | `dsh-llm-agy/src/search-tool.ts` | 保留 1-3 query、合并/去重、来源渲染；后端改为 provider |
| `src/tools/provider-selection.ts` | `dsh-llm-agy/src/provider-selection.ts` | 原样迁移 `searchOverride` 接管与 `300000ms` 预算 |
| `src/tools/subagent-tool.ts` | `dsh-llm-agy/src/subagent-tool.ts` | 保留后台/前台 activation；新增防套娃拒绝 |
| `src/tools/delegation-guide.ts` | `dsh-llm-agy/src/delegate-guide.ts` | 保留指南；新增 session/model 追踪与 Antigravity 抑制 |
| `src/tools/image-understanding.ts` | `dsh-llm-agy/src/read-image.ts`、`image-paste.ts` | 保留工具/中继语义；改为 ACP image part + 热池，不再落临时文件 |
| `src/tools/agy-image.ts` | `dsh-agy-link/src/features/image/*` | 保留固定桥接提示词、产物发现/校验/复制；改为直接调用官方 `agy` CLI |
| `src/concurrency.ts`、`src/config.ts`、`src/index.ts` | 新写 | 统一并发、统一 Schema、工具/设置编排 |

未迁移的 `dsh-agy-link` 代码：账号池、OAuth/凭据、quota HTTP 探测、设备/账号切换、客户端 UI、翻译/编排等。
这些能力与「单一官方登录态 + 官方协议」目标无关，或涉及非官方账号/端点逻辑，全部排除。

## 2. 非官方接口审计

审计命令（在 `dsh-agy-bridge/src` 上）：

```bash
grep -RInE "fetch\(|axios|https?://|oauth|keychain|refresh_token|access_token|client_secret" src
grep -RIn "spawn(" src
```

结果：
- 唯一的 `http://` 是 `127.0.0.1:<随机端口>/mcp` 回环 MCP 桥；
- 唯一的 `spawn` 是官方 `agy acp --stdio`（`acp-client.ts`）与官方 `agy -p ...`（`agy-image.ts`）；
- 无 `fetch`、无 axios、无 Google 私有端点、无 OAuth 换取、无 keychain/Token 读取；
- `GEMINI_API_KEY` / `GOOGLE_API_KEY` 只出现在「删除」列表中；
- 无多账号、无指纹、无账号池、无 quota 端点。

## 3. 关键决策

1. **热池是唯一底座**：搜索/识图不 spawn 额外 `agy -p`，而是复用 ACP 共享传输的辅助会话；只有 `agy_image` 按需求使用官方 CLI。
2. **全局信号量**：`poolSize` 默认 2，所有入口（含主对话）共享；主对话在 tool-call 结束帧前释放槽位，避免工具回调自锁。
3. **防套娃双层**：子代理执行时拒绝 Agy 主模型；委派指南带标记并由 Agy 适配器无条件剥离，首轮也不会泄漏。
4. **账单保护**：ACP 与 CLI 子进程共用 `createSanitizedAgyEnv`，始终剥离按量计费 API Key。
5. **不硬编码模型**：辅助调用默认取 `agy acp` 目录第一个模型；目录为空时给出 `agy login` 提示。

## 4. 构建验证

```
pnpm install
pnpm typecheck   # 0 errors
pnpm build       # tsc → dist/
pnpm test        # node:test
```

当前环境 `agy 1.5.21` 可被 `doctor` 发现；DSH 文件沙箱会阻止写 `~/.gemini`，因此沙箱内 `doctor` 报状态目录不可写属于预期，
真实用户环境（非沙箱）不受影响。

## 5. 构建产物策略

- `dist/` 纳入版本控制，保证 GitHub / `link:` 安装无需目标机具备 TypeScript 工具链。
- 修改 `src/` 后先 `pnpm build`，再把 `dist/` 与源码一起提交；`pnpm test` 会强制重新构建。
- npm 发布仍由 `prepack` 重建 `dist/`，`files` 已包含 `dist`、`docs`、`cordis.patch.yml`、`README.md`、`LICENSE`、`THIRD-PARTY-NOTICES.md`。
- `.gitignore` 只保留 `node_modules/`、`*.tsbuildinfo`、`.DS_Store`。

## 6. 上游候选筛选

- `scripts/triage-upstreams.mjs` 实现 glob 匹配与三分类：先 `include`（relevant），再 `exclude`（excluded），其余为 `needs semantic review`。
- `upstreams.json` 的 `triage.include/exclude` 只决定候选范围，不自动改代码；`dsh-agy-link` 的账号池、OAuth、quota、客户端 UI 等路径保持 excluded。
- `scripts/check-upstreams.mjs` 在报告中输出三组计数与文件，并生成 `.github/upstream-sync/<fingerprint>.patch`；补丁只含 relevant 文件，使用上游路径，明确不可直接应用。该脚本**不修改** `upstreams.json` 的 `commit`/`checked`，只把 detected head 写进报告。
- `upstream-watch.yml` 创建的初始同步分支只提交报告/候选补丁，不推进 `checked`；创建/更新 draft PR 后，默认请求 `github.repository_owner` 评审（组织仓库用 `vars.UPSTREAM_SYNC_REVIEWER` 指定 User）。
- DSH 侧栏“代码评审”接收 reviewer 请求；人工或 LLM 在**该 PR 的同一分支**完成语义移植，更新 `commit`/`checked`/`checkedAt`，跑 CI 后只 merge 这一个 PR。
- **禁止先合并 triage 提交再合并移植提交**：那会让未移植的 HEAD 被标记为已同步。若某上游全部 excluded/确认无需移植，也应在同一 PR 说明并把 `commit`/`checked` 推进到 detected head 后一次 merge。
- **PR 生命周期**：同一时间只维护一个 open 同步 PR；人工提交前后续检测更新同一 PR 分支，不因 fingerprint 变化新开 PR；人工提交后只追加报告，不 force、不覆盖。同一 fingerprint 的 PR 关闭时不自动重开/替换，新 head 视为新周期；多个 open 同步 PR 时报错要求人工清理。