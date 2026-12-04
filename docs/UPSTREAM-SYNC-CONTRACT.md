# 上游同步自动化运行契约（Runtime Contract）

> 本契约只描述**现有代码的实际行为**，并严格区分「代码实际行为 / 文档声称 / 人工操作历史」。
> 不引入任何新功能；不改变任何 live PR / Issue 状态；不执行 merge / publish。
>
> **取证基线**（2026-12-04）：本地 `main` = `origin/main` = `22c2101`；
> live 唯一 open 同步 PR = **#4**（draft，head `chore/upstream-sync-74c0edec4b47`，head sha `332160646b325b83c5b9926c4c582cf1bb7100b2`）；
> tracking Issue = **#2**（open，label `upstream-sync`）；
> `upstreams.json` 三者 `commit == checked`（`dsh-agy-link` = `f58b41fa7baaa43dc6def1f21090ec12253d733f`）。

**引用源**（行号以当前 HEAD=22c2101 为准）：

| 代号 | 文件 |
| --- | --- |
| [watch] | `.github/workflows/upstream-watch.yml`（196 行） |
| [ci] | `.github/workflows/ci.yml`（52 行） |
| [check] | `scripts/check-upstreams.mjs`（191 行） |
| [triage] | `scripts/triage-upstreams.mjs`（103 行，被 [check:6] import，非独立步骤） |
| [validate] | `scripts/validate-upstreams.mjs`（43 行，仅由 [ci:35-36] 调用） |
| [manifest] | `upstreams.json`（121 行） |
| [test] | `test/check-upstreams.test.mjs`（102 行） |

---

## 一、状态机与转移表

### 1.1 状态定义

以「一个同步周期」为对象，状态由环境全局量决定：

- `open` = label 为 `upstream-sync` 的 open PR 数量（[watch:60]）；
- `head` = 本次检测的 fingerprint 分支 `chore/upstream-sync-<fp>`（[check:179]）；
- `closed(head)` = 是否存在同 head 的 closed/merged PR（[watch:73]，`gh pr list --state closed` 包含 merged）；
- `remote(head)` = 远端分支是否存在（[watch:91]）；
- `same-report` = 待提交的报告/补丁与分支已提交内容是否逐字节一致（[watch:115] `git diff --cached --quiet`）。

正常态（人工视角）：`S0 无变化` → `S1 triage-only PR open` → `S2 复用·报告更新` → `S3 人工移植中` → `S4 ready` → `S5 merged` → 回到 `S0`。
阻塞/异常态：`E1 同 fp closed`、`E2 多 open`、`E3 branch missing`、`E4 部分失败`、`E5 并发竞态`、`E6 CI failure`。

### 1.2 转移表

