# Compatibility

Single source of truth for the host and client contracts of dsh-acp-bridge. Keep it minimal: decisions and declared limitations only, with evidence pointers into the dsh source tree.

## Supported dsh

- `engines.dsh` is `>=0.2.3-alpha.2 <0.3.0-0 || 0.3.0-alpha.1`.
- Desktop smoke testing uses 0.2.3-alpha.2. CI installs the packed plugin with DSH app-boot and runtime peers for 0.2.3-alpha.2, .3, .4 and 0.3.0-alpha.1. The second argument to `scripts/check-host.sh` pins the matching Cordis family prerelease from each host tag.
- 桌面实测使用 0.2.3-alpha.2。CI 在上述四组宿主依赖中安装插件包、检查加载条件、运行类型检查和测试。0.3 系列目前只支持 0.3.0-alpha.1。

## Client slot contracts

- `conversation.input.model` children (`.label` single, `.options` list, `.pane` keyed) are owned by `@deepseek-ai/dsh-client-ui-model-selection` (see its `src/client/index.ts` and `slots.ts`). This package projects foreign registrations into its own popover and never redeclares those children: `SlotCore.register` throws on a second declaration (`scoped-slots.tsx`).
- The unified settings page registers `settings.section` plus `settings.section.icon` from a slots-only scope; `configForms` is bound lazily inside `apply` via `ctx.inject`, because boot-time churn of that service tears down any scope forked on it and the registrations are never re-run. The sidebar quota card rides `shell.overlay` and portals to the workspace header (`[data-sidebar-workspace-header]`).
- The config form namespace equals the loader entry id from `cordis.patch.yml`: `acp-bridge`. `configForms.get` with a wrong namespace renders the unavailable state forever (`dsh-client-ui-settings/src/client/config-form.ts`).
- A bundled part's `apply` return is forwarded as a cordis effect body (`return feature.apply(scope)` in `scripts/build-client.mjs`): returning a plain object throws `Invalid effect` inside cordis (`fiber.ts` `_execute`), fails the fiber logger-only, and disposes every registration of that part. Parts return a disposer function or nothing.
- Model selection uses the host directory. A continuable child can switch models only when the host exposes `subagents.selectModelByUser` (0.2.3-alpha.3 onward). See `packages/client/ui-model-selection/src/client/service.ts`.
- 模型选择由宿主目录处理。仅在宿主支持时允许可继续对话的子代理切换模型，一次性子代理不显示选择器。

## Vendored provenance

- dsh-zui: main @ `3f9df3de4ea5f4b289b9116258e0f198613665d6` (0.7.2).
- dsh-sessions-manager: tag v3.8.2 @ `494a27d399e1b665c30eab4c55eca8dd00f754b9`.
- dsh-islands-ui: tag v1.3.0 @ `f1bc5f9f44c5d02cb74b1b3eb6a1650c206f3d11`.
- The copies iterate in this repo; upstreams stay reference for diffs only.

## ACP backends

- agy: native ACP server over `agy acp --stdio`.
- claude: `@zed-industries/claude-code-acp` adapter binary.
- codex: `@agentclientprotocol/codex-acp` (homebrew).
- `additionalAcpAgents`: empty mounts every detected agent, `none` mounts agy only.

## ACP runtime

- Each backend owns a transport, catalog and refresh timer. All inference paths share the configured semaphore. A suspended MCP tool call releases its permit before the host runs the tool.
- The menu returns cached entries immediately or waits up to 250 ms for a cold catalog. Fresh entries expire after five minutes. Failed probes retry after 15 seconds with exponential backoff capped at five minutes. Transport failures preserve cached entries. An explicit empty catalog clears models and tier.
- Model selection merges legacy `models` with grouped or flat `configOptions`. A shared ID uses `session/set_model`. Selector-only IDs use `session/set_config_option`. For duplicate effort spellings, `x[high]` owns the High choice and `x-high` stays selectable.
- `config_option_update` refreshes session controls even between prompts. Image input follows the ACP handshake. See the host's `packages/acp/acp/src/session.ts` and `index.ts`. Changed catalogs notify `llm/models-updated` consumed by `packages/client/ui-model-selection/src/client/service.ts`.
- Temporary requests (`purpose: ephemeral`) use a separate session. ACP provides no rollback for side prompts. Forks cannot resume a parent with a different DSH session ID. Prompt timeout and abort send one cancellation before close.
- 临时请求使用独立会话，避免无法回滚的内容进入主对话。分支不复用标注了其他 DSH 会话 ID 的父会话。超时或中断时，关闭前仅发送一次取消请求。

## Verification gates

- `node --test --test-force-exit test/*.test.mjs` holds the behavior pins; `test/ui.test.mjs` mounts the merged client bundle against stubbed slots and primitives.
- Live: `scripts/install-local.mjs` plus a bundle toggle, then a GUI pass over settings, model popover and sidebar quota.