| # | 状态/场景 | 触发条件 | 动作（代码位置） | 幂等性 | 失败恢复 |
| --- | --- | --- | --- | --- | --- |
| T1 | **S0 无变化** | 所有上游 `head.sha === baseline`（baseline = `entry.checked \|\| entry.commit`，[check:151-155]） | [check:160-163] 输出 `changed=false`；[watch:41,47,153] 三个条件步骤全部跳过；[ci:174]、[watch:183] 两个 job 跳过 | 完全幂等：连续 N 次运行零副作用、零写入 | [check] 任一 API 请求失败 → [check:188-191] exit 1；**失败发生在任何写操作之前**（fail-fast），修复网络/配额后直接重跑 |
| T2 | **S1 triage-only PR 创建**（首周期） | `changed=true` ∧ `open=0` ∧ `¬closed(head)` ∧ `¬remote(head)` | 生成报告/补丁 [check:171-173] → label [watch:40-44] → 分支+commit [watch:100-119] → `gh pr create --draft` [watch:128] → reviewer [watch:134-145] → issue 创建/更新 [watch:152-170] → 分支 CI [watch:172-179] → CI 结果评论 [watch:181-196] | 报告无时间戳（[check:63-133]）+ fingerprint 由检测内容决定（[check:165]）→ 同输入字节相同；重跑同 fp 走 T3 | push 成功但 `pr create` 失败 → [watch:129-130] exit 1；**重跑恢复**：`open=0`、`¬closed(head)`、`remote=1` → 差异为空不重复 commit → [watch:121-123] 事后重查 → 创建成功（实验 S5a：零重复 commit） |
| T3 | **S2 复用 open PR**（移植前） | `open=1` | [watch:67-71] 复用该 PR 号与分支（**跳过** closed 检查，[watch:72] 仅 `existing` 为空时执行）→ fetch 远端分支 [watch:103-104] → 追加报告 commit（若内容变化）→ `gh pr edit` 更新 title/body [watch:125] → issue 更新 [watch:166-167] → 重跑分支 CI → 追加评论 | 同 fp：`already up to date` 零 commit（S1 实验）；新 fp：同分支 +1 commit、**旧报告文件保留在分支历史**（按 fp 命名，append-only）、PR title/body 更新为新 fp（S2 实验）；全程普通 push 无 `--force`（[watch:119]） | 任一步失败 exit 1 → 重跑从头执行；各步幂等（fetch/checkout/commit-若变/edit/issue-edit）→ 收敛到同一状态 |
| T4 | **S3 人工移植中** | 人工向同步分支推送 commit（bot 未感知） | **无检测逻辑**：bot 输出仅 `Reusing open sync PR #N`（[watch:70]），不读取 committer；后续运行 fetch 后在其上追加报告 commit（S3 实验：输出完全不提人工提交；新 fp 的 bot commit 以人工提交为 ancestor，历史 bot1+human+bot2 线性无 force） | 追加安全：不覆盖、不 rebase、不 force | 若人工与 bot 同时 push 导致 non-fast-forward → `git push` 非零 → exit 1（set -e，[watch:56]）→ 重跑 fetch 追上后重试（**此竞争未直接实验，属代码推断**） |
| T5 | **S4 ready** | 人工将 draft 标为 ready 并 review | 纯人工动作，自动化无参与；下次运行若基线已推进则回到 S0 | — | 若忘记推进基线就 merge → 见 T6（merged PR 属 closed，同 fp 被 E1 拦截） |
| T6 | **S5 merged** | 人工 merge 同步 PR（移植提交已在同 PR 内把 `commit`+`checked` 推进到 detected head，[check:128] 报告步骤 4） | 下次检测 `head.sha === checked` → **T1 无变化**，closed 检查根本不会执行 | 幂等停在 S0 | 若 merge 时**未**推进基线：下次 `changed=true`、`open=0`、`closed(head)=true`（`--state closed` 含 merged）→ 落入 E1 报错，迫使人工补推进基线（保护性阻塞） |
| T7 | **E1 同 fingerprint closed** | `open=0` ∧ `closed(head)≠0` | [watch:73-79] `::error::Sync PR #N (url) is closed. This workflow never closes, reopens, or replaces a sync PR. Reopen it or resolve the branch manually, then re-run.` → exit 1；**不创建、不重开、不替换** | 稳定失败：每次运行报同样错误（确定性信号） | 人工重开同 PR / 显式删除分支后重跑；或等待上游新提交产生新 fp → 新周期放行（S4d 实验：closed 不同 fp 正常开新 PR #10） |
| T8 | **E2 多个 open** | `open>1` | [watch:60-65] `::error::Multiple open upstream-sync PRs found. Keep one and close/merge the others manually, then re-run.` → exit 1；不清理、不选择 | 稳定失败 | 人工保留一个、关闭/合并其余 → 重跑复用保留者 |
| T9 | **E3 branch missing** | `open=1` ∧ `¬remote(head)` | [watch:94-97] `::error::Open sync PR #N points at missing branch <b>; refusing to create a replacement.` → exit 1；**拒绝重建分支** | 稳定失败 | 人工恢复分支（重新 push）或关闭该 PR → 重跑 |
| T10 | **E6 CI failure** | 分支 CI 任一步失败（[ci] job result=failure） | [watch:181-196] report job `if: always()` 仍执行，向 PR 追加评论 `Inline CI on the sync branch: **failure**. Run: … This workflow never merges or publishes.`；PR 保持 open、不回滚、不关闭 | 每次运行追加一条评论（非幂等但安全，S7 实验：两次评论均成功、追加为 2 条） | 人工修分支 → 下次运行复用同 PR 重跑 CI |
| T11 | **并发 run** | schedule（周一 02:17 UTC，[watch:4-5]）与手动 dispatch 同时排队 | **主防线**：workflow 级 `concurrency: group: upstream-watch, cancel-in-progress: false`（[watch:13-15]）→ 同组串行，running 中的 run 不被取消（同组已 pending 的新入队 run 由平台折叠）；**兜底**：脚本级 open-PR 守卫（[watch:60-65]） | 串行下天然幂等 | **TOCTOU 窗口**（实验 S6a）：两个不同 fp 的 run 若完全同时越过 [watch:60] 的 list 检查，可各建一个 PR（`open=2`）；此时不自动清理——**下一次运行**被 E2 守卫拦截 exit 1，等人工收敛为一个。同 fp 并发（S6b）：后到者被 GitHub 以 duplicate head 拒绝 create → exit 1，分支无重复 commit，串行重跑复用 |
| T12 | **E4 部分失败：push 后、PR create 前崩溃** | [watch:119] push 成功后 [watch:128] create 前进程失败 | 状态 = 分支有 commit、无 PR | — | 重跑（S5a 实验）：`open=0`、`¬closed`、`remote=1` → 报告一致零 commit → [watch:121-123] 重查无 PR → create 成功；**零重复 commit** |
| T13 | **E4 部分失败：PR 已建、issue edit 失败** | [watch:166-167] `gh issue edit` 失败 → watch job 失败 | 分支/PR 已就绪，issue 未更新；因 watch 失败，ci job 隐含 `success()` 被 skip；report job `always()` 但 `pr_number` 已有值 → 会评论 `**skipped**`（**代码推断，未直接实验**） | issue 步骤幂等 | 重跑（S5b 实验）：issue list 命中已有 issue → edit 成功，**不产生重复 issue** |

### 1.3 状态图

```mermaid
stateDiagram-v2
    [*] --> S0: 检测 head == baseline
    S0 --> S0: 无变化（零写入）
    S0 --> S1: changed=true，无 open PR，无同 head closed，分支不存在
    S1 --> S2: 同 fp 重跑（零 commit）／新 fp（同分支追加 commit）
    S2 --> S3: 人工向同步分支推送移植提交（bot 只追加，不检测）
    S3 --> S3: 新 fp 报告追加在人工提交之上（线性无 force）
    S2 --> S4: 人工标记 ready
    S3 --> S4: 人工标记 ready
    S4 --> S5: 人工 review 并 merge（移植提交推进 commit+checked）
    S5 --> S0: 下次检测 head == checked
    S4 --> E1: 忘记推进基线就 merge（同 fp closed 拦截）
    S1 --> E1: 同 fp PR 被人工关闭
    S2 --> E1: 同 fp PR 被人工关闭
    E1 --> S2: 人工重开 PR 或删除分支后重跑
    E1 --> S1: 上游新提交 → 新 fp（新周期）
    S0 --> E2: 检测到多个 open 同步 PR
    E2 --> S2: 人工收敛为一个 open PR
    S1 --> E3: open PR 的分支被删除
    E3 --> S2: 人工恢复分支或关闭 PR
    S1 --> E4: push 成功但 PR create 失败／issue edit 失败
    E4 --> S2: 重跑（幂等恢复，零重复）
    S2 --> E5: 并发竞态（duplicate head／双 PR）
    E5 --> E2: 不同 fp 双 PR → 下次守卫拦截
    E5 --> S2: 同 fp → 串行重跑复用
    S1 --> E6: 分支 CI failure
    E6 --> S2: 评论 failure，修分支后重跑
    S5 --> [*]
```

---

## 二、不变量清单

按顺序即检查顺序；每条给出代码依据与验证方式。

| # | 不变量 | 代码依据 | 验证 |
| --- | --- | --- | --- |
| I1 | **同一时间最多一个 open upstream-sync PR**（串行运行下） | [watch:13-15] concurrency group 串行 + [watch:60-65] open 计数守卫 | live：`gh pr list --label upstream-sync --state open` 仅 #4；实验 S1/S2/S3/S6b 均 `open=1` |
| I2 | **watch 永不推进 `checked`** | [check] 全程不写 `upstreams.json`（唯一 manifest 写路径不存在；[check:174] 固定输出 `upstreams.json left unchanged…`）；只有人工移植提交推进基线（[check:128] 报告步骤 4 的人工指令） | [test] 断言 manifest 字节不变；live：`checked == commit == f58b41f…` |
| I3 | **不自动 close / reopen / replace / merge / publish** | 无任何 `gh pr close/merge`、无 `git push --force`、无 tag/npm 步骤；E1 报错文案自证（[watch:77]）；create 失败不替换（[watch:129]）；评论固定尾句 `This workflow never merges or publishes.`（[watch:195]） | 实验 S4a/S4c 报错即证据；代码 grep 无 close/merge |
| I4 | **同一 head 零新 commit**（报告确定性） | 报告无时间戳（[check:63-133]）、fingerprint = sha256(检测内容).slice(0,12)（[check:165]）→ `git diff --cached --quiet` 命中 `already up to date`（[watch:115-116]） | 实验 S1：run2 tip 不变、无 create；[test] 二次运行报告字节相同 |
| I5 | **同 fingerprint closed 不自动重开** | [watch:72-79] 仅在 `existing` 为空时查 closed，命中即 exit 1 | 实验 S4a：exit 1 + 指定文案 + 零新 PR |
| I6 | **报告/补丁确定性**（同输入 → 同输出） | [check:63-133] 渲染无时间戳；补丁 [triage] 仅收 relevant、上游路径、512000 字符截断 | [test] 字节级断言；实验 S1/S2 同 fp 重跑零 commit |
| I7 | **CI 结果只有一个权威来源** | PR `statusCheckRollup=[]`（无 check suite 汇报到 PR）；`pull_request` 触发的独立 run 全部停在未执行（4 个 run jobs total_count=0，其中 2 failure、2 action_required）；权威 = watch 内联 ci job（[watch:172-179]，ref=分支）+ report 评论（[watch:195]）唯一写回 PR 的通道 | live API：4 个 pull_request run 的 jobs 计数、PR rollup 为空；report 评论 2 条均引用内联 run |

> **I7 的风险注记**：若仓库将来有人手动批准（Approve and run）被 `action_required` 挡住的 `pull_request` run，会出现第二个 CI 来源；当前它不产生任何 commit status，故权威仍唯一。

---

## 三、权限 / 并发 / 部分失败审计

### 3.1 GITHUB_TOKEN 权限

| 位置 | 权限 | 用途与最小性 |
| --- | --- | --- |
| [watch:8-11] | `contents: write`、`issues: write`、`pull-requests: write` | push 同步分支、label/issue 读写、PR create/edit/comment、reviewer 请求。**注意**：`contents: write` 理论上可推任意分支，但脚本唯一 push 目标是 `HEAD:$branch`（[watch:119]），无写 `main` 的代码路径 |
| [watch:178-179] | ci job `contents: read`（reusable workflow 覆盖） | 分支 CI 只读，最小化 |
| [watch:185-186] | report job `pull-requests: write` | 仅评论 |

认证 100% 依赖仓库 `GITHUB_TOKEN`（`GH_TOKEN` 注入，[watch:49,155,190]），无任何长效凭据、无自建 OAuth、无私有 API。
仓库级：`gh api actions/permissions` → `{"enabled": true, "allowed_actions": "all"}`。
**未验证**：`Settings → Actions → General → Allow GitHub Actions to create and approve pull requests` 当前值（PR #1/#3/#4 由 `app/github-actions` 创建成功，说明创建 PR 的通路当前可用；[README:123] 已提示该开关）。

### 3.2 并发

- **schedule + dispatch 串行**：共享 `concurrency group: upstream-watch`（[watch:13-15]），`cancel-in-progress: false` → 运行中的 run 不被新触发取消；同组排队行为由 GitHub 平台折叠（最多一个 running + 一个 pending）。
- **ci.yml 无 concurrency group**：push main 与 pull_request 的 CI 可互相并行，但它们不触碰同步分支状态，与 watch 无共享可变资源（仅读）。
- **脚本级守卫是兜底不是主防线**：`gh pr list → 判断 → create` 是典型 check-then-act，存在 TOCTOU 窗口（实验 S6a 证明可产生 2 个 open PR）；同 fp 竞态由 GitHub 的 per-head 单 open PR 约束兜底（S6b duplicate head 拒绝）。

### 3.3 部分失败与崩溃窗口

| 窗口 | 结果 | 恢复 | 证据级别 |
| --- | --- | --- | --- |
| push 成功 → `pr create` 前崩溃 | 分支有 commit、无 PR | 重跑幂等恢复（零重复 commit） | **已实验** S5a |
| PR 已建 → `issue edit/create` 失败 | PR 就绪、issue 未更新；watch job 失败 → ci skip、report 评论 `**skipped`（推断） | 重跑 edit 命中已有 issue，无重复 | **已实验** S5b（评论部分为推断） |
| 报告写入 → commit 前崩溃 | 工作树脏、无 commit | 下次 checkout 重置，无残留 | 代码推断（checkout -B 重置） |
| 人工与 bot 同时 push | bot push non-fast-forward 被拒 → exit 1 | 重跑 fetch 追上再追加 | **未实验**，代码推断（[watch:119] 无 force + set -e） |
| PR 在 list 之后、edit 之前被人工关闭 | `gh pr edit` 对 closed PR 的 title/body 修改是否成功**未验证**；若成功则 run 完成但引用已关 PR，下次运行落入 E1；若失败则 exit 1 | 下次运行 E1 稳定报错 | **未实验**，窗口存在（[watch:60] 与 [watch:125] 之间） |
| GitHub API rate limit | [check:39-46] fetch 无重试 → throw → exit 1，**发生在一切写操作前**（干净失败）；gh CLI 侧无显式重试（依赖其内建退避，未验证） | 配额恢复后重跑 | 代码推断 |

### 3.4 bot PR 的 `pull_request` CI `action_required`

- **观察（live API）**：同一同步分支上 4 个 `pull_request` run——`47165686149`(failure, 17:43:40Z)、`47170639355`(failure, 18:09:50Z)、`47172487407`(action_required, 18:19:31Z)、`47174354041`(action_required, 18:29:24Z)——**全部 jobs `total_count=0`，从未执行任何 job**；actor 均为 `github-actions[bot]`；PR #4 `statusCheckRollup=[]`。
- **结论**：独立 `pull_request` CI 对 bot 同步 PR 当前是**死通道**（等待人工批准，或此前在 job 启动前即失败）；真正执行的 CI 是 watch 内联 job（run `47174295990` 的 watch/ci/report 全 success）。
- **对契约的影响**：I7 成立；README 所称"在 PR 分支运行同一套 CI"（[README:95]）指内联 job，准确。

### 3.5 是否真的检测到人工提交

**否。** [watch:60-119] 全程不读取分支 committer/author；实验 S3 证明同 fp 重跑时 bot 输出不含任何人工提交信息，仅 `Reusing open sync PR #N`。"人工提交后只追加、不覆盖"是**结构保证**（普通 commit + fetch 追加），不是**检测保证**。

---

## 四、实验矩阵（可复现）

### 4.1 环境与命令

```bash
# 实验目录（仓库外 scratch：每场景 自建 bare origin.git + clone）
cd /Users/chale/Codex/dsh-plugins/contract-experiments
node matrix.mjs          # 全量矩阵；结果写入 ./results.json
```

- 假 `gh`：`contract-experiments/bin/gh`（Node；`MOCK_STATE` JSON 模拟 pr/issue/comment/user API、`MOCK_DELAY_CREATE` 制造并发窗口、可注入 `fail.create/fail.edit/fail.issueEdit`；同 head 已有 open PR 时 create 返回 `a pull request already exists for <head>`，模拟 GitHub per-head 单 PR 约束）。
- 假 git：真实 `git` + 临时 bare 仓库，分支/tag 全隔离。
- 被测对象：从 [watch:56-170] 原样抽取的 `pr-step`（96 行）、`issue-step`（13 行）脚本（`contract-experiments/extracted/`），逐字不改。

### 4.2 结果

```
==== SUMMARY: 45/45 PASS, 0 FAIL ====
```

（复跑确认：`total=45 pass=45 fail=0`；机器可读全表见 `contract-experiments/results.json`。）

| 组 | 观察（实测） | 结论 |
| --- | --- | --- |
| **S1 同 head 连续两次** | run2 输出 `Report/patch already up to date on chore/upstream-sync-a1b2c3d4e5f6`；tip `34c27923 → 34c27923` **零 commit**；log 无 `pr create`；仍 1 open | **I4 成立**：同 fp 重跑完全幂等 |
| **S2 新 fingerprint 复用 open PR** | 不新建 PR；旧分支 +1 commit（count=2）；新 fp 分支**未创建**；旧 fp 报告文件仍在分支（append-only）；PR title/body 更新为 `chore: upstream sync review dd44ee55ff66` | **I1 成立**：fp 变化不开第二个 PR，历史可追溯 |
| **S3 有/无人工提交追加** | 同 fp 追加零 commit，且 bot 输出**完全不提人工提交**（仅 `Reusing open sync PR #1 ...`）；新 fp 的 bot commit 位于人工提交之上（`is-ancestor`）；历史 bot1+human+bot2=3 线性**无 force** | 追加安全（结构保证）；**不检测人工提交**（见 3.5） |
| **S4 同 fp closed / 多 open / branch missing / 新周期** | S4a：exit 1，`::error::Sync PR #9 (…) is closed. This workflow never closes, reopens, or replaces a sync PR…`，零新 PR；S4b：exit 1，`::error::Multiple open upstream-sync PRs found…`，open 数不变；S4c：exit 1，`::error::Open sync PR #7 points at missing branch …; refusing to create a replacement.`，未建分支；S4d：**closed 不同 fp 放行**，创建 PR #10 | **I3/I5 成立**；E1/E2/E3 行为与转移表 T7/T8/T9 完全一致；新周期边界 = 新 fingerprint |
| **S5 push 成功但 create/issue 失败的恢复** | S5a：`fail.create` → exit 1，但**分支已推送**（push 在 create 之前）、无 PR；重跑 → PR 创建、**零重复 commit**（count=1）。S5b：issue edit 失败 → exit 1；重跑 → issue 更新、**无重复 issue**（issues=1） | T12/T13 恢复路径成立：**崩溃窗口可完全靠重跑收敛** |
| **S6 两 run 并发** | S6a（不同 fp）：A/B 均 code 0 → **2 个 open PR**；下一次运行守卫 exit 1，未建第 3 个。S6b（同 fp）：A code 0 建 PR、B code 1（GitHub duplicate head 拒绝）、open=1、分支 count=1；串行重跑复用 code 0 | **I1 在串行下成立**；并发窗口真实存在（TOCTOU），由「下一次运行守卫」收敛；**workflow concurrency 串行是主防线**（[watch:13-15]） |
| **S7 报告/评论追加** | 两次 `gh pr comment` 均成功；追加为 2 条，均含 `never merges or publishes` | 评论 append-only，不覆盖 |

### 4.3 按观察的推荐

1. **保持 workflow 级 concurrency 为第一道闸**——脚本守卫实测存在 TOCTOU 窗口（S6a），不可单独依赖。
2. **崩溃恢复策略 = 直接重跑**——所有部分失败窗口（S5a/S5b）经一次重跑即收敛且零重复，无需清理脚本。
3. **不要为"检测人工提交"新增逻辑**（本次范围外）——现状结构保证已足够安全（S3），检测属于交付五的冻结策略选项。
4. **依赖 E1/E2/E3 的稳定报错作为监控信号**——三者文案确定、退出码 1，适合人工/告警直接判读。

---

## 五、产品选择（需用户决定，本次不实现）

| # | 议题 | 现状（代码实际行为） | 选项与影响 | 建议 |
| --- | --- | --- | --- | --- |
| D1 | **人工提交后是否完全冻结自动化** | 不冻结：无检测（3.5），bot 继续同分支追加报告（S3 实验安全） | **A. 维持追加**：报告始终最新；风险=bot 与人工 push 竞争时偶发 exit 1（重跑即可）。**B. 冻结**：检测到人工提交后本周期不再动分支——需新增 committer 检测逻辑（新功能），且人工提交后新 upstream 变化要等本周期结束才可见 | **A**（现状已验证安全；B 引入新状态与新故障模式） |
| D2 | **同 fp closed 后是否允许自动开新周期** | 同 fp closed → 硬报错（T7）；**不同 fp 自动放行**（S4d） | **A. 维持现状**：同 fp 必须人工介入（重开或删分支），保护"不 replace"语义。**B. 放行同 fp**：等于允许工作流用新 PR 替换已关 PR，违反 I3 文案承诺 | **A** |
| D3 | **reviewer 策略** | `vars.UPSTREAM_SYNC_REVIEWER || github.repository_owner`，仅对 `type=User` 请求，否则 notice 跳过（[watch:134-145]） | **A. 维持**。**B. 组织仓设变量**：需手动配置一个 User 账号。**C. 不请求 reviewer**：删除该段 | 个人仓 **A**；组织仓按需 **B**（README:119 已有说明） |
| D4 | **是否保留 append-only 报告历史** | 分支上报告按 fp 文件名累积（git 历史全保留）；**PR body 每次被最新报告整体替换**（`gh pr edit --body-file`，[watch:125]）；评论 append-only | **A. 维持现状**：PR body 永远是最新报告，完整历史查 git log。**B. body 追加历史**：body 无限增长 | **A** |

---

## 六、Runbook（一页）

### 6.1 状态 → 人工动作 → 验证命令

| 状态 | 人工动作 | 验证命令（本地仓库根目录执行） |
| --- | --- | --- |
| **S0 无变化**（无需动作） | 等待下周一 02:17 UTC | `gh workflow run "Upstream watch"` 后 `gh run watch`；日志见 `up-to-date <name>` |
| **S1 PR 已开**（triage-only） | 打开 draft PR #4 读报告与候选补丁；在**同一分支**移植 | `gh pr list --label upstream-sync --state open`（期望恰好 1 个）；`gh pr view 4` |
| **S2 报告更新**（fp 变化） | 确认 PR title/body 已是新 fp；旧报告文件仍在分支 | `gh pr view 4 --json title,commits`；`git fetch origin && git log origin/chore/upstream-sync-74c0edec4b47 --oneline` |
| **S3 人工移植中** | 继续移植；bot 追加报告属预期，不需处理 | `git log --format='%h %an %s' origin/chore/upstream-sync-74c0edec4b47`（human/bot 提交线性共存） |
| **S4 ready** | 跑 `node scripts/security-audit.mjs && pnpm typecheck && pnpm test && pnpm build`，提交 `dist/`，标记 ready | `git diff --exit-code -- dist`；`gh pr ready 4`（人工执行） |
| **S5 merged** | merge 前确认移植提交已把 `commit`+`checked` 推进到 detected head | `node -e "const m=require('./upstreams.json');for(const[k,v]of Object.entries(m.upstreams))console.log(k,v.commit===v.checked,v.checked.slice(0,7))"`（期望三行 `true`）；下次 watch 日志 `up-to-date` |
| **E1 同 fp closed**（run 红） | 按报错链接人工**重开**该 PR，或显式删除同步分支；切勿让机器人替换 | `gh pr view <N> --json state`；`git ls-remote --heads origin chore/upstream-sync-74c0edec4b47` |
| **E2 多 open**（run 红） | 人工保留一个、关闭/合并其余 | `gh pr list --label upstream-sync --state open --limit 10`（收敛为 1） |
| **E3 branch missing**（run 红） | 恢复分支或关闭 PR | `git ls-remote --heads origin chore/upstream-sync-74c0edec4b47` |
| **E4 部分失败**（create/issue 失败 exit 1） | **直接重跑**，无需清理 | `gh workflow run "Upstream watch"`；重跑后 `gh pr list --label upstream-sync --state open` 仍 1 个、分支 commit 数不增 |
| **E5 并发双 PR**（罕见） | 人工关闭/合并多余者；后续运行守卫会一直报 E2 直到收敛 | `gh pr list --label upstream-sync --state open` |
| **E6 CI failure**（PR 有 failure 评论） | 修分支后等下次运行或手动 dispatch | `gh pr view 4 --comments`（末条 `Inline CI on the sync branch: **…**`）；`gh run list --workflow ci.yml` |
| **验证 CI 权威来源** | — | `gh api repos/Chaleyu/dsh-agy-bridge/pulls/4` 看 `status_check_rollup`（应为空）；权威=评论引用的内联 run |

### 6.2 周度巡检（一行版）

```bash
gh pr list --label upstream-sync --state open   # 期望恰好 1 个（当前 #4）
git ls-remote --heads origin chore/upstream-sync-74c0edec4b47   # 分支应在
node -e "const m=require('./upstreams.json');for(const[k,v]of Object.entries(m.upstreams))console.log(k,v.commit===v.checked)"  # 期望三行 true
```

### 6.3 文档 drift 校正

核对范围：[README:86-123]、[MERGE-PLAN:71-79]（第 6 节）与代码逐条对照。

| 项 | 文档声称 | 实际 | 处置 |
| --- | --- | --- | --- |
| ci 步骤清单 | [README:90] 列出 frozen install、安全审计、typecheck、构建/测试、dist 一致性、npm 包内容检查 | [ci:35-36] 还包含 **`node scripts/validate-upstreams.mjs`（上游 manifest 校验）** | **已修正 README**（补入该步骤） |
| CI 结果写回 | [README:95] "在 PR 分支运行同一套 CI" | 另有 report job 把结果**评论**到 PR（[watch:181-196]），且评论是 CI 结果唯一写回通道（I7） | **已修正 README**（补一句评论行为） |
| PR 生命周期、单 open、closed 不重开、多 open 报错、不 merge/tag/npm、commit/checked 语义、triage 三分类、reviewer 默认 | [README:121,115,97,102,119]、[MERGE-PLAN:73-79] | 与代码一致（转移表 T1–T13 逐条验证） | 无需修改 |
| watch 频率 | [README:91] 每周一 02:17 UTC | [watch:5] `cron: "17 2 * * 1"` | 一致 |

**验收 lint（全部 rc=0，2026-12-04 复跑）**：

```bash
actionlint dsh-agy-bridge/.github/workflows/upstream-watch.yml dsh-agy-bridge/.github/workflows/ci.yml        # rc=0
yamllint -d '{extends: default, rules: {line-length: disable, truthy: {check-keys: false}, comments: {min-spaces-from-content: 1}, document-start: disable}}' dsh-agy-bridge/.github/workflows/{upstream-watch,ci}.yml   # rc=0（line-length 必须 disable：run 块 shell 行最长 197 字符 @ upstream-watch.yml:77；truthy 因 on: 键）
for f in contract-experiments/extracted/*.sh; do shellcheck -s bash -S warning "$f" && bash -n "$f"; done        # 全过（-s bash 必需：run block 无 shebang，缺省报 SC2148）
```

> 记录：yamllint 默认配置会因 line-length 与 `on:` truthy 报错，故采用上列显式口径；shellcheck 必须 `-s bash`（GitHub Actions run block 默认 bash）。
