window.__ModuleLoader__.load({ id: 'dsh-sessions-manager', factory: (require) => { var module = { exports: {} }; var exports = module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/sessions/client/index.jsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  dsmActiveSessionId: () => dsmActiveSessionId,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react = __toESM(require("react"), 1);

// src/sessions/client/logic.js
function titleBackfillDecision({ rendered = "", baseline = null, authoritative = "" } = {}) {
  const auth = authoritative || "";
  if (!baseline) {
    const next = auth || rendered;
    return { text: next, changed: !!auth && auth !== rendered, nextBaseline: { text: next, authoritative: auth || null } };
  }
  if (rendered !== baseline.text) {
    return { changed: false, nextBaseline: { text: rendered, authoritative: baseline.authoritative || null } };
  }
  if (!auth || auth === baseline.authoritative) return null;
  return { text: auth, changed: true, nextBaseline: { text: auth, authoritative: auth } };
}
function starMenuLabel(starred) {
  return starred ? "\u53D6\u6D88\u6536\u85CF" : "\u6536\u85CF\u4F1A\u8BDD";
}
var STAR_PATH = "M12 3.6l2.55 5.3 5.85.8-4.28 4.1 1.03 5.8L12 16.9l-5.15 2.7 1.03-5.8-4.28-4.1 5.85-.8z";
var STAR_ICON_KEYS = { off: "dsm.star", on: "dsm.star-on" };
function starMenuIconKey(starred) {
  return starred ? STAR_ICON_KEYS.on : STAR_ICON_KEYS.off;
}
function overlayStarred(serverIds, localWrites, now, ttl) {
  const starred = /* @__PURE__ */ new Set();
  for (const id of serverIds || []) starred.add(String(id));
  const expired = [];
  for (const [id, write] of localWrites || []) {
    if (!write || typeof write.at !== "number" || now - write.at > ttl) {
      expired.push(id);
      continue;
    }
    if (write.starred) starred.add(id);
    else starred.delete(id);
  }
  return { starred, expired };
}
function effectiveTitleOf(item, authoritativeTitles) {
  if (!item) return "";
  if (item.title) return String(item.title);
  const id = String(item.sessionId);
  const auth = authoritativeTitles && authoritativeTitles.get(id);
  return auth ? String(auth) : "";
}
function canDropOnWorkspace(item, target) {
  if (!item || !target) return false;
  if (item.workspacePath && target.path === item.workspacePath) return false;
  return true;
}
function sessionForNodes(nodes, knownSessions) {
  for (const node of nodes || []) {
    const id = node && node.id != null ? String(node.id) : "";
    if (knownSessions.has(id)) return knownSessions.get(id);
    if (id && node.workspaceId == null && (node.title != null || node.updatedAt != null || node.blank != null)) {
      return { sessionId: id, title: node.title || "", workspacePath: null };
    }
  }
  return null;
}
function workspaceForNodes(nodes) {
  for (const group of nodes || []) {
    if (group && group.workspaceId != null && typeof group.cwd === "string" && group.cwd) {
      return { workspaceId: String(group.workspaceId), path: group.cwd, title: group.label || group.cwd };
    }
  }
  return null;
}
function starredOf(items) {
  return (items || []).filter((item) => item && item.starred);
}
function foldSubagents(items, lineage) {
  const list = items || [];
  const table = lineage || {};
  const kidsOf = /* @__PURE__ */ new Map();
  const foldedIds = /* @__PURE__ */ new Set();
  const byId = /* @__PURE__ */ new Map();
  for (const item of list) byId.set(String(item.sessionId), item);
  for (const item of list) {
    const id = String(item.sessionId);
    const info = table[id];
    const parentId = info && info.origin === "subagent" && info.parentSession ? String(info.parentSession) : null;
    if (!parentId || parentId === id || !byId.has(parentId)) continue;
    if (!kidsOf.has(parentId)) kidsOf.set(parentId, []);
    kidsOf.get(parentId).push(item);
    foldedIds.add(id);
  }
  return {
    topList: foldedIds.size ? list.filter((item) => !foldedIds.has(String(item.sessionId))) : list,
    kidsOf,
    foldedCount: foldedIds.size
  };
}
function shortId(id) {
  const raw = String(id == null ? "" : id);
  const tail = raw.startsWith("session-") ? raw.slice(8) : raw;
  if (!tail) return "";
  return tail.length <= 10 ? tail : tail.slice(0, 8) + "\u2026";
}
function openSubagentToast(result, name, where) {
  const label = name || "\u5B50\u4EE3\u7406";
  if (result === "ok") {
    return {
      kind: "ok",
      text: where === "sidebar" ? `\u5DF2\u6253\u5F00\u300C${label}\u300D` : `\u5DF2\u6253\u5F00\u300C${label}\u300D\u2014 \u5173\u6389\u8BBE\u7F6E\u5373\u53EF\u770B\u5230`
    };
  }
  if (result === "no-service") {
    return { kind: "err", text: "\u8FD9\u4E2A DSH \u7248\u672C\u6CA1\u6709\u5F00\u653E\u4F1A\u8BDD\u5207\u6362\u63A5\u53E3\uFF0C\u8BF7\u5728\u4FA7\u8FB9\u680F\u624B\u52A8\u5207\u6362" };
  }
  return {
    kind: "err",
    text: where === "sidebar" ? "\u6253\u4E0D\u5F00\u8FD9\u4E2A\u5B50\u4EE3\u7406\uFF1A\u8BF7\u9009\u4E2D\u5B83\u7684\u7236\u4F1A\u8BDD\uFF0C\u70B9\u6807\u9898\u680F\u7684\u300C/ N\u300D\u5B50\u4EE3\u7406\u76EE\u5F55" : "\u6253\u4E0D\u5F00\uFF1A\u8BF7\u5728\u4FA7\u8FB9\u680F\u9009\u4E2D\u5B83\u7684\u7236\u4F1A\u8BDD\uFF0C\u70B9\u6807\u9898\u680F\u7684\u300C/ N\u300D\u5B50\u4EE3\u7406\u76EE\u5F55"
  };
}
var TOAST_MIN_MS = 2600;
var TOAST_MAX_MS = 11e3;
function toastDurationFor(text, kind) {
  const chars = String(text == null ? "" : text).length;
  const readingMs = Math.round(chars / 6 * 1e3 * 1.4);
  const scaled = kind === "err" ? Math.round(readingMs * 1.25) : readingMs;
  return Math.min(TOAST_MAX_MS, Math.max(TOAST_MIN_MS, scaled));
}
function pathTail(p) {
  const parts = String(p == null ? "" : p).split(/[\\/]+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}
function moveNoticeText(n) {
  const id = shortId(n && n.sessionId);
  if (n && n.kind === "moved") {
    const where = pathTail(n.targetPath);
    return `\u6392\u961F\u4E2D\u7684\u79FB\u52A8\u5DF2\u5B8C\u6210\uFF1A${id}${where ? ` \u2192 \u300C${where}\u300D` : ""}`;
  }
  const reason = String(n && n.reason || "").split("\n")[0].slice(0, 120);
  return `\u6392\u961F\u4E2D\u7684\u79FB\u52A8\u591A\u6B21\u5931\u8D25\u5DF2\u653E\u5F03\uFF1A${id}${reason ? `\uFF08${reason}\uFF09` : ""}\uFF0C\u53EF\u5728 \u8BBE\u7F6E \u2192 \u4F1A\u8BDD\u7BA1\u7406 \u2192 \u5F85\u79FB\u52A8\u961F\u5217 \u91CD\u65B0\u53D1\u8D77\u79FB\u52A8`;
}
function noticeToastPlan(raw, seenIds, max = 2) {
  const list = (Array.isArray(raw) ? raw : []).filter((n) => n && typeof n.id === "string" && typeof n.sessionId === "string" && (n.kind === "moved" || n.kind === "abandoned") && !seenIds.has(String(n.id))).sort((a, b) => (a.at || 0) - (b.at || 0));
  if (!list.length) return { text: null, kind: "ok", ackIds: [] };
  const shown = list.slice(Math.max(0, list.length - Math.max(1, max)));
  const parts = shown.map(moveNoticeText);
  if (list.length > shown.length) parts.push(`\u53E6\u6709 ${list.length - shown.length} \u6761\u6392\u961F\u79FB\u52A8\u7684\u7ED3\u679C\uFF0C\u89C1 \u8BBE\u7F6E \u2192 \u4F1A\u8BDD\u7BA1\u7406 \u2192 \u5F85\u79FB\u52A8\u961F\u5217`);
  return {
    text: parts.join("\uFF1B"),
    kind: shown.some((n) => n.kind === "abandoned") ? "err" : "ok",
    ackIds: shown.map((n) => String(n.id))
  };
}
function foldOrphanSubagents(items, lineage) {
  const list = Array.isArray(items) ? items : [];
  const table = lineage && typeof lineage === "object" ? lineage : {};
  const rows = [];
  const orphans = [];
  for (const it of list) {
    const id = it && it.sessionId != null ? String(it.sessionId) : "";
    const info = id ? table[id] : null;
    if (info && info.origin === "subagent") orphans.push(it);
    else rows.push(it);
  }
  return { rows, orphans };
}
function branchTimeKey(item) {
  const c = Number(item && item.createdAt);
  if (Number.isFinite(c) && c > 0) return c;
  const u = Number(item && item.updatedAt);
  if (Number.isFinite(u) && u > 0) return u;
  return 0;
}
function ascBranchTime(a, b) {
  const ta = String((a && a.sessionId) ?? "");
  const tb = String((b && b.sessionId) ?? "");
  return branchTimeKey(a) - branchTimeKey(b) || ta.localeCompare(tb);
}
function branchParentOf(id, table) {
  const info = table[id];
  if (!info || typeof info !== "object") return null;
  if (info.origin === "subagent") return null;
  const p = info.parentSession ? String(info.parentSession) : null;
  if (!p || p === id) return null;
  return p;
}
function foldBranches(items, lineage) {
  const list = Array.isArray(items) ? items : [];
  const table = lineage && typeof lineage === "object" ? lineage : {};
  const byId = /* @__PURE__ */ new Map();
  for (const it of list) {
    if (it == null || it.sessionId == null) continue;
    byId.set(String(it.sessionId), it);
  }
  const maxWalk = Object.keys(table).length + list.length + 2;
  const anchorMemo = /* @__PURE__ */ new Map();
  function resolveAnchor(id) {
    if (anchorMemo.has(id)) return anchorMemo.get(id);
    const seen = /* @__PURE__ */ new Set([id]);
    let cur = id;
    let steps = 0;
    let anchor = null;
    while (true) {
      const p = branchParentOf(cur, table);
      if (!p) {
        anchor = steps === 0 ? null : cur;
        break;
      }
      if (seen.has(p)) break;
      seen.add(p);
      steps++;
      if (byId.has(p)) {
        if (!branchParentOf(p, table)) {
          anchor = p;
          break;
        }
        cur = p;
        if (steps > maxWalk) break;
        continue;
      }
      if (!branchParentOf(p, table)) {
        anchor = p;
        break;
      }
      cur = p;
      if (steps > maxWalk) break;
    }
    anchorMemo.set(id, anchor);
    return anchor;
  }
  const groupsOf = /* @__PURE__ */ new Map();
  const anchorOfRow = /* @__PURE__ */ new Map();
  let foldedCount = 0;
  for (const it of list) {
    if (it == null || it.sessionId == null) continue;
    const id = String(it.sessionId);
    if (!branchParentOf(id, table)) continue;
    const anchor = resolveAnchor(id);
    if (!anchor || anchor === id) continue;
    if (!groupsOf.has(anchor)) groupsOf.set(anchor, []);
    groupsOf.get(anchor).push(it);
    anchorOfRow.set(it, anchor);
    foldedCount++;
  }
  const earliest = /* @__PURE__ */ new Set();
  for (const [anchor, members] of groupsOf) {
    members.sort(ascBranchTime);
    if (!byId.has(anchor)) earliest.add(members[0]);
  }
  const topList = [];
  const emitted = /* @__PURE__ */ new Set();
  for (const it of list) {
    const anchor = it == null ? void 0 : anchorOfRow.get(it);
    if (anchor === void 0) {
      topList.push(it);
      continue;
    }
    if (!byId.has(anchor) && !emitted.has(anchor) && earliest.has(it)) {
      emitted.add(anchor);
      topList.push({ syntheticRoot: anchor, sessionId: "dsm-src:" + anchor });
    }
  }
  for (const [anchor, members] of groupsOf) {
    if (!members.length) groupsOf.delete(anchor);
  }
  return { topList, branchGroupsOf: groupsOf, foldedCount, groupCount: groupsOf.size };
}
function applyTagFilter(list, tagId) {
  const items = Array.isArray(list) ? list : [];
  if (!tagId) return items;
  const want = String(tagId);
  return items.filter((item) => {
    const tags = item && item.tags;
    return Array.isArray(tags) && tags.some((t) => String(t) === want);
  });
}
function tagDeleteConfirm(name) {
  return `\u5220\u9664\u6807\u7B7E\u300C${String(name == null ? "" : name) || "(\u672A\u547D\u540D)"}\u300D\uFF1F\u53EA\u5220\u6807\u7B7E\uFF0C\u4E0D\u4F1A\u5220\u9664\u4F1A\u8BDD\uFF1B\u6253\u8FC7\u8FD9\u4E2A\u6807\u7B7E\u7684\u4F1A\u8BDD\u53EA\u662F\u5931\u53BB\u5B83\u3002`;
}
var WS_UNGROUPED = "__ungrouped__";
var WS_GONE = "__workspace_gone__";
function matchWorkspaceFilter(item, workspaceFilter = "all") {
  const sel = typeof workspaceFilter === "string" && workspaceFilter ? workspaceFilter : "all";
  if (sel === "all") return true;
  const it = item && typeof item === "object" ? item : {};
  const path = typeof it.workspacePath === "string" ? it.workspacePath : "";
  const hasPath = typeof it.hasWorkspace === "boolean" ? it.hasWorkspace : !!path;
  if (sel === WS_UNGROUPED) return !hasPath;
  if (sel === WS_GONE) return hasPath && !!it.workspaceGone;
  return path === sel;
}
var SAVED_VIEWS = ["all", "active", "archived", "starred", "empty", "trash"];
var SAVED_SORTS = ["newest", "oldest", "title"];
function filterSnapshotOf({ filter = "all", workspaceFilter = "all", sortBy = "newest", tagFilter = "" } = {}) {
  return {
    view: SAVED_VIEWS.includes(filter) ? filter : "all",
    workspace: typeof workspaceFilter === "string" && workspaceFilter ? workspaceFilter : "all",
    sort: SAVED_SORTS.includes(sortBy) ? sortBy : "newest",
    tag: typeof tagFilter === "string" ? tagFilter : ""
  };
}
function filterShapeFromSaved(item) {
  const f = item && item.filters && typeof item.filters === "object" && !Array.isArray(item.filters) ? item.filters : {};
  const degraded = [];
  let view = typeof f.view === "string" && SAVED_VIEWS.includes(f.view) ? f.view : "all";
  if (view === "all" && f.view !== "all") degraded.push("view");
  let workspace = typeof f.workspace === "string" && f.workspace ? f.workspace : "all";
  if (workspace === "all" && f.workspace !== "all") degraded.push("workspace");
  let sort = typeof f.sort === "string" && SAVED_SORTS.includes(f.sort) ? f.sort : "newest";
  if (sort === "newest" && f.sort !== "newest") degraded.push("sort");
  let tag = typeof f.tag === "string" ? f.tag : "";
  if (tag === "" && f.tag !== "") degraded.push("tag");
  return { view, workspace, sort, tag, degraded };
}
function remainingRows(visibleTotal, renderedVisible) {
  if (visibleTotal == null || visibleTotal === "") return null;
  const total = Number(visibleTotal);
  if (!Number.isFinite(total)) return null;
  const shown = Number(renderedVisible);
  const shownCount = Number.isFinite(shown) ? Math.max(0, Math.floor(shown)) : 0;
  return Math.max(0, Math.max(0, Math.floor(total)) - shownCount);
}
function collapsedVisibleTotal(groupCount, trashInGroup) {
  if (groupCount == null || trashInGroup == null) return null;
  const total = Number(groupCount);
  const trash = Number(trashInGroup);
  if (!Number.isFinite(total) || !Number.isFinite(trash)) return null;
  return Math.max(0, Math.floor(total) - Math.max(0, Math.floor(trash)));
}
function countRenderedVisible(rows, visibleIds) {
  if (!Array.isArray(rows) || !visibleIds || typeof visibleIds.has !== "function") return 0;
  let n = 0;
  for (const row of rows) {
    if (!row || row.pluginHidden) continue;
    if (row.id && visibleIds.has(row.id)) n++;
  }
  return n;
}
function aliveSessionCount(sessions, hiddenIds) {
  if (!Array.isArray(sessions) || !sessions.length) return null;
  let alive = 0;
  let seen = 0;
  for (const node of sessions) {
    if (!node || node.id == null) continue;
    const id = String(node.id);
    if (!id) continue;
    seen++;
    if (node.blank) continue;
    if (hiddenIds && typeof hiddenIds.has === "function" && hiddenIds.has(id)) continue;
    alive++;
  }
  return seen === 0 ? null : alive;
}
function shouldHideEmptyGroup(aliveCount, containsCurrent) {
  if (containsCurrent === true) return false;
  return aliveCount === 0;
}
function dragAutoScrollStep({ y, top, bottom, edge = 64, maxStep = 20, minZone = 24 } = {}) {
  const nums = [y, top, bottom, edge, maxStep, minZone].map(Number);
  if (!nums.every((n) => Number.isFinite(n))) return 0;
  const height = bottom - top;
  if (!(height > 0) || !(maxStep > 0)) return 0;
  const zone = Math.min(edge, Math.max(minZone, height * 0.25), Math.max(0, height / 2 - 1));
  if (!(zone > 0)) return 0;
  if (y < top + zone) return -Math.ceil(maxStep * Math.min(1, (top + zone - y) / zone));
  if (y > bottom - zone) return Math.ceil(maxStep * Math.min(1, (y - (bottom - zone)) / zone));
  return 0;
}
function overflowPlan(text, more) {
  const raw = typeof text === "string" ? text : "";
  const unknown = more == null || !Number.isFinite(Number(more));
  const remaining = unknown ? 0 : Math.max(0, Math.floor(Number(more)));
  const m = raw.match(/(\d[\d,]*)/);
  const base = m ? Number(m[1].replace(/,/g, "")) : null;
  if (base === null || unknown) {
    return { text: raw, hide: false, base, more: unknown ? null : remaining, changed: false };
  }
  if (remaining === 0) {
    return { text: raw, hide: base > 0, base, more: 0, changed: false };
  }
  if (remaining === base) {
    return { text: raw, hide: false, base, more: remaining, changed: false };
  }
  return {
    text: raw.slice(0, m.index) + String(remaining) + raw.slice(m.index + m[1].length),
    hide: false,
    base,
    more: remaining,
    changed: true
  };
}

// src/sessions/client/index.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var inject = ["slots"];
var PANEL_PREFS_KEY = "dsm-panel-prefs-v1";
function loadPanelPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PANEL_PREFS_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}
var CSS = `
/* \u8BBE\u8BA1\u4EE4\u724C\u76F4\u8FDE runtime\uFF1A0.2.0 \u8D77 fill-elevated / fill-subtle / fill-secondary /
   label-inverted / state-warning-primary \u8FD9\u4E94\u4E2A alias \u5DF2\u4E0D\u5B58\u5728\uFF080.2.2-rc.5 \u4EE4\u724C\u8868
   \u590D\u6838\u4ECD\u7136\u6CA1\u6709\uFF09\uFF0C\u4E00\u5F8B\u6539\u7528 bg-layer-1 / bg-layer-2 / label-primary-foreground /
   state-warn-primary\u30023.7.12 \u53CA\u66F4\u65E9\u7248\u672C\u9760\u4E00\u6BB5 :where(:root) \u91CD\u6620\u5C04\u515C\u5E95\uFF0C3.7.13
   \u76F4\u63A5\u5728\u5F15\u7528\u5904\u5199\u65B0\u540D\u2014\u2014\u5C11\u4E00\u5C42\u95F4\u63A5\uFF0C\u4E5F\u4E0D\u518D\u628A\u65E7\u540D\u91CD\u65B0\u6CE8\u5165\u5168\u5C40\u547D\u540D\u7A7A\u95F4\u3002 */
/* \u539F\u751F <select> \u7684\u5F39\u51FA\u5217\u8868\u7531 Chromium \u6309 color-scheme \u7ED8\u5236\uFF0C\u4E0D\u58F0\u660E\u65F6\u6697\u8272\u4E3B\u9898\u4E0B
   \u4ECD\u662F\u767D\u5E95\uFF0C\u53E0\u52A0\u672A\u9002\u914D\u7684\u6587\u5B57\u8272\u5BFC\u81F4\u4E0D\u53EF\u8BFB\uFF1B\u8DDF\u968F DSH \u7684\u6697\u8272\u4E3B\u9898\u6807\u8BB0\u5207\u6362\u3002 */
.archv{color-scheme:light}
body[data-ds-dark-theme] .archv{color-scheme:dark}
/* \u515C\u5E95\uFF1A\u539F\u751F\u5F39\u5C42\u884C\u7684\u914D\u8272\u76F4\u63A5\u5199\u5728 option \u4E0A\uFF08Chromium \u6309 option \u81EA\u8EAB\u7684
   background/color \u7ED8\u5236\u5F39\u5C42\uFF09\uFF0C\u5373\u4F7F color-scheme \u5224\u5B9A\u88AB\u6269\u5C55\u6216\u73AF\u5883\u5E72\u6270\uFF0C
   \u6697\u8272\u4E0B\u4E5F\u4E0D\u4F1A\u51FA\u73B0\u767D\u5E95\u914D\u6D45\u8272\u6587\u5B57\u7684\u4E0D\u53EF\u8BFB\u7EC4\u5408\u3002 */
.archv option{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.archv{--dsm-radius-tag:9px;--dsm-radius-ctl:9px;--dsm-radius-sheet:10px;--dsm-radius-card:12px;display:flex;flex-direction:column;gap:4px;max-width:800px;padding:8px 2px 28px}
.archv-head{display:flex;align-items:center;gap:10px;margin:0 0 2px}
.archv-title{font-size:16px;font-weight:650;color:var(--dsw-alias-label-primary);letter-spacing:-0.01em;margin:0}
.archv-stamp{font-size:11px;font-weight:500;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:2px 8px;white-space:nowrap;cursor:pointer;transition:color .15s ease,border-color .15s ease}
.archv-stamp:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l3)}
.archv-count{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:999px;padding:1px 8px;flex:none}
.archv-sub{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary);margin:0 0 12px;max-width:64ch}
.archv-err{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);border-radius:var(--dsm-radius-sheet);color:var(--dsw-alias-state-error-primary);font-size:12px;margin-bottom:10px}
.archv-errretry{appearance:none;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent);background:transparent;color:inherit;border-radius:8px;padding:4px 10px;font-size:11px;cursor:pointer;flex:none}
.sess-fwrap{margin:0 0 12px}
.sess-filter{display:flex;align-items:center;gap:6px}
/* \u4F4E\u9891\u5206\u7C7B\uFF08\u5DF2\u6536\u85CF/\u7A7A\u767D/\u56DE\u6536\u7AD9\uFF09\u6A2A\u5411\u6536\u7EB3\uFF1A\u9ED8\u8BA4 max-width:0 \u9690\u85CF\uFF0C\u70B9\u6309\u7BAD\u5934
   \uFF08sess-fmore-open\uFF09\u6216\u4F4E\u9891\u5206\u7C7B\u5904\u4E8E\u9009\u4E2D\u6001\uFF08sess-fsec-on\uFF09\u65F6\u5411\u53F3\u5C55\u5F00\uFF1B
   max-width \u8FC7\u6E21\u505A\u6A2A\u5411\u6ED1\u51FA\u52A8\u753B\uFF0Coverflow \u88C1\u526A\u56DE\u7F29\u8FC7\u7A0B\u3002 */
.sess-fmore{display:inline-flex;align-items:center;gap:6px;max-width:0;opacity:0;overflow:hidden;white-space:nowrap;transform:translateX(-8px);visibility:hidden;transition:max-width .22s ease,opacity .18s ease,transform .22s ease,visibility 0s .22s}
.sess-fwrap.sess-fmore-open .sess-fmore,.sess-fwrap.sess-fsec-on .sess-fmore{max-width:30em;opacity:1;transform:none;visibility:visible;transition:max-width .22s ease,opacity .18s ease,transform .22s ease}
.sess-farrow{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none;padding:0;opacity:0;pointer-events:none;transition:opacity .18s ease,color .18s ease}
/* \u7BAD\u5934\u9ED8\u8BA4\u7D27\u8DDF\u4E09\u4E2A\u4E3B tab \u53F3\u8FB9\uFF08\u60AC\u505C\u7B5B\u9009\u884C\u624D\u6D6E\u73B0\uFF09\uFF1B\u5C55\u5F00\u7EC4\u6491\u5F00\u540E\u628A\u5B83\u63A8\u5230
   \u884C\u5C3E\u3002\u65E0\u5916\u5708\u5E95\u8272\uFF0C\u53EA\u6E32\u67D3 svg \u672C\u4F53\u3002\u9690\u85CF\u6001\u7528 pointer-events:none \u6321\u4F4F
   \u8BEF\u70B9\uFF1B\u5C55\u5F00\u6001\uFF08\u542B\u9009\u4E2D\u4F4E\u9891\u5206\u7C7B\u7684\u515C\u5E95\uFF09\u5E38\u9A7B\u2014\u2014\u6536\u8D77\u5165\u53E3\u4E0D\u80FD\u6D88\u5931\u3002 */
.sess-fwrap:hover .sess-farrow,.sess-fwrap.sess-fmore-open .sess-farrow,.sess-fwrap.sess-fsec-on .sess-farrow{opacity:1;pointer-events:auto}
.sess-farrow:hover{color:var(--dsw-alias-label-primary)}
.sess-farrow svg{display:block;transition:transform .22s ease}
.sess-fwrap.sess-fmore-open .sess-farrow svg,.sess-fwrap.sess-fsec-on .sess-farrow svg{transform:rotate(180deg)}
.sess-fbtn{appearance:none;min-height:30px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:999px;font-size:12px;font-weight:500;cursor:pointer}
.sess-fbtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.sess-fbtn-on{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l3)}
.sess-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:0 0 8px}
.sess-tools-4{grid-template-columns:repeat(auto-fit,minmax(132px,1fr))}
/* T4 \u8D77\u641C\u7D22\u884C\u6709 5 \u4E2A\u5B57\u6BB5\uFF08\u641C\u7D22/\u5DE5\u4F5C\u533A/\u6807\u7B7E/\u6392\u5E8F/\u5206\u7EC4\uFF09\uFF1A\u56FA\u5B9A 5 \u5217 + minmax(0,1fr)
   \u4E00\u884C\u6392\u6EE1\u2014\u2014auto-fit(minmax(124px,\u2026)) \u5728\u9762\u677F\u5BBD\u5EA6\u4E0D\u8DB3 5\xD7124+gap \u65F6\u4F1A\u628A\u6700\u540E
   \u4E00\u5217\u6324\u5230\u7B2C\u4E8C\u884C\uFF08\u5206\u7EC4\u5B64\u884C\uFF09\u3002minmax(0,1fr) \u5141\u8BB8\u5217\u5747\u5206\u6536\u7F29\uFF0Cselect/input
   \u5404\u81EA\u622A\u65AD\uFF1B<640px \u4ECD\u7531\u4E0B\u65B9\u65AD\u70B9\u6536\u6210\u5355\u5217\u3002 */
.sess-tools-5{grid-template-columns:repeat(5,minmax(0,1fr))}
.dsm-kids{display:flex;flex-direction:column;gap:6px;margin:10px 0 2px;margin-left:43px;padding-left:10px;border-left:2px solid var(--dsw-alias-border-l3)}
.dsm-kid .dsm-kids{margin-left:8px;margin-top:6px}
.dsm-kids-toggle{appearance:none;min-height:22px;padding:0 9px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);color:var(--dsw-alias-state-business-primary);border-radius:var(--dsm-radius-tag);font:inherit;font-size:11px;font-weight:500;cursor:pointer;flex:none;white-space:nowrap}
.dsm-kids-toggle:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 18%,transparent)}
.dsm-src-head{display:flex;align-items:center;gap:8px;padding:5px 9px;border:1px dashed var(--dsw-alias-border-l3);border-radius:var(--dsm-radius-ctl);font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsm-src-head .dsm-src-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-kid{display:flex;flex-direction:column;gap:6px;min-width:0}
.dsm-kid-row{display:flex;align-items:center;gap:8px;min-width:0}
.dsm-kid-name{flex:1 1 auto;min-width:0;font-size:12px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-kid-meta{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none;white-space:nowrap}
.dsm-kid-acts{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto}
.dsm-kid-acts .archv-btn{min-height:26px;padding:0 9px;font-size:11px}
.sess-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.sess-field label{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.sess-field input,.sess-field select{box-sizing:border-box;width:100%;min-height:36px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-ctl);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px}
.sess-results{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-tertiary);margin:0 0 4px}
/* T4 \u540E\u8BA1\u6570\u884C\u53F3\u4FA7\u6302\u4E86\u300C\u4FDD\u5B58\u7B5B\u9009\u300D\u63A7\u4EF6\u7EC4\uFF0C\u6B63\u6587\u72EC\u5360\u5DE6\u4FA7\u53EF\u6536\u7F29\u3002 */
.sess-results-main{flex:1 1 auto;min-width:0}
.archv button:focus-visible,.archv input:focus-visible,.archv select:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.sess-batch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 2px 4px;margin-bottom:4px}
/* issue #7\uFF1A\u52FE\u9009\u540E\u6279\u91CF\u64CD\u4F5C\u680F\u5438\u9876\u2014\u2014\u5217\u8868\u518D\u957F\uFF0C\u64CD\u4F5C\u6309\u94AE\u4E5F\u4E00\u76F4\u5728\u624B\u8FB9\u3002 */
.sess-batch-pin{position:sticky;top:0;z-index:30;margin:0 -2px 4px;padding:8px 4px 6px;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-l2);box-shadow:0 6px 14px rgb(0 0 0/.08)}
.sess-btntext{font-size:12px;color:var(--dsw-alias-label-tertiary);flex:none}
.archv-list{display:flex;flex-direction:column;gap:8px}
.archv-card{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-card);background:var(--dsw-alias-bg-layer-2);transition:border-color .15s ease,background-color .15s ease}
.archv-card:hover{border-color:var(--dsw-alias-border-l4)}
.archv-card-exp{border-color:var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-1)}
.archv-row{display:flex;align-items:center;gap:14px;width:100%;min-width:0}
.archv-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.archv-titlerow{display:flex;align-items:center;gap:8px;min-width:0}
.archv-name{font-size:13px;font-weight:550;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
.archv-meta{display:flex;align-items:center;gap:7px;flex-wrap:nowrap;min-width:0;overflow:hidden}
.archv-wtag{display:inline-flex;align-items:center;gap:4px;min-width:0;flex:0 1 auto;font-size:11px;font-weight:500;line-height:1;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-tag);padding:3px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.archv-wgone{border-style:dashed;color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,transparent)}
.archv-active{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent)}
.archv-date{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;flex:none}
.dsm-branch-chip{display:inline-flex;align-items:center;flex:none;min-height:22px;padding:0 9px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 45%,transparent);border-radius:var(--dsm-radius-tag);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-primary);font-size:11px;font-weight:500;line-height:1;white-space:nowrap}
.dsm-empty-chip{display:inline-flex;align-items:center;flex:none;min-height:22px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-tag);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary);font-size:11px;font-weight:500;line-height:1;white-space:nowrap}
/* 3.7.0 T4 \u6807\u7B7E chip \u7CFB\uFF1A\u5361\u7247\u6807\u9898\u884C\u5185\u3001\u5206\u652F/\u7A7A\u767D chip \u4E4B\u540E\u3002\u8B66\u793A\u8272\u7CFB\u533A\u522B\u4E8E
   \u5206\u652F\uFF08\u7EFF\uFF09/\u7A7A\u767D\uFF08\u7070\uFF09\uFF0C\u540D\u5B57\u8D85\u957F\u7701\u7565\u53F7\uFF1B+N \u8BA1\u6570 chip \u4E2D\u6027\u8272\u3002 */
.dsm-tagchip{display:inline-flex;align-items:center;flex:none;max-width:9em;min-height:22px;padding:0 8px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary,#EAB308) 45%,transparent);border-radius:var(--dsm-radius-tag);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#EAB308) 10%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:500;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsm-tagchip-more{max-width:none;color:var(--dsw-alias-label-tertiary);border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1)}
.archv-id{appearance:none;border:none;background:none;padding:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-tertiary);flex:none;margin-left:auto;white-space:nowrap;cursor:pointer;transition:color .12s ease}
.archv-id:hover{color:var(--dsw-alias-label-secondary)}
.archv-id-copied{color:var(--dsw-alias-state-business-primary)}
.archv-dot{color:var(--dsw-alias-border-l3);flex:none}
.archv-check{width:15px;height:15px;accent-color:var(--dsw-alias-state-business-primary);flex:none;cursor:pointer}
.archv-star{appearance:none;width:22px;height:22px;flex:none;display:inline-flex;align-items:center;justify-content:center;border:none;background:0 0;padding:0;line-height:0;color:var(--dsw-alias-label-tertiary);cursor:pointer;border-radius:50%;transition:color .15s ease,transform .12s ease}
.archv-star:hover{background:0 0;color:var(--dsw-alias-label-secondary);transform:scale(1.12)}
.archv-star:active{transform:scale(.92)}
.archv-star svg{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round;display:block}
.archv-star-on,.archv-star-on:hover{color:var(--dsw-alias-state-business-primary)}
.archv-star-on svg{fill:currentColor}
.archv-body{flex:1;min-width:0;display:flex;align-items:center;gap:12px}
.archv-actions{display:flex;gap:8px;flex:none;flex-wrap:nowrap;justify-content:flex-end}
.archv-btn{appearance:none;min-height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:var(--dsm-radius-ctl);font-size:12px;font-weight:500;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-align:center;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
.archv-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.archv-btn:disabled{opacity:.5;cursor:default}
.archv-del{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.archv-del:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary)}
.archv-go{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}
.archv-go:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);color:var(--dsw-alias-state-business-primary)}
.archv-empty{display:flex;align-items:center;gap:10px;padding:20px 14px;border:1px dashed var(--dsw-alias-border-l3);border-radius:var(--dsm-radius-card);color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5}
.archv-skel{display:flex;flex-direction:column;gap:8px}
.archv-skel-card{height:58px;border-radius:var(--dsm-radius-card);background:var(--dsw-alias-bg-layer-1);position:relative;overflow:hidden}
.archv-skel-card::after{content:'';position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--dsw-alias-bg-layer-2) 75%,transparent),transparent);animation:archv-shimmer 1.4s infinite}
.archv-status{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483601;background:linear-gradient(var(--dsw-alias-bg-layer-2),var(--dsw-alias-bg-layer-2)),var(--dsw-alias-bg-layer-1,Canvas);border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);padding:9px 16px;border-radius:999px;font-size:12px;line-height:1.5;text-align:center;box-shadow:0 8px 24px rgb(0 0 0/.25);display:flex;align-items:center;gap:8px;animation:archv-pop .18s ease-out;max-width:min(92vw,480px);cursor:pointer}
.archv-status-long{border-radius:14px;text-align:left}
.archv-spin{width:12px;height:12px;border:2px solid color-mix(in srgb,var(--dsw-alias-label-secondary) 35%,transparent);border-top-color:var(--dsw-alias-label-secondary);border-radius:50%;animation:archv-rot .8s linear infinite;flex:none}
@keyframes archv-shimmer{100%{transform:translateX(100%)}}
@keyframes archv-rot{to{transform:rotate(360deg)}}
@keyframes archv-pop{from{opacity:0;transform:translateX(-50%) translateY(10px)}}
/* \u5931\u8D25\u63D0\u793A\u7528\u8B66\u793A\u8272 + \u52A0\u7C97\uFF0C\u5E76\u505C\u7559\u66F4\u4E45\uFF08\u9700\u8981\u7528\u6237\u8BFB\u5B8C\u53BB\u505A\u4E0B\u4E00\u6B65\u64CD\u4F5C\uFF09\u3002 */
.archv-status-err{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary);font-weight:500}
@media (prefers-reduced-motion:reduce){.archv-skel-card::after{animation:none}.archv-card,.archv-btn,.archv-star{transition:none}.archv-star:hover,.archv-star:active{transform:none}.archv-status,.archv-spin{animation:none}}
@media (max-width:640px){.archv-card{flex-direction:column;align-items:stretch;gap:10px}.archv-actions{justify-content:flex-end}.sess-tools,.sess-tools-4,.sess-tools-5{grid-template-columns:1fr}.sess-fbtn,.archv-btn{min-height:40px}.archv-star{width:30px;height:30px}.archv-star svg{width:22px;height:22px}.dsm-kids{margin-left:10px}.archv-titlerow{flex-wrap:wrap}.dsm-kid-row{flex-wrap:wrap}.dsm-kid-acts{margin-left:0}}
.mv-sheet{width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;margin-top:12px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-sheet);background:var(--dsw-alias-bg-layer-1)}
.mv-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.mv-sheet-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);margin:0}
.mv-sheet-close{appearance:none;width:26px;height:26px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;border-radius:7px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:16px;line-height:1}
.mv-sheet-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.mv-seg{display:flex;gap:2px;padding:2px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-sheet);width:100%}
.mv-segbtn{appearance:none;flex:1;min-height:30px;padding:0 12px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);border-radius:8px;font-size:12px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.mv-segbtn:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.mv-segbtn-on{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgb(0 0 0/.08)}
.mv-field{display:flex;flex-direction:column;gap:6px}
.mv-field label.mv-field-label{font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary)}
.mv-field select,.mv-field input[type=text]{box-sizing:border-box;appearance:none;width:100%;min-height:34px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-ctl);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:12px;font-family:inherit}
.mv-field select:focus-visible,.mv-field input[type=text]:focus-visible,.mv-sheet-close:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
.mv-browse-row{display:flex;align-items:center;gap:8px}
.mv-browse-row input[type=text]{flex:1;min-width:0}
.mv-foot{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:2px}
@media (max-width:640px){.archv-row{flex-wrap:wrap}.mv-sheet{padding:12px}}
.dtl-sheet{margin-top:12px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-sheet);background:var(--dsw-alias-bg-layer-1)}
.dtl-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dtl-sheet-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);margin:0}
.dtl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:10px}
.dtl-cell{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);min-width:0}
.dtl-k{font-size:11px;color:var(--dsw-alias-label-tertiary)}
.dtl-v{font-size:12px;color:var(--dsw-alias-label-primary);word-break:break-all}
.dtl-sec{margin-top:12px}
.dtl-export{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dtl-export .archv-btn{text-decoration:none}
.dtl-note{margin-top:8px;font-size:11px;color:var(--dsw-alias-label-tertiary);line-height:1.5}
.dtl-sec-t{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);text-transform:uppercase;letter-spacing:.03em;margin-bottom:6px}
.dtl-tags{display:flex;flex-wrap:wrap;gap:6px}
.dtl-tag{display:inline-flex;font-size:11px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-tag);padding:2px 8px}
.dtl-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dtl-list code,.dtl-paths code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-primary);word-break:break-all}
.dtl-filetool{color:var(--dsw-alias-label-tertiary)}
.dtl-paths{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--dsw-alias-label-secondary);word-break:break-all}
.more-wrap{position:relative;flex:none}
.more-btn{appearance:none;width:28px;height:28px;border:none;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;line-height:1}
.more-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.more-menu{position:absolute;top:calc(100% + 4px);right:0;z-index:60;min-width:160px;padding:5px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsm-radius-sheet);box-shadow:0 10px 32px rgb(0 0 0/.24);display:flex;flex-direction:column;gap:1px}
.more-item{appearance:none;display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:none;background:transparent;color:var(--dsw-alias-label-primary);border-radius:7px;font-size:12.5px;cursor:pointer;white-space:nowrap;text-align:left}
.more-item:hover{background:var(--dsw-alias-interactive-bg-hover)}
.more-item-danger{color:var(--dsw-alias-state-error-primary)}
.more-item-danger:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary)}
.dlg-backdrop{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}
.dlg{width:min(420px,92vw);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l3);border-radius:14px;padding:18px;box-shadow:0 16px 48px rgb(0 0 0/.28);display:flex;flex-direction:column;gap:12px}
.dlg-title{font-size:15px;font-weight:650;color:var(--dsw-alias-label-primary);margin:0}
.dlg-text{font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:0;word-break:break-all}
/* issue #18 \u7B2C 4 \u6761\uFF1A\u5220\u9664\u786E\u8BA4\u6846\u91CC\u7684\u300C\u8FDE\u5E26\u5B50\u4EE3\u7406\u300D\u52FE\u9009\u884C\u3002\u4E0E\u9762\u677F\u5176\u5B83\u52FE\u9009\u9879
   \u540C\u4E00\u5957\u89C6\u89C9\u8BED\u8A00\uFF0813px / \u4E2D\u6027\u6807\u7B7E\u8272 / 8px \u95F4\u8DDD\uFF09\uFF0C\u4E0D\u81EA\u9020\u6309\u94AE\u6837\u5F0F\u3002 */
.dlg-check{display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:1.55;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dlg-check input{margin:2px 0 0;flex:none}
.dlg-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:2px}
/* ---- T4 \u6807\u7B7E\u7F16\u8F91/\u7BA1\u7406 sheet \u4E0E\u7B5B\u9009\u4FDD\u5B58\u63A7\u4EF6\uFF08\u5168\u90E8\u8D70 --dsw token\uFF09 ---- */
.dsm-taglist{display:flex;flex-direction:column;gap:2px;max-height:240px;overflow:auto}
.dsm-tagcheck{display:flex;align-items:center;gap:8px;min-width:0;padding:5px 2px;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:7px}
.dsm-tagcheck:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsm-tagcheck input{width:15px;height:15px;accent-color:var(--dsw-alias-state-business-primary);cursor:pointer;flex:none}
.dsm-tagcheck-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-tagrow{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dsm-tagrow:last-child{border-bottom:none}
.dsm-tag-name{flex:0 1 auto;min-width:0;font-size:12.5px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-tag-input{box-sizing:border-box;flex:1 1 auto;min-width:0;min-height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-ctl);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:12px;font-family:inherit}
.dsm-tag-input:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}
.dsm-tag-acts{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto}
.dsm-tag-acts .archv-btn{min-height:26px;padding:0 9px;font-size:11px}
.dsm-tag-acts select{appearance:none;min-height:26px;padding:0 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-ctl);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-family:inherit;max-width:10em}
.dsm-fbar{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto;flex-wrap:wrap}
.dsm-fbar .archv-btn{min-height:24px;padding:0 8px;font-size:11px}
.dsm-fbar select{appearance:none;min-height:24px;padding:0 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-ctl);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-family:inherit;max-width:12em}
.dsm-fbar input{box-sizing:border-box;min-width:9em;min-height:24px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsm-radius-ctl);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:11px;font-family:inherit}
@media (max-width:640px){.dsm-fbar{margin-left:0;width:100%;justify-content:flex-end}.dsm-tag-acts{margin-left:auto;flex-wrap:wrap;justify-content:flex-end}}
`;
function fmtDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
  } catch {
    return String(iso);
  }
}
function fmtBytes(n) {
  if (!n && n !== 0) return null;
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n;
  let u = -1;
  do {
    v /= 1024;
    u++;
  } while (v >= 1024 && u < units.length - 1);
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[u]}`;
}
function pathName(p) {
  if (!p) return null;
  const parts = String(p).replace(/\\+$/, "").split(/[/\\]/);
  return parts[parts.length - 1] || p;
}
var BUSY_CODE = "DSM_SESSION_BUSY";
async function postJSON(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body || {})
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const error = new Error(data && (data.error || data.message) || `request failed (${res.status})`);
    if (data && data.code) error.code = data.code;
    throw error;
  }
  return data;
}
var dsmClientCtx = null;
function dsmSessionsService() {
  try {
    if (!dsmClientCtx || typeof dsmClientCtx.get !== "function") return null;
    const native = dsmClientCtx.get("sessions");
    if (native && (typeof native.open === "function" || typeof native.openSubagent === "function")) return native;
    const ui = dsmClientCtx.get("uiWorkspace");
    if (!ui || typeof ui.openSession !== "function") return native;
    let lastOpened = null;
    const bridge = {
      open(id) {
        if (id === null || id === void 0) return;
        const target = String(id);
        ui.openSession(target);
        lastOpened = target;
      },
      openSubagent(address) {
        if (address === null || address === void 0) return;
        if (typeof address === "object") {
          ui.openSession(address);
          lastOpened = String(address.childSessionId);
        } else {
          bridge.open(address);
        }
      },
      // 新核心的子代理目录由投影自动维护，无需手动刷新。
      refreshSubagents() {
      }
    };
    Object.defineProperty(bridge, "list", {
      configurable: true,
      get() {
        return { getSnapshot: () => ({ current: lastOpened }) };
      }
    });
    return bridge;
  } catch (e) {
    return null;
  }
}
function dsmCurrentSessionId(svc) {
  try {
    const snap = svc && svc.list && typeof svc.list.getSnapshot === "function" ? svc.list.getSnapshot() : null;
    return snap && snap.current != null ? String(snap.current) : null;
  } catch (e) {
    return null;
  }
}
async function dsmOpenSessionById(childId, directParentId) {
  const sid = String(childId || "");
  if (!sid) return "failed";
  const svc = dsmSessionsService();
  if (!svc) return "no-service";
  const parent = directParentId ? String(directParentId) : null;
  if (typeof svc.open === "function") {
    try {
      svc.open(sid);
      await new Promise((r) => setTimeout(r, 350));
      if (dsmCurrentSessionId(svc) === sid) return "ok";
    } catch (e) {
    }
  }
  if (parent && typeof svc.openSubagent === "function") {
    try {
      if (typeof svc.refreshSubagents === "function") await svc.refreshSubagents(parent);
      svc.openSubagent({ parentSessionId: parent, childSessionId: sid, mode: "continuable" });
      await new Promise((r) => setTimeout(r, 350));
      if (dsmCurrentSessionId(svc) === sid) return "ok";
      return "ok";
    } catch (e) {
    }
  }
  return "failed";
}
var DSM_CLIENT_ID = (() => {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch (e) {
  }
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
})();
function dsmActiveSessionId() {
  try {
    if (!dsmClientCtx || typeof dsmClientCtx.get !== "function") return null;
    const ui = dsmClientCtx.get("uiWorkspace");
    if (ui) {
      const snap = ui.selection && typeof ui.selection.getSnapshot === "function" ? ui.selection.getSnapshot() : null;
      if (snap && snap.sessionId != null) return String(snap.sessionId);
      const ref = ui.mainReference;
      if (ref && ref.sessionId != null) return String(ref.sessionId);
    }
    const native = dsmClientCtx.get("sessions");
    if (native && native.list && typeof native.list.getSnapshot === "function") {
      const snap = native.list.getSnapshot();
      if (snap && snap.current != null) return String(snap.current);
    }
  } catch (e) {
  }
  return null;
}
var DSM_ACTIVE_HEARTBEAT_MS = 15e3;
var DSM_ACTIVE_MIN_REPORT_MS = 3e4;
var dsmLastActiveReport = { id: null, at: 0 };
async function reportActiveSession(force) {
  const id = dsmActiveSessionId();
  const now = Date.now();
  if (!force && id === dsmLastActiveReport.id && now - dsmLastActiveReport.at < DSM_ACTIVE_MIN_REPORT_MS) return;
  dsmLastActiveReport = { id, at: now };
  try {
    await postJSON("/archived-sessions/active-session", { clientId: DSM_CLIENT_ID, sessionId: id });
  } catch (e) {
  }
}
async function postActiveAware(path, body) {
  await reportActiveSession(true).catch(() => null);
  return postJSON(path, body);
}
var NAV_CSS = `
[data-dsh-nav-sessions] svg:not([data-dsm-nav-icon]) { display: none; }
[data-dsh-nav-sessions]:not(:has([data-dsm-nav-icon]))::before {
  content: ''; flex: none; width: 16px; height: 16px; background: currentColor;
  -webkit-mask: url("data:image/svg+xml,%3Csvg%20xmlns%3D'http://www.w3.org/2000/svg'%20width%3D'24'%20height%3D'24'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M21%208v13H3V8'/%3E%3Cpath%20d%3D'M1%203h22v5H1z'/%3E%3Cpath%20d%3D'M10%2012h4'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg%20xmlns%3D'http://www.w3.org/2000/svg'%20width%3D'24'%20height%3D'24'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M21%208v13H3V8'/%3E%3Cpath%20d%3D'M1%203h22v5H1z'/%3E%3Cpath%20d%3D'M10%2012h4'/%3E%3C/svg%3E") center / contain no-repeat;
}
`;
var dsmNavIconRenders = 0;
function ArchiveBoxIcon({ size = 16 }) {
  dsmNavIconRenders++;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "data-dsm-nav-icon": "",
      "aria-hidden": "true",
      focusable: "false",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 8v13H3V8" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M1 3h22v5H1z" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 12h4" })
      ]
    }
  );
}
function markSettingsNav() {
  const LABEL = "\u4F1A\u8BDD\u7BA1\u7406";
  let disposed = false;
  let frame = 0;
  const run = () => {
    frame = 0;
    if (disposed) return;
    if (!document.querySelector('[role="dialog"]')) return;
    const buttons = document.querySelectorAll('[role="dialog"] nav button');
    for (const b of buttons) {
      const t = (b.textContent || "").trim();
      if (t === LABEL) b.setAttribute("data-dsh-nav-sessions", "");
      else b.removeAttribute("data-dsh-nav-sessions");
    }
  };
  const sync = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(run);
  };
  run();
  const obs = new MutationObserver(sync);
  obs.observe(document.body, { childList: true, subtree: true });
  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    obs.disconnect();
    document.querySelectorAll("[data-dsh-nav-sessions]").forEach((e) => e.removeAttribute("data-dsh-nav-sessions"));
  };
}
function installSettingsNavIcons(ctx) {
  const styleEl = document.createElement("style");
  styleEl.textContent = NAV_CSS;
  document.head.appendChild(styleEl);
  const dispose = markSettingsNav();
  ctx.effect(() => () => {
    dispose();
    if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  });
}
function SessionPanel({ workspacesSvc }) {
  const [sessions, setSessions] = (0, import_react.useState)(null);
  const [workspaces, setWorkspaces] = (0, import_react.useState)([]);
  const [capabilities, setCapabilities] = (0, import_react.useState)(null);
  const initialPrefs = (0, import_react.useRef)(loadPanelPrefs()).current;
  const [filter, setFilter] = (0, import_react.useState)(() => ["all", "active", "archived", "starred", "empty", "trash"].includes(initialPrefs.filter) ? initialPrefs.filter : "all");
  const [moreOpen, setMoreOpen] = (0, import_react.useState)(() => ["starred", "empty", "trash"].includes(initialPrefs.filter));
  const [query, setQuery] = (0, import_react.useState)("");
  const [workspaceFilter, setWorkspaceFilter] = (0, import_react.useState)(() => initialPrefs.workspaceFilter || "all");
  const [sortBy, setSortBy] = (0, import_react.useState)(() => ["newest", "oldest", "title"].includes(initialPrefs.sortBy) ? initialPrefs.sortBy : "newest");
  const [selected, setSelected] = (0, import_react.useState)({});
  const [delTarget, setDelTarget] = (0, import_react.useState)(null);
  const [cascadeSub, setCascadeSub] = (0, import_react.useState)(true);
  (0, import_react.useEffect)(() => {
    if (delTarget) setCascadeSub(true);
  }, [delTarget]);
  const [confirmBatch, setConfirmBatch] = (0, import_react.useState)(false);
  const [batchMoveOpen, setBatchMoveOpen] = (0, import_react.useState)(false);
  const [busy, setBusy] = (0, import_react.useState)(null);
  const [openMove, setOpenMove] = (0, import_react.useState)(null);
  const [moveMode, setMoveMode] = (0, import_react.useState)("existing");
  const [targetWs, setTargetWs] = (0, import_react.useState)("");
  const [newPath, setNewPath] = (0, import_react.useState)("");
  const [error, setError] = (0, import_react.useState)(null);
  const [retry, setRetry] = (0, import_react.useState)(null);
  const [toast, setToast] = (0, import_react.useState)(null);
  const [picking, setPicking] = (0, import_react.useState)(false);
  const [trash, setTrash] = (0, import_react.useState)([]);
  const [pendingQueue, setPendingQueue] = (0, import_react.useState)([]);
  const cancelQueuedMove = async (sid) => {
    try {
      await postJSON("/archived-sessions/pending-moves/cancel", { sessionIds: [sid] });
      showToast("\u5DF2\u53D6\u6D88\u6392\u961F\uFF0C\u4F1A\u8BDD\u7559\u5728\u539F\u5DE5\u4F5C\u533A", "ok");
      setPendingQueue((q) => q.filter((x) => String(x.sessionId) !== String(sid)));
    } catch (e) {
      showToast("\u53D6\u6D88\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    }
  };
  const [trashBusy, setTrashBusy] = (0, import_react.useState)(null);
  const [trashSettings, setTrashSettings] = (0, import_react.useState)({ retentionDays: 0 });
  const [trashCheck, setTrashCheck] = (0, import_react.useState)(null);
  const [purgeTarget, setPurgeTarget] = (0, import_react.useState)(null);
  const [details, setDetails] = (0, import_react.useState)({});
  const detailsAt = (0, import_react.useRef)({});
  const [openDetails, setOpenDetails] = (0, import_react.useState)(null);
  const [detailsLoading, setDetailsLoading] = (0, import_react.useState)(null);
  const [mdBusy, setMdBusy] = (0, import_react.useState)(null);
  const [zipOk, setZipOk] = (0, import_react.useState)(true);
  const [storage, setStorage] = (0, import_react.useState)(null);
  const [storageBusy, setStorageBusy] = (0, import_react.useState)(false);
  const [storageOpen, setStorageOpen] = (0, import_react.useState)(false);
  const [storageError, setStorageError] = (0, import_react.useState)(null);
  const [aa, setAa] = (0, import_react.useState)({ settings: { inactiveDays: 0, skipStarred: true }, lastRunAt: null, lastArchivedCount: 0 });
  const [aaOpen, setAaOpen] = (0, import_react.useState)(false);
  const [aaBusy, setAaBusy] = (0, import_react.useState)(false);
  const zipChecked = (0, import_react.useRef)(false);
  const [openMenu, setOpenMenu] = (0, import_react.useState)(null);
  const timer = (0, import_react.useRef)(null);
  const storageDirty = (0, import_react.useRef)(false);
  const menuRef = (0, import_react.useRef)(null);
  const dialogRef = (0, import_react.useRef)(null);
  const [lineage, setLineage] = (0, import_react.useState)({});
  const [openKids, setOpenKids] = (0, import_react.useState)({});
  const [openBranches, setOpenBranches] = (0, import_react.useState)(() => {
    try {
      const v = JSON.parse(localStorage.getItem("dsm-branch-open-v1") || "[]");
      const o = {};
      for (const k of Array.isArray(v) ? v : []) if (typeof k === "string") o[k] = true;
      return o;
    } catch (e) {
      return {};
    }
  });
  const toggleBranch = (rootId) => setOpenBranches((prev) => {
    const next = Object.assign({}, prev);
    if (next[rootId]) delete next[rootId];
    else next[rootId] = true;
    try {
      localStorage.setItem("dsm-branch-open-v1", JSON.stringify(Object.keys(next)));
    } catch (e) {
    }
    return next;
  });
  const [groupByLineage, setGroupByLineage] = (0, import_react.useState)(() => initialPrefs.groupByLineage !== false);
  const [openOrphans, setOpenOrphans] = (0, import_react.useState)(false);
  const [tagDefs, setTagDefs] = (0, import_react.useState)([]);
  const [assignments, setAssignments] = (0, import_react.useState)({});
  const [tagsState, setTagsState] = (0, import_react.useState)("loading");
  const tagsReady = tagsState === "ready";
  const [tagFilter, setTagFilter] = (0, import_react.useState)("");
  const [savedFilters, setSavedFilters] = (0, import_react.useState)([]);
  const [openTags, setOpenTags] = (0, import_react.useState)(null);
  const [openTagMgr, setOpenTagMgr] = (0, import_react.useState)(false);
  const [tagBusy, setTagBusy] = (0, import_react.useState)(null);
  const [mgrBusy, setMgrBusy] = (0, import_react.useState)(false);
  const [cardTagName, setCardTagName] = (0, import_react.useState)("");
  const [mgrTagName, setMgrTagName] = (0, import_react.useState)("");
  const [renamingTagId, setRenamingTagId] = (0, import_react.useState)(null);
  const [renameTagValue, setRenameTagValue] = (0, import_react.useState)("");
  const [mergeTarget, setMergeTarget] = (0, import_react.useState)({});
  const [saveFilterOpen, setSaveFilterOpen] = (0, import_react.useState)(false);
  const [saveFilterName, setSaveFilterName] = (0, import_react.useState)("");
  const [appliedSavedId, setAppliedSavedId] = (0, import_react.useState)("");
  const tagFilterRef = (0, import_react.useRef)("");
  tagFilterRef.current = tagFilter;
  const tagMap = (0, import_react.useMemo)(() => new Map(tagDefs.map((t) => [String(t.id), String(t.name)])), [tagDefs]);
  const tagUsage = (0, import_react.useMemo)(() => {
    const m = {};
    for (const ids of Object.values(assignments)) for (const id of Array.isArray(ids) ? ids : []) m[String(id)] = (m[String(id)] || 0) + 1;
    return m;
  }, [assignments]);
  const tagsBlockedTitle = tagsState === "failed" ? "\u6807\u7B7E\u6570\u636E\u672A\u80FD\u52A0\u8F7D\uFF0C\u6682\u65F6\u65E0\u6CD5\u4F7F\u7528\u6807\u7B7E\u529F\u80FD\uFF08\u91CD\u65B0\u6253\u5F00\u8BBE\u7F6E\u9762\u677F\u53EF\u91CD\u8BD5\uFF09" : "\u6807\u7B7E\u6570\u636E\u52A0\u8F7D\u4E2D\uFF0C\u7A0D\u5019\u5373\u53EF\u4F7F\u7528";
  const loadTags = () => postJSON("/archived-sessions/tags/list", {}).then((r) => {
    const defs = r && Array.isArray(r.tags) ? r.tags : [];
    setTagDefs(defs);
    setAssignments(r && r.assignments && typeof r.assignments === "object" && !Array.isArray(r.assignments) ? r.assignments : {});
    setTagsState("ready");
    const cur = tagFilterRef.current;
    if (cur && !defs.some((t) => String(t.id) === cur)) setTagFilter("");
  }).catch(() => {
    setTagDefs([]);
    setAssignments({});
    setTagsState("failed");
    if (tagFilterRef.current) setTagFilter("");
  });
  const loadSavedFilters = () => postJSON("/archived-sessions/filters/list", {}).then((r) => setSavedFilters(r && Array.isArray(r.items) ? r.items : [])).catch(() => setSavedFilters([]));
  const setSessionTags = async (sid, nextIds) => {
    const key = String(sid);
    const prev = Array.isArray(assignments[key]) ? assignments[key].slice() : [];
    if (prev.length === nextIds.length && prev.every((t, i) => String(t) === String(nextIds[i]))) return;
    const writeLocal = (ids) => {
      setAssignments((a) => {
        const n = Object.assign({}, a);
        if (ids.length) n[key] = ids;
        else delete n[key];
        return n;
      });
      setSessions((s) => s && s.map((x) => String(x.sessionId) === key ? Object.assign({}, x, { tags: ids }) : x));
    };
    writeLocal(nextIds);
    setTagBusy(key);
    try {
      const r = await postJSON("/archived-sessions/tags/set", { sessionId: sid, tagIds: nextIds });
      const row = r && r.assignments && Array.isArray(r.assignments[key]) ? r.assignments[key].map(String) : nextIds.map(String);
      writeLocal(row);
    } catch (e) {
      writeLocal(prev);
      showToast("\u6807\u7B7E\u8BBE\u7F6E\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setTagBusy(null);
    }
  };
  const toggleTagFor = (sid, tagId) => {
    if (tagBusy !== null) return;
    const key = String(sid);
    const cur = Array.isArray(assignments[key]) ? assignments[key] : [];
    const has = cur.some((t) => String(t) === String(tagId));
    const next = has ? cur.filter((t) => String(t) !== String(tagId)) : cur.concat(String(tagId));
    setSessionTags(sid, next);
  };
  const createTagAndAttach = async (sid) => {
    const name = cardTagName.trim();
    if (!name || tagBusy !== null) return;
    setTagBusy(String(sid));
    let fresh = null;
    try {
      const r = await postJSON("/archived-sessions/tags/create", { name });
      if (r && r.tag && r.tag.id != null) fresh = r.tag;
      else throw new Error("\u670D\u52A1\u7AEF\u672A\u8FD4\u56DE\u65B0\u6807\u7B7E");
    } catch (e) {
      showToast("\u65B0\u5EFA\u6807\u7B7E\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    }
    if (!fresh) {
      setTagBusy(null);
      return;
    }
    setTagDefs((d) => d.some((t) => String(t.id) === String(fresh.id)) ? d : d.concat(fresh));
    const cur = Array.isArray(assignments[String(sid)]) ? assignments[String(sid)].slice() : [];
    setCardTagName("");
    await setSessionTags(sid, cur.concat(String(fresh.id)));
  };
  const createTag = async () => {
    const name = mgrTagName.trim();
    if (!name || mgrBusy) return;
    setMgrBusy(true);
    try {
      const r = await postJSON("/archived-sessions/tags/create", { name });
      if (r && r.tag && r.tag.id != null) {
        const fresh = r.tag;
        setTagDefs((d) => d.some((t) => String(t.id) === String(fresh.id)) ? d : d.concat(fresh));
        setMgrTagName("");
      }
    } catch (e) {
      showToast("\u65B0\u5EFA\u6807\u7B7E\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setMgrBusy(false);
    }
  };
  const commitTagRename = async (tag) => {
    const name = renameTagValue.trim();
    if (!name || mgrBusy) {
      setRenamingTagId(null);
      return;
    }
    if (name === tag.name) {
      setRenamingTagId(null);
      return;
    }
    setMgrBusy(true);
    try {
      await postJSON("/archived-sessions/tags/rename", { id: tag.id, name });
      setTagDefs((d) => d.map((t) => String(t.id) === String(tag.id) ? Object.assign({}, t, { name }) : t));
      setRenamingTagId(null);
    } catch (e) {
      showToast("\u91CD\u547D\u540D\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setMgrBusy(false);
    }
  };
  const deleteTag = async (tag) => {
    if (mgrBusy) return;
    if (!window.confirm(tagDeleteConfirm(tag.name))) return;
    setMgrBusy(true);
    try {
      await postJSON("/archived-sessions/tags/delete", { id: tag.id });
      const gone = String(tag.id);
      setTagDefs((d) => d.filter((t) => String(t.id) !== gone));
      setAssignments((a) => {
        const n = {};
        for (const [sid, ids] of Object.entries(a)) {
          const kept = (Array.isArray(ids) ? ids : []).filter((id) => String(id) !== gone);
          if (kept.length) n[sid] = kept;
        }
        return n;
      });
      setSessions((s) => s && s.map((x) => {
        const curT = Array.isArray(x.tags) ? x.tags : [];
        if (!curT.some((id) => String(id) === gone)) return x;
        return Object.assign({}, x, { tags: curT.filter((id) => String(id) !== gone) });
      }));
      if (tagFilterRef.current === gone) setTagFilter("");
      setMergeTarget((m) => {
        const n = Object.assign({}, m);
        delete n[gone];
        return n;
      });
    } catch (e) {
      showToast("\u5220\u9664\u6807\u7B7E\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setMgrBusy(false);
    }
  };
  const mergeTag = async (from) => {
    const toId = mergeTarget[String(from.id)];
    if (!toId || mgrBusy) return;
    setMgrBusy(true);
    try {
      await postJSON("/archived-sessions/tags/merge", { fromId: from.id, toId });
      const gone = String(from.id);
      setTagDefs((d) => d.filter((t) => String(t.id) !== gone));
      setAssignments((a) => {
        const n = {};
        for (const [sid, ids] of Object.entries(a)) {
          const kept = [];
          const seen = /* @__PURE__ */ new Set();
          for (const id of Array.isArray(ids) ? ids : []) {
            const v = String(id) === gone ? String(toId) : String(id);
            if (seen.has(v)) continue;
            seen.add(v);
            kept.push(v);
          }
          if (kept.length) n[sid] = kept;
        }
        return n;
      });
      if (tagFilterRef.current === gone) setTagFilter(String(toId));
      setMergeTarget((m) => {
        const n = Object.assign({}, m);
        delete n[gone];
        return n;
      });
      setSessions((s) => s && s.map((x) => {
        const curT = Array.isArray(x.tags) ? x.tags : [];
        if (!curT.some((id) => String(id) === gone)) return x;
        const nextT = [];
        const seenT = /* @__PURE__ */ new Set();
        for (const id of curT) {
          const v = String(id) === gone ? String(toId) : String(id);
          if (seenT.has(v)) continue;
          seenT.add(v);
          nextT.push(v);
        }
        return Object.assign({}, x, { tags: nextT });
      }));
      showToast(`\u5DF2\u5E76\u5165\u300C${tagMap.get(String(toId)) || "\u76EE\u6807\u6807\u7B7E"}\u300D`);
    } catch (e) {
      showToast("\u5408\u5E76\u6807\u7B7E\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setMgrBusy(false);
    }
  };
  const saveCurrentFilter = async () => {
    const name = saveFilterName.trim();
    if (!name || mgrBusy) return;
    setMgrBusy(true);
    try {
      const r = await postJSON("/archived-sessions/filters/save", {
        name,
        filters: filterSnapshotOf({ filter, workspaceFilter, sortBy, tagFilter })
      });
      if (r && r.item) setSavedFilters((l) => l.some((x) => String(x.id) === String(r.item.id)) ? l : l.concat(r.item));
      setSaveFilterOpen(false);
      setSaveFilterName("");
      showToast(`\u5DF2\u4FDD\u5B58\u7B5B\u9009\u300C${r && r.item && r.item.name || name}\u300D`);
    } catch (e) {
      showToast("\u4FDD\u5B58\u7B5B\u9009\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setMgrBusy(false);
    }
  };
  const applySavedFilter = (id) => {
    const key = String(id);
    setAppliedSavedId(key);
    if (!key) return;
    const item = savedFilters.find((x) => String(x.id) === key);
    if (!item) return;
    const shape = filterShapeFromSaved(item);
    const tagUnavailable = !!shape.tag && (!tagsReady || !tagMap.has(shape.tag));
    const degraded = shape.degraded.slice();
    if (tagUnavailable) degraded.push("tag");
    setFilter(shape.view);
    clearSel();
    setConfirmBatch(false);
    if (shape.view === "starred" || shape.view === "empty" || shape.view === "trash") setMoreOpen(true);
    setWorkspaceFilter(shape.workspace);
    setSortBy(shape.sort);
    setTagFilter(tagUnavailable ? "" : shape.tag);
    if (degraded.length) {
      const labels = { view: "\u89C6\u56FE", workspace: "\u5DE5\u4F5C\u533A", sort: "\u6392\u5E8F", tag: "\u6807\u7B7E" };
      showToast(`\u5DF2\u5E94\u7528\u7B5B\u9009\u300C${item.name}\u300D\uFF0C\u4F46\u5176\u4E2D ${[...new Set(degraded)].map((k) => labels[k] || k).join("\u3001")} \u6761\u4EF6\u5DF2\u5931\u6548\u5E76\u56DE\u843D\u9ED8\u8BA4`, "err");
    }
  };
  const deleteSavedFilter = async (id) => {
    if (mgrBusy) return;
    setMgrBusy(true);
    try {
      await postJSON("/archived-sessions/filters/delete", { ids: [id] });
      setSavedFilters((l) => l.filter((x) => String(x.id) !== String(id)));
      if (String(appliedSavedId) === String(id)) setAppliedSavedId("");
    } catch (e) {
      showToast("\u5220\u9664\u5DF2\u5B58\u7B5B\u9009\u5931\u8D25\uFF1A" + String(e && e.message || e), "err");
    } finally {
      setMgrBusy(false);
    }
  };
  const loadLineage = () => postJSON("/archived-sessions/sidebar-state", {}).then((r) => setLineage(r && r.lineage || {})).catch(() => {
  });
  const showToast = (msg, kind) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ msg, kind: kind === "err" ? "err" : "ok" });
    timer.current = setTimeout(() => setToast(null), toastDurationFor(msg, kind));
  };
  const copyBuildStamp = async () => {
    const full = String(capabilities && capabilities.buildStamp || "");
    if (!full) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(full);
        showToast("\u5DF2\u590D\u5236\u5B8C\u6574\u7248\u672C\u53F7 " + full, "ok");
        return;
      }
      throw new Error("clipboard unavailable");
    } catch (e) {
      try {
        const ta = document.createElement("textarea");
        ta.value = full;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (!ok) throw new Error("execCommand failed");
        showToast("\u5DF2\u590D\u5236\u5B8C\u6574\u7248\u672C\u53F7 " + full, "ok");
      } catch (e2) {
        showToast("\u590D\u5236\u5931\u8D25\uFF0C\u5B8C\u6574\u7248\u672C\u53F7\uFF1A" + full, "err");
      }
    }
  };
  const copiedTimer = (0, import_react.useRef)(null);
  const [copiedId, setCopiedId] = (0, import_react.useState)(null);
  const copySessionId = (id) => {
    const markCopied = () => {
      setCopiedId(id);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopiedId(null), 1400);
    };
    const viaExecCommand = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = id;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        if (ok) markCopied();
        else showToast("\u590D\u5236\u5931\u8D25\uFF0C\u5B8C\u6574 ID\uFF1A" + id, "err");
      } catch (e) {
        showToast("\u590D\u5236\u5931\u8D25\uFF0C\u5B8C\u6574 ID\uFF1A" + id, "err");
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(id).then(markCopied).catch(viaExecCommand);
    } else viaExecCommand();
  };
  const refresh = () => {
    setError(null);
    Promise.all([
      postJSON("/archived-sessions/sessions", {}),
      postJSON("/archived-sessions/workspaces", {}),
      postJSON("/archived-sessions/capabilities", {})
    ]).then(([s, works, caps]) => {
      const purged = dsmLoadPurged();
      const visible = (s.items || []).filter((x) => !purged.has(String(x.sessionId)));
      setSessions(visible);
      setWorkspaces(works.items || []);
      setCapabilities(caps || null);
      if (caps && caps.buildStamp) console.info("[dsh-sessions-manager] host build:", caps.buildStamp);
      setSelected({});
      setDelTarget(null);
      setConfirmBatch(false);
      loadLineage();
      if (!targetWs && works.items && works.items.length) setTargetWs(works.items[0].workspaceId);
      loadTrash();
      loadTags();
      loadSavedFilters();
      postJSON("/archived-sessions/pending-moves", {}).then((q) => setPendingQueue(q && q.items || [])).catch(() => {
      });
      if (storageOpen) loadStorage();
      else storageDirty.current = true;
    }).catch((e) => setError(String(e && e.message || e)));
  };
  (0, import_react.useEffect)(() => {
    refresh();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const refreshRef = (0, import_react.useRef)(null);
  refreshRef.current = refresh;
  (0, import_react.useEffect)(() => dsmOnWarmDone(() => {
    if (refreshRef.current) refreshRef.current();
  }), []);
  (0, import_react.useEffect)(() => dsmOnNotice((text, kind) => showToast(text, kind)), []);
  (0, import_react.useEffect)(() => {
    try {
      localStorage.setItem(PANEL_PREFS_KEY, JSON.stringify({ filter, workspaceFilter, sortBy, groupByLineage }));
    } catch (e) {
    }
  }, [filter, workspaceFilter, sortBy, groupByLineage]);
  (0, import_react.useEffect)(() => {
    loadAutoArchive();
  }, []);
  const toggleStar = async (it) => {
    const next = !it.starred;
    setSessions((s) => s && s.map((x) => x.sessionId === it.sessionId ? { ...x, starred: next } : x));
    try {
      await postJSON("/archived-sessions/star/set", { sessionId: it.sessionId, starred: next });
    } catch (e) {
      setSessions((s) => s && s.map((x) => x.sessionId === it.sessionId ? { ...x, starred: !next } : x));
      showToast("\u6536\u85CF\u5931\u8D25\uFF1A" + String(e && e.message || e));
    }
  };
  const exportMarkdown = async (it) => {
    if (mdBusy) return;
    setMdBusy(it.sessionId);
    try {
      const res = await fetch("/archived-sessions/export-md?sessionId=" + encodeURIComponent(it.sessionId));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dsh-session-" + it.sessionId + ".md";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("\u5DF2\u5BFC\u51FA Markdown");
    } catch (e) {
      showToast("\u5BFC\u51FA\u5931\u8D25\uFF1A" + String(e && e.message || e));
    } finally {
      setMdBusy(null);
    }
  };
  (0, import_react.useEffect)(() => {
    if (openDetails === null || zipChecked.current) return;
    zipChecked.current = true;
    fetch("/api/session.export?sessionId=probe&includeDescendants=false", { method: "HEAD" }).then((res) => setZipOk(res.status !== 501)).catch(() => setZipOk(true));
  }, [openDetails]);
  (0, import_react.useEffect)(() => {
    if (openMenu === null) return;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpenMenu(null);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);
  (0, import_react.useEffect)(() => {
    if (!delTarget && !purgeTarget) return;
    const previous = document.activeElement;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setDelTarget(null);
        setPurgeTarget(null);
      }
    };
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(() => dialogRef.current && dialogRef.current.querySelector("button")?.focus());
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [delTarget, purgeTarget]);
  const wsPath = (id) => {
    const w = workspaces.find((x) => x.workspaceId === id);
    return w ? w.path : "";
  };
  const actionCapability = (name, legacy) => {
    const source = capabilities && capabilities.actions;
    return source && (source[name] || legacy && source[legacy]) || { available: false, reason: "\u6B63\u5728\u68C0\u67E5\u5F53\u524D DSH \u7684\u517C\u5BB9\u80FD\u529B\u2026" };
  };
  const canPurge = actionCapability("physicalPurge", "purge");
  const canMove = actionCapability("relocateSession", "move");
  const canRestoreTrash = actionCapability("restoreIndexedSession", "restoreTrash");
  const isSubagentItem = (0, import_react.useCallback)((item) => {
    const li = item ? lineage[String(item.sessionId)] : null;
    return !!(li && li.origin === "subagent");
  }, [lineage]);
  const { archivedAll, activeAll, starredAll, emptyAll } = (0, import_react.useMemo)(() => ({
    archivedAll: sessions ? sessions.filter((x) => x.archived) : [],
    activeAll: sessions ? sessions.filter((x) => !x.archived) : [],
    starredAll: starredOf(sessions),
    // issue #6 之三：空白会话单分一类。空白判定来自宿主血缘快照（sizeBytes 阈值
    // 实测校准），与侧栏「空白」标记同源——两处永远不会各说各话。
    emptyAll: sessions ? sessions.filter((x) => {
      const li = lineage[String(x.sessionId)];
      return !!(li && li.empty);
    }) : []
  }), [sessions, lineage]);
  const topOnly = (0, import_react.useCallback)((arr) => groupByLineage ? arr.filter((x) => !isSubagentItem(x)) : arr, [groupByLineage, isSubagentItem]);
  const archivedList = (0, import_react.useMemo)(() => topOnly(archivedAll), [topOnly, archivedAll]);
  const activeList = (0, import_react.useMemo)(() => topOnly(activeAll), [topOnly, activeAll]);
  const starredList = (0, import_react.useMemo)(() => topOnly(starredAll), [topOnly, starredAll]);
  const emptyList = (0, import_react.useMemo)(() => topOnly(emptyAll), [topOnly, emptyAll]);
  const totalTopCount = (0, import_react.useMemo)(() => topOnly(sessions || []).length, [topOnly, sessions]);
  const list = (0, import_react.useMemo)(() => {
    if (filter === "trash") return [];
    const base = filter === "archived" ? archivedAll : filter === "active" ? activeAll : filter === "starred" ? starredAll : filter === "empty" ? emptyAll : sessions || [];
    const tagPassed = applyTagFilter(base, tagsReady ? tagFilter : "");
    const needle = query.trim().toLocaleLowerCase();
    const filtered = tagPassed.filter((item) => {
      if (!matchWorkspaceFilter(item, workspaceFilter)) return false;
      if (!needle) return true;
      return [effectiveTitleOf(item, dsmAuthoritativeTitles), item.sessionId, item.workspaceTitle, item.workspacePath].some((value) => String(value || "").toLocaleLowerCase().includes(needle));
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === "oldest") return Number(a.createdAt || 0) - Number(b.createdAt || 0);
      if (sortBy === "title") return effectiveTitleOf(a, dsmAuthoritativeTitles).localeCompare(effectiveTitleOf(b, dsmAuthoritativeTitles), "zh-CN");
      return Number(b.createdAt || 0) - Number(a.createdAt || 0);
    });
  }, [sessions, archivedAll, activeAll, starredAll, emptyAll, filter, query, workspaceFilter, sortBy, tagFilter, tagsReady]);
  const selIds = Object.keys(selected).filter((k) => selected[k]);
  const showSessionList = filter !== "trash";
  const { topList, kidsOf, foldedCount, branchGroupsOf, branchFolded, branchGroupCount, orphanSubagents } = (0, import_react.useMemo)(() => {
    if (!groupByLineage) return { topList: list, kidsOf: /* @__PURE__ */ new Map(), foldedCount: 0, branchGroupsOf: /* @__PURE__ */ new Map(), branchFolded: 0, branchGroupCount: 0, orphanSubagents: [] };
    const kids = foldSubagents(list, lineage);
    const br = foldBranches(kids.topList, lineage);
    const { rows, orphans } = foldOrphanSubagents(br.topList, lineage);
    return { topList: rows, kidsOf: kids.kidsOf, foldedCount: kids.foldedCount, branchGroupsOf: br.branchGroupsOf, branchFolded: br.foldedCount, branchGroupCount: br.groupCount, orphanSubagents: orphans };
  }, [list, lineage, groupByLineage]);
  const matchIds = (0, import_react.useMemo)(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return null;
    return new Set((sessions || []).filter((item) => [effectiveTitleOf(item, dsmAuthoritativeTitles), item.sessionId, item.workspaceTitle, item.workspacePath].some((v) => String(v || "").toLocaleLowerCase().includes(needle))).map((i) => String(i.sessionId)));
  }, [sessions, query]);
  const kidsHit = (parentId) => !!(matchIds && (kidsOf.get(String(parentId)) || []).some((k) => matchIds.has(String(k.sessionId))));
  const branchHit = (rootId) => !!(matchIds && (branchGroupsOf.get(String(rootId)) || []).some((m) => matchIds.has(String(m.sessionId))));
  const orphanHit = !!(matchIds && orphanSubagents.some((k) => matchIds.has(String(k.sessionId))));
  const orphanOpen = openOrphans || orphanHit;
  const syntheticCount = groupByLineage ? topList.reduce((n, it) => n + (it && it.syntheticRoot ? 1 : 0), 0) : 0;
  const kidsBadge = (sessionId) => {
    if (!groupByLineage) return null;
    const kids = kidsOf.get(String(sessionId)) || [];
    if (!kids.length) return null;
    const open = !!openKids[sessionId] || kidsHit(sessionId);
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
      "button",
      {
        type: "button",
        className: "dsm-kids-toggle",
        "aria-expanded": open,
        title: (open ? "\u6536\u8D77" : "\u5C55\u5F00") + " " + kids.length + " \u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD",
        onClick: () => setOpenKids((s) => ({ ...s, [sessionId]: !s[sessionId] })),
        children: [
          open ? "\u25BE" : "\u25B8",
          " ",
          kids.length,
          " \u5B50\u4EE3\u7406"
        ]
      }
    );
  };
  const sessionsById = (0, import_react.useMemo)(() => new Map((sessions || []).map((x) => [String(x.sessionId), x])), [sessions]);
  const delCascadeCount = (0, import_react.useMemo)(() => {
    if (!delTarget) return 0;
    const childMap = /* @__PURE__ */ new Map();
    for (const [id, li] of Object.entries(lineage || {})) {
      if (!li || li.origin !== "subagent" || !li.parentSession) continue;
      const p = String(li.parentSession);
      if (!childMap.has(p)) childMap.set(p, []);
      childMap.get(p).push(String(id));
    }
    const seen = /* @__PURE__ */ new Set([String(delTarget.sessionId)]);
    const queue = [String(delTarget.sessionId)];
    let n = 0;
    while (queue.length) {
      const cur = queue.shift();
      for (const kid of childMap.get(cur) || []) {
        if (seen.has(kid)) continue;
        seen.add(kid);
        n++;
        queue.push(kid);
      }
    }
    return n;
  }, [delTarget, lineage]);
  const branchBadge = (sessionId) => {
    const li = lineage[String(sessionId)];
    if (!li || li.origin === "subagent" || !li.parentSession) return null;
    const parent = sessionsById.get(String(li.parentSession));
    const label = parent && parent.title ? `\u5206\u652F\u4E8E\uFF1A${parent.title}` : `\u5206\u652F\u4F1A\u8BDD\uFF08\u6765\u6E90\uFF1A${shortId(li.parentSession)}\uFF09`;
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-branch-chip", title: label, children: "\u2442 \u5206\u652F" });
  };
  const emptyBadge = (sessionId) => {
    const li = lineage[String(sessionId)];
    if (!li || !li.empty) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-empty-chip", title: "\u65E0\u5185\u5BB9\u7684\u7A7A\u767D\u4F1A\u8BDD", children: "\u7A7A\u767D" });
  };
  const tagChips = (sessionId) => {
    if (!tagsReady) return null;
    const ids = Array.isArray(assignments[String(sessionId)]) ? assignments[String(sessionId)] : [];
    const names = [];
    for (const id of ids) {
      const n = tagMap.get(String(id));
      if (n) names.push(n);
    }
    if (!names.length) return null;
    const shown = names.slice(0, 3);
    const rest = names.slice(3);
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      shown.map((n, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-tagchip", title: "\u6807\u7B7E\uFF1A" + n, children: n }, i)),
      rest.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-tagchip dsm-tagchip-more", title: "\u53E6\u6709\u6807\u7B7E\uFF1A" + rest.join("\u3001"), children: [
        "+",
        rest.length
      ] })
    ] });
  };
  const renderKids = (parentId, depth) => {
    const kids = kidsOf.get(String(parentId)) || [];
    if (!kids.length || !(openKids[parentId] || kidsHit(parentId))) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-kids", children: kids.map((k) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-kid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-kid-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-kid-name", title: k.title || k.sessionId, children: k.title || "(\u65E0\u6807\u9898)" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-meta", children: [
          k.archived ? "\u5DF2\u5F52\u6863" : "\u6D3B\u52A8",
          fmtDate(k.createdAt) ? ` \xB7 ${fmtDate(k.createdAt)}` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-acts", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, title: "\u5207\u6362\u5230\u8FD9\u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD\uFF08\u8BBE\u7F6E\u9762\u677F\u6321\u7740\u4F1A\u8BDD\u533A\uFF0C\u5173\u6389\u5373\u53EF\u770B\u5230\uFF09", onClick: async () => {
            const name = k.title || String(k.sessionId).slice(0, 8) + "\u2026";
            const res = await dsmOpenSessionById(k.sessionId, parentId);
            const msg = openSubagentToast(res, name, "panel");
            showToast(msg.text, msg.kind);
          }, children: "\u6253\u5F00" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, onClick: () => act(k.archived ? "restore" : "archive", k), children: k.archived ? "\u6062\u590D" : "\u5F52\u6863" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: busy !== null, title: "\u79FB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u56DE\u6536\u7AD9\u6062\u590D", onClick: () => setDelTarget(k), children: "\u5220\u9664" })
        ] })
      ] }),
      (depth || 0) < 4 && renderKids(k.sessionId, (depth || 0) + 1)
    ] }, k.sessionId)) });
  };
  const branchGroupBadge = (sessionId) => {
    if (!groupByLineage) return null;
    const members = branchGroupsOf.get(String(sessionId)) || [];
    if (!members.length) return null;
    const open = !!openBranches[sessionId] || branchHit(sessionId);
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
      "button",
      {
        type: "button",
        className: "dsm-kids-toggle",
        "aria-expanded": open,
        title: (open ? "\u6536\u8D77 " : "\u5C55\u5F00 ") + members.length + " \u4E2A\u5206\u652F\u4F1A\u8BDD",
        onClick: () => toggleBranch(sessionId),
        children: [
          open ? "\u25BE" : "\u25B8",
          " ",
          members.length,
          " \u5206\u652F"
        ]
      }
    );
  };
  const renderBranchGroup = (rootId) => {
    const members = branchGroupsOf.get(String(rootId)) || [];
    if (!members.length || !(openBranches[rootId] || branchHit(rootId))) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-kids", "aria-label": "\u5206\u652F\u4F1A\u8BDD", children: members.map((k) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-kid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-kid-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-kid-name", title: k.title || k.sessionId, children: k.title || "(\u65E0\u6807\u9898)" }),
        branchBadge(k.sessionId),
        emptyBadge(k.sessionId),
        kidsBadge(k.sessionId),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-meta", children: [
          k.archived ? "\u5DF2\u5F52\u6863" : "\u6D3B\u52A8",
          fmtDate(k.createdAt) ? ` \xB7 ${fmtDate(k.createdAt)}` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-acts", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, title: "\u5207\u6362\u5230\u8FD9\u4E2A\u5206\u652F\u4F1A\u8BDD\uFF08\u8BBE\u7F6E\u9762\u677F\u6321\u7740\u4F1A\u8BDD\u533A\uFF0C\u5173\u6389\u5373\u53EF\u770B\u5230\uFF09", onClick: async () => {
            const name = k.title || String(k.sessionId).slice(0, 8) + "\u2026";
            const li = lineage[String(k.sessionId)];
            const res = await dsmOpenSessionById(k.sessionId, li && li.parentSession || rootId);
            const msg = openSubagentToast(res, name, "panel");
            showToast(msg.text, msg.kind);
          }, children: "\u6253\u5F00" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, onClick: () => act(k.archived ? "restore" : "archive", k), children: k.archived ? "\u6062\u590D" : "\u5F52\u6863" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: busy !== null, title: "\u79FB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u56DE\u6536\u7AD9\u6062\u590D", onClick: () => setDelTarget(k), children: "\u5220\u9664" })
        ] })
      ] }),
      renderKids(k.sessionId, 1)
    ] }, k.sessionId)) });
  };
  const toggle = (id) => setSelected((s) => ({ ...s, [id]: !s[id] }));
  const clearSel = () => setSelected({});
  const selectAll = () => {
    const o = {};
    topList.forEach((x) => {
      if (x && x.sessionId != null && !x.syntheticRoot) o[x.sessionId] = true;
    });
    setSelected(o);
  };
  const act = (action, it) => {
    if (busy) return;
    setBusy(it.sessionId);
    postJSON("/archived-sessions/" + action, { sessionId: it.sessionId }).then(() => {
      setBusy(null);
      const n = it.title || it.sessionId;
      showToast(action === "archive" ? `\u5DF2\u5F52\u6863\u300C${n}\u300D` : `\u5DF2\u6062\u590D\u300C${n}\u300D`);
      setSessions((s) => s && s.map((x) => x.sessionId === it.sessionId ? { ...x, archived: action === "archive" } : x));
    }).catch((e) => {
      setBusy(null);
      setError(String(e && e.message || e));
    });
  };
  const doDeleteConfirmed = () => {
    if (!delTarget || busy) return;
    setBusy(delTarget.sessionId);
    postJSON("/archived-sessions/delete", { sessionId: delTarget.sessionId, cascadeSubagents: cascadeSub }).then((r) => {
      setBusy(null);
      const n = delTarget.title || delTarget.sessionId;
      const cascaded = Number(r && r.cascaded || 0);
      showToast(`\u5DF2\u5220\u9664 ${n}${cascaded ? `\uFF08\u8FDE\u540C ${cascaded} \u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD\uFF09` : ""}\uFF08\u5DF2\u79FB\u5165\u56DE\u6536\u7AD9\uFF09`);
      const gone = /* @__PURE__ */ new Set([String(delTarget.sessionId), ...(r && r.cascadedIds || []).map(String)]);
      setDelTarget(null);
      setSessions((s) => s && s.filter((x) => !gone.has(String(x.sessionId))));
      loadTrash();
      dsmLoadTrashIds();
    }).catch((e) => {
      setBusy(null);
      setDelTarget(null);
      setError(String(e && e.message || e));
    });
  };
  const loadTrash = () => {
    postJSON("/archived-sessions/trash/list", {}).then((r) => {
      setTrash(r.items || []);
      setTrashSettings(r.settings || { retentionDays: 0 });
    }).catch(() => {
    });
  };
  const updateRetention = (days) => {
    setTrashBusy("__settings");
    postJSON("/archived-sessions/trash/settings", { retentionDays: Number(days) }).then((r) => {
      setTrashBusy(null);
      setTrashSettings(r.settings);
      showToast("\u5DF2\u66F4\u65B0\u81EA\u52A8\u6E05\u7406\u7B56\u7565");
    }).catch((e) => {
      setTrashBusy(null);
      setError(String(e && e.message || e));
    });
  };
  const verifyTrash = () => {
    setTrashBusy("__verify");
    postJSON("/archived-sessions/trash/verify", {}).then((r) => {
      setTrashBusy(null);
      setTrashCheck(r);
      if (r.missing) showToast(`\u53D1\u73B0 ${r.missing} \u6761\u65E5\u5FD7\u7F3A\u5931`);
      else if (r.unverified) showToast(`${r.unverified} \u6761\u65E5\u5FD7\u4F4D\u7F6E\u7531\u5F53\u524D Runtime \u7BA1\u7406\uFF0C\u65E0\u6CD5\u76F4\u63A5\u6838\u9A8C`);
      else showToast("\u56DE\u6536\u7AD9\u6821\u9A8C\u901A\u8FC7");
    }).catch((e) => {
      setTrashBusy(null);
      setError(String(e && e.message || e));
    });
  };
  const loadStorage = () => {
    setStorageBusy(true);
    setStorageError(null);
    postJSON("/archived-sessions/storage", { topN: 10 }).then((r) => {
      setStorageBusy(false);
      setStorage(r);
      storageDirty.current = false;
    }).catch((e) => {
      setStorageBusy(false);
      setStorageError(String(e && e.message || e));
    });
  };
  const applyAa = (r) => setAa({ settings: r.settings || { inactiveDays: 0, skipStarred: true }, lastRunAt: r.lastRunAt ?? null, lastArchivedCount: r.lastArchivedCount || 0 });
  const loadAutoArchive = () => {
    postJSON("/archived-sessions/auto-archive/settings", {}).then(applyAa).catch(() => {
    });
  };
  const updateAutoArchive = (patch) => {
    if (aaBusy) return;
    setAaBusy(true);
    postJSON("/archived-sessions/auto-archive/settings", patch).then((r) => {
      setAaBusy(false);
      applyAa(r);
      showToast("\u5DF2\u66F4\u65B0\u81EA\u52A8\u5F52\u6863\u7B56\u7565");
    }).catch((e) => {
      setAaBusy(false);
      setError(String(e && e.message || e));
    });
  };
  const runAutoArchive = () => {
    if (aaBusy) return;
    setAaBusy(true);
    postJSON("/archived-sessions/auto-archive/run", {}).then((r) => {
      setAaBusy(false);
      applyAa(r);
      const n = r.archived || 0;
      if (r.skipped === "disabled") showToast("\u81EA\u52A8\u5F52\u6863\u672A\u542F\u7528");
      else {
        showToast(`\u5DF2\u81EA\u52A8\u5F52\u6863 ${n} \u4E2A\u4F1A\u8BDD`);
        if (n > 0) refresh();
      }
    }).catch((e) => {
      setAaBusy(false);
      setError(String(e && e.message || e));
    });
  };
  const restoreTrash = (sid) => {
    if (trashBusy) return;
    setTrashBusy(sid);
    postJSON("/archived-sessions/trash/restore", { sessionId: sid }).then((r) => {
      setTrashBusy(null);
      const cascaded = Number(r && r.cascaded || 0);
      const base = r && r.workspaceGone ? "\u5DF2\u6062\u590D\u4F1A\u8BDD\uFF08\u539F\u5DE5\u4F5C\u533A\u5DF2\u5220\u9664\uFF0C\u4F1A\u8BDD\u6682\u5F52\u300C\u672A\u5206\u7EC4\u300D\uFF09" : "\u5DF2\u6062\u590D\u4F1A\u8BDD";
      showToast(base + (cascaded ? `\uFF0C\u8FDE\u540C ${cascaded} \u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD` : ""));
      loadTrash();
      refresh();
    }).catch((e) => {
      setTrashBusy(null);
      setError(String(e && e.message || e));
    });
  };
  const purgeTrash = (sid) => {
    if (trashBusy) return;
    setTrashBusy(sid);
    postJSON("/archived-sessions/trash/purge", { sessionId: sid }).then(() => {
      setTrashBusy(null);
      showToast("\u5DF2\u5F7B\u5E95\u5220\u9664");
      dsmMarkPurged([sid]);
      dsmLoadTrashIds();
      loadTrash();
    }).catch((e) => {
      setTrashBusy(null);
      setError(String(e && e.message || e));
    });
  };
  const purgeAllTrash = () => {
    if (trashBusy || !trash.length) return;
    setTrashBusy("__all");
    const all = trash.map((t) => t.sessionId);
    postJSON("/archived-sessions/trash/purge-many", { sessionIds: all }).then((result) => {
      setTrashBusy(null);
      const rows = result.results || [];
      const succeeded = rows.filter((item) => item.ok).map((item) => item.sessionId);
      const failed = rows.filter((item) => !item.ok);
      if (succeeded.length) dsmMarkPurged(succeeded);
      dsmLoadTrashIds();
      loadTrash();
      if (failed.length) {
        const first = failed[0];
        setError(`\u6E05\u7406\u5B8C\u6210 ${succeeded.length} \u6761\uFF0C\u5931\u8D25 ${failed.length} \u6761\uFF1A${first.error || first.sessionId}`);
      } else showToast("\u5DF2\u6E05\u7A7A\u56DE\u6536\u7AD9");
    }).catch((e) => {
      setTrashBusy(null);
      setError(String(e && e.message || e));
    });
  };
  const doMove = (it) => {
    if (!canMove.available) {
      setError(canMove.reason || "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u8DE8\u5DE5\u4F5C\u533A\u79FB\u52A8");
      return;
    }
    const targetPath = moveMode === "new" ? newPath.trim() : wsPath(targetWs);
    if (!targetPath) {
      setError("\u8BF7\u9009\u62E9\u5DF2\u6709\u5DE5\u4F5C\u533A\u6216\u8F93\u5165\u65B0\u7684\u76EE\u6807\u76EE\u5F55\u8DEF\u5F84");
      return;
    }
    setBusy(it.sessionId);
    setError(null);
    postActiveAware("/archived-sessions/move", { sessionId: it.sessionId, targetPath }).then((r) => {
      setBusy(null);
      setOpenMove(null);
      setMoveMode("existing");
      setNewPath("");
      if (r && r.queued) {
        showToast(r.notes && r.notes.length ? r.notes.join(" ") : "\u4F1A\u8BDD\u6B63\u88AB DSH \u6253\u5F00\uFF0C\u5DF2\u6392\u961F\u5F85\u79FB\u52A8\u3002", "err");
        setRetry(null);
        refresh();
        return;
      }
      showToast(`\u5DF2\u628A\u300C${it.title || it.sessionId}\u300D\u79FB\u5230 ${r.workspaceTitle || targetPath}`);
      if (Array.isArray(r.notes) && r.notes.length > 0) showToast(r.notes.join(" "), "err");
      setSessions((s) => s && s.map((x) => x.sessionId === it.sessionId ? { ...x, workspacePath: r.workspacePath || targetPath, workspaceTitle: r.workspaceTitle || targetPath } : x));
      setRetry(null);
    }).catch((e) => {
      setBusy(null);
      setError(String(e && e.message || e));
      setRetry(e && e.code === BUSY_CODE ? { run: () => doMove(it) } : null);
    });
  };
  const doBatch = (action) => {
    if (!selIds.length || busy) return;
    if (action === "delete-many") {
      if (!confirmBatch) {
        setConfirmBatch(true);
        return;
      }
      setConfirmBatch(false);
    }
    setBusy("__batch__");
    postJSON("/archived-sessions/" + action, { sessionIds: selIds }).then((r) => {
      setBusy(null);
      const n = r && (r.archived || r.restored || r.deleted) || selIds.length;
      const cascaded = Number(r && r.cascaded || 0);
      showToast(`\u5DF2\u5904\u7406 ${n} \u4E2A\u4F1A\u8BDD${cascaded ? `\uFF08\u8FDE\u540C ${cascaded} \u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD\uFF09` : ""}`);
      refresh();
    }).catch((e) => {
      setBusy(null);
      setConfirmBatch(false);
      setError(String(e && e.message || e));
    });
  };
  const doBatchMove = (retryIds) => {
    const ids = Array.isArray(retryIds) && retryIds.length ? retryIds : selIds;
    if (!ids.length || busy) return;
    if (!canMove.available) {
      setError(canMove.reason || "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u8DE8\u5DE5\u4F5C\u533A\u79FB\u52A8");
      return;
    }
    const targetPath = moveMode === "new" ? newPath.trim() : wsPath(targetWs);
    if (!targetPath) {
      setError("\u8BF7\u9009\u62E9\u5DF2\u6709\u5DE5\u4F5C\u533A\u6216\u8F93\u5165\u65B0\u7684\u76EE\u6807\u76EE\u5F55\u8DEF\u5F84");
      return;
    }
    setBusy("__batch__");
    setError(null);
    setRetry(null);
    postActiveAware("/archived-sessions/move-many", { sessionIds: ids, targetPath }).then((r) => {
      setBusy(null);
      setBatchMoveOpen(false);
      setMoveMode("existing");
      setNewPath("");
      const moved = r && r.moved || 0;
      const failed = r && Array.isArray(r.failed) ? r.failed : [];
      const queued = r && Array.isArray(r.queued) ? r.queued : [];
      if (queued.length) {
        showToast(`${queued.length} \u4E2A\u4F1A\u8BDD\u5DF2\u6392\u961F\uFF08\u6B63\u88AB DSH \u6253\u5F00\uFF09\uFF0C\u91CD\u542F DSH \u540E\u81EA\u52A8\u5B8C\u6210\uFF1B\u8BF7\u5148\u522B\u6253\u5F00\u5B83\u4EEC\u3002`, "err");
      }
      if (failed.length) {
        const firstReason = failed[0] && failed[0].error ? `\uFF0C\u9996\u4E2A\u539F\u56E0\uFF1A${failed[0].error.split("\n")[0]}` : "";
        setError(`\u5DF2\u79FB\u52A8 ${moved} \u4E2A\u4F1A\u8BDD\uFF0C${failed.length} \u4E2A\u5931\u8D25\uFF08${failed.map((f) => shortId(f.sessionId)).join("\u3001")}\uFF09${firstReason}`);
        const busyIds = failed.filter((f) => f.code === BUSY_CODE).map((f) => f.sessionId);
        setRetry(busyIds.length ? { run: () => doBatchMove(busyIds) } : null);
      } else if (moved > 0) {
        showToast(`\u5DF2\u628A ${moved} \u4E2A\u4F1A\u8BDD\u79FB\u5230 ${targetPath}`);
        setRetry(null);
      } else {
        setRetry(null);
      }
      clearSel();
      refresh();
    }).catch((e) => {
      setBusy(null);
      setError(String(e && e.message || e));
      setRetry(e && e.code === BUSY_CODE ? { run: () => doBatchMove(ids) } : null);
    });
  };
  const openMoveFor = (it) => {
    if (!canMove.available) {
      setError(canMove.reason || "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u8DE8\u5DE5\u4F5C\u533A\u79FB\u52A8");
      return;
    }
    if (openMove === it.sessionId) {
      setOpenMove(null);
      return;
    }
    setOpenTags(null);
    setTargetWs(workspaces.length ? targetWs || workspaces[0].workspaceId : "");
    setMoveMode("existing");
    setNewPath("");
    setOpenMove(it.sessionId);
  };
  const pickDirectory = async () => {
    if (!workspacesSvc || picking) return;
    setPicking(true);
    try {
      const p = await workspacesSvc.pickDirectory();
      if (p) {
        setNewPath(p);
        setMoveMode("new");
      }
    } catch (e) {
      setError(String(e && e.message || e));
    } finally {
      setPicking(false);
    }
  };
  const toggleDetails = (it) => {
    if (openDetails === it.sessionId) {
      setOpenDetails(null);
      return;
    }
    if (details[it.sessionId]) {
      setOpenDetails(it.sessionId);
      const at = detailsAt.current[it.sessionId] || 0;
      if (Date.now() - at > 3e4) {
        postJSON("/archived-sessions/details", { sessionId: it.sessionId }).then((d) => {
          detailsAt.current[it.sessionId] = Date.now();
          setDetails((m) => ({ ...m, [it.sessionId]: d }));
        }).catch(() => {
        });
      }
      return;
    }
    setDetailsLoading(it.sessionId);
    postJSON("/archived-sessions/details", { sessionId: it.sessionId }).then((d) => {
      detailsAt.current[it.sessionId] = Date.now();
      setDetails((m) => ({ ...m, [it.sessionId]: d }));
      setDetailsLoading(null);
      setOpenDetails(it.sessionId);
    }).catch((e) => {
      setDetailsLoading(null);
      setError(String(e && e.message || e));
    });
  };
  const workspaceTag = (it) => {
    if (it.hasWorkspace && it.workspaceGone) {
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "archv-wtag archv-wgone", title: (it.workspacePath || "") + "\uFF08\u539F\u5DE5\u4F5C\u533A\u5DF2\u5220\u9664\uFF09", children: [
        "\u5DE5\u4F5C\u533A\u5DF2\u5220 \xB7 ",
        pathName(it.workspacePath) || "?"
      ] });
    }
    const wName = it.workspaceTitle || pathName(it.workspacePath);
    if (wName) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-wtag", title: it.workspacePath || "", children: wName });
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-wtag", children: "\u672A\u5206\u7EC4" });
  };
  const openTagsFor = (it) => {
    if (!tagsReady) {
      showToast(tagsState === "failed" ? "\u6807\u7B7E\u6570\u636E\u672A\u80FD\u52A0\u8F7D\uFF0C\u6682\u65F6\u65E0\u6CD5\u7F16\u8F91\u6807\u7B7E\uFF1B\u91CD\u65B0\u6253\u5F00\u8BBE\u7F6E\u9762\u677F\u53EF\u91CD\u8BD5" : "\u6807\u7B7E\u6570\u636E\u8FD8\u5728\u52A0\u8F7D\u4E2D\uFF0C\u7A0D\u5019\u518D\u8BD5", "err");
      return;
    }
    if (openTags === it.sessionId) {
      setOpenTags(null);
      return;
    }
    setOpenMove(null);
    setCardTagName("");
    setOpenTags(it.sessionId);
  };
  const runMenu = (id, it) => {
    setOpenMenu(null);
    if (id === "restore") act("restore", it);
    else if (id === "archive") act("archive", it);
    else if (id === "delete") setDelTarget(it);
    else if (id === "move") openMoveFor(it);
    else if (id === "tags") openTagsFor(it);
    else if (id === "details") toggleDetails(it);
  };
  const rowMenu = (it) => {
    const items = it.archived ? [
      ["restore", "\u6062\u590D"],
      ["move", openMove === it.sessionId ? "\u6536\u8D77\u79FB\u52A8" : "\u79FB\u52A8"],
      ["tags", "\u6807\u7B7E"],
      ["details", openDetails === it.sessionId ? "\u6536\u8D77\u8BE6\u60C5" : "\u8BE6\u60C5"],
      ["delete", "\u5220\u9664"]
    ] : [["archive", "\u5F52\u6863"], ["move", "\u79FB\u52A8"], ["tags", openTags === it.sessionId ? "\u6536\u8D77\u6807\u7B7E" : "\u6807\u7B7E"], ["details", "\u8BE6\u60C5"], ["delete", "\u5220\u9664"]];
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { ref: openMenu === it.sessionId ? menuRef : null, className: "more-wrap", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "button",
        {
          type: "button",
          className: "more-btn",
          "aria-label": "\u66F4\u591A\u64CD\u4F5C",
          "aria-haspopup": "true",
          "aria-expanded": openMenu === it.sessionId,
          onClick: (e) => {
            e.stopPropagation();
            setOpenMenu(openMenu === it.sessionId ? null : it.sessionId);
          },
          children: "\u22EF"
        }
      ),
      openMenu === it.sessionId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "more-menu", role: "menu", children: items.map(([id, label]) => {
        const blocked = id === "move" && !canMove.available || id === "tags" && !tagsReady;
        const blockedTitle = id === "move" ? canMove.reason : id === "tags" ? tagsBlockedTitle : void 0;
        return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "button",
          {
            type: "button",
            role: "menuitem",
            className: "more-item" + (id === "delete" ? " more-item-danger" : ""),
            disabled: blocked,
            title: blocked ? blockedTitle : void 0,
            onClick: () => runMenu(id, it),
            children: label
          },
          id
        );
      }) })
    ] });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv", role: "region", "aria-label": "\u4F1A\u8BDD\u7BA1\u7406", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("style", { children: CSS }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: "archv-title", children: "\u4F1A\u8BDD\u7BA1\u7406" }),
      capabilities && capabilities.buildStamp ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "span",
        {
          className: "archv-stamp",
          role: "button",
          "aria-label": "\u590D\u5236\u5B8C\u6574\u7248\u672C\u53F7",
          title: capabilities.buildStamp,
          onClick: copyBuildStamp,
          children: [
            "v",
            String(capabilities.buildStamp).split("+")[0]
          ]
        }
      ) : null,
      sessions !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-count", title: groupByLineage ? "\u5B50\u4EE3\u7406\u4F1A\u8BDD\u6298\u53E0\u5728\u7236\u4F1A\u8BDD\u4E0B\uFF0C\u4E0D\u8BA1\u5165\u6B64\u6570" : void 0, "aria-label": `${totalTopCount} \u4E2A\u4F1A\u8BDD`, children: totalTopCount })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "archv-sub", children: "\u7EDF\u4E00\u7BA1\u7406\u5168\u90E8\u4F1A\u8BDD\uFF1A\u5F52\u6863 / \u6062\u590D / \u79FB\u52A8\u5230\u5176\u4ED6\u5DE5\u4F5C\u533A / \u4F1A\u8BDD\u8BE6\u60C5 / \u6279\u91CF\u64CD\u4F5C\uFF0C\u5220\u9664\u4F1A\u5148\u8FDB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u56DE\u6536\u7AD9\u5185\u6062\u590D\u6216\u5F7B\u5E95\u6E05\u7406\u3002" }),
    error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-err", role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: error }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "button",
        {
          type: "button",
          className: "archv-errretry",
          title: retry ? "\u628A\u521A\u624D\u5931\u8D25\u7684\u64CD\u4F5C\u539F\u6837\u518D\u505A\u4E00\u6B21\uFF08\u4F8B\u5982\u5148\u5207\u8D70\u88AB\u5360\u7528\u7684\u4F1A\u8BDD\u540E\u91CD\u8BD5\uFF09" : "\u91CD\u65B0\u52A0\u8F7D\u4F1A\u8BDD\u5217\u8868",
          onClick: () => {
            const run = retry && retry.run;
            setRetry(null);
            if (run) run();
            else refresh();
          },
          children: "\u91CD\u8BD5"
        }
      )
    ] }),
    sessions === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-skel", "aria-label": "\u52A0\u8F7D\u4E2D", children: [0, 1, 2].map((i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-skel-card" }, i)) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "sess-fwrap" + (moreOpen ? " sess-fmore-open" : "") + (filter === "starred" || filter === "empty" || filter === "trash" ? " sess-fsec-on" : ""), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-filter", role: "tablist", "aria-label": "\u4F1A\u8BDD\u7B5B\u9009", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", role: "tab", "aria-selected": filter === "all", className: "sess-fbtn" + (filter === "all" ? " sess-fbtn-on" : ""), onClick: () => {
          setFilter("all");
          clearSel();
          setConfirmBatch(false);
        }, children: [
          "\u5168\u90E8 (",
          totalTopCount,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", role: "tab", "aria-selected": filter === "active", className: "sess-fbtn" + (filter === "active" ? " sess-fbtn-on" : ""), onClick: () => {
          setFilter("active");
          clearSel();
          setConfirmBatch(false);
        }, children: [
          "\u6D3B\u52A8 (",
          activeList.length,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", role: "tab", "aria-selected": filter === "archived", className: "sess-fbtn" + (filter === "archived" ? " sess-fbtn-on" : ""), onClick: () => {
          setFilter("archived");
          clearSel();
          setConfirmBatch(false);
        }, children: [
          "\u5DF2\u5F52\u6863 (",
          archivedList.length,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "sess-fmore", role: "tablist", "aria-label": "\u66F4\u591A\u4F1A\u8BDD\u7B5B\u9009", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", role: "tab", "aria-selected": filter === "starred", className: "sess-fbtn" + (filter === "starred" ? " sess-fbtn-on" : ""), onClick: () => {
            setFilter("starred");
            clearSel();
            setConfirmBatch(false);
          }, children: [
            "\u5DF2\u6536\u85CF (",
            starredList.length,
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", role: "tab", "aria-selected": filter === "empty", className: "sess-fbtn" + (filter === "empty" ? " sess-fbtn-on" : ""), onClick: () => {
            setFilter("empty");
            clearSel();
            setConfirmBatch(false);
          }, children: [
            "\u7A7A\u767D (",
            emptyList.length,
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", role: "tab", "aria-selected": filter === "trash", className: "sess-fbtn" + (filter === "trash" ? " sess-fbtn-on" : ""), onClick: () => {
            setFilter("trash");
            clearSel();
            setConfirmBatch(false);
          }, children: [
            "\u56DE\u6536\u7AD9 (",
            trash.length,
            ")"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "sess-farrow", "aria-expanded": moreOpen, "aria-label": moreOpen ? "\u6536\u8D77\u66F4\u591A\u7B5B\u9009" : "\u5C55\u5F00\u66F4\u591A\u7B5B\u9009", title: moreOpen ? "\u6536\u8D77\u66F4\u591A\u7B5B\u9009" : "\u5C55\u5F00\u66F4\u591A\u7B5B\u9009\uFF08\u5DF2\u6536\u85CF / \u7A7A\u767D / \u56DE\u6536\u7AD9\uFF09", onClick: () => setMoreOpen(!moreOpen), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "12", height: "12", viewBox: "0 0 12 12", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 2l4 4-4 4", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }) }) })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "maint-bar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "archv-btn", "aria-expanded": storageOpen, onClick: () => {
          const next = !storageOpen;
          setStorageOpen(next);
          if (next && (!storage || storageDirty.current) && !storageBusy) loadStorage();
        }, children: [
          "\u5B58\u50A8\u5360\u7528",
          storage ? ` \xB7 ${fmtBytes(storage.totalBytes) || "0 B"}` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "button",
          {
            type: "button",
            className: "archv-btn",
            "aria-expanded": openTagMgr,
            disabled: !tagsReady && !openTagMgr,
            title: tagsReady ? "\u65B0\u5EFA / \u91CD\u547D\u540D / \u5408\u5E76 / \u5220\u9664\u6807\u7B7E" : tagsBlockedTitle,
            onClick: () => {
              setOpenTagMgr(!openTagMgr);
              setRenamingTagId(null);
            },
            children: [
              "\u6807\u7B7E\u7BA1\u7406",
              tagsReady && tagDefs.length ? ` (${tagDefs.length})` : ""
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "archv-btn" + (aa.settings.inactiveDays ? " archv-go" : ""), "aria-expanded": aaOpen, onClick: () => setAaOpen(!aaOpen), children: [
          "\u81EA\u52A8\u5F52\u6863",
          aa.settings.inactiveDays ? `\uFF1A${aa.settings.inactiveDays} \u5929\u672A\u6D3B\u8DC3` : "\uFF1A\u672A\u542F\u7528"
        ] }),
        aa.lastRunAt ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "maint-note", children: [
          "\u4E0A\u6B21\u68C0\u67E5 ",
          fmtDate(aa.lastRunAt),
          "\uFF0C\u5F52\u6863 ",
          aa.lastArchivedCount,
          " \u4E2A"
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "maint-note", children: "\u5C1A\u672A\u68C0\u67E5" })
      ] }),
      openTagMgr && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", "aria-label": "\u6807\u7B7E\u7BA1\u7406", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", { className: "mv-sheet-title", children: [
            "\u6807\u7B7E\u7BA1\u7406 \xB7 ",
            tagDefs.length
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED", onClick: () => {
            setOpenTagMgr(false);
            setRenamingTagId(null);
          }, children: "\xD7" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "dsm-tag-new", children: "\u65B0\u5EFA\u6807\u7B7E" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-browse-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "input",
              {
                id: "dsm-tag-new",
                type: "text",
                value: mgrTagName,
                disabled: mgrBusy,
                maxLength: 24,
                placeholder: "\u6807\u7B7E\u540D\uFF08\u4E0D\u80FD\u542B\u659C\u6760\uFF0C\u6700\u957F 24 \u5B57\uFF09",
                onChange: (e) => setMgrTagName(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    createTag();
                  }
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: mgrBusy || !mgrTagName.trim(), onClick: createTag, children: "\u65B0\u5EFA" })
          ] })
        ] }),
        tagDefs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u8FD8\u6CA1\u6709\u6807\u7B7E\u3002\u5728\u4E0A\u65B9\u8F93\u5165\u540D\u5B57\u5373\u53EF\u521B\u5EFA\uFF1B\u7ED9\u4F1A\u8BDD\u8D34\u6807\u7B7E\u4E5F\u53EF\u4EE5\u5728\u4F1A\u8BDD\u5361\u7247\u7684\u300C\u22EF \u2192 \u6807\u7B7E\u300D\u91CC\u8FDB\u884C\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: tagDefs.map((t) => {
          const others = tagDefs.filter((o) => String(o.id) !== String(t.id));
          return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-tagrow", children: renamingTagId === String(t.id) ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "input",
              {
                className: "dsm-tag-input",
                type: "text",
                value: renameTagValue,
                disabled: mgrBusy,
                maxLength: 24,
                "aria-label": "\u91CD\u547D\u540D\u6807\u7B7E " + t.name,
                autoFocus: true,
                onChange: (e) => setRenameTagValue(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitTagRename(t);
                  }
                  if (e.key === "Escape") setRenamingTagId(null);
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-tag-acts", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-go", disabled: mgrBusy || !renameTagValue.trim(), onClick: () => commitTagRename(t), children: "\u4FDD\u5B58" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: mgrBusy, onClick: () => setRenamingTagId(null), children: "\u53D6\u6D88" })
            ] })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-tag-name", title: t.name, children: t.name }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "maint-note", children: [
              tagUsage[String(t.id)] || 0,
              " \u4E2A\u4F1A\u8BDD"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-tag-acts", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: mgrBusy || renamingTagId !== null, title: "\u91CD\u547D\u540D\u8FD9\u4E2A\u6807\u7B7E", onClick: () => {
                setRenamingTagId(String(t.id));
                setRenameTagValue(t.name);
              }, children: "\u91CD\u547D\u540D" }),
              others.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                  "select",
                  {
                    "aria-label": "\u628A\u6807\u7B7E\u300C" + t.name + "\u300D\u5E76\u5165",
                    value: mergeTarget[String(t.id)] || "",
                    disabled: mgrBusy,
                    title: "\u628A\u8FD9\u4E2A\u6807\u7B7E\u7684\u6240\u6709\u4F1A\u8BDD\u5E76\u5165\u53E6\u4E00\u4E2A\u6807\u7B7E\uFF08\u5E76\u5165\u540E\u672C\u6807\u7B7E\u5220\u9664\uFF09",
                    onChange: (e) => setMergeTarget((m) => Object.assign({}, m, { [String(t.id)]: e.target.value })),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: "\u5E76\u5165\u2026" }),
                      others.map((o) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: String(o.id), children: o.name }, String(o.id)))
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: mgrBusy || !mergeTarget[String(t.id)], title: mergeTarget[String(t.id)] ? "\u786E\u8BA4\u5E76\u5165\u6240\u9009\u6807\u7B7E" : "\u5148\u5728\u5DE6\u4FA7\u9009\u62E9\u5E76\u5165\u7684\u76EE\u6807\u6807\u7B7E", onClick: () => mergeTag(t), children: "\u786E\u8BA4" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: mgrBusy, title: "\u5220\u9664\u6807\u7B7E\uFF08\u53EA\u5220\u6807\u7B7E\uFF0C\u4E0D\u4F1A\u5220\u9664\u4F1A\u8BDD\uFF09", onClick: () => deleteTag(t), children: "\u5220\u9664" })
            ] })
          ] }) }, String(t.id));
        }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u6807\u7B7E\u662F\u4F1A\u8BDD\u7684\u81EA\u5B9A\u4E49\u6807\u8BB0\uFF1A\u65B0\u5EFA\u3001\u91CD\u547D\u540D\u3001\u5408\u5E76\u3001\u5220\u9664\u90FD\u53EA\u6539\u6807\u8BB0\u672C\u8EAB\uFF0C\u4E0D\u4F1A\u5220\u9664\u6216\u79FB\u52A8\u4EFB\u4F55\u4F1A\u8BDD\u3002\u5355\u4E2A\u4F1A\u8BDD\u7684\u6807\u7B7E\u6570\u91CF\u4E0E\u6807\u7B7E\u603B\u6570\u90FD\u6709\u670D\u52A1\u7AEF\u4E0A\u9650\uFF0C\u8D85\u9650\u65F6\u4F1A\u63D0\u793A\u5E76\u81EA\u52A8\u56DE\u9000\u672C\u5730\u6539\u52A8\u3002" })
      ] }),
      pendingQueue.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", "aria-label": "\u5F85\u79FB\u52A8\u961F\u5217", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mv-sheet-head", children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", { className: "mv-sheet-title", children: [
          "\u5F85\u79FB\u52A8\u961F\u5217 \xB7 ",
          pendingQueue.length
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u8FD9\u4E9B\u4F1A\u8BDD\u6B63\u88AB DSH \u6253\u5F00\u7740\uFF0C\u5B98\u65B9\u53EA\u5728\u8FDB\u7A0B\u9000\u51FA\u65F6\u91CA\u653E\u5199\u6743\u9650\uFF1B\u91CA\u653E\u540E\u63D2\u4EF6\u4F1A\u81EA\u52A8\u5B8C\u6210\u79FB\u52A8\uFF0C\u4E5F\u53EF\u91CD\u542F DSH \u8BA9\u5B83\u5728\u542F\u52A8\u5934\u51E0\u79D2\u62A2\u5148\u8865\u8DD1\u3002" }),
        pendingQueue.map((q) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-kid-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-name", title: `${q.sessionId} \u2192 ${q.targetPath || ""}`, children: [
            shortId(q.sessionId),
            "\u2026 \u2192 ",
            pathTail(q.targetPath) || "\u76EE\u6807\u5DE5\u4F5C\u533A"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-acts", children: [
            Number.isSafeInteger(q.attempts) && q.attempts > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "maint-note", children: [
              "\u5DF2\u5931\u8D25 ",
              q.attempts,
              " \u6B21"
            ] }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", onClick: () => cancelQueuedMove(q.sessionId), children: "\u53D6\u6D88" })
          ] })
        ] }, String(q.sessionId)))
      ] }),
      aaOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", "aria-label": "\u81EA\u52A8\u5F52\u6863\u8BBE\u7F6E", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "mv-sheet-title", children: "\u81EA\u52A8\u5F52\u6863" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED", onClick: () => setAaOpen(false), children: "\xD7" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "dsm-aa-days", children: "\u5C06\u591A\u4E45\u672A\u6D3B\u8DC3\u7684\u4F1A\u8BDD\u81EA\u52A8\u5F52\u6863" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "dsm-aa-days", value: aa.settings.inactiveDays, disabled: aaBusy, onChange: (e) => updateAutoArchive({ inactiveDays: Number(e.target.value) }), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "0", children: "\u4E0D\u81EA\u52A8\u5F52\u6863" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "30", children: "30 \u5929\u672A\u6D3B\u8DC3" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "60", children: "60 \u5929\u672A\u6D3B\u8DC3" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "90", children: "90 \u5929\u672A\u6D3B\u8DC3" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "aa-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: aa.settings.skipStarred !== false, disabled: aaBusy, onChange: (e) => updateAutoArchive({ skipStarred: e.target.checked }) }),
          "\u8DF3\u8FC7\u5DF2\u6536\u85CF\u7684\u4F1A\u8BDD"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mv-foot", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: aaBusy || !aa.settings.inactiveDays, onClick: runAutoArchive, children: aaBusy ? "\u68C0\u67E5\u4E2D\u2026" : "\u7ACB\u5373\u68C0\u67E5" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u81EA\u52A8\u5F52\u6863\u53EA\u662F\u628A\u4F1A\u8BDD\u6536\u8FDB\u300C\u5DF2\u5F52\u6863\u300D\uFF0C\u4E0D\u5220\u9664\u4EFB\u4F55\u6570\u636E\uFF0C\u968F\u65F6\u53EF\u6062\u590D\u3002\u5F53\u524D\u6B63\u5728\u4F7F\u7528\u7684\u4F1A\u8BDD\u6C38\u8FDC\u4E0D\u4F1A\u88AB\u81EA\u52A8\u5F52\u6863\u3002\u68C0\u67E5\u5728\u6253\u5F00\u672C\u9762\u677F\u65F6\u89E6\u53D1\uFF0C\u6BCF\u5929\u6700\u591A\u4E00\u6B21\u3002" })
      ] }),
      storageOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", "aria-label": "\u5B58\u50A8\u5360\u7528", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "mv-sheet-title", children: "\u5B58\u50A8\u5360\u7528" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: storageBusy, onClick: loadStorage, children: storageBusy ? "\u7EDF\u8BA1\u4E2D\u2026" : "\u91CD\u65B0\u7EDF\u8BA1" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED", onClick: () => setStorageOpen(false), children: "\xD7" })
          ] })
        ] }),
        storageError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-err", role: "alert", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: storageError }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-errretry", onClick: loadStorage, children: "\u91CD\u8BD5" })
        ] }) : !storage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-empty", children: "\u7EDF\u8BA1\u4E2D\u2026" }) : storage.sessionCount === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-empty", children: "\u6682\u65E0\u4F1A\u8BDD\uFF0C\u6CA1\u6709\u53EF\u7EDF\u8BA1\u7684\u5B58\u50A8\u5360\u7528\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-storage-sum", children: [
            "\u5171 ",
            fmtBytes(storage.totalBytes) || "0 B",
            " \xB7 ",
            storage.sessionCount,
            " \u4E2A\u4F1A\u8BDD",
            storage.unknownSessions ? ` \xB7 ${storage.unknownSessions} \u4E2A\u5927\u5C0F\u672A\u77E5` : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-storage-list", children: storage.workspaces.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-storage-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-name", title: w.path || "\u672A\u5206\u7EC4", children: w.title || (w.path ? pathName(w.path) : "\u672A\u5206\u7EC4") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-bar", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-fill", style: { width: `${Math.round((w.share || 0) * 100)}%` } }) }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-size", children: fmtBytes(w.bytes) || "\u2014" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-storage-count", children: [
              w.sessions,
              " \u4E2A"
            ] })
          ] }, w.key)) }),
          storage.top.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-sec-t", children: "\u5360\u7528\u6700\u5927\u7684\u4F1A\u8BDD" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-storage-list", children: storage.top.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-storage-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-name", title: s.sessionId, children: s.title || s.sessionId }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-size", children: fmtBytes(s.sizeBytes) || "\u2014" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-storage-count", children: s.workspaceTitle || (s.workspacePath ? pathName(s.workspacePath) : "\u672A\u5206\u7EC4") })
            ] }, s.sessionId)) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u7EDF\u8BA1\u7684\u662F\u4F1A\u8BDD\u65E5\u5FD7\u6587\u4EF6\u7684\u78C1\u76D8\u5360\u7528\uFF08\u538B\u7F29\u540E\u7684\u5B9E\u9645\u5927\u5C0F\uFF09\uFF0C\u53EA\u8BFB\uFF0C\u4E0D\u4FEE\u6539\u4EFB\u4F55\u6570\u636E\u3002" })
        ] })
      ] }),
      showSessionList && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-tools sess-tools-5", "aria-label": "\u67E5\u627E\u548C\u6574\u7406\u4F1A\u8BDD", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "dsm-search", children: "\u641C\u7D22\u4F1A\u8BDD" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "dsm-search", type: "search", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "\u6807\u9898\u3001\u4F1A\u8BDD ID \u6216\u5DE5\u4F5C\u533A" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "dsm-workspace-filter", children: "\u5DE5\u4F5C\u533A" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "dsm-workspace-filter", value: workspaceFilter, onChange: (e) => setWorkspaceFilter(e.target.value), children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "all", children: "\u5168\u90E8\u5DE5\u4F5C\u533A" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: WS_UNGROUPED, children: "\u672A\u5206\u7EC4" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: WS_GONE, children: "\u5DE5\u4F5C\u533A\u5DF2\u5220" }),
              workspaces.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: w.path, children: w.title }, w.workspaceId)),
              workspaceFilter !== "all" && workspaceFilter !== WS_UNGROUPED && workspaceFilter !== WS_GONE && !workspaces.some((w) => w.path === workspaceFilter) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: workspaceFilter, children: [
                "\u5DF2\u5220\u5DE5\u4F5C\u533A \xB7 ",
                pathName(workspaceFilter) || "?"
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "dsm-tag-filter", children: "\u6807\u7B7E" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "select",
              {
                id: "dsm-tag-filter",
                value: tagFilter,
                disabled: !tagsReady,
                title: !tagsReady ? tagsBlockedTitle : tagFilter ? "\u5F53\u524D\u6309\u300C" + (tagMap.get(tagFilter) || "\u6240\u9009\u6807\u7B7E") + "\u300D\u7B5B\u9009\uFF1B\u591A\u9009\u7EC4\u5408\u53EF\u7528\u300C\u4FDD\u5B58\u5F53\u524D\u7B5B\u9009\u300D\u56FA\u5316" : "\u6309\u6807\u7B7E\u7B5B\u9009\uFF08\u5355\u9009\uFF09",
                onChange: (e) => setTagFilter(e.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: "\u5168\u90E8\u6807\u7B7E" }),
                  tagDefs.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: t.id, children: t.name }, t.id)),
                  tagFilter && !tagMap.has(tagFilter) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: tagFilter, children: "\uFF08\u5DF2\u5220\u6807\u7B7E\uFF09" })
                ]
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "dsm-sort", children: "\u6392\u5E8F" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "dsm-sort", value: sortBy, onChange: (e) => setSortBy(e.target.value), children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "newest", children: "\u6700\u65B0\u521B\u5EFA" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "oldest", children: "\u6700\u65E9\u521B\u5EFA" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "title", children: "\u6807\u9898 A\u2013Z" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "dsm-group", children: "\u5206\u7EC4" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "dsm-group", value: groupByLineage ? "lineage" : "flat", onChange: (e) => setGroupByLineage(e.target.value === "lineage"), title: "\u8840\u7F18\u5206\u7EC4\uFF1A\u5B50\u4EE3\u7406\u6298\u53E0\u3001\u5206\u652F\u805A\u62E2\u6210\u7EC4\uFF1B\u5E73\u94FA\uFF1A\u4E0E DSH \u539F\u751F\u4E00\u81F4\uFF0C\u5168\u90E8\u5E76\u5217", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "lineage", children: "\u8840\u7F18\uFF08\u6298\u53E0\uFF09" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "flat", children: "\u5E73\u94FA\uFF08\u5E76\u5217\uFF09" })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-results", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "sess-results-main", role: "status", children: [
            "\u663E\u793A ",
            topList.length - syntheticCount,
            " \u4E2A\u4F1A\u8BDD",
            foldedCount || branchFolded ? `\uFF0C\u53E6\u6709 ${[foldedCount ? `${foldedCount} \u4E2A\u5B50\u4EE3\u7406\u6298\u53E0\u5728\u7236\u4F1A\u8BDD\u4E0B` : "", branchFolded ? `${branchFolded} \u4E2A\u5206\u652F\u805A\u6210 ${branchGroupCount} \u7EC4` : ""].filter(Boolean).join("\u3001")}` : query || workspaceFilter !== "all" || tagFilter ? `\uFF0C\u5171 ${filter === "archived" ? archivedList.length : filter === "active" ? activeList.length : filter === "starred" ? starredList.length : filter === "empty" ? emptyList.length : totalTopCount} \u4E2A` : topList.length !== list.length ? `\uFF0C\u5171 ${list.length} \u4E2A` : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-fbar", children: [
            saveFilterOpen ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "input",
                {
                  type: "text",
                  value: saveFilterName,
                  maxLength: 40,
                  placeholder: "\u7B5B\u9009\u540D\u79F0",
                  "aria-label": "\u4E3A\u5F53\u524D\u7B5B\u9009\u547D\u540D",
                  autoFocus: true,
                  disabled: mgrBusy,
                  onChange: (e) => setSaveFilterName(e.target.value),
                  onKeyDown: (e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      saveCurrentFilter();
                    }
                    if (e.key === "Escape") {
                      setSaveFilterOpen(false);
                      setSaveFilterName("");
                    }
                  }
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-go", disabled: mgrBusy || !saveFilterName.trim(), onClick: saveCurrentFilter, children: "\u4FDD\u5B58" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: mgrBusy, onClick: () => {
                setSaveFilterOpen(false);
                setSaveFilterName("");
              }, children: "\u53D6\u6D88" })
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "button",
              {
                type: "button",
                className: "archv-btn",
                title: "\u628A\u5F53\u524D\u89C6\u56FE / \u5DE5\u4F5C\u533A / \u6807\u7B7E / \u6392\u5E8F\u5B58\u4E3A\u4E00\u4E2A\u53EF\u590D\u7528\u7684\u7B5B\u9009",
                onClick: () => {
                  setSaveFilterOpen(true);
                  setSaveFilterName("");
                },
                children: "\u4FDD\u5B58\u5F53\u524D\u7B5B\u9009"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "select",
              {
                "aria-label": "\u5DF2\u5B58\u7B5B\u9009",
                value: savedFilters.some((f) => String(f.id) === appliedSavedId) ? appliedSavedId : "",
                disabled: !savedFilters.length || mgrBusy,
                title: !savedFilters.length ? "\u8FD8\u6CA1\u6709\u5DF2\u5B58\u7B5B\u9009\uFF1B\u70B9\u5DE6\u4FA7\u300C\u4FDD\u5B58\u5F53\u524D\u7B5B\u9009\u300D\u521B\u5EFA" : "\u9009\u62E9\u4E00\u4E2A\u5DF2\u5B58\u7B5B\u9009\u5E76\u7ACB\u5373\u5E94\u7528\uFF1B\u9009\u4E2D\u540E\u53F3\u4FA7\u53EF\u5220\u9664",
                onChange: (e) => applySavedFilter(e.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: savedFilters.length ? "\u5DF2\u5B58\u7B5B\u9009\u2026" : "\u65E0\u5DF2\u5B58\u7B5B\u9009" }),
                  savedFilters.map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: f.id, children: f.name }, f.id))
                ]
              }
            ),
            appliedSavedId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "button",
              {
                type: "button",
                className: "archv-btn archv-del",
                disabled: mgrBusy,
                title: "\u5220\u9664\u5DF2\u5B58\u7B5B\u9009\u300C" + ((savedFilters.find((f) => String(f.id) === appliedSavedId) || {}).name || appliedSavedId) + "\u300D\uFF08\u53EA\u5220\u8FD9\u6761\u4FDD\u5B58\u7684\u7B5B\u9009\uFF0C\u4E0D\u52A8\u4F1A\u8BDD\uFF09",
                onClick: () => deleteSavedFilter(appliedSavedId),
                children: "\u5220\u9664"
              }
            )
          ] })
        ] })
      ] }),
      showSessionList && (topList.length > 0 || orphanSubagents.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-batch" + (selIds.length > 0 ? " sess-batch-pin" : ""), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "sess-btntext", children: selIds.length ? `\u5DF2\u9009 ${selIds.length} \u9879` : filter === "archived" ? `\u5171 ${archivedList.length} \u4E2A\u5F52\u6863\u4F1A\u8BDD` : filter === "starred" ? `\u5171 ${starredList.length} \u4E2A\u6536\u85CF\u4F1A\u8BDD` : `\u5171 ${totalTopCount} \u4E2A\u4F1A\u8BDD\uFF08\u6D3B\u52A8 ${activeList.length} / \u5DF2\u5F52\u6863 ${archivedList.length}\uFF09` }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: topList.length === 0, title: groupByLineage ? "\u9009\u4E2D\u5F53\u524D\u5217\u8868\u7684\u4F1A\u8BDD\u884C\uFF08\u6298\u53E0\u4E2D\u7684\u5B50\u4EE3\u7406\u4E0E\u5206\u652F\u6210\u5458\u4E0D\u4F1A\u88AB\u9009\u4E2D\uFF09" : void 0, onClick: selectAll, children: "\u5168\u9009" }),
        selIds.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          filter === "archived" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, onClick: () => doBatch("restore-many"), children: "\u6062\u590D\u6240\u9009" }),
          filter !== "archived" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, onClick: () => doBatch("archive-many"), children: "\u5F52\u6863\u6240\u9009" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: busy !== null, title: "\u79FB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u56DE\u6536\u7AD9\u6062\u590D", onClick: () => doBatch("delete-many"), children: confirmBatch ? "\u786E\u8BA4\u5220\u9664\u6240\u9009?" : "\u5220\u9664\u6240\u9009" }),
          canMove.available && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "button",
            {
              type: "button",
              className: "archv-btn",
              disabled: busy !== null,
              "aria-expanded": batchMoveOpen,
              onClick: () => setBatchMoveOpen(!batchMoveOpen),
              children: "\u79FB\u52A8\u6240\u9009\u2026"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", onClick: clearSel, children: "\u53D6\u6D88\u9009\u62E9" })
        ] }),
        selIds.length > 0 && batchMoveOpen && canMove.available && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", role: "region", "aria-label": "\u6279\u91CF\u79FB\u52A8\u5230\u5DE5\u4F5C\u533A", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", { className: "mv-sheet-title", children: [
              "\u6279\u91CF\u79FB\u52A8 ",
              selIds.length,
              " \u4E2A\u4F1A\u8BDD"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED", onClick: () => setBatchMoveOpen(false), children: "\xD7" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-seg", role: "tablist", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", role: "tab", "aria-selected": moveMode === "existing", className: "mv-segbtn" + (moveMode === "existing" ? " mv-segbtn-on" : ""), onClick: () => setMoveMode("existing"), children: "\u5DF2\u6709\u5DE5\u4F5C\u533A" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", role: "tab", "aria-selected": moveMode === "new", className: "mv-segbtn" + (moveMode === "new" ? " mv-segbtn-on" : ""), onClick: () => setMoveMode("new"), children: "\u65B0\u5EFA\u76EE\u5F55" })
          ] }),
          moveMode === "existing" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "mv-batch-ws", children: "\u76EE\u6807\u5DE5\u4F5C\u533A" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "mv-batch-ws", value: targetWs, onChange: (e) => setTargetWs(e.target.value), children: [
              workspaces.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: "\uFF08\u6682\u65E0\u5DE5\u4F5C\u533A\uFF09" }),
              workspaces.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: w.workspaceId, children: [
                w.title,
                " \xB7 ",
                w.path
              ] }, w.workspaceId))
            ] })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "mv-batch-path", children: "\u65B0\u5DE5\u4F5C\u533A\u76EE\u5F55\u8DEF\u5F84" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-browse-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "input",
                {
                  id: "mv-batch-path",
                  type: "text",
                  value: newPath,
                  onChange: (e) => setNewPath(e.target.value),
                  placeholder: "\u4F8B\u5982 /Users/you/Projects/demo \u6216 ~/demo"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "button",
                {
                  type: "button",
                  className: "archv-btn",
                  onClick: pickDirectory,
                  disabled: busy !== null || picking || !workspacesSvc,
                  title: !workspacesSvc ? "\u5F53\u524D\u8FD0\u884C\u73AF\u5883\u4E0D\u652F\u6301\u7CFB\u7EDF\u76EE\u5F55\u9009\u62E9" : "\u6253\u5F00\u7CFB\u7EDF\u76EE\u5F55\u9009\u62E9\u7A97\u53E3",
                  children: picking ? "\u9009\u62E9\u4E2D\u2026" : "\u6D4F\u89C8\u2026"
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-foot", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", onClick: () => setBatchMoveOpen(false), children: "\u53D6\u6D88" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "archv-btn archv-go", disabled: busy !== null, onClick: () => doBatchMove(), children: [
              busy === "__batch__" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-spin", "aria-hidden": "true" }),
              "\u786E\u8BA4\u79FB\u52A8"
            ] })
          ] })
        ] })
      ] }),
      showSessionList && topList.length === 0 && orphanSubagents.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-empty", children: query || workspaceFilter !== "all" || tagFilter ? "\u6CA1\u6709\u5339\u914D\u7684\u4F1A\u8BDD\u3002\u8BF7\u8C03\u6574\u641C\u7D22\u8BCD\u3001\u6807\u7B7E\u6216\u5DE5\u4F5C\u533A\u7B5B\u9009\u3002" : filter === "archived" ? "\u76EE\u524D\u6CA1\u6709\u5F52\u6863\u4F1A\u8BDD\u3002\u5728\u201C\u5168\u90E8\u201D\u91CC\u9009\u4E2D\u4F1A\u8BDD\u70B9\u201C\u5F52\u6863\u201D\u5373\u53EF\u6536\u7EB3\u8FDB\u6765\u3002" : filter === "active" ? "\u76EE\u524D\u6CA1\u6709\u6D3B\u52A8\u4F1A\u8BDD\u3002" : filter === "starred" ? "\u8FD8\u6CA1\u6709\u6536\u85CF\u7684\u4F1A\u8BDD\u3002\u70B9\u51FB\u4F1A\u8BDD\u5DE6\u4FA7\u7684\u661F\u6807\u5373\u53EF\u6536\u85CF\u3002" : filter === "empty" ? "\u6CA1\u6709\u7A7A\u767D\u4F1A\u8BDD\u3002\u65B0\u5F00\u4F1A\u8BDD\u8FD8\u6CA1\u4EA7\u751F\u5185\u5BB9\u65F6\u4F1A\u5F52\u5230\u8FD9\u91CC\uFF0C\u4FA7\u680F\u4F1A\u81EA\u52A8\u9690\u85CF\u5B83\u4EEC\u3002" : "\u6682\u65E0\u53EF\u7BA1\u7406\u7684\u4F1A\u8BDD\u3002" }) : showSessionList ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-list", role: "list", children: [
        topList.map((it) => {
          if (it && it.syntheticRoot) {
            const root = String(it.syntheticRoot);
            const members = branchGroupsOf.get(root) || [];
            const open = !!openBranches[root] || branchHit(root);
            const srcTitle = dsmAuthoritativeTitles.get(root);
            return (
              // issue #18 第 2 条：合成头先前在这里提前 return，只渲染按钮与
              // 「来源：」，展开时什么都不会出现（成员列表只挂在普通卡片的
              // renderBranchGroup 上）。这里补上同一个成员渲染器——按钮、
              // 展开状态、搜索命中展开都复用分支组的既有语义。
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_react.default.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-src-head", role: "listitem", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "dsm-kids-toggle",
                      "aria-expanded": open,
                      title: (open ? "\u6536\u8D77 " : "\u5C55\u5F00 ") + members.length + " \u4E2A\u5206\u652F\u4F1A\u8BDD\uFF08\u6765\u6E90\u4F1A\u8BDD\u4E0D\u5728\u5F53\u524D\u5217\u8868\uFF09",
                      onClick: () => toggleBranch(root),
                      children: [
                        open ? "\u25BE" : "\u25B8",
                        " ",
                        members.length,
                        " \u5206\u652F"
                      ]
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-src-name", title: root, children: "\u6765\u6E90\uFF1A" + (srcTitle || shortId(root)) })
                ] }),
                renderBranchGroup(root)
              ] }, it.sessionId)
            );
          }
          const date = fmtDate(it.createdAt);
          const expanded = openMove === it.sessionId || openTags === it.sessionId;
          return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-card" + (expanded ? " archv-card-exp" : ""), role: "listitem", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "input",
                {
                  type: "checkbox",
                  className: "archv-check",
                  checked: !!selected[it.sessionId],
                  onChange: () => toggle(it.sessionId),
                  "aria-label": "\u9009\u62E9 " + (it.title || it.sessionId)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "button",
                {
                  type: "button",
                  className: "archv-star" + (it.starred ? " archv-star-on" : ""),
                  "aria-pressed": !!it.starred,
                  "aria-label": (it.starred ? "\u53D6\u6D88\u6536\u85CF " : "\u6536\u85CF ") + (it.title || it.sessionId),
                  title: it.starred ? "\u53D6\u6D88\u6536\u85CF" : "\u6536\u85CF",
                  onClick: (e) => {
                    e.stopPropagation();
                    toggleStar(it);
                  },
                  children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 24 24", width: "18", height: "18", "aria-hidden": "true", focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 2.5l2.9 5.9 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5L2.5 9.3l6.6-.9z" }) })
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-body", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-main", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-titlerow", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-name", title: it.title || "", children: it.title || "(\u65E0\u6807\u9898)" }),
                    branchBadge(it.sessionId),
                    emptyBadge(it.sessionId),
                    tagChips(it.sessionId),
                    kidsBadge(it.sessionId),
                    branchGroupBadge(it.sessionId),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-id" + (copiedId === it.sessionId ? " archv-id-copied" : ""), title: it.sessionId + "\uFF08\u70B9\u51FB\u590D\u5236\u5B8C\u6574 ID\uFF09", "aria-label": "\u590D\u5236\u4F1A\u8BDD ID " + it.sessionId, onClick: (e) => {
                      e.stopPropagation();
                      copySessionId(it.sessionId);
                    }, children: copiedId === it.sessionId ? "\u5DF2\u590D\u5236" : shortId(it.sessionId) })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-meta", children: [
                    it.archived ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-wtag archv-wgone", children: "\u5DF2\u5F52\u6863" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-wtag archv-active", children: "\u6D3B\u52A8" }),
                    workspaceTag(it),
                    date && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-dot", children: "\xB7" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-date", children: date })
                    ] })
                  ] })
                ] }),
                rowMenu(it)
              ] })
            ] }),
            groupByLineage && renderKids(it.sessionId, 0),
            groupByLineage && renderBranchGroup(it.sessionId),
            expanded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", role: "region", "aria-label": "\u79FB\u52A8\u5230\u5DE5\u4F5C\u533A", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "mv-sheet-title", children: "\u79FB\u52A8\u5230\u5DE5\u4F5C\u533A" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED", onClick: () => setOpenMove(null), children: "\xD7" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-seg", role: "tablist", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", role: "tab", "aria-selected": moveMode === "existing", className: "mv-segbtn" + (moveMode === "existing" ? " mv-segbtn-on" : ""), onClick: () => setMoveMode("existing"), children: "\u5DF2\u6709\u5DE5\u4F5C\u533A" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", role: "tab", "aria-selected": moveMode === "new", className: "mv-segbtn" + (moveMode === "new" ? " mv-segbtn-on" : ""), onClick: () => setMoveMode("new"), children: "\u65B0\u5EFA\u76EE\u5F55" })
              ] }),
              moveMode === "existing" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "mv-target-ws", children: "\u76EE\u6807\u5DE5\u4F5C\u533A" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "mv-target-ws", value: targetWs, onChange: (e) => setTargetWs(e.target.value), children: [
                  workspaces.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: "\uFF08\u6682\u65E0\u5DE5\u4F5C\u533A\uFF09" }),
                  workspaces.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: w.workspaceId, children: [
                    w.title,
                    " \xB7 ",
                    w.path
                  ] }, w.workspaceId))
                ] })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "mv-new-path", children: "\u65B0\u5DE5\u4F5C\u533A\u76EE\u5F55\u8DEF\u5F84" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-browse-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                    "input",
                    {
                      id: "mv-new-path",
                      type: "text",
                      value: newPath,
                      onChange: (e) => setNewPath(e.target.value),
                      placeholder: "\u4F8B\u5982 /Users/you/Projects/demo \u6216 ~/demo"
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "archv-btn",
                      onClick: pickDirectory,
                      disabled: busy !== null || picking || !workspacesSvc,
                      title: !workspacesSvc ? "\u5F53\u524D\u8FD0\u884C\u73AF\u5883\u4E0D\u652F\u6301\u7CFB\u7EDF\u76EE\u5F55\u9009\u62E9" : "\u6253\u5F00\u7CFB\u7EDF\u76EE\u5F55\u9009\u62E9\u7A97\u53E3",
                      children: picking ? "\u9009\u62E9\u4E2D\u2026" : "\u6D4F\u89C8\u2026"
                    }
                  )
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-foot", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", onClick: () => setOpenMove(null), children: "\u53D6\u6D88" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "archv-btn archv-go", disabled: busy !== null, onClick: () => doMove(it), children: [
                  busy === it.sessionId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-spin", "aria-hidden": "true" }),
                  "\u786E\u8BA4\u79FB\u52A8"
                ] })
              ] })
            ] }),
            openTags === it.sessionId && (() => {
              const cur = Array.isArray(assignments[String(it.sessionId)]) ? assignments[String(it.sessionId)] : [];
              const locked = tagBusy !== null || !tagsReady;
              return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet", role: "region", "aria-label": "\u4F1A\u8BDD\u6807\u7B7E", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-sheet-head", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", { className: "mv-sheet-title", children: [
                    "\u4F1A\u8BDD\u6807\u7B7E \xB7 ",
                    it.title || shortId(it.sessionId)
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED", onClick: () => setOpenTags(null), children: "\xD7" })
                ] }),
                tagDefs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u8FD8\u6CA1\u6709\u6807\u7B7E\uFF0C\u5728\u4E0B\u65B9\u65B0\u5EFA\u7B2C\u4E00\u4E2A\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-taglist", children: tagDefs.map((t) => {
                  const checked = cur.some((id) => String(id) === String(t.id));
                  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "dsm-tagcheck", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked, disabled: locked, onChange: () => toggleTagFor(it.sessionId, t.id) }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-tagcheck-name", title: t.name, children: t.name })
                  ] }, String(t.id));
                }) }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-field", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { className: "mv-field-label", htmlFor: "dsm-tag-attach-" + String(it.sessionId), children: "\u65B0\u5EFA\u6807\u7B7E\u5E76\u8D34\u4E0A" }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "mv-browse-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                      "input",
                      {
                        id: "dsm-tag-attach-" + String(it.sessionId),
                        type: "text",
                        value: cardTagName,
                        disabled: locked,
                        maxLength: 24,
                        placeholder: "\u6807\u7B7E\u540D\uFF08\u4E0D\u80FD\u542B\u659C\u6760\uFF0C\u6700\u957F 24 \u5B57\uFF09",
                        onChange: (e) => setCardTagName(e.target.value),
                        onKeyDown: (e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            createTagAndAttach(it.sessionId);
                          }
                        }
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: locked || !cardTagName.trim(), title: locked && !tagsReady ? "\u6807\u7B7E\u6570\u636E\u672A\u80FD\u52A0\u8F7D\uFF0C\u6682\u65F6\u65E0\u6CD5\u65B0\u5EFA\u6807\u7B7E" : "\u65B0\u5EFA\u8FD9\u4E2A\u6807\u7B7E\u5E76\u7ACB\u5373\u8D34\u5230\u5F53\u524D\u4F1A\u8BDD", onClick: () => createTagAndAttach(it.sessionId), children: "\u8D34\u4E0A" })
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u52FE\u9009\u5373\u65F6\u751F\u6548\uFF1B\u5355\u4E2A\u4F1A\u8BDD\u7684\u6807\u7B7E\u6570\u91CF\u4EE5\u670D\u52A1\u7AEF\u4E0A\u9650\u4E3A\u51C6\uFF0C\u8D85\u65F6\u4F1A\u63D0\u793A\u5E76\u56DE\u9000\u3002" })
              ] });
            })(),
            openDetails === it.sessionId && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sheet", role: "region", "aria-label": "\u4F1A\u8BDD\u8BE6\u60C5", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sheet-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "dtl-sheet-title", children: "\u4F1A\u8BDD\u8BE6\u60C5" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "mv-sheet-close", "aria-label": "\u5173\u95ED\u8BE6\u60C5", onClick: () => setOpenDetails(null), children: "\xD7" })
              ] }),
              detailsLoading === it.sessionId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-skel", "aria-label": "\u52A0\u8F7D\u4E2D", children: [0, 1].map((i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-skel-card" }, i)) }) : (() => {
                const d = details[it.sessionId];
                if (!d) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-paths", children: "\u6682\u65E0\u8BE6\u60C5" });
                const st = d.stats || {};
                const tools = st.toolCounts ? Object.entries(st.toolCounts).sort((a, b) => b[1] - a[1]).slice(0, 10) : [];
                return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-grid", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-cell", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-k", children: "\u78C1\u76D8\u5360\u7528" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-v", children: fmtBytes(d.sizeBytes) || "\u2014" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-cell", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-k", children: "\u8F6E\u6B21 / \u6B65\u9AA4" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dtl-v", children: [
                        st.turns ?? 0,
                        " / ",
                        st.steps ?? 0
                      ] })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-cell", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-k", children: "\u7528\u6237 / \u52A9\u624B" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dtl-v", children: [
                        st.userMessages ?? 0,
                        " / ",
                        st.assistantMessages ?? 0
                      ] })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-cell", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-k", children: "\u5DE5\u5177\u8C03\u7528" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-v", children: st.toolCalls ?? 0 })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-cell", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-k", children: "\u56FE\u7247\u9644\u4EF6" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-v", children: st.attachments ?? 0 })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-cell", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dtl-k", children: "\u521B\u5EFA / \u66F4\u65B0" }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dtl-v", children: [
                        fmtDate(d.createdAt) || "\u2014",
                        " \xB7 ",
                        fmtDate(d.updatedAt) || "\u2014"
                      ] })
                    ] })
                  ] }),
                  tools.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-sec-t", children: "\u5DE5\u5177\u4F7F\u7528" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-tags", children: tools.map(([t, c]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dtl-tag", children: [
                      t,
                      " \xD7",
                      c
                    ] }, t)) })
                  ] }),
                  st.fetches && st.fetches.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-sec-t", children: "\u641C\u7D22 / \u6293\u53D6" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { className: "dtl-list", children: st.fetches.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
                      f.tool,
                      f.query ? ` \u300C${f.query}\u300D` : ""
                    ] }, i)) })
                  ] }),
                  d.files && d.files.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec-t", children: [
                      "\u5199\u8FC7\u7684\u6587\u4EF6\uFF08",
                      d.files.length,
                      "\uFF09"
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { className: "dtl-list", children: d.files.map((f, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: f.path }),
                      " ",
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dtl-filetool", children: [
                        "(",
                        f.tool,
                        ")"
                      ] })
                    ] }, i)) })
                  ] }),
                  d.lineage && (d.lineage.parentSessionId || d.lineage.children && d.lineage.children.length > 0 || d.lineage.subagents && d.lineage.subagents.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-sec-t", children: "\u8840\u7F18" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-paths", children: [
                      d.lineage.parentSessionId && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
                        "\u7236\u4F1A\u8BDD: ",
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: d.lineage.parentSessionId })
                      ] }),
                      d.lineage.children && d.lineage.children.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
                        "\u5B50\u4F1A\u8BDD (",
                        d.lineage.children.length,
                        "): ",
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: d.lineage.children.join(", ") })
                      ] }),
                      d.lineage.subagents && d.lineage.subagents.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
                        "\u5B50\u4EE3\u7406 (",
                        d.lineage.subagents.length,
                        "): ",
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: d.lineage.subagents.join(", ") })
                      ] })
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-sec", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-sec-t", children: "\u5BFC\u51FA" }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dtl-export", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                        "a",
                        {
                          className: "archv-btn",
                          href: `/api/session.export?sessionId=${encodeURIComponent(it.sessionId)}&includeDescendants=true`,
                          onClick: (e) => e.stopPropagation(),
                          style: zipOk ? void 0 : { pointerEvents: "none", opacity: 0.45 },
                          title: zipOk ? "\u542B\u5B50\u4F1A\u8BDD\u4E0E\u9644\u4EF6\uFF0C\u7531 DSH \u63D0\u4F9B" : "\u5F53\u524D\u6301\u4E45\u5316\u540E\u7AEF\u4E0D\u652F\u6301\u539F\u59CB\u65E5\u5FD7\u5BFC\u51FA",
                          children: "\u4E0B\u8F7D\u539F\u59CB\u65E5\u5FD7 (ZIP)"
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: mdBusy === it.sessionId, onClick: () => exportMarkdown(it), children: mdBusy === it.sessionId ? "\u751F\u6210\u4E2D\u2026" : "\u5BFC\u51FA Markdown" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "ZIP \u542B\u5B50\u4F1A\u8BDD\u4E0E\u9644\u4EF6\uFF0C\u7531 DSH \u63D0\u4F9B \xB7 Markdown \u4E3A\u672C\u63D2\u4EF6\u751F\u6210\u7684\u53EF\u8BFB\u5BF9\u8BDD\u8BB0\u5F55" })
                  ] })
                ] });
              })()
            ] })
          ] }, it.sessionId);
        }),
        groupByLineage && orphanSubagents.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-card dsm-orphan-card", role: "listitem", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-row", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-body", children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-main", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-titlerow", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                "button",
                {
                  type: "button",
                  className: "dsm-kids-toggle",
                  "aria-expanded": orphanOpen,
                  title: (orphanOpen ? "\u6536\u8D77 " : "\u5C55\u5F00 ") + orphanSubagents.length + " \u4E2A\u672A\u5F52\u5C5E\u7684\u5B50\u4EE3\u7406\u4F1A\u8BDD",
                  onClick: () => setOpenOrphans(!openOrphans),
                  children: [
                    orphanOpen ? "\u25BE" : "\u25B8",
                    " ",
                    orphanSubagents.length,
                    " \u5B50\u4EE3\u7406"
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-name", children: "\u672A\u5F52\u5C5E\u7684\u5B50\u4EE3\u7406\u4F1A\u8BDD" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-meta", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-wtag archv-wgone", children: "\u7236\u4F1A\u8BDD\u4E0D\u5728\u5F53\u524D\u5217\u8868" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-dot", children: "\xB7" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "archv-date", children: "\u4E0D\u518D\u6DF7\u8FDB\u4E0A\u9762\u7684\u4F1A\u8BDD\u5217\u8868\uFF1B\u5C55\u5F00\u540E\u53EF\u6253\u5F00 / \u5F52\u6863 / \u5220\u9664" })
            ] })
          ] }) }) }),
          orphanOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-kids", "aria-label": "\u672A\u5F52\u5C5E\u5B50\u4EE3\u7406\u4F1A\u8BDD", children: orphanSubagents.map((k) => {
            const li = lineage[String(k.sessionId)];
            return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-kid", children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-kid-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-kid-name", title: k.title || k.sessionId, children: k.title || "(\u65E0\u6807\u9898)" }),
              emptyBadge(k.sessionId),
              tagChips(k.sessionId),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-meta", children: [
                k.archived ? "\u5DF2\u5F52\u6863" : "\u6D3B\u52A8",
                fmtDate(k.createdAt) ? ` \xB7 ${fmtDate(k.createdAt)}` : ""
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-kid-acts", children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, title: "\u5207\u6362\u5230\u8FD9\u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD\uFF08\u8BBE\u7F6E\u9762\u677F\u6321\u7740\u4F1A\u8BDD\u533A\uFF0C\u5173\u6389\u5373\u53EF\u770B\u5230\uFF09", onClick: async () => {
                  const name = k.title || String(k.sessionId).slice(0, 8) + "\u2026";
                  const res = await dsmOpenSessionById(k.sessionId, li && li.parentSession || null);
                  const msg = openSubagentToast(res, name, "panel");
                  showToast(msg.text, msg.kind);
                }, children: "\u6253\u5F00" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, onClick: () => act(k.archived ? "restore" : "archive", k), children: k.archived ? "\u6062\u590D" : "\u5F52\u6863" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: busy !== null, title: "\u79FB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u56DE\u6536\u7AD9\u6062\u590D", onClick: () => setDelTarget(k), children: "\u5220\u9664" })
              ] })
            ] }) }, k.sessionId);
          }) })
        ] })
      ] }) : null
    ] }),
    toast && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "archv-status" + (toast.kind === "err" ? " archv-status-err" : "") + (String(toast.msg).length > 28 ? " archv-status-long" : ""), role: "status", title: "\u70B9\u51FB\u5173\u95ED", onClick: () => setToast(null), children: toast.msg }),
    delTarget && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dlg-backdrop", onClick: () => setDelTarget(null), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { ref: dialogRef, className: "dlg", role: "alertdialog", "aria-modal": "true", "aria-label": "\u5220\u9664\u4F1A\u8BDD", onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "dlg-title", children: "\u5220\u9664\u4F1A\u8BDD" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { className: "dlg-text", children: [
        "\u786E\u8BA4\u5220\u9664\u300C",
        delTarget.title || delTarget.sessionId,
        "\u300D\uFF1F\u5C06\u79FB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u672C\u9875\u5E95\u90E8\u300C\u56DE\u6536\u7AD9\u300D\u4E2D\u6062\u590D\u6216\u5F7B\u5E95\u5220\u9664\u3002"
      ] }),
      delCascadeCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "dlg-check", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: cascadeSub, disabled: busy !== null, onChange: (e) => setCascadeSub(e.target.checked) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "\u540C\u65F6\u5220\u9664\u5B83\u7684 ",
          delCascadeCount,
          " \u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD\uFF08\u5B50\u4EE3\u7406\u751F\u547D\u5468\u671F\u8DDF\u968F\u7236\u4F1A\u8BDD\uFF09\u3002\u53D6\u6D88\u52FE\u9009\u5219\u4FDD\u7559\uFF0C\u5B83\u4EEC\u4F1A\u6536\u8FDB\u300C\u672A\u5F52\u5C5E\u7684\u5B50\u4EE3\u7406\u4F1A\u8BDD\u300D\u5361\u7247\uFF0C\u4ECD\u53EF\u5355\u72EC\u5904\u7406\u3002"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dlg-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: busy !== null, onClick: () => setDelTarget(null), children: "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: busy !== null, onClick: doDeleteConfirmed, children: "\u79FB\u5165\u56DE\u6536\u7AD9" })
      ] })
    ] }) }),
    filter === "trash" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: "dsm-trash", "aria-label": "\u56DE\u6536\u7AD9", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-trash-h", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { children: "\u56DE\u6536\u7AD9" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-trash-count", children: trash.length ? `\uFF08${trash.length} \u4E2A\u5F85\u6E05\u7406\uFF09` : "\uFF08\u7A7A\uFF09" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-tools", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "dsm-retention", children: "\u81EA\u52A8\u6E05\u7406" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "dsm-retention", value: trashSettings.retentionDays || 0, disabled: trashBusy !== null, onChange: (e) => updateRetention(e.target.value), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "0", children: "\u4E0D\u81EA\u52A8\u6E05\u7406" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "7", children: "\u4FDD\u7559 7 \u5929" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "30", children: "\u4FDD\u7559 30 \u5929" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "90", children: "\u4FDD\u7559 90 \u5929" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u6570\u636E\u68C0\u67E5" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: trashBusy !== null, onClick: verifyTrash, children: trashBusy === "__verify" ? "\u6821\u9A8C\u4E2D\u2026" : "\u6821\u9A8C\u65E5\u5FD7\u5B8C\u6574\u6027" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "sess-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { children: "\u6C38\u4E45\u6E05\u7406" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: trashBusy !== null || !trash.length || !canPurge.available, "aria-disabled": !canPurge.available, title: !canPurge.available ? canPurge.reason : "\u7269\u7406\u5220\u9664\u8FD9\u4E9B\u65E5\u5FD7\uFF0C\u91CA\u653E\u78C1\u76D8\u7A7A\u95F4", onClick: () => setPurgeTarget("__all"), children: "\u6E05\u7A7A\u56DE\u6536\u7AD9" })
        ] })
      ] }),
      !canPurge.available && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "archv-empty", role: "status", children: [
        canPurge.reason,
        "\u3002\u56DE\u6536\u7AD9\u6761\u76EE\u4F1A\u4E00\u76F4\u4FDD\u7559\uFF0C\u53EF\u968F\u65F6\u6062\u590D\uFF1B\u5F53\u524D DSH \u7248\u672C\u4E0B\u79FB\u5165\u56DE\u6536\u7AD9",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "\u4E0D\u4F1A\u91CA\u653E\u78C1\u76D8\u7A7A\u95F4" }),
        "\uFF0C\u4F1A\u8BDD\u65E5\u5FD7\u4ECD\u5B8C\u6574\u4FDD\u7559\u5728\u539F\u5DE5\u4F5C\u533A\u76EE\u5F55\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dtl-note", children: "\u56DE\u6536\u7AD9\u662F\u8F6F\u5220\u9664\uFF1A\u65E5\u5FD7\u4ECD\u7559\u5728\u539F\u5DE5\u4F5C\u533A\u76EE\u5F55\uFF0C\u300C\u5F7B\u5E95\u5220\u9664\u300D\u624D\u662F\u771F\u6B63\u91CA\u653E\u78C1\u76D8\u7A7A\u95F4\u7684\u4E00\u6B65\uFF08\u5F53\u524D\u7248\u672C\u672A\u652F\u6301\u65F6\u4F1A\u4FDD\u6301\u7981\u7528\uFF09\u3002" }),
      trashCheck && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: trashCheck.missing ? "archv-err" : "archv-empty", role: "status", children: [
        "\u6821\u9A8C\u5B8C\u6210\uFF1A",
        trashCheck.healthy,
        " \u6761\u6B63\u5E38\uFF0C",
        trashCheck.missing,
        " \u6761\u65E5\u5FD7\u7F3A\u5931\uFF0C",
        trashCheck.unverified || 0,
        " \u6761\u65E0\u6CD5\u76F4\u63A5\u6838\u9A8C\u3002"
      ] }),
      trash.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-trash-empty", children: "\u56DE\u6536\u7AD9\u4E3A\u7A7A\u3002\u5220\u9664\u7684\u4F1A\u8BDD\u4F1A\u5148\u8FDB\u5165\u8FD9\u91CC\uFF0C\u53EF\u6062\u590D\u6216\u5F7B\u5E95\u5220\u9664\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dsm-trash-list", children: trash.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dsm-trash-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-trash-name", title: t.sessionId, children: t.title || t.sessionId }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "dsm-trash-date", children: fmtDate(t.deletedAt) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "dsm-trash-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", disabled: trashBusy !== null || !canRestoreTrash.available, title: !canRestoreTrash.available ? canRestoreTrash.reason : "\u6062\u590D\u5230\u5220\u9664\u524D\u7684\u4F4D\u7F6E\u4E0E\u5F52\u6863\u72B6\u6001", onClick: () => restoreTrash(t.sessionId), children: "\u6062\u590D" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", disabled: trashBusy !== null || !canPurge.available, title: !canPurge.available ? canPurge.reason : void 0, onClick: () => setPurgeTarget(t.sessionId), children: "\u5F7B\u5E95\u5220\u9664" })
        ] })
      ] }, t.sessionId)) })
    ] }),
    purgeTarget && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "dlg-backdrop", onClick: () => setPurgeTarget(null), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { ref: dialogRef, className: "dlg", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "dsm-purge-title", onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", { id: "dsm-purge-title", className: "dlg-title", children: [
        "\u6C38\u4E45\u5220\u9664",
        purgeTarget === "__all" ? "\u5168\u90E8\u56DE\u6536\u7AD9\u4F1A\u8BDD" : "\u8FD9\u4E2A\u4F1A\u8BDD",
        "\uFF1F"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "dlg-text", children: "\u6B64\u64CD\u4F5C\u4F1A\u7269\u7406\u5220\u9664\u65E5\u5FD7\u5E76\u91CA\u653E\u78C1\u76D8\u7A7A\u95F4\uFF0C\u65E0\u6CD5\u6062\u590D\u3002\u5F52\u6863\u3001\u7B5B\u9009\u548C\u91CD\u65B0\u5B89\u88C5\u63D2\u4EF6\u90FD\u4E0D\u80FD\u627E\u56DE\u8FD9\u4E9B\u6570\u636E\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "dlg-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn", onClick: () => setPurgeTarget(null), children: "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "archv-btn archv-del", onClick: () => {
          const target = purgeTarget;
          setPurgeTarget(null);
          target === "__all" ? purgeAllTrash() : purgeTrash(target);
        }, children: "\u786E\u8BA4\u6C38\u4E45\u5220\u9664" })
      ] })
    ] }) })
  ] });
}
var SIDEBAR_AUG_CSS = `
.dsm-backdrop{position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}
.dsm-dlg{width:min(420px,92vw);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l3);border-radius:14px;padding:18px;box-shadow:0 16px 48px rgb(0 0 0/.28);display:flex;flex-direction:column;gap:12px}
.dsm-title{font-size:15px;font-weight:650;color:var(--dsw-alias-label-primary);margin:0}
.dsm-text{font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:0;word-break:break-all}
.dsm-body{display:flex;flex-direction:column;gap:4px;max-height:280px;overflow:auto}
.dsm-loading,.dsm-empty{font-size:12px;color:var(--dsw-alias-label-tertiary);padding:4px 2px}
.dsm-err{font-size:12px;color:var(--dsw-alias-state-error-primary);padding:4px 2px}
.dsm-opt{appearance:none;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:9px 11px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:9px;font-size:12.5px;cursor:pointer;text-align:left}
.dsm-opt:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l4)}
.dsm-opt:disabled{opacity:.55;cursor:default}
.dsm-opt-cur{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent);color:var(--dsw-alias-state-business-primary)}
.dsm-opt-name{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.dsm-opt-sub{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;flex:none;margin-left:8px}
.dsm-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:2px}
.dsm-btn{appearance:none;min-height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:9px;font-size:12px;font-weight:500;cursor:pointer}
.dsm-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dsm-del{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.dsm-del:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary)}
.dsm-toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483601;background:Canvas;color:CanvasText;border:1px solid color-mix(in srgb,CanvasText 25%,transparent);padding:9px 16px;border-radius:999px;font-size:12px;box-shadow:0 8px 24px rgb(0 0 0/.25);max-width:min(92vw,460px);cursor:pointer}
.dsm-toast-long{border-radius:14px;text-align:left;line-height:18px}
.dsm-toast-err{background:#4A1D1D;color:#FFD9D9;border:1px solid var(--dsw-alias-state-error-primary)}
.dsm-sub{position:fixed;z-index:1100;box-sizing:border-box;min-width:190px;max-width:320px;padding:4px;display:flex;flex-direction:column;gap:0;background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));border:1px solid var(--dsw-alias-border-inverted);border-radius:12px;box-shadow:var(--dsw-shadow-lv3)}
.dsm-sub-loading,.dsm-sub-empty{font-size:12px;color:var(--dsw-alias-label-tertiary);padding:6px 10px}
.dsm-sub-err{font-size:12px;color:var(--dsw-alias-state-error-primary);padding:6px 10px}
.dsm-sub-item{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:6px 10px;border:none;border-radius:8px;background:transparent;cursor:pointer;font-size:13px;line-height:18px;color:var(--dsw-alias-label-primary);text-align:left}
.dsm-sub-item:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dsm-sub-item:disabled{opacity:.5;cursor:default}
.dsm-sub-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-sub-cur{font-size:11px;color:var(--dsw-alias-state-business-primary);flex:none;margin-left:8px}
.dsm-dot{position:absolute;left:6px;top:50%;transform:translateY(-50%);width:8px;height:8px;border-radius:50%;box-sizing:border-box;cursor:pointer;pointer-events:auto;z-index:1}
.dsm-dot-manual{background:var(--dsw-alias-state-business-primary)}
.dsm-drag-source{opacity:.48}
.dsm-drop-target{position:relative;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent)!important;outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px;border-radius:8px}
.dsm-drop-target::after{content:'\u79FB\u52A8\u5230\u8FD9\u91CC';position:absolute;right:8px;top:50%;transform:translateY(-50%);padding:1px 6px;border-radius:4px;background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground);font-size:10px;font-weight:600;line-height:16px;pointer-events:none}
.dsm-drag-busy{cursor:progress!important}
.dsm-trash{margin-top:18px;border-top:1px solid var(--dsw-alias-border-l2);padding-top:14px}
.dsm-trash-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.dsm-trash-h h3{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);margin:0}
.dsm-trash-count{font-size:11px;color:var(--dsw-alias-label-tertiary)}
.dsm-trash-list{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow:auto}
.dsm-trash-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2)}
.dsm-trash-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--dsw-alias-label-primary)}
.dsm-trash-date{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none;white-space:nowrap}
.dsm-trash-actions{display:flex;gap:6px;flex:none}.dsm-trash-actions .archv-btn{min-width:72px}
.dsm-trash-empty{font-size:12px;color:var(--dsw-alias-label-tertiary);padding:6px 2px}
.dsm-storage-sum{font-size:12px;color:var(--dsw-alias-label-secondary);margin-bottom:10px}
.dsm-storage-list{display:flex;flex-direction:column;gap:6px}
.dsm-storage-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2)}
.dsm-storage-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--dsw-alias-label-primary)}
.dsm-storage-bar{flex:0 0 96px;height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.dsm-storage-fill{display:block;height:100%;border-radius:999px;background:var(--dsw-alias-state-business-primary)}
.dsm-storage-size{font-size:12px;color:var(--dsw-alias-label-secondary);flex:none;white-space:nowrap}
.dsm-storage-count{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none;white-space:nowrap;max-width:32%;overflow:hidden;text-overflow:ellipsis}
.maint-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 8px}
.maint-note{font-size:11px;color:var(--dsw-alias-label-tertiary)}
.mv-sheet-actions{display:flex;align-items:center;gap:6px}
.aa-check{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.aa-check input{width:15px;height:15px;accent-color:var(--dsw-alias-state-business-primary);cursor:pointer;flex:none}
/* ---- \u8840\u7F18\u5206\u5C42\u62AB\u9732\uFF08issue #6\uFF09\uFF1A\u884C\u5185\u5FBD\u6807 ---- */
.dsm-lineage-pick{display:flex;flex-direction:column;gap:6px;margin:8px 0}
.dsm-lineage-pick-btn{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));border-radius:8px;background:transparent;color:inherit;cursor:pointer;font-size:12px;text-align:left}
.dsm-lineage-pick-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dsm-lineage-sum{font-size:12px;opacity:.75;margin:6px 0;display:flex;align-items:center;gap:6px;overflow:hidden}
.dsm-lineage-tree{display:flex;flex-direction:column;gap:2px;margin:8px 0;max-height:340px;overflow:auto}
.dsm-lineage-row{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;font-size:12px;min-height:28px}
.dsm-lineage-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dsm-lineage-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-lineage-kids,.dsm-lineage-size{font-size:11px;opacity:.65;white-space:nowrap}
.dsm-lineage-livechip{font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(234,179,8,.18);color:#A16207;white-space:nowrap}
.dsm-lineage-acts{display:flex;gap:4px}
.dsm-kids-badge{appearance:none;display:inline-flex;align-items:center;gap:3px;margin-left:auto;padding:1px 7px;border:none;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);color:var(--dsw-alias-state-business-primary);font-size:10px;font-weight:600;line-height:15px;cursor:pointer;flex:none;pointer-events:auto}
.dsm-subs{display:flex;flex-direction:column;gap:2px;padding:2px 0 6px 26px;pointer-events:auto}
.dsm-sub-row{display:flex;align-items:center;gap:8px;min-height:24px;padding-right:6px;border-radius:7px;font-size:11.5px;color:var(--dsw-alias-label-secondary);position:relative}
.dsm-sub-row::before{content:'';position:absolute;left:0;top:0;bottom:0;width:1px;background:var(--dsw-alias-border-l2)}
.dsm-sub-row:hover{background:var(--dsw-alias-interactive-bg-hover);cursor:pointer}
.dsm-sub-row:hover .dsm-sub-name{color:var(--dsw-alias-label-primary)}
.dsm-sub-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-sub-meta{flex:none;font-size:10.5px;opacity:.8}
.dsm-sub-live .dsm-sub-meta{color:var(--dsw-alias-state-warn-primary);opacity:1;font-weight:600}
.dsm-sub-acts{display:none;align-items:center;gap:4px;flex:none}
.dsm-sub-row:hover .dsm-sub-acts,.dsm-sub-row:focus-within .dsm-sub-acts{display:inline-flex}
.dsm-sub-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border-radius:6px;padding:1px 6px;font:inherit;font-size:10.5px;line-height:16px;cursor:pointer}
.dsm-sub-btn:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l3)}
.dsm-sub-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,transparent)}
.dsm-sub-note{font-size:11px;color:var(--dsw-alias-label-tertiary);padding:2px 0}
.dsm-kids-badge:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 18%,transparent)}
.dsm-row-sub{transform:translateX(calc(10px + var(--dsm-indent,0px)));transition:transform .15s ease}
.dsm-row-sub::before{content:'';position:absolute;left:calc(-6px - var(--dsm-indent,0px));top:0;bottom:0;width:2px;border-radius:1px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 30%,transparent);pointer-events:none}
.dsm-tag{display:inline-flex;align-items:center;margin-left:auto;padding:1px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary);font-size:10px;font-weight:500;line-height:15px;flex:none;pointer-events:auto;border:none;cursor:default}
.dsm-tag-fork{cursor:pointer;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-primary);font-weight:600}
.dsm-tag-fork:hover{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 20%,transparent)}
.dsm-row-flash{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px;border-radius:8px;transition:outline-color .6s ease}
/* \u5FBD\u6807/\u6807\u7B7E\u7EDF\u4E00\u663E\u9690\uFF08\u5BF9\u9F50\u300C\u5B50\u4EE3\u7406\u6298\u53E0\u300D\u7684\u8282\u594F\uFF09\uFF1A\u9ED8\u8BA4\u4E00\u5F8B\u9690\u85CF\uFF0C\u7EF4\u6301 DSH
   \u539F\u751F\u884C\u5916\u89C2\uFF1B\u884C\u88AB\u9009\u4E2D\uFF08dsm-row-active\uFF0Cpaint \u6309 activeId \u5237\u65B0\uFF09\u3001\u9F20\u6807\u60AC
   \u505C\u3001\u952E\u76D8\u805A\u7126\u6216\u5DF2\u5C55\u5F00\u5B50\u4EE3\u7406\u5217\u8868\uFF08dsm-row-open\uFF09\u65F6\u624D\u51FA\u73B0\u3002display \u5207\u6362
   \u4E0D\u5360\u4F4D\uFF1A\u9690\u85CF\u65F6\u6807\u9898\u62FF\u5168\u5BBD\uFF0C\u60AC\u505C\u65F6\u624D\u8BA9\u4F4D\u7ED9\u5FBD\u6807\u3002 */
[role="treeitem"]>.dsm-kids-badge,[role="treeitem"]>.dsm-tag{display:none}
[role="treeitem"]:hover>.dsm-kids-badge,[role="treeitem"]:hover>.dsm-tag,
[role="treeitem"].dsm-row-active>.dsm-kids-badge,[role="treeitem"].dsm-row-active>.dsm-tag,
[role="treeitem"].dsm-row-open>.dsm-kids-badge,
[role="treeitem"]:focus-within>.dsm-kids-badge,[role="treeitem"]:focus-within>.dsm-tag{display:inline-flex}
@media (prefers-reduced-motion:reduce){.dsm-row-sub{transition:none}.dsm-row-flash{transition:none}}
@media (max-width:640px){.dsm-storage-bar{display:none}.dsm-storage-count{max-width:40%}}
`;
var DSM_KEY_MANUAL = "dsm-manual-unread-v1";
var dsmManualUnread = null;
var dsmRepaintDots = null;
function dsmLoadManual() {
  if (dsmManualUnread) return dsmManualUnread;
  try {
    dsmManualUnread = new Set(JSON.parse(localStorage.getItem(DSM_KEY_MANUAL) || "[]"));
  } catch (e) {
    dsmManualUnread = /* @__PURE__ */ new Set();
  }
  return dsmManualUnread;
}
function dsmSaveManual() {
  try {
    localStorage.setItem(DSM_KEY_MANUAL, JSON.stringify([...dsmLoadManual()]));
  } catch (e) {
  }
}
function dsmToggleManual(id) {
  const s = dsmLoadManual();
  if (s.has(id)) s.delete(id);
  else s.add(id);
  dsmSaveManual();
  if (dsmRepaintDots) dsmRepaintDots();
}
var dsmTrashIds = null;
var dsmTrashCountByCwd = null;
var dsmServerPurgedIds = /* @__PURE__ */ new Set();
var dsmAuthoritativeTitles = /* @__PURE__ */ new Map();
var dsmTrashTick = 0;
var dsmCapabilities = null;
var dsmLineage = /* @__PURE__ */ new Map();
var dsmWarmPending = false;
var dsmRefinePending = false;
var dsmTrashRetryTimer = null;
var dsmWarmDoneHooks = /* @__PURE__ */ new Set();
function dsmOnWarmDone(fn) {
  dsmWarmDoneHooks.add(fn);
  return () => dsmWarmDoneHooks.delete(fn);
}
var DSM_KEY_SEEN_NOTICES = "dsm-move-notices-seen-v1";
var dsmSeenNotices = null;
function dsmLoadSeenNotices() {
  if (dsmSeenNotices) return dsmSeenNotices;
  try {
    dsmSeenNotices = new Set(JSON.parse(localStorage.getItem(DSM_KEY_SEEN_NOTICES) || "[]").map(String));
  } catch (e) {
    dsmSeenNotices = /* @__PURE__ */ new Set();
  }
  return dsmSeenNotices;
}
function dsmSaveSeenNotices(set) {
  try {
    localStorage.setItem(DSM_KEY_SEEN_NOTICES, JSON.stringify([...set].slice(-200)));
  } catch (e) {
  }
}
var dsmNotifySink = null;
var dsmNoticeHooks = /* @__PURE__ */ new Set();
function dsmNotify(text, kind) {
  if (!text) return;
  if (dsmNotifySink && !sidebarAdapter.disabled) {
    try {
      dsmNotifySink(text, kind);
      return;
    } catch (e) {
    }
  }
  let done = false;
  try {
    for (const fn of dsmNoticeHooks) {
      fn(text, kind);
      done = true;
    }
  } catch (e) {
  }
  if (!done) {
    try {
      console.warn("[dsh-sessions-manager] " + text);
    } catch (e) {
    }
  }
}
function dsmOnNotice(fn) {
  dsmNoticeHooks.add(fn);
  return () => dsmNoticeHooks.delete(fn);
}
var dsmMenuMode = null;
function dsmCollectUiProbe() {
  try {
    if (typeof document === "undefined") return null;
    const count = (sel) => {
      try {
        return document.querySelectorAll(sel).length;
      } catch (e) {
        return 0;
      }
    };
    const navRow = document.querySelector("[data-dsh-nav-sessions]");
    const navOwn = navRow ? navRow.querySelectorAll("svg[data-dsm-nav-icon]").length : 0;
    const navIcons = navRow ? navRow.querySelectorAll("svg").length : 0;
    const css = getComputedStyle(document.body || document.documentElement);
    const token = (name) => String(css.getPropertyValue(name) || "").trim().slice(0, 40);
    return {
      navSection: navRow ? 1 : 0,
      navIcons,
      navOwn,
      navFallback: Math.max(0, navIcons - navOwn),
      navIconRenders: dsmNavIconRenders,
      sessionRows: count('[role="treeitem"][data-row-key^="session:"]'),
      workspaceRows: count('[role="treeitem"][data-row-key^="workspace:"]'),
      overflowRows: count('[data-row-key^="overflow:"]'),
      stateDots: count('[data-row-key^="session:"] [data-state]'),
      tokenBgLayer2: token("--dsw-alias-bg-layer-2"),
      tokenWarn: token("--dsw-alias-state-warn-primary")
    };
  } catch (e) {
    return null;
  }
}
async function dsmLoadCapabilities() {
  try {
    const body = { menuMode: dsmMenuMode || "pending" };
    const probe = dsmCollectUiProbe();
    if (probe) body.uiProbe = probe;
    dsmCapabilities = await postJSON("/archived-sessions/capabilities", body);
  } catch (e) {
  }
  return dsmCapabilities;
}
function dsmReportMenuMode(mode) {
  dsmMenuMode = mode;
  dsmLoadCapabilities().catch(() => {
  });
}
function dsmActionCapability(name, legacy) {
  const source = dsmCapabilities && dsmCapabilities.actions;
  return source ? source[name] || legacy && source[legacy] || null : null;
}
async function dsmLoadTrashIds() {
  try {
    const r = await postJSON("/archived-sessions/sidebar-state", {});
    dsmTrashIds = new Set((r && r.trashedSessionIds || []).map(String));
    dsmTrashCountByCwd = r && r.trashedCountByCwd && typeof r.trashedCountByCwd === "object" ? new Map(Object.entries(r.trashedCountByCwd).map(([k, v]) => [String(k), Number(v) || 0])) : null;
    dsmServerPurgedIds = new Set((r && r.purgedSessionIds || []).map(String));
    for (const id of [...dsmPendingPurged]) {
      if (dsmServerPurgedIds.has(id)) dsmPendingPurged.delete(id);
    }
    dsmAuthoritativeTitles = new Map(Object.entries(r && r.titles || {}).map(([id, title]) => [String(id), String(title)]));
    dsmLineage.clear();
    for (const [id, info] of Object.entries(r && r.lineage || {})) {
      if (info && typeof info === "object") dsmLineage.set(String(id), info);
    }
    const wasBusy = dsmWarmPending || dsmRefinePending;
    dsmWarmPending = !!(r && r.warmPending);
    dsmRefinePending = !!(r && r.refinePending);
    if (wasBusy && !(dsmWarmPending || dsmRefinePending)) {
      try {
        for (const fn of dsmWarmDoneHooks) fn();
      } catch (e) {
      }
    }
    {
      const plan = noticeToastPlan(r && r.moveNotices, dsmLoadSeenNotices(), 2);
      if (plan.ackIds.length) {
        const seen = dsmLoadSeenNotices();
        for (const id of plan.ackIds) seen.add(id);
        dsmSaveSeenNotices(seen);
        dsmNotify(plan.text, plan.kind);
        postJSON("/archived-sessions/pending-moves/notices/ack", { ids: plan.ackIds }).catch(() => {
        });
      }
    }
    if (dsmRepaintDots) dsmRepaintDots();
  } catch (e) {
    if (dsmTrashRetryTimer == null) {
      dsmTrashRetryTimer = setTimeout(() => {
        dsmTrashRetryTimer = null;
        dsmLoadTrashIds();
      }, 2e3);
      if (typeof dsmTrashRetryTimer.unref === "function") dsmTrashRetryTimer.unref();
    }
  }
  return dsmTrashIds;
}
var dsmPendingPurged = /* @__PURE__ */ new Set();
function dsmLoadPurged() {
  return /* @__PURE__ */ new Set([...dsmServerPurgedIds, ...dsmPendingPurged]);
}
function dsmMarkPurged(ids) {
  ids.forEach((id) => dsmPendingPurged.add(String(id)));
  if (dsmRepaintDots) dsmRepaintDots();
}
var SIDEBAR_ADAPTER_VERSION = 3;
var SIDEBAR_ADAPTER_MAX_MISSES = 200;
function dsmTeardownSidebarAug() {
  if (typeof document === "undefined") return;
  const selectors = ["[data-dsm-dot]", "[data-dsm-kids]", "[data-dsm-subs]", "[data-dsm-tag]"];
  for (const sel of selectors) {
    try {
      document.querySelectorAll(sel).forEach((el) => el.remove());
    } catch (e) {
    }
  }
  try {
    document.querySelectorAll("[data-dsm-hidden]").forEach((row) => {
      row.style.display = "";
      row.removeAttribute("data-dsm-hidden");
    });
    document.querySelectorAll("[data-dsm-overflow-hidden], [data-dsm-overflow-base]").forEach((btn) => {
      const base = btn.getAttribute("data-dsm-overflow-base");
      if (base != null && btn.textContent !== base) btn.textContent = base;
      btn.style.display = "";
      btn.removeAttribute("data-dsm-overflow-hidden");
      btn.removeAttribute("data-dsm-overflow-base");
      btn.removeAttribute("data-dsm-overflow-write");
      btn.removeAttribute("data-dsm-overflow-ver");
    });
    document.querySelectorAll("[data-dsm-overflow-hide]").forEach((el) => el.remove());
  } catch (e) {
  }
  try {
    document.querySelectorAll("[data-dsm-group-hidden]").forEach((owner) => {
      owner.style.display = owner.dataset.dsmPrevDisplay || "";
      owner.removeAttribute("data-dsm-group-hidden");
      delete owner.dataset.dsmPrevDisplay;
    });
  } catch (e) {
  }
}
function createSidebarAdapter() {
  let disabled = false;
  let misses = 0;
  const findFiber = (el) => {
    const k = Object.keys(el).find((kk) => kk.startsWith("__reactFiber") || kk.startsWith("__reactInternalInstance"));
    return k ? el[k] : null;
  };
  const recognize = (row) => {
    const out = { node: null, group: null };
    if (disabled || !row || typeof row !== "object") return out;
    let f = findFiber(row);
    let guard = 0;
    while (f && guard++ < 300) {
      const props = f.memoizedProps;
      if (props && props.node && typeof props.node === "object") out.node = props.node;
      if (props && props.group && typeof props.group === "object") out.group = props.group;
      f = f.return;
    }
    if (!out.node && !out.group) {
      if (++misses >= SIDEBAR_ADAPTER_MAX_MISSES && !disabled) {
        disabled = true;
        dsmTeardownSidebarAug();
        try {
          console.warn("[dsh-sessions-manager] \u4FA7\u680F\u6CE8\u5165 adapter v" + SIDEBAR_ADAPTER_VERSION + " \u5DF2\u505C\u7528\uFF1A\u672A\u8BC6\u522B\u5230\u5DF2\u77E5\u7684 DSH \u4FA7\u680F\u8282\u70B9\u7ED3\u6784\uFF08\u4E0A\u6E38\u53EF\u80FD\u5DF2\u6539\u7248\uFF09");
        } catch (e) {
        }
      }
    } else if (misses > 0) {
      misses = 0;
    }
    return out;
  };
  const recognizeGroupQuiet = (row) => {
    if (disabled || !row || typeof row !== "object") return null;
    let f = findFiber(row);
    let guard = 0;
    while (f && guard++ < 300) {
      const props = f.memoizedProps;
      if (props && props.group && typeof props.group === "object") return props.group;
      f = f.return;
    }
    return null;
  };
  return {
    version: SIDEBAR_ADAPTER_VERSION,
    get disabled() {
      return disabled;
    },
    findFiber,
    recognize,
    recognizeGroupQuiet
  };
}
var sidebarAdapter = createSidebarAdapter();
var sidebarMenuAugInstalled = false;
function installSidebarSessionMenuAug(ctx) {
  if (typeof document === "undefined") return;
  if (sidebarMenuAugInstalled) return;
  sidebarMenuAugInstalled = true;
  const AUG = "data-dsm-aug";
  let styleInjected = false;
  let activeSubClose = null;
  let hoverTimer = null;
  const sessionInfoFromMenu = (menuEl) => {
    let f = sidebarAdapter.findFiber(menuEl);
    let guard = 0;
    while (f && guard++ < 300) {
      const p = f.memoizedProps;
      if (p && p.node && typeof p.node.id === "string" && p.node.id) {
        return { id: p.node.id, cwd: p.node.cwd || p.node.workspacePath || null };
      }
      f = f.return;
    }
    return null;
  };
  const closeMenu = () => {
    try {
      document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    } catch (e) {
    }
    try {
      document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    } catch (e) {
    }
  };
  const escapeHtml = (s) => {
    const d = document.createElement("div");
    d.textContent = s == null ? "" : String(s);
    return d.innerHTML;
  };
  const toast = (msg) => {
    const t = document.createElement("div");
    const text = String(msg == null ? "" : msg);
    t.className = "dsm-toast" + (text.length > 28 ? " dsm-toast-long" : "");
    t.textContent = text;
    t.title = "\u70B9\u51FB\u5173\u95ED";
    t.setAttribute("role", "status");
    document.body.appendChild(t);
    let killTimer = null;
    const kill = () => {
      if (killTimer) clearTimeout(killTimer);
      t.remove();
    };
    killTimer = setTimeout(kill, toastDurationFor(text));
    t.addEventListener("click", kill);
  };
  const ensureStyle = () => {
    if (styleInjected) return;
    const s = document.createElement("style");
    s.dataset.dsm = "aug";
    s.textContent = SIDEBAR_AUG_CSS;
    document.head.appendChild(s);
    styleInjected = true;
  };
  const closeMoveSubmenu = () => {
    if (activeSubClose) {
      const f = activeSubClose;
      activeSubClose = null;
      f();
    }
  };
  const openMoveSubmenu = (moveBtn, info) => {
    ensureStyle();
    closeMoveSubmenu();
    const sub = document.createElement("div");
    sub.className = "dsm-sub";
    sub.setAttribute("role", "menu");
    sub.setAttribute("data-dsm-sub", "");
    sub.innerHTML = '<div class="dsm-sub-loading">\u52A0\u8F7D\u5DE5\u4F5C\u533A\u2026</div>';
    const r = moveBtn.getBoundingClientRect();
    const placeSub = () => {
      sub.style.top = Math.max(8, Math.min(Math.round(r.top - 4), window.innerHeight - sub.offsetHeight - 8)) + "px";
      sub.style.left = Math.max(8, Math.min(Math.round(r.right + 10), window.innerWidth - sub.offsetWidth - 8)) + "px";
    };
    document.body.appendChild(sub);
    placeSub();
    const closeSub = () => {
      activeSubClose = null;
      if (sub.parentNode) sub.remove();
      document.removeEventListener("mousedown", onDocDown, true);
      window.removeEventListener("blur", closeSub);
    };
    const onDocDown = (e) => {
      if (sub.contains(e.target) || moveBtn.contains(e.target)) return;
      closeSub();
    };
    sub.addEventListener("mousedown", (e) => e.stopPropagation());
    sub.addEventListener("mouseenter", () => {
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
    });
    sub.addEventListener("mouseleave", () => {
      hoverTimer = setTimeout(() => closeSub(), 160);
    });
    setTimeout(() => document.addEventListener("mousedown", onDocDown, true), 0);
    window.addEventListener("blur", closeSub);
    activeSubClose = closeSub;
    Promise.all([
      postJSON("/archived-sessions/workspaces", {}),
      postJSON("/archived-sessions/sessions", {})
    ]).then(([ws, sess]) => {
      const items = ws.items || [];
      const cur = (sess.items || []).find((x) => x.sessionId === info.id);
      const curPath = cur ? cur.workspacePath : info.cwd || null;
      if (!items.length) {
        sub.innerHTML = '<div class="dsm-sub-empty">\uFF08\u6682\u65E0\u53EF\u7528\u5DE5\u4F5C\u533A\uFF09</div>';
        placeSub();
        return;
      }
      sub.innerHTML = "";
      items.forEach((w) => {
        const isCur = !!curPath && w.path === curPath;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "dsm-sub-item";
        b.setAttribute("role", "menuitem");
        b.disabled = isCur;
        const name = document.createElement("span");
        name.className = "dsm-sub-name";
        name.textContent = w.title || pathName(w.path) || w.workspaceId;
        b.appendChild(name);
        if (isCur) {
          const c = document.createElement("span");
          c.className = "dsm-sub-cur";
          c.textContent = "\u5F53\u524D";
          b.appendChild(c);
        }
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          closeSub();
          closeMenu();
          postActiveAware("/archived-sessions/move", { sessionId: info.id, targetPath: w.path }).then((r2) => {
            const label = w.title || pathName(w.path) || "\u76EE\u6807\u5DE5\u4F5C\u533A";
            if (r2 && r2.queued) {
              toast(r2.notes && r2.notes.length ? r2.notes.join(" ") : "\u4F1A\u8BDD\u6B63\u88AB DSH \u6253\u5F00\uFF0C\u5DF2\u6392\u961F\u5F85\u79FB\u52A8\uFF1B\u91CD\u542F DSH \u540E\u4F1A\u81EA\u52A8\u5B8C\u6210\uFF08\u8BF7\u5148\u522B\u6253\u5F00\u5B83\uFF09\u3002");
              return;
            }
            toast(r2 && r2.already ? `\u5DF2\u5728\u300C${label}\u300D` : `\u5DF2\u79FB\u5230\u300C${label}\u300D`);
          }).catch((ee) => toast("\u79FB\u52A8\u5931\u8D25\uFF1A" + String(ee && ee.message || ee)));
        });
        sub.appendChild(b);
      });
      placeSub();
    }).catch((e) => {
      sub.innerHTML = '<div class="dsm-sub-err">' + escapeHtml(String(e && e.message || e)) + "</div>";
      placeSub();
    });
  };
  const openDeleteConfirm = (id) => {
    ensureStyle();
    const backdrop = document.createElement("div");
    backdrop.className = "dsm-backdrop";
    const dlg = document.createElement("div");
    dlg.className = "dsm-dlg";
    dlg.innerHTML = '<h3 class="dsm-title">\u5220\u9664\u4F1A\u8BDD</h3><p class="dsm-text">\u786E\u8BA4\u5C06\u8BE5\u4F1A\u8BDD\u79FB\u5165\u56DE\u6536\u7AD9\uFF1F\u53EF\u5728\u300C\u8BBE\u7F6E \u2192 \u4F1A\u8BDD\u7BA1\u7406 \u2192 \u56DE\u6536\u7AD9\u300D\u4E2D\u6062\u590D\u6216\u5F7B\u5E95\u5220\u9664\u3002</p><div class="dsm-actions"><button type="button" class="dsm-btn" data-role="cancel">\u53D6\u6D88</button><button type="button" class="dsm-btn dsm-del" data-role="ok">\u79FB\u5165\u56DE\u6536\u7AD9</button></div>';
    backdrop.appendChild(dlg);
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) close();
    });
    dlg.querySelector("[data-role=cancel]").addEventListener("click", close);
    dlg.querySelector("[data-role=ok]").addEventListener("click", () => {
      close();
      postJSON("/archived-sessions/delete", { sessionId: id }).then(() => {
        if (dsmTrashIds) dsmTrashIds.add(String(id));
        if (dsmRepaintDots) dsmRepaintDots();
        toast("\u5DF2\u79FB\u5165\u56DE\u6536\u7AD9");
      }).catch((e) => toast("\u5220\u9664\u5931\u8D25\uFF1A" + String(e && e.message || e)));
    });
  };
  const contextMenuSvc = () => {
    try {
      return ctx && typeof ctx.get === "function" ? ctx.get("contextMenus") : null;
    } catch (e) {
      return null;
    }
  };
  let menuSnapshot = { at: 0, workspaces: [], sessionPath: /* @__PURE__ */ new Map(), starred: /* @__PURE__ */ new Set() };
  let menuSnapshotLoading = null;
  const MENU_SNAPSHOT_TTL = 3e4;
  const starLocal = /* @__PURE__ */ new Map();
  const STAR_LOCAL_TTL = 3e4;
  const setStarSnapshot = (id, starred) => {
    const next = new Set(menuSnapshot.starred);
    if (starred) next.add(id);
    else next.delete(id);
    starLocal.set(id, { starred, at: Date.now() });
    menuSnapshot = { ...menuSnapshot, starred: next };
  };
  const refreshMenuSnapshot = () => {
    if (menuSnapshotLoading) return menuSnapshotLoading;
    menuSnapshotLoading = (async () => {
      try {
        const [ws, sess] = await Promise.all([
          postJSON("/archived-sessions/workspaces", {}),
          postJSON("/archived-sessions/sessions", {})
        ]);
        const sessionPath = /* @__PURE__ */ new Map();
        const serverStarred = [];
        for (const item of sess && sess.items || []) {
          if (!item || item.sessionId == null) continue;
          const id = String(item.sessionId);
          if (typeof item.workspacePath === "string") sessionPath.set(id, item.workspacePath);
          if (item.starred === true) serverStarred.push(id);
        }
        const now = Date.now();
        const { starred, expired } = overlayStarred(serverStarred, starLocal, now, STAR_LOCAL_TTL);
        for (const id of expired) starLocal.delete(id);
        menuSnapshot = { at: now, workspaces: ws && ws.items || [], sessionPath, starred };
      } catch (e) {
      } finally {
        menuSnapshotLoading = null;
      }
      return menuSnapshot;
    })();
    return menuSnapshotLoading;
  };
  const warmMenuSnapshot = () => {
    if (menuSnapshotLoading) return;
    if (Date.now() - menuSnapshot.at < MENU_SNAPSHOT_TTL) return;
    refreshMenuSnapshot().catch(() => {
    });
  };
  let dataMenusRegistered = false;
  const registerDataMenus = (svc) => {
    if (dataMenusRegistered) return;
    const registerOne = (make, label) => {
      try {
        ctx.effect(make, label);
      } catch (e) {
      }
    };
    registerOne(() => svc.register({
      id: "dsm.mark-unread",
      target: "session",
      order: 50,
      resolve: ({ sessionId }) => {
        const id = String(sessionId);
        const marked = dsmLoadManual().has(id);
        return [{
          id: "toggle",
          label: marked ? "\u6807\u8BB0\u5DF2\u8BFB" : "\u6807\u8BB0\u672A\u8BFB",
          run: () => {
            dsmToggleManual(id);
          }
        }];
      }
    }), "dsm: mark unread menu");
    const starMenuItem = (id, starred) => ({
      id: "star",
      label: starMenuLabel(starred),
      icon: { key: starMenuIconKey(starred) },
      // 乐观更新 + 失败回滚，与设置面板 toggleStar 同一套契约。失败自己报，
      // 不依赖宿主的失败文案（菜单项文案已回滚成原值，不报就是静默失败）。
      run: async () => {
        const next = !starred;
        setStarSnapshot(id, next);
        try {
          await postJSON("/archived-sessions/star/set", { sessionId: id, starred: next });
          toast(next ? "\u5DF2\u6536\u85CF" : "\u5DF2\u53D6\u6D88\u6536\u85CF");
        } catch (e) {
          setStarSnapshot(id, !next);
          toast("\u6536\u85CF\u5931\u8D25\uFF1A" + String(e && e.message || e));
        }
      }
    });
    registerOne(() => svc.register({
      id: "dsm.star",
      target: "session",
      order: 550,
      resolve: ({ sessionId }) => {
        const id = String(sessionId);
        if (!menuSnapshot.at) {
          return refreshMenuSnapshot().then(() => [starMenuItem(id, menuSnapshot.starred.has(id))]);
        }
        warmMenuSnapshot();
        return [starMenuItem(id, menuSnapshot.starred.has(id))];
      }
    }), "dsm: star session menu");
    registerOne(() => svc.register({
      id: "dsm.move-session",
      target: "session",
      order: 700,
      // 同步 resolve（不返回 Promise）：rc.3 对异步 resolve 有 1s 预算，超时算失败。
      resolve: ({ sessionId }) => {
        const id = String(sessionId);
        const disabled = (reason) => [{
          id: "move",
          label: "\u79FB\u52A8\u4F1A\u8BDD",
          afterContent: true,
          disabled: true,
          ...reason ? { failureLabel: reason } : {}
        }];
        const cap = dsmActionCapability("relocateSession") || dsmActionCapability("move");
        if (!cap || !cap.available) return disabled(cap && cap.reason);
        const snap = menuSnapshot;
        if (!snap.workspaces.length) {
          warmMenuSnapshot();
          return disabled();
        }
        if (Date.now() - snap.at >= MENU_SNAPSHOT_TTL) warmMenuSnapshot();
        const curPath = snap.sessionPath.get(id) || null;
        return [{
          id: "move",
          label: "\u79FB\u52A8\u4F1A\u8BDD",
          afterContent: true,
          children: snap.workspaces.map((w) => {
            const name = w.title || pathName(w.path) || w.workspaceId;
            const isCur = !!curPath && w.path === curPath;
            return {
              id: "ws:" + String(w.path),
              label: isCur ? name + "\uFF08\u5F53\u524D\uFF09" : name,
              disabled: isCur,
              failureLabel: "\u79FB\u52A8\u5931\u8D25",
              run: async () => {
                const r = await postActiveAware("/archived-sessions/move", { sessionId: id, targetPath: w.path });
                menuSnapshot = { ...menuSnapshot, at: 0 };
                if (r && r.queued) {
                  toast(r.notes && r.notes.length ? r.notes.join(" ") : "\u4F1A\u8BDD\u6B63\u88AB DSH \u6253\u5F00\uFF0C\u5DF2\u6392\u961F\u5F85\u79FB\u52A8\uFF1B\u91CD\u542F DSH \u540E\u4F1A\u81EA\u52A8\u5B8C\u6210\uFF08\u8BF7\u5148\u522B\u6253\u5F00\u5B83\uFF09\u3002");
                  return;
                }
                toast(r && r.already ? `\u5DF2\u5728\u300C${name}\u300D` : `\u5DF2\u79FB\u5230\u300C${name}\u300D`);
              }
            };
          })
        }];
      }
    }), "dsm: move session menu");
    registerOne(() => svc.register({
      id: "dsm.delete-session",
      target: "session",
      order: 800,
      resolve: ({ sessionId }) => [{
        id: "delete",
        label: "\u5220\u9664\u4F1A\u8BDD",
        afterContent: true,
        danger: true,
        run: () => {
          openDeleteConfirm(String(sessionId));
        }
      }]
    }), "dsm: delete session menu");
    dataMenusRegistered = true;
  };
  const dsmStarMenuIcon = (filled) => function DsmStarMenuIcon() {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "svg",
      {
        width: "16",
        height: "16",
        viewBox: "0 0 24 24",
        "aria-hidden": "true",
        focusable: "false",
        fill: filled ? "currentColor" : "none",
        stroke: "currentColor",
        strokeWidth: "1.8",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: STAR_PATH })
      }
    );
  };
  const registerStarMenuIcons = () => {
    try {
      ctx.effect(() => ctx.slots.inject("contextMenu.icon", function* () {
        yield ctx.slots.register({ name: "contextMenu.icon", key: STAR_ICON_KEYS.off }, dsmStarMenuIcon(false));
        yield ctx.slots.register({ name: "contextMenu.icon", key: STAR_ICON_KEYS.on }, dsmStarMenuIcon(true));
      }), "dsm: star menu icon");
    } catch (e) {
    }
  };
  const activateDataMenus = () => {
    const svc = contextMenuSvc();
    if (!svc || typeof svc.register !== "function" || typeof ctx.effect !== "function") return false;
    try {
      registerDataMenus(svc);
    } catch (e) {
      return false;
    }
    registerStarMenuIcons();
    warmMenuSnapshot();
    dsmReportMenuMode("contextMenus");
    return true;
  };
  const augmentMenu = (menuEl, info) => {
    warmMenuSnapshot();
    if (menuEl.querySelector("[" + AUG + "]")) return;
    const viewport = menuEl.querySelector('[role="presentation"]') || menuEl.firstElementChild;
    if (!viewport) return;
    const proto = menuEl.querySelector('[role="menuitem"]');
    if (!proto) return;
    const protoWrap = proto.parentElement;
    const protoCls = proto.className;
    const protoWrapCls = protoWrap ? protoWrap.className : "";
    const ICON_MOVE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v4"/><path d="M10 13l2 2 2-2"/></svg>';
    const ICON_DEL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M9 7V4h6v3"/></svg>';
    const ICON_UNREAD = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>';
    const ICON_STAR = (on) => '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + (on ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + STAR_PATH + '"/></svg>';
    const mk = (label, svg, danger) => {
      const wrap = protoWrap ? protoWrap.cloneNode(false) : document.createElement("div");
      if (protoWrapCls) wrap.className = protoWrapCls;
      wrap.setAttribute(AUG + "-wrap", "");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "menuitem");
      btn.className = protoCls;
      const icon = document.createElement("span");
      icon.style.cssText = "display:inline-flex;flex:none;width:16px;height:16px;align-items:center;justify-content:center;color:" + (danger ? "var(--dsw-alias-state-error-primary)" : "var(--dsw-alias-label-tertiary)");
      icon.innerHTML = svg;
      const lab = document.createElement("span");
      lab.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
      lab.textContent = label;
      btn.appendChild(icon);
      btn.appendChild(lab);
      if (danger) btn.style.color = "var(--dsw-alias-state-error-primary)";
      btn.setAttribute(AUG, "");
      wrap.appendChild(btn);
      return { wrap, btn };
    };
    const starredNow = menuSnapshot.starred.has(String(info.id));
    const star = mk(starMenuLabel(starredNow), ICON_STAR(starredNow), false);
    const move = mk("\u79FB\u52A8\u4F1A\u8BDD", ICON_MOVE, false);
    const del = mk("\u5220\u9664\u4F1A\u8BDD", ICON_DEL, true);
    const mark = mk(dsmLoadManual().has(info.id) ? "\u6807\u8BB0\u5DF2\u8BFB" : "\u6807\u8BB0\u672A\u8BFB", ICON_UNREAD, false);
    if (starredNow && star.btn.firstChild) star.btn.firstChild.style.color = "var(--dsw-alias-state-business-primary)";
    const moveCapability = dsmActionCapability("relocateSession") || dsmActionCapability("move");
    if (!moveCapability || !moveCapability.available) {
      move.btn.disabled = true;
      move.btn.title = moveCapability && moveCapability.reason || "\u6B63\u5728\u68C0\u67E5\u5F53\u524D\u7248\u672C\u7684\u79FB\u52A8\u80FD\u529B";
    }
    if (mark.btn.firstChild) mark.btn.firstChild.style.color = "var(--dsw-alias-state-business-primary)";
    const chev = document.createElement("span");
    chev.style.cssText = "margin-left:auto;flex:none;color:var(--dsw-alias-label-tertiary);font-size:14px;line-height:1";
    chev.textContent = "\u203A";
    move.btn.appendChild(chev);
    move.btn.addEventListener("mouseenter", () => {
      if (!document.querySelector("[data-dsm-sub]")) openMoveSubmenu(move.btn, info);
    });
    move.btn.addEventListener("mouseleave", () => {
      hoverTimer = setTimeout(() => closeMoveSubmenu(), 160);
    });
    move.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
    });
    del.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      closeMoveSubmenu();
      openDeleteConfirm(info.id);
    });
    mark.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      closeMoveSubmenu();
      dsmToggleManual(info.id);
      closeMenu();
    });
    star.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      const id = info.id;
      const next = !starredNow;
      closeMoveSubmenu();
      closeMenu();
      setStarSnapshot(id, next);
      postJSON("/archived-sessions/star/set", { sessionId: id, starred: next }).then(() => toast(next ? "\u5DF2\u6536\u85CF" : "\u5DF2\u53D6\u6D88\u6536\u85CF")).catch((err) => {
        setStarSnapshot(id, !next);
        toast("\u6536\u85CF\u5931\u8D25\uFF1A" + String(err && err.message || err));
      });
    });
    viewport.appendChild(move.wrap);
    viewport.appendChild(del.wrap);
    viewport.insertBefore(mark.wrap, viewport.firstElementChild);
    viewport.insertBefore(star.wrap, mark.wrap.nextSibling);
    window.dispatchEvent(new Event("resize"));
  };
  warmMenuSnapshot();
  if (activateDataMenus()) return;
  dsmReportMenuMode("dom");
  const seen = /* @__PURE__ */ new WeakSet();
  const obs = new MutationObserver(() => {
    if (sidebarAdapter.disabled) return;
    const menus = document.querySelectorAll('body > [role="menu"]');
    menus.forEach((menuEl) => {
      if (seen.has(menuEl)) return;
      const info = sessionInfoFromMenu(menuEl);
      if (!info) return;
      seen.add(menuEl);
      try {
        augmentMenu(menuEl, info);
      } catch (e) {
      }
    });
  });
  obs.observe(document.body, { childList: true, subtree: false });
  let switchTimer = null;
  const disposeDomAug = () => {
    sidebarMenuAugInstalled = false;
    try {
      obs.disconnect();
    } catch (e) {
    }
    if (switchTimer) {
      clearInterval(switchTimer);
      switchTimer = null;
    }
    if (activeSubClose) {
      try {
        activeSubClose();
      } catch (e) {
      }
      activeSubClose = null;
    }
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    try {
      document.querySelectorAll("[" + AUG + "-wrap]").forEach((el) => el.remove());
    } catch (e) {
    }
    try {
      document.querySelectorAll("[" + AUG + "]").forEach((el) => el.remove());
    } catch (e) {
    }
  };
  let tries = 0;
  switchTimer = setInterval(() => {
    if (activateDataMenus()) {
      if (switchTimer) {
        clearInterval(switchTimer);
        switchTimer = null;
      }
      disposeDomAug();
      return;
    }
    if (++tries >= 20) {
      if (switchTimer) {
        clearInterval(switchTimer);
        switchTimer = null;
      }
    }
  }, 100);
  return disposeDomAug;
}
function installSidebarStatusDots() {
  if (typeof document === "undefined") return;
  const DOT = "data-dsm-dot";
  const DSM_HIDDEN_ATTR = "data-dsm-hidden";
  const GROUP_UNIT_ATTR = "data-dsm-group-hidden";
  const DSM_OVERFLOW_BASE = "data-dsm-overflow-base";
  const DSM_OVERFLOW_WRITE = "data-dsm-overflow-write";
  const DSM_OVERFLOW_VER = "data-dsm-overflow-ver";
  const DSM_OVERFLOW_HIDDEN = "data-dsm-overflow-hidden";
  let overflowHideStyle = null;
  const overflowHiddenKeys = /* @__PURE__ */ new Set();
  const flushOverflowHide = () => {
    if (!overflowHiddenKeys.size) {
      if (overflowHideStyle && overflowHideStyle.parentNode) overflowHideStyle.parentNode.removeChild(overflowHideStyle);
      overflowHideStyle = null;
      return;
    }
    if (!overflowHideStyle) {
      overflowHideStyle = document.createElement("style");
      overflowHideStyle.setAttribute("data-dsm-overflow-hide", "");
      document.head.appendChild(overflowHideStyle);
    }
    const selectors = [...overflowHiddenKeys].map((k) => '[data-row-key="overflow:' + String(k).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"]');
    const css = selectors.join(",") + "{display:none!important}";
    if (overflowHideStyle.textContent !== css) overflowHideStyle.textContent = css;
  };
  const setOverflowHidden = (btn, hidden) => {
    const key = (btn.getAttribute("data-row-key") || "").slice("overflow:".length);
    if (key) {
      if (hidden) overflowHiddenKeys.add(key);
      else overflowHiddenKeys.delete(key);
    }
    if (hidden) {
      if (!btn.hasAttribute(DSM_OVERFLOW_HIDDEN)) btn.setAttribute(DSM_OVERFLOW_HIDDEN, "");
    } else if (btn.hasAttribute(DSM_OVERFLOW_HIDDEN)) {
      btn.removeAttribute(DSM_OVERFLOW_HIDDEN);
    }
    if (key) flushOverflowHide();
  };
  let overflowDebugged = false;
  const debugOverflowOnce = (msg) => {
    if (overflowDebugged) return;
    overflowDebugged = true;
    try {
      console.debug("[dsh-sessions-manager] \u5C55\u5F00\u8BA1\u6570\uFF1A" + msg);
    } catch (e) {
    }
  };
  if (!document.querySelector("style[data-dsm=aug]")) {
    const s = document.createElement("style");
    s.dataset.dsm = "aug";
    s.textContent = SIDEBAR_AUG_CSS;
    document.head.appendChild(s);
  }
  const rowNode = (row) => sidebarAdapter.recognize(row).node;
  const rowId = (row) => {
    const node = rowNode(row);
    return node ? node.id : null;
  };
  let curActive = null;
  const activeRowId = () => {
    const sel = document.querySelector('[role="treeitem"][aria-selected="true"]');
    return sel ? rowId(sel) : null;
  };
  const manualUnread = dsmLoadManual();
  const titleBaselines = /* @__PURE__ */ new WeakMap();
  const setGroupHidden = (scope, hidden) => {
    if (hidden) {
      if (!scope.hasAttribute(GROUP_UNIT_ATTR)) {
        scope.dataset.dsmPrevDisplay = scope.style.display || "";
        scope.setAttribute(GROUP_UNIT_ATTR, "");
      }
      if (scope.style.display !== "none") scope.style.display = "none";
      return;
    }
    if (!scope.hasAttribute(GROUP_UNIT_ATTR)) return;
    const prev = scope.dataset.dsmPrevDisplay || "";
    if (scope.style.display !== prev) scope.style.display = prev;
    scope.removeAttribute(GROUP_UNIT_ATTR);
    delete scope.dataset.dsmPrevDisplay;
  };
  const isShownWithin = (el, stopAt) => {
    let node = el;
    while (node && node !== stopAt) {
      if (node.style && node.style.display === "none") return false;
      if (node.hasAttribute && (node.hasAttribute(GROUP_UNIT_ATTR) || node.hasAttribute(DSM_HIDDEN_ATTR))) return false;
      node = node.parentElement;
    }
    return true;
  };
  const groupSessionRows = (scope, btn) => {
    const out = [];
    if (!scope || !scope.children) return out;
    for (const el of scope.children) {
      if (el === btn || !el.getAttribute) continue;
      const k = el.getAttribute("data-row-key") || "";
      if (el.getAttribute("role") === "treeitem" && k.startsWith("session:")) out.push(el);
    }
    if (out.length) return out;
    let rows = null;
    try {
      rows = scope.querySelectorAll('[role="treeitem"][data-row-key^="session:"]');
    } catch (e) {
      return out;
    }
    for (const el of rows) {
      let owner = el.parentElement;
      let ok = true;
      while (owner && owner !== scope) {
        if (owner.getAttribute && owner.getAttribute("role") === "group") {
          ok = false;
          break;
        }
        owner = owner.parentElement;
      }
      if (ok) out.push(el);
    }
    return out;
  };
  const groupContainerOf = (row) => {
    let el = row ? row.parentElement : null;
    for (let depth = 0; el && depth < 4; depth++) {
      if (typeof el.getAttribute !== "function") return null;
      if (!el.getAttribute("role")) return el;
      el = el.parentElement;
    }
    return null;
  };
  function dsmSyncEmptyGroups(purgedNow, activeId) {
    let rows = null;
    try {
      rows = document.querySelectorAll('[role="treeitem"][data-row-key^="workspace:"]');
    } catch (e) {
      return;
    }
    if (!rows || !rows.length) return;
    const purged = purgedNow instanceof Set ? purgedNow : /* @__PURE__ */ new Set();
    let hiddenIds = null;
    const hiddenIdSet = () => {
      if (hiddenIds) return hiddenIds;
      hiddenIds = /* @__PURE__ */ new Set();
      if (dsmTrashIds) for (const id of dsmTrashIds) hiddenIds.add(id);
      for (const id of purged) hiddenIds.add(id);
      for (const [id, info] of dsmLineage.entries()) {
        if (!info || !info.empty) continue;
        if (activeId && id === activeId) continue;
        hiddenIds.add(id);
      }
      return hiddenIds;
    };
    rows.forEach((row) => {
      try {
        const scope = groupContainerOf(row);
        if (!scope || scope === document.body) return;
        let rendered = 0;
        for (const el of groupSessionRows(scope, row)) {
          if (el.hasAttribute(DSM_HIDDEN_ATTR)) continue;
          rendered++;
        }
        if (rendered > 0) {
          setGroupHidden(scope, false);
          return;
        }
        for (const nested of scope.querySelectorAll('[data-row-key^="workspace:"]')) {
          if (nested === row) continue;
          if (!isShownWithin(nested, scope)) continue;
          setGroupHidden(scope, false);
          return;
        }
        const group = sidebarAdapter.recognizeGroupQuiet(row);
        const sessions = group && Array.isArray(group.sessions) ? group.sessions : null;
        setGroupHidden(scope, shouldHideEmptyGroup(
          aliveSessionCount(sessions, hiddenIdSet()),
          group !== null && group.containsCurrent === true
        ));
      } catch (e) {
      }
    });
  }
  const OVERFLOW_SIGS = /* @__PURE__ */ new WeakMap();
  const overflowSignature = (scope, btn, purgedNow) => {
    let n = 0;
    let firstKey = "";
    let lastKey = "";
    for (const el of groupSessionRows(scope, btn)) {
      if (el.hasAttribute(DSM_HIDDEN_ATTR)) continue;
      n++;
      const k = el.getAttribute("data-row-key") || "";
      if (!firstKey) firstKey = k;
      lastKey = k;
    }
    return n + "|" + firstKey + "|" + lastKey + "|" + (btn.textContent || "") + "|" + (btn.style.display || "") + "|" + (dsmTrashIds ? dsmTrashIds.size : -1) + "|" + purgedNow.size + "|" + dsmLineage.size;
  };
  function dsmSyncOverflowLabels(purgedNow, activeId) {
    let buttons = null;
    try {
      buttons = document.querySelectorAll('[data-row-key^="overflow:"]');
    } catch (e) {
      return;
    }
    if (!buttons || !buttons.length) return;
    try {
      buttons.forEach((btn) => {
        const scope = btn.parentElement;
        if (!scope || !scope.children) return;
        const sig = overflowSignature(scope, btn, purgedNow);
        if (OVERFLOW_SIGS.get(btn) === sig) return;
        const key = (btn.getAttribute("data-row-key") || "").slice("overflow:".length);
        const wsKey = "workspace:" + key;
        let wsRow = null;
        for (const el of scope.children) {
          if (el.getAttribute && el.getAttribute("data-row-key") === wsKey) {
            wsRow = el;
            break;
          }
        }
        if (!wsRow) {
          try {
            wsRow = scope.querySelector('[data-row-key="' + wsKey.replace(/"/g, '\\"') + '"]');
          } catch (e) {
            wsRow = null;
          }
        }
        const group = wsRow ? sidebarAdapter.recognizeGroupQuiet(wsRow) : null;
        const nodes = group && Array.isArray(group.sessions) ? group.sessions : null;
        if (!nodes) {
          restoreOverflowButton(btn);
          OVERFLOW_SIGS.set(btn, overflowSignature(scope, btn, purgedNow));
          return;
        }
        const groupCount = group && typeof group.sessionCount === "number" ? group.sessionCount : null;
        const collapsed = !nodes.length && groupCount != null && groupCount > 0;
        const ids = /* @__PURE__ */ new Set();
        for (const node of nodes && nodes.length ? nodes : []) {
          if (!node || node.blank) continue;
          const id = node.id != null ? String(node.id) : "";
          if (!id) continue;
          if (dsmTrashIds && dsmTrashIds.has(id) || purgedNow.has(id)) continue;
          const li = dsmLineage.get(id);
          if (li && li.empty && id !== activeId) continue;
          ids.add(id);
        }
        const rendered = [];
        for (const el of groupSessionRows(scope, btn)) {
          const k = el.getAttribute("data-row-key") || "";
          rendered.push({ id: k.slice("session:".length), pluginHidden: el.hasAttribute(DSM_HIDDEN_ATTR) });
        }
        if (!nodes.length && !collapsed) {
          restoreOverflowButton(btn);
          OVERFLOW_SIGS.set(btn, overflowSignature(scope, btn, purgedNow));
          return;
        }
        if (!ids.size && rendered.length) {
          restoreOverflowButton(btn);
          OVERFLOW_SIGS.set(btn, overflowSignature(scope, btn, purgedNow));
          return;
        }
        if (collapsed) {
          const wsCwd = group && typeof group.cwd === "string" ? group.cwd : null;
          const trashInGroup = wsCwd != null && dsmTrashCountByCwd ? dsmTrashCountByCwd.get(wsCwd) || 0 : null;
          const visibleTotal = collapsedVisibleTotal(groupCount, trashInGroup);
          if (visibleTotal == null) {
            restoreOverflowButton(btn);
            OVERFLOW_SIGS.set(btn, overflowSignature(scope, btn, purgedNow));
            return;
          }
          const more2 = remainingRows(visibleTotal, 0);
          applyOverflowPlan(btn, more2, "\u6298\u53E0 \u603B\u6570 " + groupCount + " / \u56DE\u6536\u7AD9 " + trashInGroup);
          OVERFLOW_SIGS.set(btn, overflowSignature(scope, btn, purgedNow));
          return;
        }
        const renderedVisible = countRenderedVisible(rendered, ids);
        const more = remainingRows(ids.size, renderedVisible);
        applyOverflowPlan(btn, more, "\u53EF\u89C1 " + ids.size + " / \u5DF2\u6E32\u67D3 " + renderedVisible);
        OVERFLOW_SIGS.set(btn, overflowSignature(scope, btn, purgedNow));
      });
    } catch (e) {
      try {
        console.debug("[dsh-sessions-manager] \u5C55\u5F00\u8BA1\u6570\u6821\u51C6\u8DF3\u8FC7\uFF1A" + (e && e.message));
      } catch (e2) {
      }
    }
  }
  function applyOverflowPlan(btn, more, detail) {
    const raw = btn.textContent || "";
    const ver = String(SIDEBAR_ADAPTER_VERSION);
    const fresh = btn.getAttribute(DSM_OVERFLOW_VER) === ver;
    const last = fresh ? btn.getAttribute(DSM_OVERFLOW_WRITE) : null;
    let baseline = fresh ? btn.getAttribute(DSM_OVERFLOW_BASE) : null;
    if (baseline == null || raw !== last) baseline = raw;
    btn.setAttribute(DSM_OVERFLOW_BASE, baseline);
    btn.setAttribute(DSM_OVERFLOW_VER, ver);
    const bm = baseline.match(/(\d[\d,]*)/);
    const upstream = bm ? Number(bm[1].replace(/,/g, "")) : null;
    if (more != null && upstream != null && upstream > 0 && more > upstream) {
      more = upstream;
      debugOverflowOnce((detail || "") + "\uFF0C\u8D85\u8FC7\u4E0A\u6E38\u8BA1\u6570 " + upstream + "\uFF0C\u5DF2\u6309\u4E0A\u6E38\u8BA1\u6570\u6536\u655B");
    }
    const plan = overflowPlan(baseline, more);
    if (plan.hide) {
      setOverflowHidden(btn, true);
      btn.setAttribute(DSM_OVERFLOW_WRITE, baseline);
      return;
    }
    setOverflowHidden(btn, false);
    if (plan.changed) {
      if (btn.textContent !== plan.text) btn.textContent = plan.text;
      btn.setAttribute(DSM_OVERFLOW_WRITE, plan.text);
    } else {
      if (btn.textContent !== baseline) btn.textContent = baseline;
      btn.setAttribute(DSM_OVERFLOW_WRITE, baseline);
    }
  }
  function restoreOverflowButton(btn) {
    const verbatim = btn.getAttribute(DSM_OVERFLOW_BASE);
    if (verbatim != null && btn.textContent !== verbatim) btn.textContent = verbatim;
    setOverflowHidden(btn, false);
  }
  const paint = () => {
    if (sidebarAdapter.disabled) return;
    const activeId = activeRowId();
    if (activeId !== curActive && activeId && manualUnread.has(activeId)) {
      manualUnread.delete(activeId);
      dsmSaveManual();
    }
    curActive = activeId;
    const purgedNow = dsmLoadPurged();
    const kidsByParent = (() => {
      const m = /* @__PURE__ */ new Map();
      for (const [id, info] of dsmLineage.entries()) {
        if (info.origin !== "subagent" || !info.parentSession) continue;
        if (dsmTrashIds && dsmTrashIds.has(id) || purgedNow.has(id)) continue;
        m.set(info.parentSession, (m.get(info.parentSession) || 0) + 1);
      }
      return m;
    })();
    const rows = document.querySelectorAll('[role="treeitem"]');
    document.querySelectorAll("[data-dsm-subs]").forEach((box) => {
      const pid = box.getAttribute("data-dsm-subs");
      const prev = box.previousElementSibling;
      if (!prev || rowId(prev) !== pid) box.remove();
    });
    rows.forEach((row) => {
      const id = rowId(row);
      if (!id) return;
      const purged = purgedNow;
      if (dsmTrashIds && dsmTrashIds.has(id) || purged.has(id)) {
        if (row.style.display !== "none") row.style.display = "none";
        if (row.getAttribute(DSM_HIDDEN_ATTR) !== "trash") row.setAttribute(DSM_HIDDEN_ATTR, "trash");
        const d = row.querySelector("[" + DOT + "]");
        if (d) d.remove();
        dsmDropSubList(row, id);
        return;
      }
      const li = dsmLineage.get(id);
      const isSub = !!(li && li.origin === "subagent");
      const isEmpty = !!(li && li.empty);
      row.classList.remove("dsm-row-sub");
      row.classList.toggle("dsm-row-active", id === activeId);
      row.style.removeProperty("--dsm-indent");
      let hideLineage = false;
      if (li && isSub) {
        row.classList.add("dsm-row-sub");
        if (getComputedStyle(row).position === "static") row.style.position = "relative";
        const depth = Math.max(0, (li.delegationDepth || 1) - 1);
        if (depth > 0) row.style.setProperty("--dsm-indent", String(depth * 10) + "px");
      } else if (li && isEmpty && id !== activeId) {
        hideLineage = true;
      }
      if (hideLineage) {
        if (row.style.display !== "none") row.style.display = "none";
        if (row.getAttribute(DSM_HIDDEN_ATTR) !== "empty") row.setAttribute(DSM_HIDDEN_ATTR, "empty");
        const d = row.querySelector("[" + DOT + "]");
        if (d) d.remove();
        dsmDropSubList(row, id);
        return;
      }
      if (row.style.display === "none") row.style.display = "";
      if (row.hasAttribute(DSM_HIDDEN_ATTR)) row.removeAttribute(DSM_HIDDEN_ATTR);
      if (!isEmpty && li && li.parentSession && li.origin !== "subagent") {
        const parentTitle = dsmAuthoritativeTitles.get(li.parentSession);
        const tip = parentTitle ? "\u5206\u652F\u4E8E\uFF1A" + parentTitle : "\u5206\u652F\u4F1A\u8BDD\uFF08\u70B9\u51FB\u67E5\u770B\u6765\u6E90\u4F1A\u8BDD\uFF09";
        let fork = row.querySelector('[data-dsm-tag="fork"]');
        if (!fork) {
          fork = document.createElement("button");
          fork.type = "button";
          fork.dataset.dsmTag = "fork";
          fork.className = "dsm-tag dsm-tag-fork";
          fork.textContent = "\u2442 \u5206\u652F";
          fork.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            const target = e.currentTarget.dataset.dsmForkParent || "";
            const rows2 = document.querySelectorAll('[role="treeitem"]');
            for (const other of rows2) {
              if (rowId(other) === target) {
                other.scrollIntoView({ block: "center", behavior: "smooth" });
                other.classList.add("dsm-row-flash");
                setTimeout(() => other.classList.remove("dsm-row-flash"), 1200);
                break;
              }
            }
          });
          row.appendChild(fork);
        }
        if (fork.dataset.dsmForkParent !== li.parentSession) fork.dataset.dsmForkParent = String(li.parentSession);
        if (fork.title !== tip) {
          fork.title = tip;
          fork.setAttribute("aria-label", tip);
        }
      } else {
        const staleFork = row.querySelector('[data-dsm-tag="fork"]');
        if (staleFork) staleFork.remove();
      }
      if (!isEmpty && !isSub) {
        const kids = kidsByParent.get(id);
        const existingKids = row.querySelector("[data-dsm-kids]");
        const open = dsmSubsOpen.has(id);
        row.classList.toggle("dsm-row-open", open);
        if (kids) {
          const text = (open ? "\u25BE " : "\u25B8 ") + kids + " \u5B50\u4EE3\u7406";
          let badge = existingKids;
          if (!badge) {
            badge = document.createElement("button");
            badge.type = "button";
            badge.dataset.dsmKids = "";
            badge.className = "dsm-kids-badge";
            badge.addEventListener("click", (e) => {
              e.stopPropagation();
              e.preventDefault();
              dsmToggleSubs(badge);
            });
            row.appendChild(badge);
          }
          if (badge.dataset.dsmParentId !== id) badge.dataset.dsmParentId = id;
          if (badge.textContent !== text) badge.textContent = text;
          const label = (open ? "\u6536\u8D77" : "\u5C55\u5F00") + "\u8BE5\u4F1A\u8BDD\u7684 " + kids + " \u4E2A\u5B50\u4EE3\u7406";
          if (badge.getAttribute("aria-label") !== label) {
            badge.setAttribute("aria-label", label);
            badge.title = label;
          }
          if (badge.getAttribute("aria-expanded") !== String(open)) badge.setAttribute("aria-expanded", String(open));
          if (open) dsmSyncSubList(row, id);
          else dsmDropSubList(row, id);
        } else {
          if (existingKids) existingKids.remove();
          dsmDropSubList(row, id);
        }
      } else {
        row.classList.remove("dsm-row-open");
        const staleKids = row.querySelector("[data-dsm-kids]");
        if (staleKids) staleKids.remove();
      }
      const authoritativeTitle = dsmAuthoritativeTitles.get(id);
      {
        const base = titleBaselines.get(row);
        if (!base || base.id !== id || authoritativeTitle && authoritativeTitle !== base.authoritative) {
          const node = rowNode(row) || {};
          const expected = new Set([node.title, node.displayTitle, node.name].filter((value) => typeof value === "string"));
          const spans = [...row.children].filter((el) => el.tagName === "SPAN" && !el.querySelector("[data-state]") && (el.textContent || "").trim());
          let titleEl = null;
          if (base && base.id === id) {
            titleEl = spans.find((el) => (el.textContent || "") === base.text) || spans.find((el) => expected.has((el.textContent || "").trim())) || null;
          } else {
            titleEl = spans.find((el) => expected.has((el.textContent || "").trim())) || spans[0] || null;
          }
          if (titleEl) {
            const d = titleBackfillDecision({
              rendered: titleEl.textContent || "",
              baseline: base && base.id === id ? { text: base.text, authoritative: base.authoritative } : null,
              authoritative: authoritativeTitle || ""
            });
            if (d) {
              if (d.changed && titleEl.textContent !== d.text) titleEl.textContent = d.text;
              titleBaselines.set(row, { id, text: d.nextBaseline.text, authoritative: d.nextBaseline.authoritative });
            }
          }
        }
      }
      const sd = row.querySelector("[data-state]");
      const own = row.querySelector("[" + DOT + "]");
      if (manualUnread.has(id)) {
        if (sd && sd.style.display !== "none") sd.style.display = "none";
        if (!own) {
          const dot = document.createElement("span");
          dot.setAttribute(DOT, "");
          dot.className = "dsm-dot dsm-dot-manual";
          dot.title = "\u5DF2\u624B\u52A8\u6807\u8BB0\u672A\u8BFB\uFF08\u70B9\u51FB\u53D6\u6D88\uFF09";
          dot.setAttribute("aria-label", dot.title);
          if (!row.hasAttribute("data-dsm-pos")) {
            if (getComputedStyle(row).position === "static") row.style.position = "relative";
            row.setAttribute("data-dsm-pos", "");
          }
          dot.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            dsmToggleManual(id);
          });
          row.insertBefore(dot, row.firstChild);
        }
      } else {
        if (own) own.remove();
        if (sd && sd.style.display === "none") sd.style.display = "";
      }
    });
    dsmSyncEmptyGroups(purgedNow, activeId);
    dsmSyncOverflowLabels(purgedNow, activeId);
  };
  dsmRepaintDots = paint;
  const paintToast = (msg, kind) => {
    const t = document.createElement("div");
    t.className = "dsm-toast" + (kind === "err" ? " dsm-toast-err" : "");
    t.textContent = msg;
    t.setAttribute("role", "status");
    t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:80%;padding:8px 14px;border-radius:8px;background:#2C2C2A;color:#F1EFE8;font-size:12px;line-height:1.5;z-index:9999;cursor:pointer";
    t.addEventListener("click", () => t.remove());
    document.body.appendChild(t);
    setTimeout(() => t.remove(), toastDurationFor(msg, kind));
  };
  dsmNotifySink = paintToast;
  const DSM_KEY_SUBS = "dsm-subs-open-v1";
  const dsmSubsOpen = /* @__PURE__ */ new Set();
  try {
    for (const id of JSON.parse(localStorage.getItem(DSM_KEY_SUBS) || "[]")) if (typeof id === "string") dsmSubsOpen.add(id);
  } catch (e) {
  }
  const dsmSaveSubsOpen = () => {
    try {
      localStorage.setItem(DSM_KEY_SUBS, JSON.stringify([...dsmSubsOpen]));
    } catch (e) {
    }
  };
  const dsmSubTrees = /* @__PURE__ */ new Map();
  const SUB_TTL_MS = 15e3;
  async function dsmFetchSubTree(pid) {
    const cached = dsmSubTrees.get(pid);
    if (cached && Date.now() - cached.ts < SUB_TTL_MS) return cached;
    dsmSubTrees.set(pid, { ts: Date.now(), status: "loading", nodes: cached && cached.nodes || [] });
    try {
      const r = await postJSON("/archived-sessions/lineage-tree", { sessionId: pid });
      dsmSubTrees.set(pid, { ts: Date.now(), status: "ready", nodes: r && r.nodes || [] });
    } catch (e) {
      dsmSubTrees.set(pid, { ts: Date.now(), status: "error", nodes: [], error: String(e && e.message || e) });
    }
    if (dsmRepaintDots) dsmRepaintDots();
    return dsmSubTrees.get(pid);
  }
  async function dsmSubAction(sid, kind) {
    try {
      await postJSON("/archived-sessions/delete", { sessionId: sid });
      if (kind === "purge") {
        await postJSON("/archived-sessions/trash/purge", { sessionId: sid });
        dsmMarkPurged([sid]);
        paintToast("\u5DF2\u5F7B\u5E95\u5220\u9664\u8BE5\u5B50\u4EE3\u7406");
      } else {
        paintToast("\u5DF2\u79FB\u5165\u56DE\u6536\u7AD9");
      }
      dsmDropSubagentFromTrees(sid);
      for (const pid of [...dsmSubTrees.keys()]) dsmFetchSubTree(pid);
      dsmLoadTrashIds();
      if (dsmRepaintDots) dsmRepaintDots();
    } catch (e) {
      paintToast("\u64CD\u4F5C\u5931\u8D25\uFF1A" + String(e && e.message || e));
    }
  }
  function dsmDropSubagentFromTrees(sid) {
    const target = String(sid);
    const prune = (nodes) => (nodes || []).filter((n) => String(n.sessionId) !== target).map((n) => ({ ...n, children: prune(n.children) }));
    for (const [pid, rec] of dsmSubTrees) {
      if (!rec || !Array.isArray(rec.nodes)) continue;
      dsmSubTrees.set(pid, { ...rec, nodes: prune(rec.nodes) });
    }
  }
  function dsmToggleSubs(badge) {
    const pid = badge && badge.dataset ? badge.dataset.dsmParentId : null;
    if (!pid) return;
    if (sidebarAdapter.disabled) {
      paintToast("\u4FA7\u680F\u9002\u914D\u5668\u5DF2\u505C\u7528\uFF08\u4E0A\u6E38\u7ED3\u6784\u53D8\u5316\uFF09\uFF0C\u8BF7\u6539\u4ECE \u8BBE\u7F6E \u2192 \u4F1A\u8BDD\u7BA1\u7406 \u67E5\u770B\u5B50\u4EE3\u7406");
      return;
    }
    if (dsmSubsOpen.has(pid)) {
      dsmSubsOpen.delete(pid);
      dsmSubTrees.delete(pid);
    } else {
      dsmSubsOpen.add(pid);
    }
    dsmSaveSubsOpen();
    if (dsmRepaintDots) dsmRepaintDots();
  }
  function dsmDropSubList(row, pid) {
    const parent = row.parentNode;
    if (!parent) return;
    for (const el of parent.children) {
      if (el.getAttribute && el.getAttribute("data-dsm-subs") === pid) {
        el.remove();
        break;
      }
    }
  }
  function dsmSyncSubList(row, pid) {
    const parent = row.parentNode;
    if (!parent) return;
    const open = dsmSubsOpen.has(pid);
    let box = null;
    for (const el of parent.children) {
      if (el.getAttribute && el.getAttribute("data-dsm-subs") === pid) {
        box = el;
        break;
      }
    }
    if (!open) {
      if (box) box.remove();
      return;
    }
    const rec = dsmSubTrees.get(pid);
    if (!rec) {
      dsmFetchSubTree(pid);
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.setAttribute("data-dsm-subs", pid);
      box.className = "dsm-subs";
      parent.insertBefore(box, row.nextSibling);
    } else if (box.nextElementSibling !== row.nextSibling && box.previousElementSibling !== row) {
      parent.insertBefore(box, row.nextSibling);
    }
    const flat = [];
    const walk = (nodes, depth) => {
      for (const n of nodes || []) {
        flat.push([n, depth]);
        if (depth < 4) walk(n.children, depth + 1);
      }
    };
    walk(rec.nodes, 0);
    const effTitle = (n) => n.title || dsmAuthoritativeTitles.get(String(n.sessionId)) || "";
    const sig = rec.status + "|" + flat.map(([n, d]) => [n.sessionId, effTitle(n), n.live ? 1 : 0, n.sizeBytes, d].join(":")).join(";");
    if (box.dataset.dsmSig === sig) return;
    box.dataset.dsmSig = sig;
    box.textContent = "";
    if (rec.status === "loading" && !flat.length) {
      const p = document.createElement("div");
      p.className = "dsm-sub-note";
      p.textContent = "\u52A0\u8F7D\u5B50\u4EE3\u7406\u2026";
      box.appendChild(p);
      return;
    }
    if (rec.status === "error") {
      const p = document.createElement("div");
      p.className = "dsm-sub-note";
      p.textContent = "\u5B50\u4EE3\u7406\u52A0\u8F7D\u5931\u8D25\uFF1A" + (rec.error || "\u672A\u77E5\u9519\u8BEF");
      box.appendChild(p);
      return;
    }
    if (!flat.length) {
      const p = document.createElement("div");
      p.className = "dsm-sub-note";
      p.textContent = "\u8BE5\u4F1A\u8BDD\u6CA1\u6709\u5B50\u4EE3\u7406";
      box.appendChild(p);
      return;
    }
    const canPurgeSub = dsmActionCapability("physicalPurge", "purge");
    for (const [n, depth] of flat) {
      const r = document.createElement("div");
      r.className = "dsm-sub-row" + (n.live ? " dsm-sub-live" : "");
      r.style.paddingLeft = String(14 + depth * 12) + "px";
      r.title = "\u6253\u5F00\u8FD9\u4E2A\u5B50\u4EE3\u7406\u4F1A\u8BDD";
      r.addEventListener("click", async () => {
        const res = await dsmOpenSessionById(n.sessionId, n.parentSession || pid);
        if (res === "ok") return;
        const msg = openSubagentToast(res, n.title, "sidebar");
        paintToast(msg.text, msg.kind);
      });
      const name = document.createElement("span");
      name.className = "dsm-sub-name";
      name.textContent = effTitle(n) || String(n.sessionId).slice(0, 8) + "\u2026";
      name.title = n.sessionId;
      r.appendChild(name);
      const meta = document.createElement("span");
      meta.className = "dsm-sub-meta";
      meta.textContent = n.live ? "\u8FD0\u884C\u4E2D" : fmtBytes(n.sizeBytes) || "\u5DF2\u7ED3\u675F";
      r.appendChild(meta);
      const acts = document.createElement("span");
      acts.className = "dsm-sub-acts";
      const del = document.createElement("button");
      del.type = "button";
      del.className = "dsm-sub-btn";
      del.textContent = "\u5220\u9664";
      del.title = "\u79FB\u5165\u56DE\u6536\u7AD9\uFF0C\u53EF\u5728\u56DE\u6536\u7AD9\u6062\u590D";
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        dsmSubAction(n.sessionId, "delete");
      });
      acts.appendChild(del);
      r.appendChild(acts);
      box.appendChild(r);
    }
  }
  let raf = 0;
  const schedulePaint = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      paint();
    });
  };
  const FALLBACK_TICK_MS = 4e3;
  const tick = () => {
    if (typeof document !== "undefined" && document.hidden) return;
    const cadence = dsmWarmPending || dsmRefinePending ? 1 : 8;
    if (++dsmTrashTick % cadence === 0) dsmLoadTrashIds();
    paint();
  };
  tick();
  dsmLoadTrashIds();
  const coldSecondBeat = setTimeout(() => dsmLoadTrashIds(), 1500);
  paint();
  const obs = new MutationObserver(schedulePaint);
  obs.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-state", "aria-selected", "class", "style"],
    characterData: true
  });
  const tickTimer = setInterval(tick, FALLBACK_TICK_MS);
  return () => {
    clearInterval(tickTimer);
    clearTimeout(coldSecondBeat);
    obs.disconnect();
    dsmNotifySink = null;
    dsmTeardownSidebarAug();
  };
}
var sidebarDragInstalled = false;
var dsmSessionDragActive = false;
function installSidebarWorkspaceDrag() {
  if (typeof document === "undefined") return;
  if (sidebarDragInstalled) return;
  sidebarDragInstalled = true;
  let sessions = /* @__PURE__ */ new Map();
  let dragging = null;
  let moving = false;
  const sessionForRow = (row) => {
    const { node, group } = sidebarAdapter.recognize(row);
    return sessionForNodes(group ? [node, group].filter(Boolean) : [node], sessions);
  };
  const workspaceForRow = (row) => {
    if (sessionForRow(row)) return null;
    const { group } = sidebarAdapter.recognize(row);
    return group ? workspaceForNodes([group]) : null;
  };
  const eventRow = (event) => {
    for (const item of event.composedPath ? event.composedPath() : []) {
      if (item instanceof Element && item.getAttribute("role") === "treeitem") return item;
    }
    return event.target instanceof Element ? event.target.closest('[role="treeitem"]') : null;
  };
  const toast = (message) => {
    const el = document.createElement("div");
    el.className = "dsm-toast";
    el.setAttribute("role", "status");
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), toastDurationFor(message));
  };
  const clearVisuals = () => {
    document.querySelectorAll(".dsm-drag-source,.dsm-drop-target").forEach((el) => el.classList.remove("dsm-drag-source", "dsm-drop-target"));
  };
  const decorateRows = () => {
    if (sidebarAdapter.disabled) return;
    document.querySelectorAll('[role="treeitem"]').forEach((row) => {
      const session = sessionForRow(row);
      const ws = workspaceForRow(row);
      if (session) {
        row.setAttribute("aria-description", "\u53EF\u62D6\u52A8\u5230\u5176\u4ED6\u5DE5\u4F5C\u533A\uFF1B\u952E\u76D8\u7528\u6237\u53EF\u901A\u8FC7\u66F4\u591A\u83DC\u5355\u4E2D\u7684\u79FB\u52A8\u4F1A\u8BDD\u64CD\u4F5C");
      }
      if (ws) row.setAttribute("data-dsm-workspace-drop", "");
    });
  };
  const refresh = async () => {
    try {
      const sessionResult = await postJSON("/archived-sessions/sessions", {});
      sessions = new Map((sessionResult.items || []).map((item) => [String(item.sessionId), item]));
      decorateRows();
    } catch (e) {
    }
  };
  document.addEventListener("pointerdown", (event) => {
    if (moving) return;
    const row = eventRow(event);
    if (!row || sessionForRow(row)) return;
    maybeRefresh();
  }, true);
  document.addEventListener("dragstart", (event) => {
    dsmSessionDragActive = false;
    if (sidebarAdapter.disabled) return;
    const moveCapability = dsmActionCapability("relocateSession") || dsmActionCapability("move");
    if (!moveCapability || !moveCapability.available) return;
    const row = eventRow(event);
    const item = row && sessionForRow(row);
    if (!item || moving) return;
    dragging = item;
    dsmSessionDragActive = true;
    row.classList.add("dsm-drag-source");
  }, true);
  document.addEventListener("dragover", (event) => {
    const row = eventRow(event);
    const target = row && workspaceForRow(row);
    if (!dragging || !target || moving) return;
    if (!canDropOnWorkspace(dragging, target)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".dsm-drop-target").forEach((el) => {
      if (el !== row) el.classList.remove("dsm-drop-target");
    });
    row.classList.add("dsm-drop-target");
  }, true);
  document.addEventListener("drop", async (event) => {
    const row = eventRow(event);
    const item = dragging;
    const target = row && workspaceForRow(row);
    if (!item || !target || moving || !canDropOnWorkspace(item, target)) return;
    event.preventDefault();
    event.stopPropagation();
    moving = true;
    clearVisuals();
    row.classList.add("dsm-drag-busy");
    try {
      const result = await postActiveAware("/archived-sessions/move", { sessionId: item.sessionId, targetPath: target.path });
      if (result && result.queued) {
        await dsmLoadTrashIds();
        toast(result.notes && result.notes.length ? result.notes.join(" ") : "\u4F1A\u8BDD\u6B63\u88AB DSH \u6253\u5F00\uFF0C\u5DF2\u6392\u961F\u5F85\u79FB\u52A8\uFF1B\u91CD\u542F DSH \u540E\u4F1A\u81EA\u52A8\u5B8C\u6210\uFF08\u8BF7\u5148\u522B\u6253\u5F00\u5B83\uFF09\u3002");
        return;
      }
      sessions.set(item.sessionId, { ...item, workspacePath: result.workspacePath || target.path, workspaceTitle: result.workspaceTitle || target.title });
      await dsmLoadTrashIds();
      toast(result && result.already ? `\u5DF2\u5728\u300C${result.workspaceTitle || target.title}\u300D` : `\u5DF2\u79FB\u5230\u300C${result.workspaceTitle || target.title}\u300D`);
    } catch (error) {
      toast("\u79FB\u52A8\u5931\u8D25\uFF1A" + String(error && error.message || error));
    } finally {
      moving = false;
      dragging = null;
      dsmSessionDragActive = false;
      row.classList.remove("dsm-drag-busy");
      decorateRows();
    }
  }, true);
  document.addEventListener("dragend", () => {
    dragging = null;
    dsmSessionDragActive = false;
    clearVisuals();
  }, true);
  let decorateTimer = null;
  const scheduleDecorate = () => {
    if (decorateTimer) return;
    decorateTimer = requestAnimationFrame(() => {
      decorateTimer = null;
      decorateRows();
    });
  };
  refresh();
  const observer = new MutationObserver(scheduleDecorate);
  observer.observe(document.body, { childList: true, subtree: true });
  let lastRefreshAt = Date.now();
  const maybeRefresh = () => {
    if (typeof document !== "undefined" && document.hidden) return;
    lastRefreshAt = Date.now();
    return refresh();
  };
  const REFRESH_MS = 6e4;
  setInterval(() => {
    if (typeof document !== "undefined" && document.hidden) return;
    if (Date.now() - lastRefreshAt < REFRESH_MS) return;
    maybeRefresh();
  }, REFRESH_MS);
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      if (Date.now() - lastRefreshAt < 3e4) return;
      maybeRefresh();
    });
  }
}
var DRAG_AUTO_SCROLL_VERSION = 2;
var DRAG_AUTO_SCROLL_KEY = /* @__PURE__ */ Symbol.for("dsh.sessions-manager.drag-auto-scroll");
var DRAG_AUTO_SCROLL_EDGE = 64;
var DRAG_AUTO_SCROLL_MAX_STEP = 20;
var DRAG_AUTO_SCROLL_HOVER_SYNC_MS = 120;
var DRAG_AUTO_SCROLL_RESOLVE_RETRY_MS = 120;
function installSidebarDragAutoScroll() {
  if (typeof document === "undefined" || typeof window === "undefined") return null;
  const previous = globalThis[DRAG_AUTO_SCROLL_KEY];
  if (previous && typeof previous.dispose === "function") {
    try {
      previous.dispose();
    } catch (error) {
    }
  }
  const token = /* @__PURE__ */ Symbol("dsm-drag-auto-scroll");
  const state = { x: 0, y: 0, raf: 0, container: null, lastResolve: 0, lastHoverSync: 0, dataTransfer: null };
  const scrollableTreeAt = (node) => {
    let el = node instanceof Element ? node : null;
    while (el !== null && el !== document.body && el !== document.documentElement) {
      if (el.getAttribute("role") === "tree") {
        const overflowY = window.getComputedStyle(el).overflowY;
        if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && el.scrollHeight - el.clientHeight > 1) return el;
      }
      el = el.parentElement;
    }
    return null;
  };
  const sidebarTreeUnder = () => {
    let best = null;
    let bestLeft = Infinity;
    document.querySelectorAll('[role="tree"]').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      if (state.x < rect.left || state.x > rect.right) return;
      if (rect.left < bestLeft) {
        best = el;
        bestLeft = rect.left;
      }
    });
    return best;
  };
  const resolveContainer = (target) => scrollableTreeAt(target) || scrollableTreeAt(sidebarTreeUnder());
  const speedAt = (container) => {
    const rect = container.getBoundingClientRect();
    return dragAutoScrollStep({
      y: state.y,
      top: rect.top,
      bottom: rect.bottom,
      edge: DRAG_AUTO_SCROLL_EDGE,
      maxStep: DRAG_AUTO_SCROLL_MAX_STEP
    });
  };
  const syncHover = () => {
    if (!dsmSessionDragActive) return;
    const now = Date.now();
    if (now - state.lastHoverSync < DRAG_AUTO_SCROLL_HOVER_SYNC_MS) return;
    state.lastHoverSync = now;
    if (typeof DragEvent !== "function" || !state.dataTransfer) return;
    const target = document.elementFromPoint(state.x, state.y);
    if (target === null) return;
    try {
      target.dispatchEvent(new DragEvent("dragover", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: state.x,
        clientY: state.y,
        dataTransfer: state.dataTransfer
      }));
    } catch (error) {
    }
  };
  const tick = () => {
    state.raf = 0;
    const container = state.container;
    if (!dsmSessionDragActive || container === null || !container.isConnected) return;
    const step = speedAt(container);
    if (step !== 0) {
      const before = container.scrollTop;
      container.scrollTop = before + step;
      if (container.scrollTop !== before) syncHover();
    }
    state.raf = window.requestAnimationFrame(tick);
  };
  const stop = () => {
    state.container = null;
    state.lastResolve = 0;
    state.dataTransfer = null;
    if (state.raf !== 0) window.cancelAnimationFrame(state.raf);
    state.raf = 0;
  };
  const onDragOver = (event) => {
    if (event.dataTransfer) state.dataTransfer = event.dataTransfer;
    if (!dsmSessionDragActive) {
      stop();
      return;
    }
    if (event.clientX === 0 && event.clientY === 0) return;
    state.x = event.clientX;
    state.y = event.clientY;
    if (state.container === null || !state.container.isConnected) {
      const target = event.target instanceof Element ? event.target : null;
      const insideList = target !== null && target.closest('[role="treeitem"]') !== null;
      const now = Date.now();
      if (insideList || now - state.lastResolve >= DRAG_AUTO_SCROLL_RESOLVE_RETRY_MS) {
        state.lastResolve = now;
        state.container = resolveContainer(target);
      }
    }
    if (state.container !== null && state.raf === 0) state.raf = window.requestAnimationFrame(tick);
  };
  document.addEventListener("dragover", onDragOver, true);
  document.addEventListener("dragend", stop, true);
  document.addEventListener("drop", stop, true);
  window.addEventListener("blur", stop);
  const dispose = () => {
    document.removeEventListener("dragover", onDragOver, true);
    document.removeEventListener("dragend", stop, true);
    document.removeEventListener("drop", stop, true);
    window.removeEventListener("blur", stop);
    stop();
    const current = globalThis[DRAG_AUTO_SCROLL_KEY];
    if (current !== void 0 && current.token === token) delete globalThis[DRAG_AUTO_SCROLL_KEY];
  };
  globalThis[DRAG_AUTO_SCROLL_KEY] = { version: DRAG_AUTO_SCROLL_VERSION, token, dispose };
  return dispose;
}
function apply(ctx) {
  dsmClientCtx = ctx;
  dsmLoadCapabilities();
  const beat = () => {
    if (typeof document !== "undefined" && document.hidden) return;
    reportActiveSession(false).catch(() => {
    });
  };
  beat();
  const beatTimer = setInterval(beat, DSM_ACTIVE_HEARTBEAT_MS);
  const beatAc = typeof AbortController !== "undefined" ? new AbortController() : null;
  if (beatAc && typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) beat();
    }, { signal: beatAc.signal });
  }
  ctx.effect(() => () => {
    clearInterval(beatTimer);
    if (beatAc) beatAc.abort();
  });
  installSettingsNavIcons(ctx);
  const disposeMenuAug = installSidebarSessionMenuAug(ctx);
  if (disposeMenuAug) ctx.effect(() => disposeMenuAug);
  for (const delay of [2500, 9e3]) {
    const timer = setTimeout(() => {
      dsmLoadCapabilities().catch(() => {
      });
    }, delay);
    if (typeof timer.unref === "function") timer.unref();
    ctx.effect(() => () => clearTimeout(timer));
  }
  const disposeSidebarDots = installSidebarStatusDots();
  if (disposeSidebarDots) ctx.effect(() => disposeSidebarDots);
  installSidebarWorkspaceDrag();
  const disposeDragAutoScroll = installSidebarDragAutoScroll();
  if (disposeDragAutoScroll) ctx.effect(() => disposeDragAutoScroll);
  const workspacesSvc = ctx.get("workspaces");
  ctx.slots.inject(
    "settings.section.icon",
    () => ctx.slots.register(
      { name: "settings.section.icon", id: "session-manager" },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArchiveBoxIcon, { ...props })
    )
  );
  ctx.slots.inject(
    "settings.section",
    () => ctx.slots.register(
      { name: "settings.section", id: "session-manager", order: 90, label: "\u4F1A\u8BDD\u7BA1\u7406" },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionPanel, { ...props, workspacesSvc })
    )
  );
}

return module.exports; } });

/**
 * dsh-zui —— 浏览器半边。
 *
 * 把输入框上方那块 Todo dock 换成一行 ZCode 风格的「状态胶囊」：
 *
 *   [☑ 处理中 2/5]   [😀😀 ··· 活跃中 2]      ← 有子智能体在跑
 *                    [✓✓ ··· 已完成 2]        ← 活动全部结束后的总结，常驻
 *
 * - 待办胶囊：标签（处理中 / 待处理 / 已完成）+ 完成数，点开是完整待办列表。
 * - 活动胶囊（三态，见 deriveActivity；ZCode ConversationStatusPanel 的「明细 / 历史」模型）：
 *     live    有子智能体 / 后台任务 / 工作流在跑：运行中的头像 + 活跃中 N，点开是运行名册；
 *     summary 活动全部停下：本轮已结束的明细 + 更早的成功数 → 已完成 N（失败优先，其次已停止）。
 *             跟待办胶囊一样常驻：下一条消息只把明细收进历史，刷新 / 切会话后照旧；
 *     none    没有任何活动：不画。
 *   总结全部从会话的持久数据推导（子智能体目录投影 + 回合时间线 + 任务名册），不靠页面内存。
 *   状态切换时出场从输入框下方弹上来、退场沉回输入框之下（ZCode ConversationBottomDockTransition）；
 *   页面加载 / 切会话时直接就位、不播入场（ZCode AnimatePresence initial={false}）。
 * - 对话流：以 priority −1 接管 `tool.call.toolview` 的 subagent / subagent_fork，
 *   在派发子代理的那一步渲染带实时头像与计时的卡片；派发瞬间卡片到场（ZCode .wf-arrive）。
 * - 权限模式配色：在 `conversation.input.permission` 的同一选举格里包一层宿主自己的触发器，
 *   按 ZCode display.tsx 的规则给「完全权限」等着色（见 renderPermissionSeat）。
 * - 模型座位：接管 `conversation.input.model`，ZCode 双栏面板 + 思考强度滑杆（见 ModelSeat）。
 * - 额度圆环：模型触发器左侧，5 小时窗口的已用百分比（环的几何借 ZCode 的 context 环）；悬停 / 聚焦 /
 *   点击打开额度面板（5 小时 / 每周 / 工具）。只在当前模型走 GLM Coding Plan 路由时出现，其余 provider 零请求。
 *
 * 接入方式：ui-conversation 把内置 Todo dock 注册在 list slot
 * `conversation.input.dock`、id 为 `todo`。list slot 按 priority 升序排列、
 * 再按 id 去重（先出现者渲染），所以这里用同一个 id 加更低的 priority 注册，
 * 即可干净地遮蔽内置面板；本插件被禁用时内置 Todo dock 自动回到原位。
 * 渲染出错由条目级错误边界接住并显示最简兜底胶囊（8 秒自动重试），
 * 兜底本身再崩才会 abdicate、由内置 Todo dock 回位。
 *
 * - 额度圆环的数据来自 Host 半边（index.js）注册的经鉴权路由 `GET /api/dsh-zui/quota`：API key 由
 *   Host 按引用名解析、只用于上游请求，不出 Host 进程；这条路由不在时（Host 半边还没随重启加载）
 *   退回同形的 `/api/glm-quota`（dsh-glm-quota-dock 注册的）。这是本插件唯一一条自有的 HTTP 路由。
 *
 * 其余数据全部来自现成的标准来源，不新增任何 RPC：
 * - `useProjection("todos")`                      待办列表（tool-todo 投影）
 * - `useSessions(s => s.projectionsBySession)`    各会话的 `subagentCatalog` 投影（持久、无上限）
 * - `useSessions(s => s.byId)`                    子会话摘要（标题、耗时、完成状态）
 * - `useSessionStatus()`                          各会话运行状态（头像的在跑 / 停下）
 * - `useProjection("permissions")`                当前权限模式
 * - `useConversation(s => s.views.get("chat"))`   对话节点里的 workflow-run / 工具调用记录，
 *                                                 以及回合时间线（timeline：每个回合的起止与状态）
 * - `ctx.jobs`（可选）                             后台任务名册
 *
 * 视觉与动效参考 ZCode（Apache-2.0，见 NOTICE.md）。
 */
(function () {
  'use strict';

  const PLUGIN_ID = 'dsh-zui';
  const NS = 'dsh-zui';
  const SLOT = 'conversation.input.dock';
  /** 与 ui-conversation 内置 Todo dock 相同的 id：更低 priority 的同 id 条目会遮蔽它。 */
  const TODO_ID = 'todo';
  const TODO_PRIORITY = -1;
  /** 胶囊里最多堆叠几枚头像。 */
  const MAX_AVATARS = 3;
  /** 操作反馈（停止失败提示、两击确认窗口）保留的毫秒数；两击确认与 DSH 自带任务列表一致。 */
  const FEEDBACK_MS = 3000;
  /** 停止请求成功后，按钮最多保持「停止中」这么久。 */
  const STOP_WAIT_MS = 10000;
  /** 停止请求抛错后，隔这么久原样再调一次；第二次还抛才判失败。 */
  const STOP_RETRY_MS = 400;
  /** 错误边界捕获后，隔这么久自动重试真实 UI（每次崩溃后都重试，不设闩）。 */
  const RECOVERY_MS = 8000;
  const EMPTY = [];

  const DICTS = {
    zh: {
      'todo.running': '处理中',
      'todo.pending': '待处理',
      'todo.completed': '已完成',
      'todo.title': '待办事项',
      'todo.aria': '待办事项：{label} {counter}',
      'todo.empty': '暂无待办',
      'activity.running': '活跃中',
      'model.switched': '已从 {from} 切换至 {to}',
      'activity.completed': '已完成',
      'activity.stopped': '已停止',
      'activity.failed': '失败',
      'activity.title': '智能体活动',
      'activity.aria': '智能体活动：{label} {count}',
      'activity.summaryTitle': '本轮活动总结',
      'fallback.label': '状态胶囊显示失败，正在自动重试',
      'agent.running': '运行中',
      'agent.done': '已完成',
      'agent.ended': '已结束',
      'agent.failed': '失败',
      'agent.idle': '空闲',
      'summary.counts': '本轮共用了：子智能体 {agents} · 后台任务 {jobs} · 工作流 {flows}',
      'summary.earlier': '更早完成：子智能体 {agents} · 工作流 {flows}',
      'tool.title': '子智能体',
      'tool.running': '运行中',
      'tool.started': '已启动',
      'agent.openFor': '打开子智能体会话：{name}',
      'agent.stop': '停止',
      'agent.stopFailed': '停止失败',
      'agent.stopFailedReason': '停止失败：{reason}',
      'agent.openFailed': '无法打开子会话',
      'mode.one-shot': '一次性',
      'mode.continuable': '可续接',
      'mode.external': '外部执行',
      'mode.unknown': '模式未知',
      'directory.subagent': '子智能体目录',
      'directory.workflow': '工作流目录',
      'directory.commands': '命令目录',
      'quota.title': 'GLM 额度',
      'quota.aria': 'GLM 额度：5 小时窗口已用 {pct}%',
      'quota.ariaPlain': 'GLM 额度',
      'quota.updatedAt': '更新于 {time}',
      'quota.staleSince': '数据可能过期 · 缓存于 {time}',
      'quota.refresh': '刷新',
      'quota.window.fiveHour': '5 小时',
      'quota.window.weekly': '每周',
      'quota.window.tool': '工具（月）',
      'quota.resetsAt': '{time} 重置',
      'quota.openUsage': '打开官方用量页',
      'quota.failed': '额度查询失败：{message}',
      'directory.back': '返回',
      'directory.loading': '正在加载…',
      'directory.empty': '这里还没有子智能体',
      'directory.emptyCommands': '还没有运行过命令',
      'job.stop': '停止',
      'job.confirmStop': '确认停止',
      'job.stopFailed': '停止失败',
      'job.stopFailedReason': '停止失败：{reason}',
      'workflow.running': '运行中',
      'workflow.completed': '已完成',
      'workflow.cancelled': '已取消',
      'workflow.failed': '失败',
      'workflow.interrupted': '已中断',
      'workflow.members': '{settled}/{total} 个成员',
      'duration.hours': '小时',
      'duration.minutes': '分',
      'duration.seconds': '秒',
      'duration.join': '',
      'model.triggerEmpty': '请选择模型',
      'model.loading': '正在加载模型…',
      'model.aria': '选择模型，当前 {model}',
      'model.ariaEffort': '选择模型，当前 {model}，推理等级 {effort}',
      'model.effort': '推理等级',
      'model.providerDefault': 'Default',
      'model.listLoading': '正在刷新模型列表…',
      'model.retry': '重试',
      'model.empty': '暂无可用模型',
      'model.error': '模型操作失败：{message}',
      'model.sessionInUse': '当前会话已被占用，可能是其他正在运行的 DSH 导致的，请退出其他正在运行的 DSH 后重试。',
      'model.accountProvider': 'DeepSeek 账号',
      'model.count': '{count} 个模型',
      'model.providers': '模型服务',
      'model.models': '模型',
      'team.toggle': '启用智能体团队协作',
      'trigger.request': '收到执行请求',
      'trigger.continue': '收到继续请求',
      'trigger.goal': '继续执行目标',
      'trigger.agent': '收到任务消息',
      'trigger.team': '收到团队消息',
      'trigger.subagent': '子任务状态更新',
      'trigger.subagent.completed': '子智能体已完成任务',
      'trigger.subagent.aborted': '子智能体任务已停止',
      'trigger.subagent.error': '子智能体任务失败',
      'trigger.subagent.maxTokens': '子智能体任务超出长度上限',
      'trigger.subagent.refusal': '子智能体拒绝了任务',
      'trigger.schedule': '定时任务触发',
      'trigger.job': '后台任务唤醒',
      'trigger.plugin': '插件唤醒',
      'trigger.github': 'GitHub 触发',
      'trigger.webhook': 'Webhook 触发',
    },
    en: {
      'todo.running': 'In progress',
      'todo.pending': 'To do',
      'todo.completed': 'Done',
      'todo.title': 'Tasks',
      'todo.aria': 'Tasks: {label} {counter}',
      'todo.empty': 'No to-dos yet',
      'activity.running': 'Active',
      'model.switched': 'Switched from {from} to {to}',
      'activity.completed': 'Done',
      'activity.stopped': 'Stopped',
      'activity.failed': 'Failed',
      'activity.title': 'Agent activity',
      'activity.aria': 'Agent activity: {label} {count}',
      'activity.summaryTitle': 'Turn summary',
      'fallback.label': 'Status capsules failed to render; retrying automatically',
      'agent.running': 'Running',
      'agent.done': 'Completed',
      'agent.ended': 'Ended',
      'agent.failed': 'Failed',
      'agent.idle': 'Idle',
      'summary.counts': 'Used this turn: {agents} subagents · {jobs} background jobs · {flows} workflows',
      'summary.earlier': 'Completed earlier: {agents} subagents · {flows} workflows',
      'tool.title': 'Subagent',
      'tool.running': 'Running',
      'tool.started': 'Started',
      'agent.openFor': 'Open subagent session: {name}',
      'agent.stop': 'Stop',
      'agent.stopFailed': 'Stop failed',
      'agent.stopFailedReason': 'Stop failed: {reason}',
      'agent.openFailed': 'Could not open the subagent session',
      'mode.one-shot': 'one-shot',
      'mode.continuable': 'continuable',
      'mode.external': 'external',
      'mode.unknown': 'unknown mode',
      'directory.subagent': 'Subagent directory',
      'directory.workflow': 'Workflow directory',
      'directory.commands': 'Command directory',
      'quota.title': 'GLM quota',
      'quota.aria': 'GLM quota: {pct}% of the 5-hour window used',
      'quota.ariaPlain': 'GLM quota',
      'quota.updatedAt': 'Updated {time}',
      'quota.staleSince': 'May be out of date · cached {time}',
      'quota.refresh': 'Refresh',
      'quota.window.fiveHour': '5 hours',
      'quota.window.weekly': 'Weekly',
      'quota.window.tool': 'Tools (monthly)',
      'quota.resetsAt': 'Resets {time}',
      'quota.openUsage': 'Open the usage page',
      'quota.failed': 'Quota lookup failed: {message}',
      'directory.back': 'Back',
      'directory.loading': 'Loading…',
      'directory.empty': 'No subagents yet',
      'directory.emptyCommands': 'No commands yet',
      'job.stop': 'Stop',
      'job.confirmStop': 'Confirm stop',
      'job.stopFailed': 'Stop failed',
      'job.stopFailedReason': 'Stop failed: {reason}',
      'workflow.running': 'Running',
      'workflow.completed': 'Completed',
      'workflow.cancelled': 'Cancelled',
      'workflow.failed': 'Failed',
      'workflow.interrupted': 'Interrupted',
      'workflow.members': '{settled}/{total} members',
      'duration.hours': 'h',
      'duration.minutes': 'm',
      'duration.seconds': 's',
      'duration.join': ' ',
      'model.triggerEmpty': 'Select model',
      'model.loading': 'Loading models…',
      'model.aria': 'Select model, current {model}',
      'model.ariaEffort': 'Select model, current {model}, effort {effort}',
      'model.effort': 'Effort',
      'model.providerDefault': 'Default',
      'model.listLoading': 'Refreshing model list…',
      'model.retry': 'Retry',
      'model.empty': 'No models available.',
      'model.error': 'Model action failed: {message}',
      'model.sessionInUse': 'This session is already in use. Quit other running DSH instances and try again.',
      'model.accountProvider': 'DeepSeek Account',
      'model.count': '{count} models',
      'model.providers': 'Providers',
      'model.models': 'Models',
      'team.toggle': 'Enable agent team collaboration',
      'trigger.request': 'Received a run request',
      'trigger.continue': 'Received a continue request',
      'trigger.goal': 'Goal continuation',
      'trigger.agent': 'Received an agent message',
      'trigger.team': 'Received a team message',
      'trigger.subagent': 'Subtask status update',
      'trigger.subagent.completed': 'Subagent finished its task',
      'trigger.subagent.aborted': 'Subagent task was stopped',
      'trigger.subagent.error': 'Subagent task failed',
      'trigger.subagent.maxTokens': 'Subagent task ran out of tokens',
      'trigger.subagent.refusal': 'Subagent declined the task',
      'trigger.schedule': 'Scheduled task fired',
      'trigger.job': 'Background job woke the session',
      'trigger.plugin': 'Plugin woke the session',
      'trigger.github': 'GitHub trigger',
      'trigger.webhook': 'Webhook trigger',
    },
  };

  const CSS = [
    // ---- 状态行：宽度与内置 Todo / Goal dock 对齐输入卡片 ----
    '.dsc-row{box-sizing:border-box;flex:none;position:relative;width:calc(100% - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));max-width:calc(var(--dsh-composer-card-max-width,780px) - 4 * var(--dsh-composer-dock-inset,8px));margin:0 auto;padding:0 0 2px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;line-height:20px;container-type:inline-size}',
    '.dsc-row:empty{display:none}',
    '.dsc-capsule-wrap{display:inline-flex;min-width:0;max-width:100%}',
    // ---- 胶囊出场 / 退场（ZCode ConversationBottomDockTransition 原样移植）----
    // 从输入框下方 32px 弹上来（缩放 .96→1，260ms），退场沉回输入框之下（.97，180ms）；
    // 曲线 [0.23,1,0.32,1]，原点在底边。退场期间整块不可点（元素带 inert）。
    '.dsc-presence{transform-origin:bottom}',
    '.dsc-presence[data-phase=enter]{animation:dsc-dock-in 260ms cubic-bezier(.23,1,.32,1) both;will-change:transform,opacity}',
    '.dsc-presence[data-phase=exit]{animation:dsc-dock-out 180ms cubic-bezier(.23,1,.32,1) both;will-change:transform,opacity;pointer-events:none}',
    '@keyframes dsc-dock-in{from{opacity:0;transform:translate3d(0,32px,0) scale(.96)}to{opacity:1;transform:translate3d(0,0,0) scale(1)}}',
    '@keyframes dsc-dock-out{from{opacity:1;transform:translate3d(0,0,0) scale(1)}to{opacity:0;transform:translate3d(0,32px,0) scale(.97)}}',
    '@media (prefers-reduced-motion:reduce){.dsc-presence[data-phase=enter],.dsc-presence[data-phase=exit]{animation:none}}',
    // ---- 到场（ZCode .wf-arrive）：opacity 0 + 上移 4px 起步，200ms，曲线 (.22,.61,.36,1) ----
    '.dsc-arrive{animation:dsc-arrive 200ms cubic-bezier(.22,.61,.36,1)}',
    '@keyframes dsc-arrive{from{opacity:0;transform:translateY(4px)}}',
    '@media (prefers-reduced-motion:reduce){.dsc-arrive{animation:none}}',
    // ---- 胶囊 ----
    '.dsc-capsule{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;height:32px;min-width:0;max-width:100%;padding:0 10px 0 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-panel);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;white-space:nowrap;cursor:pointer;transition:background .12s ease,border-color .12s ease}',
    '@media(hover:hover){.dsc-capsule:hover{border-color:var(--dsw-alias-border-l3);--dsc-face-ring:var(--dsw-alias-interactive-bg-hover)}}',
    '.dsc-capsule[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);--dsc-face-ring:var(--dsw-alias-interactive-bg-hover)}',
    '.dsc-capsule-icon{flex:none;display:inline-flex;align-items:center;justify-content:center;width:auto;min-width:16px;height:16px;color:var(--dsw-alias-label-secondary)}',
    '.dsc-capsule-icon svg,.dsc-glyph svg,.dsc-stop svg,.dsc-back svg{display:block}',
    '.dsc-capsule-label{min-width:0;overflow:hidden;text-overflow:ellipsis}',
    '.dsc-capsule-count{flex:none;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}',
    '@container (max-width:420px){.dsc-capsule-label{display:none}}',
    // ---- 头像堆叠 ----
    // width:auto + justify-content:flex-start 是必须的：堆叠元素同时带着
    // .dsc-capsule-icon 的 width:16px/justify-content:center，会把 40~60px 的头像
    // 行居中溢出 16px 盒子，左半直接逃出胶囊左缘（头像堆到 2~3 枚时最明显——已踩坑）。
    // 头像最多 MAX_AVATARS 枚，超出部分不显示、也没有溢出指示器。
    '.dsc-stack{display:inline-flex;align-items:center;height:16px;width:auto;justify-content:flex-start}',
    '.dsc-stack-slot{position:relative;flex:none;width:12px;height:16px}',
    '.dsc-stack-slot:last-child{width:16px}',
    '.dsc-stack-slot>.dsc-face{position:absolute;left:0;top:0}',
    // ---- 瓦片脸动作（ZCode .wf-face 原样移植，只换前缀）----
    // 机身永远静止，动作只作用于眼睛：.dsc-face-eyes 负责左右巡视（360ms 过渡），
    // .dsc-face-lids 负责眨眼与换表情（纵向压扁），.dsc-face-closed 在闭眼那一瞬画横胶囊，
    // 避免圆角被压成细线。（ZCode 另有完成态的跳、失败态的浮 / 抖；DSH 没有对应的事实，未移植。）
    // 表情由 data-expression 决定：同一组里六套眼睛只显示匹配的那一套
    // （sad 给派发即失败的子智能体，对应 ZCode faceState: failed → sad）。
    '.dsc-face{--dsc-face-eye:rgba(255,255,255,.94);--dsc-face-ring:var(--dsw-specific-menu);--dsc-face-x:0px;--dsc-face-y:0px;display:block;flex:none;overflow:visible}',
    '.dsc-face-eyes{transform:translate(var(--dsc-face-x),var(--dsc-face-y));transition:transform 360ms ease-in-out}',
    '.dsc-face-lids{transform-box:fill-box;transform-origin:center}',
    '.dsc-face [data-eye-expression]{display:none}',
    '.dsc-face[data-expression=dots] [data-eye-expression=dots],.dsc-face[data-expression=pill] [data-eye-expression=pill],.dsc-face[data-expression=happy] [data-eye-expression=happy],.dsc-face[data-expression=focused] [data-eye-expression=focused],.dsc-face[data-expression=sad] [data-eye-expression=sad],.dsc-face[data-expression=confused] [data-eye-expression=confused]{display:inline}',
    '.dsc-face[data-motion=blink] .dsc-face-lids{animation:dsc-face-blink var(--dsc-face-blink-time,230ms) ease-in-out var(--dsc-face-blinks,2)}',
    '.dsc-face[data-motion=morph] .dsc-face-lids{animation:dsc-face-morph 180ms ease-in-out}',
    '.dsc-face-closed{opacity:0}',
    '.dsc-face[data-motion=blink] .dsc-face-closed{animation:dsc-face-closed-blink var(--dsc-face-blink-time,230ms) ease-in-out var(--dsc-face-blinks,2)}',
    '.dsc-face[data-motion=morph] .dsc-face-closed{animation:dsc-face-closed-morph 180ms ease-in-out}',
    '@keyframes dsc-face-blink{0%,70%,100%{transform:scaleY(1);opacity:1}35%{transform:scaleY(.333333);opacity:0}}',
    '@keyframes dsc-face-closed-blink{0%,70%,100%{opacity:0}35%{opacity:1}}',
    '@keyframes dsc-face-morph{0%,100%{transform:scaleY(1);opacity:1}40%,50%{transform:scaleY(.333333);opacity:0}}',
    '@keyframes dsc-face-closed-morph{0%,100%{opacity:0}40%,50%{opacity:1}}',
    '.dsc-face[data-motion=dots-wave] [data-eye-expression=dots] circle{animation:dsc-face-dot-float 500ms ease-in-out both}',
    '.dsc-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(2){animation-delay:200ms}',
    '.dsc-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(3){animation-delay:400ms}',
    '@keyframes dsc-face-dot-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px)}}',
    // 等待中（还没跑过）的脸压暗一点，和正在跑的区分开。
    '.dsc-face[data-state=idle]{opacity:.82}',
    '@media (prefers-reduced-motion:reduce){.dsc-face [data-eye-expression=dots] circle,.dsc-face-body,.dsc-face-lids,.dsc-face-closed,.dsc-face-eyes{animation:none;transition:none}}',
    // ---- 浮层：portal 到 body，JS 实测定位（见 useAnchoredPosition），left / top / width 由它直接写进 style ----
    '.dsc-popover{z-index:1100;box-sizing:border-box;position:fixed;width:fit-content;min-width:min(280px,100vw - 24px);max-width:min(340px,100vw - 24px);max-height:min(60dvh,calc(100dvh - 128px));overflow:hidden auto;padding:6px;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;cursor:default;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2)}',
    // 面板打开时接手焦点（键盘可达），它自己不画焦点环——焦点环留给面板里的条目。
    '.dsc-popover:focus{outline:none}',
    '.dsc-head{display:flex;align-items:center;gap:6px;min-height:32px;padding:2px 4px 6px 2px;font-weight:500;color:var(--dsw-alias-label-primary)}',
    '.dsc-back,.dsc-quota-refresh{flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:999px;background:none;color:var(--dsw-alias-label-tertiary);cursor:pointer}',
    '@media(hover:hover){.dsc-back:hover,.dsc-quota-refresh:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}',
    '.dsc-quota-refresh[aria-disabled=true]{cursor:default}',
    // ---- 列表与行 ----
    '.dsc-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:1px}',
    // 目录视图的列表区限高到正好放下 7 行：行高 47px（标题 20 + 间距 1 + 副行 16 + 上下 padding 10）× 7 + 行间距 1px × 6 = 335px。
    // 超出在列表内滚动，标题行留在原位（否则整块浮层一起滚，标题会被滚走）。
    // 行必须 flex:none：列表是纵向 flex 容器，限高之后默认的 flex-shrink 会把每一行压扁去适应容器，而不是溢出滚动。
    '.dsc-scroll{max-height:335px;overflow:hidden auto;overscroll-behavior:contain}',
    '.dsc-scroll>*{flex:none}',
    '.dsc-item{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:32px;margin:0;padding:5px 8px;border:0;border-radius:var(--dsw-radius-md);background:none;color:inherit;font:inherit;text-align:left}',
    '.dsc-item--clickable{position:relative;cursor:pointer}',
    '@media(hover:hover){.dsc-item--clickable:hover{background:var(--dsw-alias-interactive-bg-hover);--dsc-face-ring:var(--dsw-alias-interactive-bg-hover)}}',
    // 整行透明的「打开」按钮垫在底层；正文不拦指针，chevron 与停止按钮浮在上面。
    '.dsc-item-hit{position:absolute;inset:0;z-index:0;margin:0;padding:0;border:0;border-radius:inherit;background:none;cursor:pointer}',
    '.dsc-item--clickable>.dsc-glyph,.dsc-item--clickable>.dsc-main,.dsc-item--clickable>.dsc-chevron-space{position:relative;z-index:1;pointer-events:none}',
    '.dsc-item--clickable>.dsc-chevron,.dsc-item--clickable>.dsc-stop{position:relative;z-index:2}',
    '.dsc-glyph{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-glyph--success{color:var(--dsw-alias-state-success-primary)}',
    '.dsc-glyph--strong{color:var(--dsw-alias-label-primary)}',
    '.dsc-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}',
    '.dsc-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}',
    // 标题行 = 名字 + 右侧的模型标签（子智能体在用的「模型名 · 档位」）：名字过长时省略，标签不被挤掉，行高不变。
    '.dsc-title-line{display:flex;align-items:center;gap:8px;min-width:0}',
    '.dsc-title-line>.dsc-title{flex:0 1 auto}',
    '.dsc-modeltag{flex:none;min-width:0;max-width:50%;margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}',
    '.dsc-sub{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-sub--error{color:var(--dsw-alias-state-error-primary)}',
    '.dsc-item[data-state=done]>.dsc-main .dsc-title{color:var(--dsw-alias-label-tertiary);text-decoration:line-through}',
    '.dsc-item[data-state=failed]>.dsc-main .dsc-title{color:var(--dsw-alias-state-error-primary)}',
    '.dsc-stop{flex:none;display:inline-flex;align-items:center;gap:4px;height:22px;margin-left:4px;padding:0 7px;border:0;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:16px;cursor:pointer}',
    '@media(hover:hover){.dsc-stop:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}',
    '.dsc-stop:disabled{opacity:.5;cursor:default}',
    '.dsc-stop[data-armed]{color:var(--dsw-alias-state-error-primary)}',
    '.dsc-chevron{flex:none;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;margin:0 0 0 -4px;padding:0;border:0;border-radius:6px;background:none;color:var(--dsw-alias-label-tertiary);cursor:pointer}',
    '@media(hover:hover){.dsc-chevron:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}',
    '.dsc-chevron svg{transition:transform .15s ease}',
    '.dsc-chevron[aria-expanded=true] svg{transform:rotate(90deg)}',
    '.dsc-chevron-space{flex:none;width:20px;height:20px}',
    '.dsc-trailing{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-count{flex:none;font-size:12px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-sep{height:0;margin:5px 4px;border-top:0.5px solid var(--dsw-alias-border-l1)}',
    '.dsc-empty{padding:8px;font-size:12px;text-align:center;color:var(--dsw-alias-label-tertiary)}',
    // ---- 待办列表 ----
    '.dsc-todo-item{min-height:30px;padding:4px 8px}',
    '.dsc-todo-text{min-width:0;flex:1;overflow-wrap:anywhere;line-height:20px;color:var(--dsw-alias-label-primary)}',
    '.dsc-todo-item[data-status=pending] .dsc-todo-text{color:var(--dsw-alias-label-secondary)}',
    '.dsc-todo-item[data-status=completed] .dsc-todo-text{color:var(--dsw-alias-label-tertiary);text-decoration:line-through}',
    // ---- 工作流状态灯 ----
    '.dsc-lamp{flex:none;width:8px;height:8px;border-radius:999px;background:var(--dsw-alias-label-tertiary)}',
    '.dsc-lamp--ongoing{background:var(--dsw-alias-state-business-primary);animation:dsc-pulse 1.6s ease-in-out infinite}',
    '.dsc-lamp--done{background:var(--dsw-alias-state-success-primary)}',
    '.dsc-lamp--error{background:var(--dsw-alias-state-error-primary)}',
    '@keyframes dsc-pulse{0%,100%{opacity:1}50%{opacity:.45}}',
    '@media (prefers-reduced-motion:reduce){.dsc-lamp--ongoing{animation:none}}',
    // ---- 进行中的待办：旋转弧线 ----
    '.dsc-glyph--spin svg{color:var(--dsw-alias-label-primary)}',
    '.dsc-todo-spin{animation:dsc-rotate .9s linear infinite}',
    '.dsc-todo-spin path{transform-origin:8px 8px}',
    '@keyframes dsc-rotate{to{transform:rotate(360deg)}}',
    '@media (prefers-reduced-motion:reduce){.dsc-todo-spin{animation:none;opacity:.7}}',
    // ---- 浮层小结行（任务完成后各类用量）----
    '.dsc-summary{margin:0;padding:3px 8px 5px;font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-summary+.dsc-summary{padding-top:0}',
    // ---- 对话流中的子智能体工具卡 ----
    '.dsc-toolcard{box-sizing:border-box;min-width:0;overflow-wrap:anywhere}',
    '.dsc-toolcard-head{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:30px;margin:0;padding:4px 8px;border:0;border-radius:var(--dsw-radius-md);background:none;color:inherit;font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}',
    '@media(hover:hover){.dsc-toolcard-head:hover{background:var(--dsw-alias-interactive-bg-hover);--dsc-face-ring:var(--dsw-alias-interactive-bg-hover)}}',
    '.dsc-toolcard-head:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.dsc-toolcard-head>.dsc-main{flex:1;min-width:0}',
    '.dsc-toolcard-state{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-toolcard-state svg{display:block}',
    '.dsc-toolcard-chevron{flex:none;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-toolcard-chevron svg{transition:transform .15s ease}',
    '.dsc-toolcard-head[aria-expanded=true] .dsc-toolcard-chevron svg{transform:rotate(90deg)}',
    '.dsc-toolcard-body{margin:2px 0 4px;padding:6px 8px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover)}',
    '.dsc-toolcard-desc{margin:0 0 4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
    '.dsc-toolcard-pre{margin:0;max-height:180px;overflow:auto;font-family:var(--dsw-font-family,ui-monospace,monospace);font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-secondary);--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2)}',
    // ---- 模型选择座位：ZCode 风格双栏（provider 列 + 模型列），底部堆叠推理等级与团队开关 ----
    // 结构教训：foot/teamrow 曾经是 .dsc-modelpop（flex 行）的直接子元素，被两列挤到
    // 零宽——滑杆「消失」就是这个原因。现在两列包进 -cols 行，底部区域纵向堆叠占满整行。
    '.dsc-popover--wide{min-width:min(300px,100vw - 24px);max-width:min(460px,100vw - 24px)}',
    '.dsc-modelpop{display:flex;flex-direction:column;gap:1px;box-sizing:border-box;padding:3px}',
    '.dsc-modelpop-cols{display:flex;gap:6px;align-items:stretch;min-height:0}',
    '.dsc-modelpop-side{flex:none;width:128px;max-height:min(280px,38dvh);overflow:hidden auto;display:flex;flex-direction:column;gap:1px}',
    // 模型列按最宽行收紧（width:max-content）；行自身放开 100% 宽，
    // 由列的 flex stretch 对齐——短名字后面不再拖一长段空白。
    '.dsc-modelpop-main{flex:0 1 auto;width:max-content;max-width:100%;min-width:0;max-height:min(280px,38dvh);overflow:hidden auto;display:flex;flex-direction:column;gap:1px}',
    '.dsc-modelpop-main .dsc-mrow{width:auto}',
    '.dsc-mrow{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;min-height:28px;margin:0;padding:3px 8px;border:0;border-radius:var(--dsw-radius-md);background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:19px;text-align:left;cursor:pointer}',
    '@media(hover:hover){.dsc-mrow:hover:not([aria-disabled=true]){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}',
    '.dsc-mrow[aria-checked=true],.dsc-mrow[aria-selected=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
    // 提交期间行用 aria-disabled 而不是原生 disabled：不变灰（整列闪一下就是「震」的来源之一）、焦点不丢；
    // 防重复提交靠点击守卫，进行中的那一行用行内 spinner 作反馈（ZCode 同样只用 aria-disabled / inert）。
    '.dsc-mrow[aria-disabled=true]{cursor:default}',
    '.dsc-mrow-copy{flex:1;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden}',
    '.dsc-mrow-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dsc-mrow-check{flex:none;display:inline-flex;width:16px;height:16px;align-items:center;justify-content:center;color:var(--dsw-alias-state-success-primary)}',
    '.dsc-mrow-check svg{width:14px;height:14px}',
    '.dsc-badge{flex:none;display:inline-flex;align-items:center;padding:0 6px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:400;line-height:18px}',
    '.dsc-badge[data-tone=success]{color:var(--dsw-alias-state-success-primary)}',
    '.dsc-badge[data-tone=info],.dsc-badge[data-tone=brand]{color:var(--dsw-alias-brand-primary)}',
    '.dsc-badge[data-tone=warning]{color:var(--dsw-alias-state-warn-primary)}',
    // 底部区：标题行（推理等级 | 当前值）+ 滑杆，整行占满（ZCode ComposerEffortHeading 布局）。
    '.dsc-modelpop-foot{flex:none;display:flex;flex-direction:column;gap:3px;margin-top:3px;padding:6px 6px 0;border-top:0.5px solid var(--dsw-alias-border-l1)}',
    '.dsc-modelpop-efforthead{display:flex;align-items:center;gap:8px;min-width:0}',
    '.dsc-modelpop-footlabel{flex:none;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:16px}',
    '.dsc-modelpop-effortvalue{flex:none;margin-left:auto;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:12px;line-height:16px;font-weight:500}',
    '.dsc-effort-pill{box-sizing:border-box;display:inline-flex;align-items:center;min-height:24px;padding:2px 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
    '.dsc-effort-pill[aria-checked=true]{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-on-accent,#fff);font-weight:500}',
    '@media(hover:hover){.dsc-effort-pill:hover:not([aria-checked=true]):not([disabled]){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}',
    '.dsc-effort-pill[disabled]{opacity:.55;cursor:default}',
    '.dsc-modelpop-note{padding:6px 8px;color:var(--dsw-alias-label-tertiary);font-size:12px}',
    '.dsc-modelpop-error{flex:none;margin-top:4px;padding:5px 8px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px}',
    // 触发器里的档位名紧跟模型名，不占固定宽度（用户反馈：定宽槽在「GLM-5.4」和「Max」之间空出一大截）。
    // 代价是换档位时触发器宽度会变：宿主把它钉在发送按钮左边（贴右），宽度一变左沿就动。
    // 用一次 FLIP 过渡（见 ModelSeat）让宽度平滑变化，贴在左边的额度圆环跟着滑动而不是跳。
    '.dsc-modelseat-effort{flex:none;color:var(--dsw-alias-label-tertiary);font-size:12px;white-space:nowrap}',
    // 座位根节点是横排：[额度圆环] [触发器]（浮层 portal 到 body，不占位）。根节点可收缩，长模型名在触发器里省略。
    '.dsc-modelseat{display:flex;align-items:center;gap:2px;min-width:0;max-width:100%}',
    // 裸文本模型触发器：无边框无底色无图标，只有「模型名 档位 ⌄」，悬停微底色。
    // overflow:hidden：换档位的宽度过渡动画期间，内容不越出正在变宽的盒子。
    '.dsc-modeltrigger{box-sizing:border-box;display:flex;flex:0 1 auto;align-items:center;gap:6px;min-width:0;max-width:100%;min-height:28px;margin:0;padding:3px 8px;border:0;border-radius:var(--dsw-radius-md);background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:19px;text-align:left;white-space:nowrap;overflow:hidden;cursor:pointer}',
    '.dsc-modeltrigger[disabled]{opacity:.55;cursor:default}',
    '@media(hover:hover){.dsc-modeltrigger:hover:not([disabled]){background:var(--dsw-alias-interactive-bg-hover)}}',
    '.dsc-modeltrigger:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.dsc-modeltrigger .dsc-mrow-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    // 触发器尾部的字形槽：定宽 16px，chevron ↔ 提交中的 spinner 互换不改变触发器宽度（不依赖宿主对 svg 的全局样式）。
    '.dsc-trigger-glyph{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px}',
    // ---- GLM Coding Plan 额度圆环（模型触发器左侧）：固定的 ghost 按钮，盒子的宽高不随数字 / 状态变 ----
    // 环的几何借 ZCode 的 context 环（ai-elements/context.tsx）：viewBox 24、r 10、stroke 4、轨道 opacity .25、
    // 弧 opacity .7、圆头端点、从 12 点方向起画（rotate −90°）；这里缩到 18px，弧长 = 已用比例。
    // 色彩阈值为本插件自定：<60 绿、60–85 黄、≥85 红，取 DSH 的 state token。
    // 数字槽是 inline-grid：占位文本「100%」与实际数字叠在同一格 → 槽宽恒等于最宽的「100%」。
    // 个位数 / 两位数 / 三位数 / 加载中（无数字）/ 出错（感叹号）之间，盒子宽度一个像素都不动。
    // 宿主 composer 底行是尺寸容器（InputBar.module.css 的 .row{container-type:inline-size}）：行宽 ≤ 420px 时只留环。
    '.dsc-quota{flex:none;display:inline-flex;align-items:center;gap:4px;height:28px;box-sizing:border-box;margin:0;padding:0 5px 0 4px;border:0;border-radius:var(--dsw-radius-md);background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer}',
    '@media(hover:hover){.dsc-quota:hover{background:var(--dsw-alias-interactive-bg-hover)}}',
    '.dsc-quota[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover)}',
    '.dsc-quota[data-tone=ok]{color:var(--dsw-alias-state-success-primary)}',
    '.dsc-quota[data-tone=warn]{color:var(--dsw-alias-state-warn-primary)}',
    '.dsc-quota[data-tone=error]{color:var(--dsw-alias-state-error-primary)}',
    '.dsc-quota-ring{display:block;flex:none;width:18px;height:18px}',
    // 没有快照（首次加载 / 出错）时环变暗；数字 / 感叹号不跟着暗。
    '.dsc-quota[data-dim=true] .dsc-quota-ring{opacity:.45}',
    '.dsc-quota-arc{transition:stroke-dashoffset 300ms ease}',
    '.dsc-quota-num{display:inline-grid;justify-items:start;min-width:0;color:var(--dsw-alias-label-secondary)}',
    '.dsc-quota-num>span{grid-area:1/1}',
    '.dsc-quota-num-ghost{visibility:hidden}',
    // 数字平时中性色，到了黄 / 红档才跟着环变色。
    '.dsc-quota[data-tone=warn] .dsc-quota-num,.dsc-quota[data-tone=error] .dsc-quota-num{color:inherit}',
    '.dsc-quota[data-state=error] .dsc-quota-num{color:var(--dsw-alias-state-error-primary)}',
    '@container (max-width:420px){.dsc-quota-num{display:none}}',
    // ---- 额度面板：标题行（标题 · 套餐档位 · 刷新）/ 状态行 / 每个存在的窗口一行 / 底部「打开官方用量页」 ----
    '.dsc-quota-pop{box-sizing:border-box;display:flex;flex-direction:column;width:264px;padding:2px}',
    '.dsc-quota-head{display:flex;align-items:center;gap:6px;min-height:28px}',
    '.dsc-quota-head .dsc-title{flex:1;min-width:0}',
    '.dsc-quota-refresh[data-busy=true] svg{animation:dsc-rotate .9s linear infinite}',
    '.dsc-quota-status{font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-quota-status[data-stale=true]{color:var(--dsw-alias-state-warn-primary)}',
    '.dsc-quota-error{font-size:12px;line-height:18px;overflow-wrap:anywhere;color:var(--dsw-alias-state-error-primary)}',
    '.dsc-quota-row{display:flex;flex-direction:column;gap:3px;margin-top:8px}',
    '.dsc-quota-rowhead{display:flex;align-items:baseline;gap:8px;min-width:0}',
    '.dsc-quota-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}',
    '.dsc-quota-value{flex:none;font-size:18px;line-height:22px;font-weight:500;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary)}',
    '.dsc-quota-value[data-tone=warn]{color:var(--dsw-alias-state-warn-primary)}',
    '.dsc-quota-value[data-tone=error]{color:var(--dsw-alias-state-error-primary)}',
    '.dsc-quota-bar{height:4px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover);overflow:hidden}',
    '.dsc-quota-fill{height:100%;border-radius:inherit;background:var(--dsw-alias-state-success-primary);transition:width 300ms ease}',
    '.dsc-quota-fill[data-tone=warn]{background:var(--dsw-alias-state-warn-primary)}',
    '.dsc-quota-fill[data-tone=error]{background:var(--dsw-alias-state-error-primary)}',
    '.dsc-quota-reset{font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-quota-foot{margin-top:8px;padding-top:6px;border-top:0.5px solid var(--dsw-alias-border-l1)}',
    '.dsc-quota-link{box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;min-height:26px;margin:0;padding:3px 6px;border:0;border-radius:var(--dsw-radius-md);background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:16px;text-align:left;text-decoration:none;white-space:nowrap;cursor:pointer}',
    '@media(hover:hover){.dsc-quota-link:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}',
    '.dsc-quota-link svg{flex:none;display:block}',
    '@media (prefers-reduced-motion:reduce){.dsc-quota-arc,.dsc-quota-fill{transition:none}.dsc-quota-refresh[data-busy=true] svg{animation:none}}',
    // ---- 切换模型 Toast（ZCode model-switch-toast：顶部居中，文案「已从 X 切换至 Y」）----
    '.dsc-switchtoast{position:fixed;top:14px;left:50%;translate:-50% 0;z-index:1400;box-sizing:border-box;max-width:min(90vw,560px);padding:8px 18px;border-radius:999px;background:var(--dsw-specific-menu,#1f2937);color:var(--dsw-alias-label-primary,#f3f4f6);font-size:13px;line-height:20px;box-shadow:0 6px 24px rgba(0,0,0,.25);border:0.5px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3));animation:dsc-toast-in 220ms cubic-bezier(.4,0,.2,1)}',
    '@keyframes dsc-toast-in{from{opacity:0;margin-top:-10px}to{opacity:1;margin-top:0}}',
    '@media (prefers-reduced-motion:reduce){.dsc-switchtoast{animation:none}}',
    // ---- 切换模型 Toast（顶部居中）结束 ----
    '.dsc-mrow:focus-visible,.dsc-effort-pill:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    // ---- 回合触发标记：keyed 接管 turn-trigger，事件带发送者头像脸与身份 ----
    '.dsc-trigger{display:flex;align-items:flex-start;gap:6px;margin:2px 0;padding:1px 8px 1px 0}',
    '.dsc-trigger-face{flex:none;display:inline-flex;margin-top:2px}',
    '.dsc-trigger-head{flex:1;min-width:0;display:flex;align-items:center;gap:6px;min-height:24px;padding:2px 8px;border:0;border-radius:var(--dsw-radius-md);background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer}',
    '@media(hover:hover){.dsc-trigger-head:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}',
    '.dsc-trigger-head:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.dsc-trigger-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dsc-trigger-sender{flex:none;color:var(--dsw-alias-label-tertiary);font-size:11px}',
    '.dsc-trigger-time{flex:none;margin-left:auto;color:var(--dsw-alias-label-tertiary);font-size:11px;font-variant-numeric:tabular-nums}',
    '.dsc-trigger-chevron{flex:none;display:inline-flex;color:var(--dsw-alias-label-tertiary)}',
    '.dsc-trigger-chevron svg{transition:transform .15s ease}',
    '.dsc-trigger-chevron[data-open] svg{transform:rotate(90deg)}',
    '.dsc-trigger-body{margin:0 0 2px 26px;padding:6px 8px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;max-height:180px;overflow:auto;font-family:var(--dsw-font-family,inherit)}',
    // ---- 权限模式触发器配色（ZCode chat-input-toolbar/display.tsx）----
    // ZCode 规则：高权限档（full-access / yolo / bypassPermissions）的文字与图标**持续**保持
    // warning 色，hover 与展开都不回退；guarded 档用 icon-blue；其余档默认色。
    // 色值照抄 ZCode 主题 token（theme-zai-light / theme-zai-dark），DSH 深色靠 body[data-ds-dark-theme] 切换：
    //   danger-full-access 完全权限 → --color-warning（ZCode 原配）
    //   workspace-write    工作区内修改 → --color-icon-blue（对应 ZCode 的 guarded 档）
    //   read-only          仅可查看 → --color-success（ZCode 没有对应的彩色档，自定：最安全 = 绿）
    //   auto               自动审查 → --color-terminal-bright-magenta（ZCode 无此档，自定：实验性的 AI 审查 = 紫）
    // 宿主自定义的其他预设不着色（ZCode 对未知档同样回默认色）。
    // 用后代选择器而不是 `>`：宿主的 Menu 组件若在锚点外再包一层，着色照样命中；
    // 下拉菜单与风险确认框都 portal 到 body，不是后代，不会被带色。
    '.dsc-perm{display:contents}',
    '.dsc-perm[data-dsc-perm=full] button:not(:disabled){color:#e07b00}',
    '.dsc-perm[data-dsc-perm=write] button:not(:disabled){color:#0066dd}',
    '.dsc-perm[data-dsc-perm=read] button:not(:disabled){color:#1e8a3e}',
    '.dsc-perm[data-dsc-perm=auto] button:not(:disabled){color:#9e77ed}',
    'body[data-ds-dark-theme] .dsc-perm[data-dsc-perm=full] button:not(:disabled){color:#ff8a30}',
    'body[data-ds-dark-theme] .dsc-perm[data-dsc-perm=write] button:not(:disabled){color:#80beff}',
    'body[data-ds-dark-theme] .dsc-perm[data-dsc-perm=read] button:not(:disabled){color:#46bf72}',
    'body[data-ds-dark-theme] .dsc-perm[data-dsc-perm=auto] button:not(:disabled){color:#a888f2}',
    // ---- 思考强度滑杆（ZCode composer-thought-slider 移植，紧凑档）----
    // 几何：28px 容器内 14px 高轨道（top 7px）、白色 22px 滑块（top 3px）、
    // 填充宽 calc(11px + (100%-22px)*进度) 保证首尾档对齐档位圆点。
    '.dsc-slider{position:relative;height:28px;border-radius:999px}',
    '.dsc-slider[data-disabled=true]{opacity:.5}',
    '.dsc-slider[data-disabled=true] .dsc-slider-range{cursor:default}',
    '.dsc-slider-visual{position:absolute;inset:0;border-radius:inherit;pointer-events:none}',
    '.dsc-slider-track{position:absolute;left:0;right:0;top:7px;height:14px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.18));box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l1,rgba(127,127,127,.25));overflow:hidden}',
    '.dsc-slider-fill{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:#22c55e;transition:width 120ms ease-out}',
    // GLM FlashX / Highspeed（ZCode data-highspeed）：填充条在所有档位都是 blue-500，不会在渐变退场后回到绿色。
    '.dsc-slider-fill[data-highspeed=true]{background:#3b82f6}',
    // 纯色→渐变不能直接插值：常驻渐变层只在最高档淡入（沿 oklch 较短色相路径经青色）。
    // 颜色照抄 ZCode：blue-500 → success（不用 DSH 主题变量——它的 brand 是深色，会发黑）。
    '.dsc-slider-fill::before{content:"";position:absolute;inset:0;border-radius:inherit;opacity:0;transition:opacity 200ms ease-out;background:linear-gradient(270deg in oklch shorter hue,#3b82f6 0%,#22c55e 100%)}',
    // 高速档专用：blue-500 → purple-500（oklab 直接插值，避免绿色起点发青）。起点同样是字面值 blue-500，
    // 不能用 --dsw-alias-brand-primary 代替：DSH 的 brand 是深色，渐变会发黑。
    '.dsc-slider-fill[data-highspeed=true]::before{background:linear-gradient(90deg in oklab,#3b82f6 0%,#a855f7 100%)}',
    '.dsc-slider-fill[data-max=true]::before{opacity:1}',
    // 气泡：外层满宽做位移动画（104%→-4% 是相对满宽，不是气泡自身宽），内层才是白色圆点；
    // 只有最高档且可用时才渲染（ZCode 同款）。
    '.dsc-slider-bubbles{position:absolute;inset:0;overflow:hidden}',
    '.dsc-slider-bubble{position:absolute;left:0;right:0;opacity:0;animation:dsc-bubble-flow linear infinite}',
    '.dsc-slider-dot{display:block;border-radius:50%;background:#fff}',
    '@keyframes dsc-bubble-flow{0%{transform:translateX(104%);opacity:0}15%,80%{opacity:.4}100%{transform:translateX(-4%);opacity:0}}',
    '.dsc-slider-stops{position:absolute;left:11px;right:11px;top:0;bottom:0;display:flex;align-items:center;justify-content:space-between;pointer-events:none}',
    '.dsc-slider-stop{flex:none;width:3px;height:3px;border-radius:50%;background:var(--dsw-alias-label-tertiary,rgba(127,127,127,.7));transition:background 120ms ease-out,opacity 120ms ease-out}',
    '.dsc-slider-stop[data-filled=true]{background:#fff;opacity:.4}',
    '.dsc-slider-thumb{position:absolute;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left 120ms ease-out}',
    '.dsc-slider-range{position:absolute;inset:0;margin:0;width:100%;height:100%;appearance:none;-webkit-appearance:none;background:transparent;outline:none;cursor:pointer}',
    '.dsc-slider-range::-webkit-slider-runnable-track{height:28px;background:transparent}',
    '.dsc-slider-range::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:22px;height:22px;margin-top:3px;border:0;border-radius:50%;background:transparent}',
    // 键盘焦点环：真正可聚焦的是里面的 range 输入（它自己 outline:none），环画在容器上。
    '.dsc-slider:has(.dsc-slider-range:focus-visible){outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
    '@media (prefers-reduced-motion:reduce){.dsc-slider-bubbles{display:none}.dsc-slider-fill,.dsc-slider-fill::before,.dsc-slider-thumb,.dsc-slider-stop{transition:none}}',
    '@media (prefers-reduced-motion:reduce){.dsc-switch,.dsc-switch-knob,.dsc-chevron svg,.dsc-toolcard-chevron svg,.dsc-trigger-chevron svg{transition:none}}',
    // ---- 团队协作开关行（面板底部，推理等级之下）----
    '.dsc-teamrow{flex:none;display:flex;align-items:center;gap:8px;min-width:0;margin-top:3px;padding:6px 6px 0;border-top:0.5px solid var(--dsw-alias-border-l1)}',
    '.dsc-teamrow-label{flex:1;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.dsc-switch{flex:none;position:relative;display:inline-flex;align-items:center;width:36px;height:20px;padding:0;border:0;border-radius:999px;background:var(--dsw-alias-border-l2,rgba(127,127,127,.35));cursor:pointer;transition:background .15s ease}',
    '.dsc-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}',
    // 提交模型期间不再变灰（只有自身的切换在途时才减淡）；不可点用 aria-disabled 表达，焦点不丢。
    '.dsc-switch[aria-disabled=true]{cursor:default}',
    '.dsc-switch[data-pending=true]{opacity:.5}',
    '.dsc-switch-knob{position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .15s ease}',
    '.dsc-switch[aria-checked=true] .dsc-switch-knob{transform:translateX(16px)}',
    '.dsc-switch:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    // ---- 命令目录徽标（>_ 终端符）----
    '.dsc-cmd-glyph{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:4px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font:600 9px/16px ui-monospace,SFMono-Regular,Consolas,monospace;text-align:center}',
    // ---- 焦点 ----
    '.dsc-capsule:focus-visible,.dsc-item-hit:focus-visible,.dsc-item--clickable:focus-visible,.dsc-back:focus-visible,.dsc-stop:focus-visible,.dsc-chevron:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.dsc-quota:focus-visible,.dsc-quota-refresh:focus-visible,.dsc-quota-link:focus-visible{outline:1.5px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
  ].join('');

  window.__ModuleLoader__.load({
    id: PLUGIN_ID,
    factory(require) {
      const React = require('react');
      const h = React.createElement;
      const ReactDOM = require('react-dom');
      const { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback, useSyncExternalStore } = React;

      // 按官方插件规范不引入 Harness Client 包：外点关闭、Escape、浮层定位与焦点管理都在本插件内实现。

      // ------------------------------------------------------------------
      // 纯函数：文案、时长、数据归类
      // ------------------------------------------------------------------

      function cls() {
        let out = '';
        for (let index = 0; index < arguments.length; index += 1) {
          const part = arguments[index];
          if (part) out = out ? out + ' ' + part : part;
        }
        return out;
      }

      /** 优先用 DSH locale 绑定的 `t`，缺失时回退到内置词典；两种来源都补一次 `{name}` 插值。 */
      /** DSH 语言 → BCP 47 标签：日期时间格式化跟着界面语言走，而不是浏览器 locale。 */
      function localeOf(lang) {
        return lang === 'zh' ? 'zh-CN' : 'en-US';
      }

      function makeT(t, lang) {
        const dict = DICTS[lang] || DICTS.zh;
        return function tt(key, params) {
          let text;
          try {
            text = typeof t === 'function' ? t(key, params) : undefined;
          } catch (error) {
            text = undefined;
          }
          if (typeof text !== 'string' || text === '' || text === key) text = dict[key] ?? DICTS.zh[key] ?? key;
          if (params) {
            for (const name of Object.keys(params)) {
              const token = '{' + name + '}';
              if (text.indexOf(token) >= 0) text = text.split(token).join(String(params[name]));
            }
          }
          return text;
        };
      }

      /** 至多两个相邻单位的时长：「1小时 03分」「2分 05秒」「42秒」；单位之间用 `duration.join` 连接。 */
      function formatDuration(ms, t) {
        if (!Number.isFinite(ms) || ms < 0) return '';
        const total = Math.max(0, Math.floor(ms / 1000));
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const seconds = total % 60;
        const pad = (value) => String(value).padStart(2, '0');
        const join = t('duration.join');
        if (hours > 0) return hours + t('duration.hours') + join + pad(minutes) + t('duration.minutes');
        if (minutes > 0) return minutes + t('duration.minutes') + join + pad(seconds) + t('duration.seconds');
        return seconds + t('duration.seconds');
      }

      function todoSummary(todos) {
        let completed = 0;
        let active = 0;
        for (const item of todos) {
          if (item?.status === 'completed') completed += 1;
          else if (item?.status === 'in_progress') active += 1;
        }
        const total = todos.length;
        const status = active > 0 ? 'running' : completed === total ? 'completed' : 'pending';
        return { total, completed, active, status };
      }

      /**
       * 把一条目录条目归类成头像状态。
       * - running：正在跑（眨眼）
       * - done：上一轮正常结束（绿色对勾徽标）
       * - ended：跑过但没正常结束（灰色方块徽标）
       * - idle：还没跑过或状态未知（三点）
       */
      function classifyChild(entry, summaries, statuses) {
        const id = entry.id;
        const summary = summaries ? summaries[id] : undefined;
        let statusRunning;
        try {
          statusRunning = statuses && typeof statuses.get === 'function' ? statuses.get(id)?.running : undefined;
        } catch (error) {
          statusRunning = undefined;
        }
        const running = (statusRunning ?? summary?.running) === true;
        const timing = summary?.projectionValues?.subagentTiming;
        const lastTurnCompleted = timing?.lastTurnCompleted;
        const state = running ? 'running' : lastTurnCompleted === true ? 'done' : lastTurnCompleted === false ? 'ended' : 'idle';
        return {
          id,
          label: entry.label || id,
          mode: entry.mode,
          external: entry.mode === 'external',
          createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : 0,
          title: typeof summary?.title === 'string' ? summary.title : undefined,
          timing,
          state,
          running,
        };
      }

      function buildChildren(snapshot, summaries, statuses) {
        const entries = snapshot?.values?.subagentCatalog;
        if (!Array.isArray(entries)) return EMPTY;
        const out = [];
        for (const entry of entries) {
          if (entry && typeof entry.id === 'string') out.push(classifyChild(entry, summaries, statuses));
        }
        return out;
      }

      /** 与 ui-subagent 同一口径的耗时：已结算轮次 + 当前轮次。 */
      function elapsedOf(timing, running, now) {
        if (!timing || typeof timing.settledMs !== 'number') return undefined;
        if (!timing.active || typeof timing.active.since !== 'number') return timing.settledMs;
        const end = running ? now : timing.active.through;
        return timing.settledMs + Math.max(0, end - timing.active.since);
      }

      const isLiveJob = (job) => Boolean(job) && (job.status === 'running' || job.status === 'stopping');

      function normalizeText(value) {
        return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
      }

      /** 极简的可订阅计数器：值一变，用 useSyncExternalStore 订阅它的组件就重渲染。 */
      function createRevisionSource() {
        const listeners = new Set();
        let revision = 0;
        return {
          getSnapshot: () => revision,
          subscribe(listener) {
            listeners.add(listener);
            return () => {
              listeners.delete(listener);
            };
          },
          bump() {
            revision += 1;
            listeners.forEach((listener) => listener());
          },
        };
      }

      /** 工具调用结算后，它的任务行再过多久还没结，就不算那次调用的了（见 jobOrigin）。 */
      const FOREGROUND_GRACE_MS = 5000;

      /** 容忍任务登记时刻与工具调用事件时刻之间的毫秒级偏差。 */
      const CALL_SKEW_MS = 1000;

      /** run_in_background 调用返回任务 id 之前，任务最多先跑这么久。 */
      const BACKGROUND_ACK_MS = 10000;

      /**
       * 一条任务出自哪次工具调用。宿主没有暴露任务与调用的 id 关联，只能按命令全文对账：
       * `calls`：前台调用，命令 → `{ open, time }`（开着的 `time` 是起跑时刻，已结算的是结算时刻）；
       * `backgroundCalls`：后台调用，命令 → 结算时刻数组。
       * - background：对得上一条 run_in_background 调用（它的结算时刻落在任务开始后的返回窗口内）。
       *   同一命令先后各跑一次时前台调用可能「认领」错任务，所以后台调用优先；
       * - foreground：对得上还开着的前台调用，且任务不早于它起跑——同一命令更早另起的后台任务不是它留下的；
       * - settled-call：对得上已结算的前台调用（是不是它的任务要看宽限期，见 isForegroundJob）；
       * - none：对不上任何调用。
       * 调用缺起跑 / 结算时刻时（宿主保证有，仅防御）一律按「对得上」处理。
       */
      function jobOrigin(job, calls, backgroundCalls) {
        const key = normalizeText(job.label);
        const acks = backgroundCalls.get(key);
        if (acks !== undefined && typeof job.startedAt === 'number') {
          for (const time of acks) {
            if (time >= job.startedAt - CALL_SKEW_MS && time - job.startedAt <= BACKGROUND_ACK_MS) return 'background';
          }
        }
        const call = calls.get(key);
        if (call === undefined) return 'none';
        if (call.open) {
          return typeof call.time !== 'number' || typeof job.startedAt !== 'number' || job.startedAt >= call.time - CALL_SKEW_MS ? 'foreground' : 'none';
        }
        return 'settled-call';
      }

      /**
       * 这条在跑的任务是不是某次前台 shell 调用留下的（不算活动）。宿主把前台调用也登记成任务
       * （label = 命令），工具调用结算后任务行还要再过一小会儿才结——所以已结算的调用只在结算后的
       * 宽限期内认领；结算超过宽限期还在跑的，是超时后被提升为后台的同一个任务，或之后另起的
       * 同命令后台任务，照常算活动。
       */
      function isForegroundJob(job, calls, backgroundCalls, now) {
        const origin = jobOrigin(job, calls, backgroundCalls);
        if (origin === 'foreground') return true;
        if (origin !== 'settled-call') return false;
        const settled = calls.get(normalizeText(job.label)).time;
        if (typeof settled !== 'number') return true;
        return now - settled < FOREGROUND_GRACE_MS;
      }

      /**
       * 已结算的任务是不是随某次前台调用一起收尾的（不进总结）。和 isForegroundJob 的区别：
       * 没有「结算不久」这一条——历史前台调用的任务早就不跑了，照样算前台；但调用结算之后还继续跑了
       * 超过宽限期的，是超时被提升为后台的同一个任务，算活动。
       */
      function isSettledForegroundJob(job, calls, backgroundCalls) {
        if (jobOrigin(job, calls, backgroundCalls) !== 'settled-call') return false;
        const settled = calls.get(normalizeText(job.label)).time;
        if (typeof settled !== 'number') return true;
        return !(typeof job.finishedAt === 'number' && job.finishedAt - settled >= FOREGROUND_GRACE_MS);
      }

      /** 胶囊里的头像名额：先给运行中，其次已完成，再按创建时间新→旧；展示时已完成的在左。 */
      function pickAvatars(children) {
        const rank = (agent) => (agent.running ? 0 : agent.state === 'done' ? 1 : 2);
        return children
          .map((agent, index) => ({ agent, index }))
          .sort((left, right) => rank(left.agent) - rank(right.agent) || right.agent.createdAt - left.agent.createdAt || left.index - right.index)
          .slice(0, MAX_AVATARS)
          .map((item) => item.agent)
          .sort((left, right) => Number(left.running) - Number(right.running));
      }

      // ------------------------------------------------------------------
      // 本轮明细 / 历史，与活动胶囊的三态
      // ------------------------------------------------------------------

      /** ZCode ConversationBottomDockTransition 的退场时长：旧胶囊退完，新胶囊才进场。 */
      const DOCK_EXIT_MS = 180;

      /** 派发子智能体的工具（对话里的 tool-call 节点）。 */
      const isAgentTool = (name) => name === 'subagent' || name === 'subagent_fork';

      // 活动归「本轮」还是「历史」（ZCode ConversationStatusPanel 的 endedActivities / activitySummaryDismissed 模型）：
      // - 真实输入边界 = 最近一条真实用户消息所在的回合（系统续跑、子智能体唤醒开的回合不推进它）；
      // - 边界之后的回合里派发 / 创建 / 起跑的活动是「本轮」：已结束的进明细，成功 / 失败 / 停止都计数；
      // - 边界之前的已经收进历史：只有成功的子智能体与工作流继续计数（按身份算一次），
      //   后台任务的成功只属于本轮，下一条消息后清零。
      // 全部从会话的持久数据推导（子智能体目录投影 + 对话快照的回合时间线 + 任务名册），不靠页面内存：
      // 刷新、切会话、插件热重载之后总结都还在。

      /** turnAt 的哨兵：早于已加载的最早一个回合——已经滚出对话窗口的历史，算历史。 */
      const BEFORE_HISTORY = 'before';

      /**
       * 某一时刻落在哪个回合里（毫秒时间戳 → 回合号），按对话快照的回合时间线（宿主 ChatSnapshot.timeline）：
       * - 早于已加载的最早一个回合的开始：已经滚出对话窗口的历史 → BEFORE_HISTORY；
       * - 窗口从回合中间开始（最早一个回合没有 turn/start）：更早的分不清 → undefined；
       * - 落在最后一个回合结束之后一拍（任务比回合收尾晚登记）：归最后一个回合。
       * 没有时间线（旧宿主 / 兜底数据）时恒为 undefined。
       */
      function turnAt(turns, time) {
        if (typeof time !== 'number' || !turns.turns) return undefined;
        let last;
        for (const turn of turns.turnOrder) {
          const location = turns.turns.get(turn);
          const start = location?.start?.time;
          if (typeof start !== 'number') return last;
          if (time < start - CALL_SKEW_MS) return last ?? BEFORE_HISTORY;
          last = turn;
          const end = location?.end?.time;
          if (typeof end !== 'number' || time <= end + BACKGROUND_ACK_MS) return turn;
        }
        return last;
      }

      /** 回合是否已经结束：后面已经有了更晚的回合，或者它自己的 turn/end 已到。没有回合信息按「没结束」算。 */
      function turnClosed(turns, turn) {
        if (typeof turn !== 'number' || turns.latest === undefined) return false;
        if (turn < turns.latest) return true;
        return turns.turns?.get(turn)?.status === 'closed';
      }

      /**
       * 把活动分到本轮与历史两侧：
       * - agents / runs / jobs：本轮已结束的子智能体 / 工作流运行 / 后台任务（明细与计数都用）；
       * - archiveAgents / archiveRuns：更早成功的子智能体与工作流（只计数、不列明细）；
       * - archived：历史里有已结束的子智能体 / 工作流（不论成败）——它们还有目录可看；
       * - runningRuns：还在跑的工作流运行（点亮 live）。
       * 子智能体的回合：有派发调用的按最近一次派发算（同名续接复用同一个子会话，重新执行要回到本轮明细，
       * ZCode「同一 child 重新执行且 endedAt > dismissed.at」），否则按目录里的创建时间落进哪个回合。
       * 没进目录的派发（派发即失败：回执 isError、没有子会话）单独记一条，失败 / 被中断分别算失败 / 停止。
       */
      function scopeActivity({ turns, toolRuns, workflowRuns, children, settledJobs, sessionId, projections }) {
        const boundary = turns.boundary;
        const inBatch = (turn) => (turn === undefined || boundary === undefined ? true : turn === BEFORE_HISTORY ? false : turn >= boundary);
        const agents = [];
        const runs = [];
        const jobs = [];
        const archiveAgents = [];
        const archiveRuns = [];
        let archived = false;
        let runningRuns = 0;
        const dispatchTurn = new Map();
        for (const run of toolRuns) {
          if (!run.agent) continue;
          const childId = resolveChildId({ meta: run.meta }, run.argName || run.receiptName, sessionId, projections);
          if (childId) {
            if (typeof run.turn === 'number') dispatchTurn.set(childId, Math.max(dispatchTurn.get(childId) ?? run.turn, run.turn));
            continue;
          }
          if (run.running || !inBatch(run.turn)) continue;
          const state = run.failed ? (run.interrupted ? 'ended' : 'failed') : turnClosed(turns, run.turn) ? 'done' : 'idle';
          if (state === 'idle') continue;
          agents.push({
            id: 'call:' + run.id,
            label: run.argName || run.receiptName || run.name,
            mode: undefined,
            external: false,
            createdAt: run.callTime || 0,
            timing: undefined,
            state,
            running: false,
            anonymous: true,
          });
        }
        for (const child of children) {
          const turn = dispatchTurn.get(child.id) ?? turnAt(turns, child.createdAt);
          if (inBatch(turn)) {
            if (child.running) continue;
            // 结局未知（子会话摘要还没到）且回合没结束：多半是刚派发还没起跑，不算已结束。
            if (child.state === 'idle' && !turnClosed(turns, turn)) continue;
            // 回合都结束了还不知道结局：按成功算（不因为摘要没到就少数一个）。
            agents.push(child.state === 'idle' ? { ...child, state: 'done' } : child);
          } else if (child.state === 'done') archiveAgents.push(child);
          else if (child.state !== 'idle') archived = true;
        }
        for (const run of workflowRuns) {
          if (inBatch(run.turn)) {
            if (run.status === 'running') runningRuns += 1;
            else runs.push(run);
          } else if (run.status === 'completed') archiveRuns.push(run);
          else if (run.status !== 'running') archived = true;
        }
        for (const job of settledJobs) if (inBatch(turnAt(turns, job.startedAt))) jobs.push(job);
        if (archiveAgents.length > 0 || archiveRuns.length > 0) archived = true;
        return { agents, runs, jobs, archiveAgents, archiveRuns, archived, runningRuns };
      }

      // 结束态 → ZCode 的 ActivityResult；未知状态按「已停止」计，不默认当成功。
      const JOB_RESULT = { completed: 'completed', killed: 'stopped', failed: 'failed' };
      const WORKFLOW_RESULT = { completed: 'completed', cancelled: 'stopped', failed: 'failed', interrupted: 'stopped' };

      /** 子智能体的结局 → ZCode ActivityResult：正常收尾 completed、没正常收尾 stopped、派发失败 failed。 */
      const agentResult = (agent) => (agent.state === 'done' ? 'completed' : agent.state === 'failed' ? 'failed' : 'stopped');

      /**
       * 活动胶囊该画哪一态（ZCode ConversationStatusPanel 的文案优先级：活跃中 > 失败 > 已完成）：
       * - live    有在跑的子智能体 / 后台任务 / 工作流 →「活跃中 N」，N = 在跑的条数；
       * - summary 全部停下（活动一停总结就出现，不等回合收尾）：
       *             本轮有失败 →「失败 N」；
       *             否则成功数（本轮成功的 + 更早成功的子智能体与工作流）> 0 →「已完成 N」；
       *             本轮只有被停掉的 →「已停止 N」；
       *             只剩历史目录（更早跑过的子智能体 / 工作流）→「已完成 0」，不回退成「活跃」；
       * - none    什么都没有：不画。
       * 运行中的命令（根工具调用）既不点亮胶囊也不进总结：胶囊会出会退，每跑一条命令就
       * 弹上来再沉下去，整个回合都在闪；命令留在命令目录里，胶囊在时从浮层进。
       * 计数沿用 ZCode 的 activityCount：失败数优先、否则成功数；只有被停掉的项时数停止项。
       */
      function deriveActivity({ agents, liveJobs, scope, canNavigate }) {
        const running = agents.filter((agent) => agent.running);
        const liveCount = running.length + liveJobs.length + scope.runningRuns;
        const results = [
          ...scope.agents.map(agentResult),
          ...scope.jobs.map((job) => JOB_RESULT[job.status] ?? 'stopped'),
          ...scope.runs.map((run) => WORKFLOW_RESULT[run.status] ?? 'stopped'),
        ];
        const failedCount = results.filter((result) => result === 'failed').length;
        const stoppedCount = results.filter((result) => result === 'stopped').length;
        // 成功数 = 本轮成功的 + 更早成功的子智能体与工作流（后台任务的成功只属于本轮）。
        const completedCount = results.length - failedCount - stoppedCount + scope.archiveAgents.length + scope.archiveRuns.length;
        const turn = {
          endedAgents: scope.agents,
          endedJobs: scope.jobs,
          endedRuns: scope.runs,
          archiveAgents: scope.archiveAgents,
          archiveRuns: scope.archiveRuns,
          failedCount,
          completedCount,
        };
        if (liveCount > 0) return { mode: 'live', label: 'activity.running', count: liveCount, avatars: running, ...turn };
        const avatars = pickAvatars(scope.agents.concat(scope.archiveAgents));
        if (failedCount > 0) return { mode: 'summary', label: 'activity.failed', count: failedCount, avatars, ...turn };
        if (completedCount > 0) return { mode: 'summary', label: 'activity.completed', count: completedCount, avatars, ...turn };
        if (stoppedCount > 0) return { mode: 'summary', label: 'activity.stopped', count: stoppedCount, avatars, ...turn };
        // 只剩历史目录（ZCode hasHistoryEntry）：已完成 0。没有可打开的目录（仅终端历史）就不画。
        if (scope.archived && canNavigate) return { mode: 'summary', label: 'activity.completed', count: 0, avatars, ...turn };
        return { mode: 'none', label: null, count: 0, avatars: EMPTY, ...turn };
      }

      function reducedMotion() {
        return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }

      /**
       * 出场 / 退场编排（ZCode AnimatePresence mode="sync" 的最小等价）：
       * `target` 是此刻该显示的 key（null = 什么都不显示）。key 变化时旧内容先播退场，
       * 退场结束新内容再播入场——两者不同帧出现，行高不跳；从空到有直接进场。
       * `build(key)` 给出该 key 的属性；退场期间沿用最后一帧好内容的属性（只把 `open` 关掉，
       * 浮层没有锚点可依），且整块 inert（不可点、读屏忽略）。
       */
      function Presence({ target, exitMs, component, build }) {
        // 初次挂载不播入场（ZCode AnimatePresence initial={false}）：页面加载 / 切会话时已经有的总结
        // 直接就位；只有之后的状态切换（live → summary、none → live …）才走出入场动画。
        const [view, setView] = useState(() => ({ key: target, phase: 'idle' }));
        const latest = useRef(target);
        latest.current = target;
        const frozen = useRef(null);
        // 只在「它还是当前目标、且不在退场」时刷新内容：目标已经变走的那一帧不能再用新数据
        // 画旧胶囊（否则会先闪一帧「活跃中 0」再沉下去），退场放的永远是最后一帧好内容。
        if (target === view.key && view.phase !== 'exit') frozen.current = build(view.key);
        useEffect(() => {
          if (target === view.key) {
            // 退场途中目标又变回来：撤销退场。
            if (view.phase === 'exit') setView({ key: view.key, phase: 'idle' });
            return undefined;
          }
          if (view.key === null) {
            setView({ key: target, phase: target === null ? 'idle' : 'enter' });
            return undefined;
          }
          if (view.phase !== 'exit') {
            setView({ key: view.key, phase: 'exit' });
            return undefined;
          }
          const wait = reducedMotion() ? 0 : exitMs;
          const timer = setTimeout(() => {
            setView({ key: latest.current, phase: latest.current === null ? 'idle' : 'enter' });
          }, wait);
          return () => clearTimeout(timer);
        }, [target, view.key, view.phase, exitMs]);
        if (view.key === null) return null;
        const phase = view.phase;
        const exiting = phase === 'exit' || target !== view.key;
        return h(
          'div',
          {
            className: cls('dsc-capsule-wrap dsc-presence'),
            'data-phase': phase,
            'data-presence': view.key,
            inert: phase === 'exit' ? '' : undefined,
            'aria-hidden': phase === 'exit' ? 'true' : undefined,
          },
          h(component, { key: view.key, ...frozen.current, open: exiting ? false : frozen.current?.open }),
        );
      }

      // ------------------------------------------------------------------
      // 选择器（保持引用稳定，避免对话流式更新时无谓重渲染）
      // ------------------------------------------------------------------

      const selectProjections = (state) => state?.projectionsBySession;
      const selectById = (state) => state?.byId;
      const selectSelf = (value) => value;
      const runCache = typeof WeakMap === 'function' ? new WeakMap() : null;

      /** 对话快照里的 workflow-run 节点（ui-workflow-run 折叠出的运行记录）。按快照身份缓存。 */
      function selectWorkflowRuns(value) {
        let chat;
        try {
          chat = value?.views?.get?.('chat');
        } catch (error) {
          chat = undefined;
        }
        if (!chat || typeof chat !== 'object') return EMPTY;
        const cached = runCache?.get(chat);
        if (cached) return cached;
        const order = Array.isArray(chat.order) ? chat.order : EMPTY;
        const nodes = chat.nodes;
        let runs = EMPTY;
        if (nodes && typeof nodes.get === 'function') {
          for (const key of order) {
            const node = nodes.get(key);
            if (node?.kind === 'workflow-run' && node.data) {
              if (runs === EMPTY) runs = [];
              // 带上节点 key 与所属回合：回合决定它归本轮明细还是历史（见 scopeActivity）。
              runs.push({ ...node.data, key, turn: turnOf(node) });
            }
          }
        }
        runCache?.set(chat, runs);
        return runs;
      }

      const toolCache = typeof WeakMap === 'function' ? new WeakMap() : null;

      /**
       * 根工具调用的展示行：{ id, name, running, detail, … }。容错读取，形状不稳就降级为空。
       * 另带回合归属与派发回执（turn / agent / argName / receiptName / meta / failed / interrupted），
       * 给 scopeActivity 把 subagent / subagent_fork 的调用归进本轮明细。
       */
      function toolRowOf(key, node, root) {
        if (!root || typeof root !== 'object') return null;
        const running = root.kind !== 'tool-result';
        const call = root.call && typeof root.call === 'object' ? root.call : root;
        const name = typeof call.name === 'string' && call.name !== '' ? call.name : 'tool';
        let raw = typeof call.argsRaw === 'string' ? call.argsRaw : (typeof call.arguments === 'string' ? call.arguments : '');
        let detail = '';
        let background = false;
        let argName = '';
        if (raw !== '') {
          try {
            const parsed = JSON.parse(raw);
            if (typeof parsed === 'string') detail = parsed;
            else if (parsed && typeof parsed === 'object') {
              // run_in_background: true 的调用立刻返回任务 id，任务此后在后台跑（宿主同款判定 isBackgroundShellCall）。
              background = parsed.run_in_background === true;
              if (typeof parsed.name === 'string') argName = parsed.name.trim();
              const hit = parsed.command ?? parsed.cmd ?? parsed.prompt ?? parsed.description ?? parsed.path ?? parsed.file_path ?? parsed.pattern ?? parsed.query;
              if (typeof hit === 'string') detail = hit;
              else if (parsed.arguments && typeof parsed.arguments === 'object') {
                const inner = parsed.arguments.command ?? parsed.arguments.prompt;
                if (typeof inner === 'string') detail = inner;
              }
            }
          } catch (error) {
            detail = raw;
          }
        }
        const command = detail.replace(/\s+/g, ' ').trim();
        // command 保留全文：任务名册里前台 shell 调用的任务 label 就是这条命令，用来把它从活动里剔除。
        // time：这一阶段的起始时刻——开着的调用是它的起跑时刻，已结算是结果的落地时刻
        // （见 isForegroundJob / isSettledForegroundJob）。
        const time = typeof root.time === 'number' ? root.time : (typeof root.callTime === 'number' ? root.callTime : undefined);
        const failed = root.kind === 'tool-result' && root.isError === true;
        return {
          id: String(key),
          name,
          running,
          detail: command.slice(0, 90),
          command,
          time,
          background,
          turn: turnOf(node, root),
          agent: isAgentTool(name),
          argName,
          receiptName: root.meta && typeof root.meta === 'object' && typeof root.meta.name === 'string' ? root.meta.name : '',
          meta: root.meta,
          failed,
          interrupted: failed && Boolean(root.error) && root.error.code === 'interrupted',
          callTime: typeof root.callTime === 'number' ? root.callTime : time,
        };
      }

      /** 对话快照里的根工具调用（运行命令）：运行中 + 已完成的按时间顺序。按快照身份缓存。 */
      function selectToolRuns(value) {
        let chat;
        try {
          chat = value?.views?.get?.('chat');
        } catch (error) {
          chat = undefined;
        }
        if (!chat || typeof chat !== 'object') return EMPTY;
        const cached = toolCache?.get(chat);
        if (cached) return cached;
        const order = Array.isArray(chat.order) ? chat.order : EMPTY;
        const nodes = chat.nodes;
        let runs = EMPTY;
        if (nodes && typeof nodes.get === 'function') {
          for (const key of order) {
            const node = nodes.get(key);
            if (node?.kind !== 'tool-call' || !node.data?.root) continue;
            const row = toolRowOf(key, node, node.data.root);
            if (row !== null) {
              if (runs === EMPTY) runs = [];
              runs.push(row);
            }
          }
        }
        toolCache?.set(chat, runs);
        return runs;
      }

      /** 节点所属的回合：优先节点自带的 Location（宿主 chatNode），其次运行中工具块自带的 turn。都没有 → undefined。 */
      function turnOf(node, root) {
        const location = node?.location;
        if (location && (location.kind === 'step' || location.kind === 'turn') && typeof location.turn?.turn === 'number') return location.turn.turn;
        return typeof root?.turn === 'number' ? root.turn : undefined;
      }

      const turnsCache = typeof WeakMap === 'function' ? new WeakMap() : null;
      const EMPTY_TURNS = { turnOrder: EMPTY, turns: null, latest: undefined, boundary: undefined };

      /**
       * 对话快照的回合信息（宿主 ChatSnapshot.timeline + 最近一条真实用户消息所在的回合），按快照身份缓存：
       * - turnOrder / turns：已加载的回合（升序）与各自的位置（turn/start、turn/end 事件与 status）；
       * - latest：最后一个回合；
       * - boundary：最近一条真实用户消息（节点 kind === 'user'）所属的回合——ZCode 的「真实输入被接纳」
       *   边界，见 scopeActivity。对话窗口从回合中间开始、找不到用户消息时为 undefined（一切都算本轮）。
       * 旧宿主 / 兜底数据没有这些字段时为空。
       */
      function selectTurns(value) {
        let chat;
        try {
          chat = value?.views?.get?.('chat');
        } catch (error) {
          chat = undefined;
        }
        if (!chat || typeof chat !== 'object') return EMPTY_TURNS;
        const cached = turnsCache?.get(chat);
        if (cached) return cached;
        const raw = chat.timeline;
        const turnOrder = raw && Array.isArray(raw.turnOrder) ? raw.turnOrder : EMPTY;
        const turns = raw && raw.turns && typeof raw.turns.get === 'function' ? raw.turns : null;
        let boundary;
        const order = Array.isArray(chat.order) ? chat.order : EMPTY;
        const nodes = chat.nodes;
        if (nodes && typeof nodes.get === 'function') {
          for (let index = order.length - 1; index >= 0; index--) {
            const node = nodes.get(order[index]);
            if (node?.kind === 'user') {
              boundary = turnOf(node);
              break;
            }
          }
        }
        const out = { turnOrder, turns, latest: turnOrder.length > 0 ? turnOrder[turnOrder.length - 1] : undefined, boundary };
        turnsCache?.set(chat, out);
        return out;
      }

      const NOOP_SUBSCRIBE = () => () => {};

      /** 当前会话的后台任务行；jobs 服务缺席时恒为空数组（hook 调用顺序保持不变）。 */
      function useJobRows(service, sessionId) {
        const source = service?.state && typeof service.state.getSnapshot === 'function' ? service.state : null;
        // subscribe / getSnapshot 是依赖 `this` 的方法，必须包成闭包再交给 useSyncExternalStore；
        // 直接传方法引用会在调用时丢失 `this`（"Cannot read properties of undefined"）。
        const subscribe = useCallback((listener) => source.subscribe(listener), [source]);
        const getRows = useCallback(() => source.getSnapshot().rows[sessionId], [source, sessionId]);
        const rows = React.useSyncExternalStore(
          source ? subscribe : NOOP_SUBSCRIBE,
          source
            ? () => {
                try {
                  const list = getRows();
                  return Array.isArray(list) ? list : EMPTY;
                } catch (error) {
                  return EMPTY;
                }
              }
            : () => EMPTY,
        );
        useEffect(() => {
          if (service && typeof service.watchRows === 'function') return service.watchRows(sessionId);
          return undefined;
        }, [service, sessionId]);
        return rows;
      }

      /** 每秒走表，仅在 `active` 时运行。 */
      function useTicker(active) {
        const [now, setNow] = useState(() => Date.now());
        useEffect(() => {
          if (!active) return undefined;
          setNow(Date.now());
          const timer = setInterval(() => setNow(Date.now()), 1000);
          return () => clearInterval(timer);
        }, [active]);
        return now;
      }

      /** 置位后 `timeout` 毫秒自动复位的标记。 */
      function useTransientFlag(timeout) {
        const [on, setOn] = useState(false);
        useEffect(() => {
          if (!on) return undefined;
          const timer = setTimeout(() => setOn(false), timeout);
          return () => clearTimeout(timer);
        }, [on, timeout]);
        return [on, setOn];
      }

      // ------------------------------------------------------------------
      // 定位兜底：浏览器不支持 CSS 锚点定位时的最小 JS 实现
      // （测量锚点与面板矩形，跟随滚动 / 缩放，约束在视口内）。
      // ------------------------------------------------------------------

      /**
       * 浮层定位：面板水平居中在触发器上方，底边离触发器 8px，约束在视口内。
       * 位置直接写进面板的 style，不经 React 状态——内容变高、触发器移动的那一帧就位。经状态再渲染会
       * 晚一帧：那一帧先按旧 top 画出新高度，底边脱开触发器再跳回（逐帧采样能采到，用户看到的就是「震一下」）。
       * 水平方向（`freeze`，面板打开期间恒为 true）钉住不动，只有锚点真正平移才跟着走。
       *   锚点自己变宽变窄不算平移：取 `align` 指定的那条稳定参考边的位移——
       *   'center' 居中的胶囊（文字变长时两边对称外扩，中点不动）；
       *   'right'  贴右的模型触发器（宿主把它钉在发送按钮左边，文字变长只向左长，右沿不动）。
       *   于是换模型、提交 busy 都不会让已打开的面板左右挪动，窗口缩放把 composer 挪走时它又跟得上。
       *   窗口变窄时仍夹回视口内。垂直方向始终跟随：内容变高（切到目录视图、展开分支）时底边仍贴着触发器，
       *   不会往下盖住胶囊和输入框。面板宽度在首次落位时钉住，内容增删不再改变盒子宽度。
       */
      function useAnchoredPosition({ open, anchorRef, panelRef, enabled, freeze, align }) {
        // 首次落位完成前面板是 visibility:hidden（位置未知时不能画，聚焦也无效）。
        const [placed, setPlaced] = useState(false);
        useLayoutEffect(() => {
          if (!open || !enabled) {
            setPlaced(false);
            return undefined;
          }
          let frozenLeft = null;
          let previous = null;
          let pinnedWidth = null;
          let lastLeft = null;
          let lastTop = null;
          let settled = false;
          const place = () => {
            const anchor = anchorRef.current?.getBoundingClientRect();
            const panel = panelRef.current;
            if (!anchor || !panel) return;
            const box = panel.getBoundingClientRect();
            // 首次落位钉住 fit-content 的自然宽度；窗口比面板窄时由 max-width 收窄，所以这里读实际宽度。
            if (pinnedWidth === null) {
              pinnedWidth = box.width;
              panel.style.width = pinnedWidth + 'px';
            }
            const margin = 12;
            const limit = window.innerWidth - margin - box.width;
            if (!freeze || frozenLeft === null) {
              frozenLeft = anchor.left + anchor.width / 2 - box.width / 2;
            } else if (previous) {
              // 只跟平移：参考边在相邻两帧之间的位移。
              if (align === 'right') frozenLeft += anchor.right - previous.right;
              else if (align === 'left') frozenLeft += anchor.left - previous.left;
              else frozenLeft += (anchor.left - previous.left + anchor.right - previous.right) / 2;
            }
            previous = anchor;
            // 冻结的是「当时算好的位置」；窗口变窄时仍要夹回视口内，不能停在视口外面。
            const left = Math.max(margin, Math.min(frozenLeft, limit));
            const top = Math.max(margin, anchor.top - 8 - box.height);
            if (left !== lastLeft) {
              panel.style.left = left + 'px';
              lastLeft = left;
            }
            if (top !== lastTop) {
              panel.style.top = top + 'px';
              lastTop = top;
            }
            if (!settled) {
              settled = true;
              setPlaced(true);
            }
          };
          place();
          // 内容增删改面板高度：ResizeObserver 在绘制前就重新落位，不闪。
          const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
          if (observer && panelRef.current) observer.observe(panelRef.current);
          // 触发器平移（胶囊的位移动画、输入区上方行数增减、窗口缩放）不改变它的尺寸，ResizeObserver
          // 不会响应对位变化——打开期间每帧对一次位；数值没变就不写 DOM。
          let frame = requestAnimationFrame(function track() {
            place();
            frame = requestAnimationFrame(track);
          });
          return () => {
            cancelAnimationFrame(frame);
            if (observer) observer.disconnect();
          };
        }, [open, enabled, anchorRef, panelRef, freeze, align]);
        return placed;
      }

      // ------------------------------------------------------------------
      // 图标与头像
      // ------------------------------------------------------------------

      function svg(props, children) {
        return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true, focusable: false, ...props }, children);
      }

      const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };

      const ICON = {
        /** 清单（待办胶囊图标）。 */
        checks() {
          return svg({ ...STROKE }, [
            h('path', { key: 'a', d: 'M2.5 4.2l1.2 1.2 2.3-2.4' }),
            h('path', { key: 'b', d: 'M2.5 11.2l1.2 1.2 2.3-2.4' }),
            h('path', { key: 'c', d: 'M8.6 4.6h4.9' }),
            h('path', { key: 'd', d: 'M8.6 11.6h4.9' }),
          ]);
        },
        /** 圆圈对勾（待办全部完成）。 */
        done(props) {
          return svg({ ...STROKE, ...props }, [
            h('circle', { key: 'c', cx: 8, cy: 8, r: 6.1 }),
            h('path', { key: 'p', d: 'M5.2 8.1l1.9 1.9 3.7-3.9' }),
          ]);
        },
        /** 活动波形（只有后台任务、没有子智能体时的图标）。 */
        pulse() {
          return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M1.8 8.4h2.9l1.7-4.4 2.6 8 1.9-4.2 1 1.2h2.3' })]);
        },
        /** 芯片（模型选择座位）。 */
        /** 循环箭头（刷新页面）。 */
        terminal() {
          return svg({ ...STROKE }, [
            h('rect', { key: 'r', x: 2, y: 3, width: 12, height: 10, rx: 2 }),
            h('path', { key: 'a', d: 'M4.8 6.4l2.1 1.7-2.1 1.7' }),
            h('path', { key: 'b', d: 'M8.6 10.2h2.7' }),
          ]);
        },
        workflow() {
          return svg({ ...STROKE }, [
            h('circle', { key: 'a', cx: 4, cy: 4, r: 2.1 }),
            h('circle', { key: 'b', cx: 4, cy: 12, r: 2.1 }),
            h('circle', { key: 'c', cx: 12, cy: 8, r: 2.1 }),
            h('path', { key: 'd', d: 'M5.8 5l4.4 2.2M5.8 11l4.4-2.2' }),
          ]);
        },
        chevronRight() {
          return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M6 3.8L10.2 8 6 12.2' })]);
        },
        chevronLeft() {
          return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M10 3.8L5.8 8 10 12.2' })]);
        },
        chevronDown() {
          return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M3.8 6L8 10.2 12.2 6' })]);
        },
        stop() {
          return svg({ width: 12, height: 12 }, [h('rect', { key: 'r', x: 3, y: 3, width: 10, height: 10, rx: 2.5, fill: 'currentColor' })]);
        },
        /** 刷新（额度面板）：缺口在右上，箭头指向缺口。 */
        refresh() {
          return svg({ ...STROKE }, [
            h('path', { key: 'a', d: 'M14 8a6 6 0 1 1-6-6c1.68 0 3.29.67 4.49 1.83L14 5.33' }),
            h('path', { key: 'b', d: 'M14 2v3.33h-3.33' }),
          ]);
        },
      };

      /** 外链角标（额度面板的「打开官方用量页」）。 */
      const EXTLINK_ICON = h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true, focusable: false, ...STROKE }, [
        h('path', { key: 'a', d: 'M6.8 3.5H4.4a1.9 1.9 0 0 0-1.9 1.9v6.2a1.9 1.9 0 0 0 1.9 1.9h6.2a1.9 1.9 0 0 0 1.9-1.9V9.2' }),
        h('path', { key: 'b', d: 'M9.4 2.5h4.1v4.1M13.2 2.8 7.6 8.4' }),
      ]);

      function todoGlyph(status) {
        if (status === 'completed') {
          return svg({}, [
            h('circle', { key: 'c', cx: 8, cy: 8, r: 6.6, fill: 'currentColor' }),
            h('path', {
              key: 'p',
              d: 'M4.9 8.2l2 2 3.2-3.4',
              fill: 'none',
              stroke: 'var(--dsw-alias-label-on-accent,#fff)',
              strokeWidth: 1.5,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            }),
          ]);
        }
        // 进行中：宿主同款的旋转弧线（业务蓝），比原来的实心三角柔和；
        // prefers-reduced-motion 下退化为静态圆弧（见 .dsc-todo-spin 规则）。
        if (status === 'in_progress') {
          return svg({ className: 'dsc-todo-spin' }, [
            h('circle', { key: 'track', cx: 8, cy: 8, r: 5.4, fill: 'none', stroke: 'currentColor', strokeOpacity: 0.25, strokeWidth: 2 }),
            h('path', {
              key: 'arc',
              d: 'M8 2.6a5.4 5.4 0 0 1 5.4 5.4',
              fill: 'none',
              stroke: 'var(--dsw-alias-state-business-primary)',
              strokeWidth: 2,
              strokeLinecap: 'round',
            }),
          ]);
        }
        return svg({}, [h('circle', { key: 'c', cx: 8, cy: 8, r: 4.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 })]);
      }

      function statusGlyph(status) {
        const className = status === 'completed' ? 'dsc-glyph dsc-glyph--success' : status === 'in_progress' ? 'dsc-glyph dsc-glyph--strong dsc-glyph--spin' : 'dsc-glyph';
        return h('span', { className }, todoGlyph(status));
      }

      // 九色板沿用 ZCode 的子智能体头像配色；按名字散列取色，同名恒同色。
      const FACE_COLORS = ['#54B9A6', '#F19D38', '#6464EF', '#885CF5', '#3C82F6', '#ED712E', '#EB4699', '#5BC67A', '#EA4045'];

      function nameHash(name) {
        let hash = 0;
        for (const char of String(name ?? '')) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
        return hash;
      }

      /**
       * 头像取色键：必须用每个子智能体**独有**的键（子会话 id），不能用目录里的通用
       * label——DSH 给每个子代理的 label 都是同一个通用名，用它散列会让所有头像挤进
       * 同一种颜色。缺失 id 时退回标题，再退回显示名。
       */
      function agentColorKey(agent) {
        return (agent && (agent.id || agent.title || agent.label)) || '';
      }

      // ------------------------------------------------------------------
      // 瓦片脸（ZCode WorkflowAgentFace + workflow-face-motion 移植）
      // 状态定义基础表情；随机动作只改 SVG 的 data 属性与 CSS 变量，不走 React 重渲染。
      //   scanning 运行中：眨眼 → 左右巡视 → 偶尔换表情（focused / confused，至少隔两轮基础动作）
      //   waiting  等待中：三点波浪
      // 完成 / 结束 / 派发失败态带徽标，原版里 motionPaused 静止，这里同样只保留基础表情。
      // ------------------------------------------------------------------

      const FACE_BASE = { waiting: 'dots', scanning: 'pill' };
      const FACE_SPECIAL = { waiting: [], scanning: ['focused', 'confused'] };

      /** 一张脸同一时刻只有一个待执行计时器（原版注释：DOM 动作不触发整个工作流的 React 重渲染）。 */
      function startFaceMotion(face, state) {
        const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined;
        let timer;
        let visible = true;
        let rounds = 0;
        let lookingLeft = false;
        let previous;
        const random = (min, max) => min + Math.random() * (max - min);
        const later = (delay, action) => {
          timer = setTimeout(action, delay);
        };
        const motion = (value) => {
          face.dataset.motion = value;
        };
        const base = () => {
          face.dataset.expression = FACE_BASE[state];
          motion('idle');
          face.style.setProperty('--dsc-face-x', '0px');
          face.style.setProperty('--dsc-face-y', '0px');
        };
        const pause = () => {
          motion('idle');
          later(state === 'waiting' ? random(1500, 3000) : random(1000, 2000), cycle);
        };
        // 闭眼时换轮廓，避免从圆眼直接跳到斜切眼；返回基础表情也使用同样的过渡。
        const morph = (expression, next) => {
          motion('morph');
          later(80, () => {
            face.dataset.expression = expression;
            later(100, () => {
              motion('idle');
              next();
            });
          });
        };
        const maybeExpression = () => {
          rounds += 1;
          if (rounds < 2 || Math.random() >= 0.45) {
            pause();
            return;
          }
          const choices = FACE_SPECIAL[state].filter((item) => item !== previous);
          // 只有一种偶发表情的结果态也要经过两轮基础动作，不能连续换脸。
          const pool = choices.length ? choices : FACE_SPECIAL[state];
          const expression = pool[Math.floor(Math.random() * pool.length)];
          previous = expression;
          rounds = 0;
          const hold = expression === 'confused' ? random(2200, 3800) : random(800, 1800);
          morph(expression, () => later(hold, () => morph(FACE_BASE[state], pause)));
        };
        const glance = () => {
          motion('glance');
          // 平移要换到脸的另一侧；旧的 ±0.65 微移只像眼睛抖动，看不出左右驻留。
          lookingLeft = !lookingLeft;
          face.style.setProperty('--dsc-face-x', lookingLeft ? '-4px' : '0px');
          later(360, maybeExpression);
        };
        function cycle() {
          if (state === 'waiting') {
            motion('dots-wave');
            later(900, pause);
            return;
          }
          const blinks = Math.random() < 0.5 ? 2 : 3;
          const duration = random(200, 260);
          face.style.setProperty('--dsc-face-blinks', String(blinks));
          face.style.setProperty('--dsc-face-blink-time', duration + 'ms');
          motion('blink');
          later(duration * blinks, glance);
        }
        const restart = () => {
          clearTimeout(timer);
          timer = undefined;
          rounds = 0;
          lookingLeft = false;
          base();
          if (!document.hidden && !media?.matches && visible) later(random(1200, 2800), cycle);
        };
        const observer = typeof IntersectionObserver === 'undefined'
          ? undefined
          : new IntersectionObserver((entries) => {
              const next = entries[0]?.isIntersecting ?? true;
              if (next !== visible) {
                visible = next;
                restart();
              }
            });
        observer?.observe(face);
        document.addEventListener('visibilitychange', restart);
        media?.addEventListener?.('change', restart);
        restart();
        return () => {
          clearTimeout(timer);
          observer?.disconnect();
          document.removeEventListener('visibilitychange', restart);
          media?.removeEventListener?.('change', restart);
          base();
        };
      }

      /** 六套眼睛里当前表情那一套由 CSS 显示（.dsc-face [data-eye-expression]{display:none}）。 */
      const FACE_EYES = {
        dots: [5, 10, 15].map((cx) => h('circle', { key: cx, cx, cy: 10, r: 1.5 })),
        pill: [7, 13].map((x) => h('rect', { key: x, x, y: 6, width: 4, height: 6, rx: 2 })),
        happy: [7, 13].map((x) => h('path', { key: x, transform: `translate(${x} 0)`, d: 'M0 11 V8 A2 2 0 0 1 4 8 V11 Z' })),
        focused: [7, 13].map((x, index) => h('path', {
          key: x,
          transform: `translate(${x} 0)`,
          d: index === 0 ? 'M0 6 L4 8 V10 A2 2 0 0 1 0 10 Z' : 'M0 8 L4 6 V10 A2 2 0 0 1 0 10 Z',
        })),
        // sad：派发即失败的脸（ZCode faceState: failed → sad）。
        sad: [7, 13].map((x, index) => h('path', {
          key: x,
          transform: `translate(${x} 0)`,
          d: index === 0 ? 'M0 8 L4 6 V10 A2 2 0 0 1 0 10 Z' : 'M0 6 L4 8 V10 A2 2 0 0 1 0 10 Z',
        })),
        confused: [7, 13].map((x, index) => {
          const short = index === 1;
          return h('rect', { key: x, x, y: short ? 8 : 6, width: 4, height: short ? 4 : 6, rx: 2 });
        }),
      };

      /**
       * 子智能体头像：圆角方块加两只眼，状态决定表情与徽标。
       * `state`: running（竖长眼，scanning 动作）| done（happy 眼 + 对勾徽标）| ended（方块徽标）| idle（三点，等待波浪）。
       * `mono` 画中性灰的「集合」图标（静止）。
       */
      function Face({ name, state = 'idle', size = 16, mono }) {
        const ref = useRef(null);
        const hash = nameHash(name);
        const body = mono ? 'var(--dsw-alias-label-tertiary)' : FACE_COLORS[hash % FACE_COLORS.length];
        const ink = mono ? 'var(--dsw-specific-menu)' : 'var(--dsc-face-eye)';
        const waiting = mono || state === 'idle';
        const expression = waiting ? 'dots' : state === 'done' ? 'happy' : state === 'failed' ? 'sad' : 'pill';
        const motionState = !mono && state === 'running' ? 'scanning' : !mono && state === 'idle' ? 'waiting' : null;
        useEffect(() => {
          const face = ref.current;
          if (!face) return undefined;
          if (!motionState) {
            // 旧动画的 cleanup 会写回旧表情（它在 React 提交之后才跑）：静止态必须在
            // 清理之后恢复当前结果，否则跑完的脸会带着运行中的 pill 眼配一个对勾。
            face.dataset.expression = expression;
            face.dataset.motion = 'idle';
            face.style.removeProperty('--dsc-face-x');
            face.style.removeProperty('--dsc-face-y');
            return undefined;
          }
          return startFaceMotion(face, motionState);
        }, [motionState, expression]);
        return svg(
          {
            ref,
            viewBox: '0 0 20 20',
            className: 'dsc-face',
            'data-state': waiting ? 'idle' : state,
            'data-expression': expression,
            'data-motion': 'idle',
            width: size,
            height: size,
            style: { color: body },
          },
          [
            // 描边复用本体路径：先画线再填充，保留 1px 外沿（堆叠时头像之间不糊在一起）。
            h('rect', {
              key: 'body',
              className: 'dsc-face-body',
              fill: body,
              x: 0,
              y: 0,
              width: 20,
              height: 20,
              rx: 7,
              stroke: 'var(--dsc-face-ring)',
              strokeWidth: 2,
              paintOrder: 'stroke fill',
            }),
            h('g', { key: 'eyes', className: 'dsc-face-eyes', fill: ink }, [
              h('g', { key: 'lids', className: 'dsc-face-lids' }, Object.keys(FACE_EYES).map((item) => h('g', { key: item, 'data-eye-expression': item }, FACE_EYES[item]))),
              // 闭眼单独画横胶囊，避免纵向缩放把端部圆角压成细线。
              h('g', { key: 'closed', className: 'dsc-face-closed' }, [7, 13].map((x) => h('rect', { key: x, x, y: 8, width: 4, height: 2, rx: 1 }))),
            ]),
            state === 'done' || state === 'ended' || state === 'failed'
              ? h('g', { key: 'badge', fill: 'none' }, [
                  // 徽标整体画在 viewBox 之内（圆心 5,15 半径 5）——overflow:visible 的脸
                  // 曾经把徽标圆戳出方形 2.5 单位，在胶囊头像堆里压到左缘圆角上（穿模）。
                  h('circle', { key: 'halo', cx: 5, cy: 15, r: 5, fill: 'var(--dsc-face-ring)' }),
                  h('circle', {
                    key: 'disc',
                    cx: 5,
                    cy: 15,
                    r: 5,
                    fill: state === 'done'
                      ? 'var(--dsw-alias-state-success-primary)'
                      : state === 'failed'
                        ? 'var(--dsw-alias-state-error-primary)'
                        : 'var(--dsw-alias-label-tertiary)',
                    stroke: 'var(--dsc-face-ring)',
                    strokeWidth: 1.5,
                  }),
                  state === 'done'
                    ? h('path', {
                        key: 'check',
                        d: 'M2.6 15.2l1.5 1.5 3-3.1',
                        stroke: 'var(--dsw-alias-label-on-accent,#fff)',
                        strokeWidth: 1.5,
                        strokeLinecap: 'round',
                        strokeLinejoin: 'round',
                      })
                    : state === 'failed'
                      // 失败徽标：感叹号（ZCode AgentResultBadge 的 failed），按本头像的徽标圆心 5,15 / 半径 5 换算。
                      ? h('g', { key: 'bang', fill: 'var(--dsw-alias-label-on-accent,#fff)' }, [
                          h('rect', { key: 'bar', x: 4.3, y: 12, width: 1.4, height: 3.6, rx: 0.7 }),
                          h('circle', { key: 'dot', cx: 5, cy: 17.2, r: 0.75 }),
                        ])
                      : h('rect', { key: 'square', x: 3.2, y: 13.2, width: 3.6, height: 3.6, rx: 0.6, fill: 'var(--dsw-specific-menu)' }),
                ])
              : null,
          ],
        );
      }

      function AvatarStack({ agents }) {
        return h(
          'span',
          { className: 'dsc-capsule-icon dsc-stack', 'aria-hidden': true },
          agents.map((agent, index) =>
            h('span', { key: agent.id, className: 'dsc-stack-slot', style: { zIndex: index + 1 } }, h(Face, { name: agentColorKey(agent), state: agent.state, size: 16 })),
          ),
        );
      }

      // ------------------------------------------------------------------
      // 浮层与胶囊
      // ------------------------------------------------------------------

      /**
       * 浮层：portal 到 body，JS 实测定位（见 useAnchoredPosition）。打开期间面板钉住宽度与水平位置，
       * 换模型、提交 busy 都不会让已打开的面板挪动；内容变高时底边仍贴着触发器。
       * `align` 是触发器在布局里不动的参考边（居中的胶囊省略 = 'center'；贴右的模型触发器传 'right'）。
       * 用户外点或 Escape 关闭。Escape 在这里被吃掉，不会成为「Esc Esc 停止」序列的第一击。
       * `focusPanel` 传 false 时完全不碰焦点（打开不移进去、关闭也不还给触发器）：给悬停 / 聚焦打开的
       * 面板用（额度圆环），那种打开方式不该抢走用户当前的焦点。
       */
      function Popover({ open, anchorRef, onClose, label, wide, align, focusPanel, children }) {
        const panelRef = useRef(null);
        const placed = useAnchoredPosition({ open, anchorRef, panelRef, enabled: open, freeze: true, align });
        useEffect(() => {
          if (!open) return undefined;
          const onKey = (event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            onClose();
          };
          const onPointer = (event) => {
            if (event.target instanceof Node && !anchorRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) onClose();
          };
          document.addEventListener('keydown', onKey);
          document.addEventListener('pointerdown', onPointer, true);
          return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onPointer, true);
          };
        }, [open, onClose, anchorRef]);
        // 焦点管理，拆成两段：
        // ① 打开且面板可见后（首帧位置未定、是 visibility:hidden，聚焦无效），若焦点在触发器上就移进面板；
        const focusMoved = useRef(false);
        useEffect(() => {
          if (!open) {
            focusMoved.current = false;
            return undefined;
          }
          if (focusPanel === false) return undefined;
          const opener = anchorRef.current;
          const panel = panelRef.current;
          if (placed && !focusMoved.current && panel && opener && opener.contains(document.activeElement)) {
            focusMoved.current = true;
            panel.focus();
          }
          return undefined;
        }, [open, placed, anchorRef, focusPanel]);
        // ② 关闭时只要焦点还在面板里（或落回 body），还给触发器。只跟随 open，不跟随 placed——
        //    否则落位状态一变就会把焦点从面板里的条目上抢走。
        useEffect(() => {
          if (!open || focusPanel === false) return undefined;
          const opener = anchorRef.current;
          return () => {
            const active = document.activeElement;
            if (opener && typeof opener.focus === 'function' && (!active || active === document.body || panelRef.current?.contains(active))) opener.focus();
          };
        }, [open, anchorRef, focusPanel]);
        if (!open) return null;
        // left / top / width 只由 useAnchoredPosition 写（不经 React），React 这边只管首次落位前的隐藏。
        return ReactDOM.createPortal(
          h('div', { ref: panelRef, className: cls('dsc-popover', wide && 'dsc-popover--wide'), role: 'dialog', 'aria-label': label, tabIndex: -1, 'data-window-drag-exclude': '', style: { visibility: placed ? 'visible' : 'hidden' } }, children),
          document.body,
        );
      }

      function Capsule({ anchorRef, open, onToggle, label, title, icon, text, count, ...rest }) {
        return h(
          'button',
          {
            ...rest,
            ref: anchorRef,
            type: 'button',
            className: 'dsc-capsule',
            'aria-expanded': open,
            'aria-haspopup': 'dialog',
            'aria-label': label,
            title,
            onClick: onToggle,
          },
          h('span', { key: 'icon', className: 'dsc-capsule-icon' }, icon),
          h('span', { key: 'label', className: 'dsc-capsule-label' }, text),
          count !== undefined && count !== null ? h('span', { key: 'count', className: 'dsc-capsule-count' }, count) : null,
        );
      }

      // ------------------------------------------------------------------
      // 待办胶囊
      // ------------------------------------------------------------------

      function TodoList({ todos, t }) {
        const listRef = useRef(null);
        // 打开时把「进行中」那一项滚到浮层中部。
        useLayoutEffect(() => {
          const list = listRef.current;
          const panel = list?.closest('.dsc-popover');
          const current = list?.querySelector('[data-status="in_progress"]');
          if (!panel || !current) return;
          const offset = current.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
          panel.scrollTop = Math.max(0, offset - panel.clientHeight / 2 + current.clientHeight / 2);
        }, []);
        return h(
          'ul',
          { ref: listRef, className: 'dsc-list', role: 'list' },
          todos.length === 0
            ? h('li', { key: 'empty', className: 'dsc-empty' }, t('todo.empty'))
            : todos.map((item, index) =>
            h(
              'li',
              { key: index + ':' + item.content, className: 'dsc-item dsc-todo-item', 'data-status': item.status },
              statusGlyph(item.status),
              h('span', { className: 'dsc-todo-text', title: item.content }, item.content),
            ),
          ),
        );
      }

      function TodoCapsule({ todos, open, onToggle, onClose, t }) {
        const anchorRef = useRef(null);
        const summary = useMemo(() => todoSummary(todos), [todos]);
        const label = t('todo.' + summary.status);
        const counter = summary.completed + '/' + summary.total;
        return h(
          'div',
          { className: 'dsc-capsule-wrap' },
          h(Capsule, {
            anchorRef,
            open,
            onToggle,
            label: t('todo.aria', { label, counter }),
            title: t('todo.title'),
            icon: summary.status === 'completed' ? ICON.done({ style: { color: 'var(--dsw-alias-state-success-primary)' } }) : ICON.checks(),
            text: label,
            count: counter,
          }),
          h(Popover, { open, anchorRef, onClose, label: t('todo.title') }, h(TodoList, { todos, t })),
        );
      }

      // ------------------------------------------------------------------
      // 智能体胶囊：行、目录、工作流
      // ------------------------------------------------------------------

      function modeLabel(agent, t) {
        // 没进目录的派发（anonymous）没有模式可言。
        if (agent.anonymous) return '';
        if (agent.external) return t('mode.external');
        if (agent.mode === 'one-shot') return t('mode.one-shot');
        if (agent.mode === 'continuable') return t('mode.continuable');
        return t('mode.unknown');
      }

      function stateLabel(agent, t) {
        if (agent.running) return t('agent.running');
        if (agent.state === 'done') return t('agent.done');
        if (agent.state === 'ended') return t('agent.ended');
        if (agent.state === 'failed') return t('agent.failed');
        return t('agent.idle');
      }

      /**
       * 停止按钮。子智能体一击即停（与 ZCode 一致）；后台任务两击确认
       * （误停会丢掉整段输出，与 DSH 自带任务列表的保护一致）。
       */
      function StopButton({ armed, busy, label, confirmLabel, onStop }) {
        return h(
          'button',
          { type: 'button', className: 'dsc-stop', 'data-armed': armed ? '' : undefined, disabled: busy, 'aria-busy': busy, 'aria-label': armed ? confirmLabel : label, title: armed ? confirmLabel : label, onClick: onStop },
          h('span', null, ICON.stop()),
          busy ? '…' : armed ? confirmLabel : label,
        );
      }

      /** 停止失败的原因（给用户看的一行）：优先 `error.code`，其次 `error.message`，都没有记 unknown；只留第一行、最多 60 个字符。 */
      function stopFailureReason(error) {
        const raw = typeof error === 'object' && error !== null ? error.code ?? error.message : error;
        const line = String(raw ?? '')
          .split('\n', 1)[0]
          .trim()
          .slice(0, 60);
        return line || 'unknown';
      }

      /**
       * 调用一次停止并汇报结果；失败时短暂提示。
       * 请求成功后按钮保持「停止中」：目标确实停下（`settled`）时复位，最多等 `STOP_WAIT_MS`。
       * 请求抛错不急着判失败：隔 `STOP_RETRY_MS` 原样再调一次，第二次还失败才算失败，并打一条 warn。
       * 返回 `[busy, failed, reason, run]`：`reason` 是最终失败的原因；没失败、或对方只是回了个否而没抛错时为空串。
       */
      function useStopAction(stop, failedFlag, settled) {
        const [busy, setBusy] = useState(false);
        const [failed, setFailed] = failedFlag;
        const [reason, setReason] = useState('');
        const inFlight = useRef(false);
        const timer = useRef(undefined);
        useEffect(() => {
          if (settled) setBusy(false);
          return undefined;
        }, [settled]);
        useEffect(
          () => () => {
            clearTimeout(timer.current);
          },
          [],
        );
        const run = async (...args) => {
          if (inFlight.current) return;
          inFlight.current = true;
          setBusy(true);
          setFailed(false);
          setReason('');
          let ok = false;
          let failure = null;
          try {
            ok = Boolean(await stop(...args));
          } catch (error) {
            failure = error;
            // 重试的等待也挂在 timer 上：行卸载时一并清掉，等待中的 run 就此停住，不会在卸载后补发请求。
            await new Promise((resolve) => {
              timer.current = setTimeout(resolve, STOP_RETRY_MS);
            });
            try {
              ok = Boolean(await stop(...args));
            } catch (again) {
              failure = again;
            }
          }
          inFlight.current = false;
          if (ok) {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setBusy(false), STOP_WAIT_MS);
            return;
          }
          setBusy(false);
          setFailed(true);
          setReason(failure === null ? '' : stopFailureReason(failure));
          if (failure !== null) console.warn('[dsh-zui] stop failed', failure);
        };
        return [busy, failed, reason, run];
      }

      /** 造一个「当前会话的模型目录」hook（与 composer 的模型选择器共用同一份快照），用来把子智能体投影里的原始 id 翻成显示名。
       *  getService 在每次取目录时现调：modelDirectories 是可选服务，可能晚到；拿不到服务或 directoryFor 抛（会话解析不到目录）都给空目录，标签退回原始 id。 */
      function makeModelCatalogHook(getService) {
        return function useModelCatalog(sessionId) {
          // 服务按身份进依赖：可选服务晚到 / 撤离后的下一次渲染就会跟上。
          let service;
          try {
            service = getService();
          } catch (error) {
            service = undefined;
          }
          const directory = useMemo(() => {
            try {
              return service && typeof service.directoryFor === 'function' ? service.directoryFor(sessionId) : undefined;
            } catch (error) {
              return undefined;
            }
          }, [service, sessionId]);
          const store = directory && directory.store;
          const state = useSyncExternalStore(
            store ? (listener) => store.subscribe(listener) : () => () => {},
            () => (store ? store.getSnapshot() : null),
          );
          return state && Array.isArray(state.groups) ? state.groups : EMPTY;
        };
      }

      /** 子智能体的模型标签：投影 values.modelSelection 的 next（没有则 lastUsed）→「模型名 · 档位名」。
       *  两个都为空（子智能体还没发出第一次请求）就不显示；目录里找不到型号时用原始 id。title 给完整的路由。 */
      function modelTag(selection, groups) {
        const route = selection && typeof selection === 'object' ? (selection.next ?? selection.lastUsed) : null;
        if (!route || typeof route.model !== 'string') return null;
        let name = route.model;
        let effort = typeof route.reasoningEffort === 'string' ? route.reasoningEffort : '';
        for (const group of groups) {
          if (group.id !== route.provider) continue;
          const model = (group.models || []).find((item) => item.id === route.model);
          if (!model) break;
          name = model.name || model.id;
          if (effort && model.reasoning && Array.isArray(model.reasoning.efforts)) effort = (model.reasoning.efforts.find((level) => level.id === effort) || {}).name || effort;
          break;
        }
        return { text: effort ? name + ' · ' + effort : name, title: String(route.provider) + '/' + route.model + (effort ? ' · ' + effort : '') };
      }

      /** 标题行：名字 + 右侧的模型标签。 */
      function TitleLine({ label, model }) {
        return h(
          'span',
          { className: 'dsc-title-line' },
          h('span', { className: 'dsc-title', title: label }, label),
          model ? h('span', { key: 'model', className: 'dsc-modeltag', title: model.title }, model.text) : null,
        );
      }

      /** 请求一次某会话的投影；动作缺席或被拒绝都静默。 */
      function refreshQuietly(actions, id) {
        if (!actions || typeof actions.refreshProjections !== 'function') return;
        try {
          const result = actions.refreshProjections(id);
          if (result && typeof result.catch === 'function') result.catch(() => {});
        } catch (error) {
          /* 目标不可用时静默 */
        }
      }

      function AgentRow({ agent, now, onOpen, onStop, model, t }) {
        const failedFlag = useTransientFlag(FEEDBACK_MS);
        const [stopping, failed, reason, runStop] = useStopAction(
          async (id) => {
            const result = await onStop(id);
            return Boolean(result && result.ok !== false);
          },
          failedFlag,
          !agent.running,
        );
        const canStop = agent.running && !agent.external && typeof onStop === 'function';
        const canOpen = !agent.external && !agent.anonymous && typeof onOpen === 'function';
        const elapsed = elapsedOf(agent.timing, agent.running, now);
        const detail = agent.title && agent.title !== agent.label ? agent.title : undefined;
        const sub = [detail, modeLabel(agent, t), stateLabel(agent, t), elapsed === undefined ? null : formatDuration(elapsed, t)].filter(Boolean).join(' · ');
        // 停止失败：副标题换成带原因的一行（原因取不到时退回不带原因的说法），title 放完整原因。
        const note = failed ? (reason ? t('agent.stopFailedReason', { reason }) : t('agent.stopFailed')) : sub;
        return h(
          'li',
          { className: cls('dsc-item', canOpen && 'dsc-item--clickable'), 'data-state': agent.state },
          canOpen ? h('button', { key: 'hit', type: 'button', className: 'dsc-item-hit', 'aria-label': t('agent.openFor', { name: agent.label }), onClick: () => onOpen(agent) }) : null,
          h('span', { key: 'face', className: 'dsc-glyph' }, h(Face, { name: agentColorKey(agent), state: agent.state, size: 16 })),
            h(
              'span',
              { key: 'main', className: 'dsc-main' },
              h(TitleLine, { key: 'title', label: agent.label, model }),
              h('span', { className: cls('dsc-sub', failed && 'dsc-sub--error'), title: failed && reason ? reason : sub }, note),
            ),
          canStop ? h(StopButton, { key: 'stop', armed: false, busy: stopping, label: t('agent.stop'), confirmLabel: t('agent.stop'), onStop: () => runStop(agent.id) }) : null,
        );
      }

      function JobRow({ job, sessionId, service, now, t }) {
        const armedFlag = useTransientFlag(FEEDBACK_MS);
        const failedFlag = useTransientFlag(FEEDBACK_MS);
        const [armed, setArmed] = armedFlag;
        const live = isLiveJob(job);
        const [stopping, failed, reason, runStop] = useStopAction(
          async () => {
            const result = await service.kill(sessionId, String(job.id));
            return typeof result === 'object' && result !== null ? result.ok !== false : Boolean(result);
          },
          failedFlag,
          !live,
        );
        const elapsed = live ? now - job.startedAt : (job.finishedAt ?? job.startedAt) - job.startedAt;
        const sub = [job.kind, job.progress ?? job.detail, formatDuration(elapsed, t)].filter(Boolean).join(' · ');
        const canKill = job.status === 'running' && typeof service.kill === 'function';
        const handleStop = () => {
          if (stopping) return;
          if (!armed) {
            setArmed(true);
            return;
          }
          setArmed(false);
          runStop();
        };
        // 停止失败：副标题换成带原因的一行（原因取不到时退回不带原因的说法），title 放完整原因。
        const note = failed ? (reason ? t('job.stopFailedReason', { reason }) : t('job.stopFailed')) : sub;
        return h(
          'li',
          { className: 'dsc-item', 'data-state': job.status },
          h('span', { key: 'icon', className: 'dsc-glyph' }, ICON.terminal()),
          h(
            'span',
            { key: 'main', className: 'dsc-main' },
            h('span', { className: 'dsc-title', title: job.label }, job.label),
            h('span', { className: cls('dsc-sub', failed && 'dsc-sub--error'), title: failed && reason ? reason : sub }, note),
          ),
          canKill ? h(StopButton, { key: 'stop', armed, busy: stopping, label: t('job.stop'), confirmLabel: t('job.confirmStop'), onStop: handleStop }) : null,
        );
      }

      // ------------------------------------------------------------------
      // GLM Coding Plan 额度：数据层（useQuota）+ 模型触发器左侧的圆环（QuotaRing）+ 悬浮面板（QuotaPanel）
      // ------------------------------------------------------------------

      /**
       * 两条路由的 payload 同形（Host 半边见 index.js）：先打 `/api/dsh-zui/quota`，
       * 404 / 非 JSON / 未配置时退到第三方插件 dsh-glm-quota-dock 的 `/api/glm-quota`；两条都不在才算没有可用路由。
       */
      const QUOTA_ROUTES = ['/api/dsh-zui/quota', '/api/glm-quota'];
      /** 官方用量页：与 dsh-glm-quota-dock 的入口同一地址、同一打开方式（新标签页 + noopener）。 */
      const QUOTA_USAGE_URL = 'https://bigmodel.cn/coding-plan/personal/usage';
      /** 刷新节奏：页面可见且活跃时 60 秒一轮；5 分钟没有操作算闲置，降到 5 分钟一轮；页面隐藏即停。 */
      const QUOTA_ACTIVE_MS = 60_000;
      const QUOTA_IDLE_MS = 5 * 60_000;
      const QUOTA_IDLE_POLL_MS = 5 * 60_000;
      /** 连续失败后的退避：30s → 60s → 120s → 300s（之后维持 300s），成功即清零。 */
      const QUOTA_BACKOFF_MS = [30_000, 60_000, 120_000, 300_000];
      const QUOTA_INITIAL = { snap: null, error: null, absent: null, loading: false };
      /** ZCode context 环的几何（ai-elements/context.tsx）：viewBox 24、r 10、stroke 4，圆心在 12,12；这里缩到 18px。 */
      const QUOTA_RING = { size: 18, center: 12, radius: 10, stroke: 4 };
      const QUOTA_RING_LENGTH = 2 * Math.PI * QUOTA_RING.radius;
      /** 悬停手感（用户定的）：一放上去就开；移开 100ms 内收，不管在面板里点没点过。 */
      const QUOTA_HOVER_CLOSE_MS = 100;

      /** 已用比例的色彩阈值（本插件自定，不是 ZCode 的）：<60 绿、60–85 黄、≥85 红。 */
      function quotaTone(used) {
        return used >= 85 ? 'error' : used >= 60 ? 'warn' : 'ok';
      }

      const quotaLimitType = (limit) => (limit && typeof limit === 'object' ? String(limit.type || '').toUpperCase() : '');
      const isQuotaTokenWindow = (type) => type === 'TOKENS_LIMIT' || type === 'CREDIT_LIMIT';
      /** 5 小时窗口：(TOKENS_LIMIT | CREDIT_LIMIT) + unit 3（小时）+ number 5。 */
      function isFiveHourLimit(limit) {
        return isQuotaTokenWindow(quotaLimitType(limit)) && Number(limit.unit) === 3 && Number(limit.number) === 5;
      }
      /** 每周：同类型 + unit 6。 */
      function isWeeklyLimit(limit) {
        return isQuotaTokenWindow(quotaLimitType(limit)) && Number(limit.unit) === 6;
      }
      /** 工具（月）：TIME_LIMIT + unit 5（月）+ number 1。 */
      function isToolLimit(limit) {
        return quotaLimitType(limit) === 'TIME_LIMIT' && Number(limit.unit) === 5 && Number(limit.number) === 1;
      }

      /** percentage → 0–100 的整数（已用）；不是有限数字就是 null（面板显示 --）。 */
      function toPercent(value) {
        const number = Number(value);
        if (!Number.isFinite(number)) return null;
        return Math.max(0, Math.min(100, Math.round(number)));
      }

      /** nextResetTime → 毫秒 epoch；缺失 / 非法就是 null（不显示重置时间）。 */
      function toEpoch(value) {
        const number = Number(value);
        return Number.isFinite(number) && number > 0 ? number : null;
      }

      /**
       * 路由 payload → 归一化结构：
       *   { kind: 'ok', fiveHour, weekly, tool, level, fetchedAt, stale, cached, lastError, resets }
       * 每个窗口存在才非 null：{ usedPct, resetAt }。匹配规则照官方 quota/limit 响应（见上面三个 is*Limit）。
       * 先判 stale 再判 cached：stale 一定来自缓存，但它的意思是「上游已经失败，这是旧数据」。
       *
       * resets 恒为 null、不渲染——给日后的「重置卡」留位。ZCode 的重置卡（ContextTrigger 的 loading
       * 「正在重置」那一套）走的是 ZCode 自己的账号接口：要 ZCode 登录 JWT + 业务 JWT 两个凭据，
       * 仅凭 Coding Plan 的 API key 调不了，所以这里不做。日后拿到了同等凭据，在这里填上每个窗口的
       * 重置状态，QuotaPanel 里标了「重置卡放这里」的位置照「有才画」补上即可。
       */
      function parseQuota(payload) {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return { kind: 'noroute' };
        if (payload.ok !== true) {
          if (payload.configured === false) return { kind: 'unconfigured' };
          return { kind: 'failed', error: typeof payload.error === 'string' && payload.error !== '' ? payload.error : 'unknown error' };
        }
        const quota = payload.quota && typeof payload.quota === 'object' ? payload.quota : {};
        const limits = Array.isArray(quota.limits) ? quota.limits : EMPTY;
        const find = (predicate) => limits.find((limit) => predicate(limit));
        const windowOf = (limit) => (limit ? { usedPct: toPercent(limit.percentage), resetAt: toEpoch(limit.nextResetTime) } : null);
        return {
          kind: 'ok',
          fiveHour: windowOf(find(isFiveHourLimit)),
          weekly: windowOf(find(isWeeklyLimit)),
          tool: windowOf(find(isToolLimit)),
          level: typeof quota.level === 'string' && quota.level !== '' ? quota.level : null,
          fetchedAt: Number.isFinite(payload.fetchedAt) ? payload.fetchedAt : Date.now(),
          stale: payload.stale === true,
          cached: payload.cached === true,
          lastError: typeof payload.lastError === 'string' ? payload.lastError : null,
          resets: null,
        };
      }

      /**
       * 打一条路由。404 / 2xx 非 JSON / 未配置 → { miss }，由 fetchQuota 换下一条；
       * 网络错误 / 其它 HTTP 状态 / 上游失败 → { kind: 'failed' }，不再试第二条（同一条上游，再打一遍只是加压）。
       */
      async function fetchQuotaRoute(route, force) {
        let response;
        try {
          response = await fetch(route + (force ? '?force=1' : ''), { headers: { accept: 'application/json' } });
        } catch (error) {
          return { kind: 'failed', error: String((error && error.message) || error) };
        }
        if (response.status === 404) return { miss: 'noroute' };
        let payload;
        let json = true;
        try {
          payload = await response.json();
        } catch (error) {
          json = false;
        }
        if (!json || !response.ok) {
          return response.ok ? { miss: 'noroute' } : { kind: 'failed', error: 'HTTP ' + response.status };
        }
        const parsed = parseQuota(payload);
        return parsed.kind === 'ok' || parsed.kind === 'failed' ? parsed : { miss: parsed.kind };
      }

      async function fetchQuota(force) {
        let miss = 'noroute';
        for (const route of QUOTA_ROUTES) {
          const result = await fetchQuotaRoute(route, force);
          if (result.miss === undefined) return result;
          miss = result.miss;
        }
        return { kind: miss };
      }

      /**
       * 额度数据。enabled 为 false 时既不请求也不更新（非 Coding Plan 的 provider 零请求）。
       * 返回 { enabled, snap, error, absent, loading, refresh }：
       *   snap    最近一次成功 payload 的归一化结构（stale 的也算，stale 标记在里面）
       *   error   没有快照时的错误文本；有快照时失败只体现在 snap.stale / lastError（Host 回的是旧数据）
       *   absent  'noroute'（两条路由都不在）/ 'unconfigured'（凭据未配置）/ null —— 这两种不画圆环
       *   loading 有请求在途
       *   refresh (force) → 立即请求；force 带 ?force=1 绕过 Host 缓存。在途时并入同一个请求。
       */
      function useQuota(enabled) {
        const [view, setView] = useState(QUOTA_INITIAL);
        const inflight = useRef(null);
        const runRef = useRef(null);
        useEffect(() => {
          if (!enabled) {
            // 切到别的 provider：停下、清在途标记，已有快照留着（切回来时先显示旧值再刷新）。
            setView((current) => (current.loading ? { ...current, loading: false } : current));
            return undefined;
          }
          let alive = true;
          let timer = null;
          let lastActivity = Date.now();
          let failures = 0;
          const visible = () => document.visibilityState === 'visible';
          const clear = () => {
            if (timer !== null) {
              clearTimeout(timer);
              timer = null;
            }
          };
          const run = (force) => {
            if (inflight.current !== null) return inflight.current;
            setView((current) => ({ ...current, loading: true }));
            const task = fetchQuota(force)
              .then((result) => {
                if (!alive) return;
                if (result.kind === 'ok') {
                  failures = 0;
                  setView({ snap: result, error: null, absent: null, loading: false });
                } else if (result.kind === 'failed') {
                  failures += 1;
                  setView((current) => ({ snap: current.snap, error: result.error, absent: null, loading: false }));
                } else {
                  failures = 0;
                  setView({ snap: null, error: null, absent: result.kind, loading: false });
                }
              })
              .catch((error) => {
                if (!alive) return;
                failures += 1;
                setView((current) => ({ snap: current.snap, error: String((error && error.message) || error), absent: null, loading: false }));
              })
              .finally(() => {
                inflight.current = null;
              });
            inflight.current = task;
            return task;
          };
          const schedule = (delay) => {
            clear();
            timer = setTimeout(() => {
              void tick();
            }, delay);
          };
          // 一轮：可见才打；打完按「失败退避 > 活跃 60s > 闲置 5 分钟」排下一轮。
          // 进来先 clear：从活动 / 可见事件进来时可能还挂着上一轮的定时器，不清掉就会多出一条并行的轮询链。
          const tick = async () => {
            clear();
            if (!visible()) return;
            await run(false);
            if (!alive) return;
            const idle = Date.now() - lastActivity >= QUOTA_IDLE_MS;
            schedule(failures > 0 ? QUOTA_BACKOFF_MS[Math.min(failures, QUOTA_BACKOFF_MS.length) - 1] : idle ? QUOTA_IDLE_POLL_MS : QUOTA_ACTIVE_MS);
          };
          runRef.current = run;
          // 闲置后第一次敲键盘 / 点鼠标 / 滚轮：立刻补一轮；页面重新可见也立刻补一轮，隐藏即停。
          const markActivity = () => {
            const wasIdle = Date.now() - lastActivity >= QUOTA_IDLE_MS;
            lastActivity = Date.now();
            if (wasIdle && visible()) void tick();
          };
          const onVisibility = () => {
            if (visible()) void tick();
            else clear();
          };
          document.addEventListener('keydown', markActivity, { passive: true });
          document.addEventListener('pointerdown', markActivity, { passive: true });
          document.addEventListener('wheel', markActivity, { passive: true });
          document.addEventListener('visibilitychange', onVisibility);
          if (visible()) void tick();
          return () => {
            alive = false;
            clear();
            runRef.current = null;
            document.removeEventListener('keydown', markActivity);
            document.removeEventListener('pointerdown', markActivity);
            document.removeEventListener('wheel', markActivity);
            document.removeEventListener('visibilitychange', onVisibility);
          };
        }, [enabled]);
        const refresh = useCallback((force) => (runRef.current ? runRef.current(force === true) : Promise.resolve()), []);
        return useMemo(() => ({ ...view, enabled, refresh }), [view, enabled, refresh]);
      }

      /** 圆环本体：轨道（opacity .25）+ 弧（opacity .7、圆头、dashoffset = 周长 × 未用比例）；已用为 0 时不画弧（圆头会留一个点）。 */
      function quotaRingSvg(used) {
        const { center, radius, stroke } = QUOTA_RING;
        return h(
          'svg',
          { className: 'dsc-quota-ring', viewBox: '0 0 24 24', width: QUOTA_RING.size, height: QUOTA_RING.size, 'aria-hidden': true, focusable: false, 'data-used': used === null ? undefined : used },
          h('circle', { key: 'track', cx: center, cy: center, r: radius, fill: 'none', stroke: 'currentColor', strokeWidth: stroke, opacity: 0.25 }),
          used > 0
            ? h('circle', {
                key: 'arc',
                className: 'dsc-quota-arc',
                cx: center,
                cy: center,
                r: radius,
                fill: 'none',
                stroke: 'currentColor',
                strokeWidth: stroke,
                opacity: 0.7,
                strokeLinecap: 'round',
                strokeDasharray: QUOTA_RING_LENGTH + ' ' + QUOTA_RING_LENGTH,
                strokeDashoffset: QUOTA_RING_LENGTH * (1 - used / 100),
                transform: 'rotate(-90 ' + center + ' ' + center + ')',
              })
            : null,
        );
      }

      /** 面板里的一行：标签 | 大号已用百分比，细进度条，重置时间（5 小时给 HH:mm，周 / 工具给「M月D日」）。 */
      function quotaRow({ id, label, usage, when, t }) {
        const tone = usage.usedPct === null ? undefined : quotaTone(usage.usedPct);
        return h(
          'div',
          { key: id, className: 'dsc-quota-row', 'data-window': id },
          h(
            'div',
            { className: 'dsc-quota-rowhead' },
            h('span', { className: 'dsc-quota-label' }, label),
            h('span', { className: 'dsc-quota-value', 'data-tone': tone }, usage.usedPct === null ? '--' : usage.usedPct + '%'),
          ),
          h('div', { className: 'dsc-quota-bar' }, h('div', { className: 'dsc-quota-fill', 'data-tone': tone, style: { width: (usage.usedPct ?? 0) + '%' } })),
          usage.resetAt === null ? null : h('div', { className: 'dsc-quota-reset' }, t('quota.resetsAt', { time: when(usage.resetAt) })),
        );
      }

      /** 额度面板：标题行（标题 · 套餐档位 · 刷新）/ 状态行 / 每个存在的窗口一行 / 底部「打开官方用量页」。 */
      function QuotaPanel({ quota, t, lang, onRefresh, onClose, onEnter, onLeave }) {
        const locale = localeOf(lang);
        // hourCycle h23：中午 12 点是 12:00 而不是 00:00，也不带 AM/PM。
        const clock = (ms) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        // 周期类窗口只给日期：中文「12月6日」，英文用短月份「Dec 6」（面板窄，不放全称）。
        const day = (ms) => new Date(ms).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        const snap = quota.snap;
        const busy = quota.loading;
        const level = snap && typeof snap.level === 'string' ? snap.level : null;
        const rows = snap
          ? [
              { id: 'fiveHour', label: t('quota.window.fiveHour'), usage: snap.fiveHour, when: clock },
              { id: 'weekly', label: t('quota.window.weekly'), usage: snap.weekly, when: day },
              { id: 'tool', label: t('quota.window.tool'), usage: snap.tool, when: day },
            ]
          : EMPTY;
        let status = null;
        if (snap) {
          status = h(
            'div',
            { key: 'status', className: 'dsc-quota-status', 'data-stale': snap.stale ? 'true' : undefined, title: snap.stale && snap.lastError ? snap.lastError : undefined },
            t(snap.stale ? 'quota.staleSince' : 'quota.updatedAt', { time: clock(snap.fetchedAt) }),
          );
        } else if (busy) {
          status = h('div', { key: 'status', className: 'dsc-quota-status' }, t('directory.loading'));
        } else if (quota.error) {
          status = h('div', { key: 'status', className: 'dsc-quota-error', role: 'alert' }, t('quota.failed', { message: quota.error }));
        }
        return h(
          'div',
          { className: 'dsc-quota-pop', onMouseEnter: onEnter, onMouseLeave: onLeave },
          h(
            'div',
            { className: 'dsc-quota-head' },
            h('span', { className: 'dsc-title' }, t('quota.title')),
            // 套餐档位原样，只是首字母大写（pro → Pro）。
            level ? h('span', { key: 'level', className: 'dsc-badge' }, level.charAt(0).toUpperCase() + level.slice(1)) : null,
            h(
              'button',
              {
                type: 'button',
                className: 'dsc-quota-refresh',
                title: t('quota.refresh'),
                'aria-label': t('quota.refresh'),
                'aria-disabled': busy ? 'true' : undefined,
                'data-busy': busy ? 'true' : undefined,
                onClick: onRefresh,
              },
              ICON.refresh(),
            ),
          ),
          status,
          // （重置卡放这里：snap.resets 有值时再画。它现在恒为 null，见 parseQuota。）
          rows.filter((row) => row.usage).map((row) => quotaRow({ ...row, t })),
          h(
            'div',
            { className: 'dsc-quota-foot' },
            h('a', { className: 'dsc-quota-link', href: QUOTA_USAGE_URL, target: '_blank', rel: 'noopener', onClick: onClose }, t('quota.openUsage'), EXTLINK_ICON),
          ),
        );
      }

      /**
       * 额度圆环（模型触发器左侧）：固定的 ghost 按钮，盒子的宽高不随数字 / 状态变（见 CSS 的 .dsc-quota）。
       * 鼠标一放上去面板就出来；从圆环或面板移开 100ms 后收起，点没点过面板里的内容都一样（用户定的手感）。
       * 点圆环只切换开 / 关（给触屏用）；键盘 Tab 聚焦打开、切走关闭；点击打开的把焦点移进面板，悬停 / 聚焦打开的不动焦点。
       * 数字与弧长都是 5 小时窗口的已用百分比；状态：加载中（环变暗、无数字）、stale（照常显示，面板里标过期）、
       * 没有快照的错误（环变暗 + 感叹号，title 是错误信息）、两条路由都不在 / 未配置 / 没有任何窗口（不渲染）。
       */
      function QuotaRing({ quota, t, lang }) {
        const anchorRef = useRef(null);
        const [reason, setReason] = useState(null);
        const reasonRef = useRef(null);
        const hoverTimer = useRef(null);
        const tabbing = useRef(false);
        const open = reason !== null;
        const set = useCallback((next) => {
          reasonRef.current = next;
          setReason(next);
        }, []);
        const close = useCallback(() => {
          clearTimeout(hoverTimer.current);
          set(null);
        }, [set]);
        // 只认「Tab 键挪过来的焦点」：面板关闭时 Popover 会把焦点还给圆环（Escape、点外面之后），那一次聚焦不能再打开。
        useEffect(() => {
          const onKey = (event) => {
            if (event.key === 'Tab') tabbing.current = true;
          };
          const onPointer = () => {
            tabbing.current = false;
          };
          document.addEventListener('keydown', onKey);
          document.addEventListener('pointerdown', onPointer, true);
          return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onPointer, true);
          };
        }, []);

        const snap = quota.snap;
        const used = snap && snap.fiveHour ? snap.fiveHour.usedPct : null;
        const tone = used === null ? null : quotaTone(used);
        const nothingToShow = snap !== null && !snap.fiveHour && !snap.weekly && !snap.tool;
        const hidden = !quota.enabled || quota.absent !== null || nothingToShow || (!snap && !quota.error && !quota.loading);
        useEffect(() => {
          if (hidden && reasonRef.current !== null) close();
        }, [hidden, close]);
        // 打开面板立即请求一次（不带 force：Host 那边新鲜就直接回缓存）。
        useEffect(() => {
          if (open) void quota.refresh(false);
        }, [open, quota.refresh]);
        // 下面的 return 之前的 hook 顺序固定；隐藏时不画（也没有请求在跑）。
        if (hidden) return null;

        const state = !snap ? (quota.error ? 'error' : 'loading') : 'ok';
        const shown = !snap ? (quota.error ? '!' : '') : used === null ? '' : used + '%';
        const aria = used === null ? t('quota.ariaPlain') : t('quota.aria', { pct: used });
        const setIfOpen = (next) => {
          clearTimeout(hoverTimer.current);
          if (reasonRef.current === null) set(next);
        };
        // 悬停打开的：圆环和面板任一处移开 100ms 后收（进面板就取消）；在面板里点过也照收——用户明确
        // 要的是「移出去 0.1s 就消失，不论点不点击里面的内容」。点圆环本身不再钉住，只切换开 / 关。
        const armClose = () => {
          if (reasonRef.current !== 'hover') return;
          clearTimeout(hoverTimer.current);
          hoverTimer.current = setTimeout(close, QUOTA_HOVER_CLOSE_MS);
        };
        const cancelClose = () => clearTimeout(hoverTimer.current);
        return h(
          React.Fragment,
          null,
          h(
            'button',
            {
              key: 'ring',
              ref: anchorRef,
              type: 'button',
              className: 'dsc-quota',
              'aria-haspopup': 'dialog',
              'aria-expanded': open,
              'aria-label': aria,
              title: !snap && quota.error ? t('quota.failed', { message: quota.error }) : undefined,
              'data-tone': tone === null ? undefined : tone,
              'data-state': state,
              'data-dim': snap ? undefined : 'true',
              onMouseEnter: () => {
                cancelClose();
                // 鼠标回到圆环上：点开的那种也回到悬停态，移开照样 0.1s 收。
                if (reasonRef.current === null) set('hover');
                else if (reasonRef.current === 'click') set('hover');
              },
              onMouseLeave: armClose,
              onFocus: () => {
                const viaTab = tabbing.current;
                tabbing.current = false;
                if (viaTab) setIfOpen('focus');
              },
              onBlur: () => {
                if (reasonRef.current === 'focus') close();
              },
              onClick: () => {
                // 点圆环只切换：悬停态下点一下收起；已收起（比如移开后 100ms 内又点回来）再打开并钉住，
                // 这样键盘和触屏用户仍然有稳定的打开方式。指针一旦回到圆环或面板上，就恢复成悬停态。
                if (reasonRef.current !== null) close();
                else {
                  cancelClose();
                  set('click');
                }
              },
            },
            quotaRingSvg(used),
            h(
              'span',
              { key: 'num', className: 'dsc-quota-num', 'aria-hidden': true },
              h('span', { key: 'ghost', className: 'dsc-quota-num-ghost' }, '100%'),
              shown === '' ? null : h('span', { key: 'now' }, shown),
            ),
          ),
          h(
            Popover,
            // 圆环在贴右布局里跟着触发器走：只跟右沿的平移，数字位数变化不带着面板走。
            { key: 'pop', open, anchorRef, onClose: close, label: t('quota.title'), align: 'right', focusPanel: reason === 'click' },
            h(QuotaPanel, {
              quota,
              t,
              lang,
              onRefresh: () => {
                void quota.refresh(true);
              },
              onClose: close,
              onEnter: () => {
                cancelClose();
                // 指针从圆环挪进面板（中间隔着 8px）：按悬停态继续，移开照收。
                if (reasonRef.current === null || reasonRef.current === 'click') set('hover');
              },
              onLeave: armClose,
            }),
          ),
        );
      }

      // ------------------------------------------------------------------
      // 模型选择座位：替换 composer 自带的「选择模型」条目。
      // 数据与动作复用宿主 modelDirectories 服务（与 /model 弹窗共享同一份
      // 会话目录状态），UI 按 ZCode 双栏风格：左 provider 列、右模型列
      // （视觉徽标），底部推理等级分档。选中即调 directory.select。
      // ------------------------------------------------------------------

      const EMPTY_DIRECTORY = { current: null, groups: [], failures: [], status: 'idle', pending: null, error: null };

      /** 目录的 provider 排序：账号最前、官方次之，其余保持目录顺序（与宿主一致）。 */
      function orderProviders(groups) {
        const rank = (id) => (id === 'deepseek-account' ? 0 : id === 'deepseek-official' ? 1 : 2);
        return groups.slice().sort((left, right) => rank(left.id) - rank(right.id));
      }

      /** 徽标文案：宿主 resolveText 优先，退回原文 / zh / en。 */
      function badgeText(resolveText, text) {
        if (typeof resolveText === 'function') {
          try {
            const out = resolveText(text);
            if (typeof out === 'string' && out !== '') return out;
          } catch (error) {
            /* fall through */
          }
        }
        if (typeof text === 'string') return text;
        if (text && typeof text === 'object') return text.zh ?? text.en ?? Object.values(text)[0] ?? '';
        return '';
      }

      /**
       * 模型切换 Toast（ZCode model-switch-toast 规格：顶部居中，3s 自动消失）。
       * 回调放进 ref：调用处每次渲染都传新的内联箭头，写进依赖的话流式期间每次重渲染
       * 都会重置 3 秒计时，Toast 可能一直挂着不消失。
       */
      function SwitchToast({ text, onDone }) {
        const done = useRef(onDone);
        done.current = onDone;
        useEffect(() => {
          const timer = setTimeout(() => done.current(), 3000);
          return () => clearTimeout(timer);
        }, []);
        return ReactDOM.createPortal(
          h('div', { className: 'dsc-switchtoast', role: 'status' }, text),
          document.body,
        );
      }

      function ModelSeat({ locked, available, seatFailed, directory, load, select, resolveText, t, lang, renderSlot, useProjection, onTeamToggle }) {
        // 目录解析失败时显式抛错 → 条目弃用 → 内置选择器接管（渲染 null 会把座位顶没）。
        if (seatFailed) throw new Error('model directory unavailable - yielding seat to the built-in picker');
        const state = useSyncExternalStore(
          directory ? (listener) => directory.subscribe(listener) : () => () => {},
          directory ? () => directory.getSnapshot() : () => EMPTY_DIRECTORY,
        );
        const teamMode = typeof useProjection === 'function' ? useProjection('agentTeam') : undefined;
        const teamEnabled = teamMode && typeof teamMode === 'object' ? teamMode.enabled === true : undefined;
        const [teamPending, setTeamPending] = useState(false);
        const [open, setOpen] = useState(false);
        const [providerId, setProviderId] = useState(null);
        const [errorText, setErrorText] = useState(null);
        // 拖动滑杆时的乐观档位：onChange 只改本地视觉（滑块跟手），
        // pointerup/keyup 提交；1.5s 未被快照确认自动回弹，关面板复位。
        const [pendingEffort, setPendingEffort] = useState(null);
        const pendingTimer = useRef(null);
        // 模型切换 Toast（ZCode model-switch-toast）：会话完成模型切换后顶部居中提示。
        const [switchToast, setSwitchToast] = useState(null);
        const lastModelLabel = useRef(null);
        const anchorRef = useRef(null);
        // 面板内的错误常驻：出现后稳定占位（高度不再跳动），直到下一次成功提交或关面板才消失。
        const showError = (text) => {
          setErrorText(text);
        };
        const close = () => {
          setOpen(false);
        };

        const current = state.current;
        // 额度圆环：只在当前模型走 GLM Coding Plan 路由（provider id 含 coding，如 zai-coding-cn）时请求数据，
        // 其余 provider 零请求、不渲染。hook 必须排在下面「座位不可用就返回 null」之前。
        const codingPlan = current !== null && typeof current.provider === 'string' && current.provider.toLowerCase().includes('coding');
        const quota = useQuota(codingPlan);
        let currentModel;
        for (const group of state.groups) {
          const hit = current !== null ? group.models.find((model) => group.id === current.provider && model.id === current.model) : undefined;
          if (hit !== undefined) {
            currentModel = hit;
            break;
          }
        }
        const reasoning = currentModel ? currentModel.reasoning : undefined;
        const effectiveEffort = (current && current.reasoningEffort) || reasoning?.defaultEffort;
        const effortName = reasoning === undefined
          ? state.retainedEffort
          : effectiveEffort === undefined
            ? t('model.providerDefault')
            : reasoning.efforts.find((level) => level.id === effectiveEffort)?.name ?? effectiveEffort;
        const ordered = orderProviders(state.groups);
        const activeId = providerId ?? (current ? current.provider : null) ?? (ordered[0] ? ordered[0].id : null);
        const activeGroup = ordered.find((group) => group.id === activeId) ?? ordered[0] ?? null;
        const busy = state.pending !== null;
        const waiting = current === null && state.status === 'loading';
        const modelLabel = waiting ? t('model.loading') : currentModel ? currentModel.name : t('model.triggerEmpty');
        const triggerLabel = effortName ? modelLabel + ' · ' + effortName : modelLabel;
        const aria = effortName ? t('model.ariaEffort', { model: modelLabel, effort: effortName }) : t('model.aria', { model: modelLabel });
        const effortPills = reasoning === undefined ? [] : [
          ...(reasoning.defaultEffort === undefined ? [{ key: 'provider-default', effort: undefined, label: t('model.providerDefault') }] : []),
          ...reasoning.efforts.map((level) => ({ key: level.id, effort: level.id, label: level.name })),
        ];
        const totalModels = state.groups.reduce((sum, group) => sum + group.models.length, 0);
        const baseEffortIndex = Math.max(0, effortPills.findIndex((pill) => pill.effort === effectiveEffort));
        const effIndex = pendingEffort ?? baseEffortIndex;
        const effNameShown = effortPills[effIndex] ? effortPills[effIndex].label : effortName;
        // 快照追平拖动档位 → 立即清 pending；1.5s 兜底回弹防卡死；关面板复位。
        useEffect(() => {
          if (pendingEffort !== null && pendingEffort === baseEffortIndex) {
            clearTimeout(pendingTimer.current);
            setPendingEffort(null);
          }
        }, [pendingEffort, baseEffortIndex]);
        useEffect(() => {
          if (!open) {
            clearTimeout(pendingTimer.current);
            setPendingEffort(null);
            setErrorText(null);
          }
        }, [open]);
        // 会话完成模型切换 → 顶部居中 Toast「已从 X 切换至 Y」（首帧/空值不提示）。
        const currentModelLabel = currentModel ? String(currentModel.name) : null;
        useEffect(() => {
          const previous = lastModelLabel.current;
          lastModelLabel.current = currentModelLabel;
          if (previous !== null && currentModelLabel !== null && previous !== currentModelLabel) {
            setSwitchToast({ key: Date.now(), text: t('model.switched', { from: previous, to: currentModelLabel }) });
          }
        }, [currentModelLabel, t]);
        // 档位名紧跟模型名 → 换档位时触发器宽度会变，贴在左边的额度圆环会横跳。这里做一次 FLIP：
        // 每次提交后记下触发器的宽度；档位名变了，就从上一帧的宽度平滑过渡到当前宽度。
        // 模型名变化不在此列（那本来就是另一次切换）；系统「减少动效」时直接落位。
        const trigWidth = useRef(null);
        const prevEffortName = useRef(effortName);
        useLayoutEffect(() => {
          const el = anchorRef.current;
          if (!el) return;
          const to = el.getBoundingClientRect().width;
          const from = trigWidth.current;
          trigWidth.current = to;
          const changed = prevEffortName.current !== effortName;
          prevEffortName.current = effortName;
          if (!changed || from === null || Math.abs(from - to) < 1) return;
          if (typeof el.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          el.animate([{ width: from + 'px' }, { width: to + 'px' }], { duration: 180, easing: 'cubic-bezier(.22,.61,.36,1)' });
        });
        const dragTo = (index) => {
          clearTimeout(pendingTimer.current);
          setPendingEffort(index);
        };
        const commitEffort = (index) => {
          const pill = effortPills[index];
          if (!pill || !current) {
            setPendingEffort(null);
            return;
          }
          clearTimeout(pendingTimer.current);
          pendingTimer.current = setTimeout(() => setPendingEffort(null), 1500);
          chooseEffort(pill.effort);
        };

        if (!available || !directory) return null;

        const providerName = (group) => (group.id === 'deepseek-account' ? t('model.accountProvider') : group.name);
        const renderName = (group, model, placement, selected) => {
          const badge = model.badge ? h('span', { className: 'dsc-badge', 'data-tone': model.badge.tone }, badgeText(resolveText, model.badge.text)) : null;
          const fallback = h(
            'span',
            { className: 'dsc-mrow-name', title: model.name },
            placement === 'trigger' ? badge : null,
            h('span', null, model.name),
            placement === 'trigger' ? null : badge,
          );
          // 座位运行时只在条目声明了 children 时才提供 renderSlot；未声明时直接用兜底。
          if (typeof renderSlot !== 'function') return fallback;
          return renderSlot(
            'conversation.input.model.label',
            { provider: { id: group.id, name: providerName(group) }, model, placement, selected },
            { fallback },
          );
        };

        const submit = (selection, options) => {
          void Promise.resolve(select(selection)).then((result) => {
            if (result && result.ok === false) {
              const code = result.error ? result.error.code : '';
              const message = result.error ? code + ': ' + result.error.message : 'unknown';
              showError(code === 'session/writer-held' ? t('model.sessionInUse') : t('model.error', { message }));
              if (options && typeof options.onFail === 'function') options.onFail();
            } else if (result && result.ok) {
              // 提交成功只清错误、更新面板内容；面板永远不自动关（用户自己点别处关）。
              setErrorText(null);
            }
          });
        };
        const chooseModel = (group, model) => {
          // 上一次提交还没回来：行是 aria-disabled（不变灰、不丢焦点），防重复提交靠这里的守卫。
          if (busy) return;
          // 点已选中的模型不再关面板（用户自己点别处关）。
          if (current && current.provider === group.id && current.model === model.id) return;
          // 换模型时保留当前思考强度：不带 reasoningEffort 会被重置成新模型的默认档；
          // 只在新模型支持同一档位 id 时才带上，避免未知档位导致提交失败。
          const target = group.models.find((m) => m.id === model.id);
          const supports = Boolean(target && target.reasoning && target.reasoning.efforts.some((l) => l.id === effectiveEffort));
          const keepEffort = effectiveEffort === undefined || !supports ? {} : { reasoningEffort: effectiveEffort };
          submit({ provider: group.id, model: model.id, ...keepEffort });
        };
        const chooseEffort = (effort) => {
          if (!current) return;
          // 同值防抖：拖动时 onChange/pointerup 会对同一档重复触发，不重复提交。
          if (effectiveEffort === effort) return;
          submit({ provider: current.provider, model: current.model, ...(effort === undefined ? {} : { reasoningEffort: effort }) });
        };
        const retry = () => {
          if (load) load();
        };

        return h(
          'div',
          { className: 'dsc-modelseat' },
          // 横排顺序：[额度圆环] [触发器]（两个浮层都 portal 到 body，不占位）。
          h(QuotaRing, { key: 'quota', quota, t, lang }),
          switchToast ? h(SwitchToast, { key: switchToast.key, text: switchToast.text, onDone: () => setSwitchToast(null) }) : null,
          h(
            'button',
            {
              ref: anchorRef,
              type: 'button',
              className: 'dsc-modeltrigger',
              'aria-haspopup': 'dialog',
              'aria-expanded': open,
              'aria-label': aria,
              'aria-busy': busy,
              title: triggerLabel,
              disabled: locked,
              onClick: () => {
                if (open) close();
                else {
                  setOpen(true);
                  retry();
                }
              },
            },
            h('span', { key: 'label', className: 'dsc-mrow-name' },
              currentModel && current ? renderName(activeGroup && activeGroup.id === current.provider ? activeGroup : { id: current.provider, name: current.provider, models: [] }, currentModel, 'trigger', true) : modelLabel),
            // 档位名紧跟模型名；换档位时的宽度过渡见上方的 FLIP。
            effortName ? h('span', { key: 'effort', className: 'dsc-modelseat-effort' }, effortName) : null,
            // 字形槽定宽：提交期间的 spinner 与 chevron 互换不改变触发器宽度。
            h('span', { key: 'glyph', className: 'dsc-trigger-glyph' }, busy ? todoGlyph('in_progress') : ICON.chevronDown()),
          ),
          h(
            Popover,
            // 触发器贴右（宿主把它钉在发送按钮左边）：浮层只跟它右沿的平移，文字变长只向左长、不带着浮层走。
            { open, anchorRef, onClose: close, label: aria, wide: true, align: 'right' },
            h(
              'div',
              { className: 'dsc-modelpop' },
              // 双列区：provider 列 + 模型列（必须包在 -cols 行里，底部区才能纵向堆叠占满）
              h(
                'div',
                { className: 'dsc-modelpop-cols' },
                h(
                  'div',
                  { className: 'dsc-modelpop-side', role: 'listbox', 'aria-label': t('model.providers') },
                  ordered.map((group) =>
                    h(
                      'button',
                      {
                        key: group.id,
                        type: 'button',
                        className: 'dsc-mrow',
                        role: 'option',
                        'aria-selected': activeGroup ? group.id === activeGroup.id : false,
                        'aria-disabled': busy ? 'true' : undefined,
                        onClick: () => {
                          if (busy) return;
                          setProviderId(group.id);
                        },
                        title: providerName(group) + ' · ' + t('model.count', { count: group.models.length }),
                      },
                      h('span', { className: 'dsc-mrow-copy' },
                        h('span', { className: 'dsc-mrow-name' }, providerName(group))),
                    ),
                  ),
                ),
                h(
                  'div',
                  { className: 'dsc-modelpop-main', role: 'radiogroup', 'aria-label': t('model.models') },
                  // 「正在刷新模型列表…」只在还没有任何模型可列时出现。切换模型 / 档位后宿主会后台重拉列表，
                  // 已有列表时这一行会把内容顶下去再弹回来（用户反馈的「震一下」就是这个）。
                  state.status === 'loading' && totalModels === 0 ? h('div', { className: 'dsc-modelpop-note' }, t('model.listLoading')) : null,
                  state.error !== null
                    ? h('div', { className: 'dsc-modelpop-error' },
                        h('span', null, t('model.error', { message: state.error })),
                        h('button', { type: 'button', className: 'dsc-effort-pill', onClick: retry }, t('model.retry')))
                    : null,
                  state.failures.map((failure) =>
                    h('div', { className: 'dsc-modelpop-note', key: failure.id },
                      (failure.id === 'deepseek-account' ? t('model.accountProvider') : failure.name) + ' · ' + failure.message),
                  ),
                  activeGroup === null || (state.status === 'ready' && totalModels === 0)
                    ? h('div', { className: 'dsc-modelpop-note' }, t('model.empty'))
                    : activeGroup.models.map((model) => {
                          const selected = current !== null && activeGroup.id === current.provider && model.id === current.model;
                          const pendingRow = state.pending !== null && state.pending.provider === activeGroup.id && state.pending.model === model.id;
                          return h(
                            'button',
                            {
                              key: model.id,
                              type: 'button',
                              className: 'dsc-mrow',
                              role: 'radio',
                              'aria-checked': selected,
                              'aria-disabled': busy ? 'true' : undefined,
                              title: model.name,
                              onClick: () => chooseModel(activeGroup, model),
                            },
                            h('span', { className: 'dsc-mrow-copy' }, renderName(activeGroup, model, 'option', selected)),
                            h('span', { className: 'dsc-mrow-check' },
                              pendingRow
                                ? h('span', { className: 'dsc-glyph dsc-glyph--spin' }, todoGlyph('in_progress'))
                                : selected
                                  ? ICON.done()
                                  : null),
                          );
                        }),
                ),
              ),
              // 宿主扩展选项（有的话）：紧跟双列区。
              typeof renderSlot === 'function'
                ? renderSlot('conversation.input.model.options', {
                    locked: locked || busy,
                    dismiss: close,
                    reportFailure: showError,
                  })
                : null,
              // 推理等级：标题行（左标签 | 右当前值）+ ZCode 滑杆；仅一档时只显示标题。
              reasoning === undefined && currentModel ? null : effortPills.length > 0
                ? h(
                    'div',
                    { className: 'dsc-modelpop-foot' },
                    h('div', { className: 'dsc-modelpop-efforthead' },
                      h('span', { className: 'dsc-modelpop-footlabel' }, t('model.effort')),
                      h('span', { className: 'dsc-modelpop-effortvalue' }, effNameShown ?? '')),
                    effortPills.length > 1
                      ? h(EffortSlider, {
                          levels: effortPills,
                          valueIndex: effIndex,
                          onPreview: dragTo,
                          onCommit: commitEffort,
                          disabled: !current,
                          ariaLabel: t('model.effort'),
                          valueName: effNameShown,
                          highspeed: isHighspeedModel(currentModel),
                        })
                      : null,
                  )
                : null,
              teamEnabled !== undefined
                ? h(
                    'div',
                    { className: 'dsc-teamrow' },
                    h('span', { className: 'dsc-teamrow-label' }, t('team.toggle')),
                    h('button', {
                      type: 'button',
                      className: 'dsc-switch',
                      role: 'switch',
                      'aria-checked': teamEnabled === true,
                      'aria-label': t('team.toggle'),
                      'aria-disabled': busy || teamPending ? 'true' : undefined,
                      'data-pending': teamPending ? 'true' : undefined,
                      onClick: () => {
                        if (busy || teamPending) return;
                        setTeamPending(true);
                        Promise.resolve(onTeamToggle(!(teamEnabled === true))).then((failure) => {
                          if (failure) showError(String(failure));
                        }).finally(() => setTeamPending(false));
                      },
                    }, h('span', { className: 'dsc-switch-knob' })),
                  )
                : null,
              errorText ? h('div', { className: 'dsc-modelpop-error', role: 'alert' }, errorText) : null,
            ),
          ),
        );
      }

      // ------------------------------------------------------------------
      // 思考强度滑杆与气泡（ZCode composer-thought-slider 移植）
      // ------------------------------------------------------------------

      /** GLM FlashX / Highspeed 走蓝→紫滑杆变体（按显示名判定，ZCode isGlmHighspeedModel）。 */
      function isHighspeedModel(model) {
        const name = model ? String(model.name || '') : '';
        return /glm/i.test(name) && /highspeed|flashx/i.test(name);
      }

      // ZCode 开源（zai-org/zcode，Apache-2.0）composer-thought-slider 的移植：
      // 渐变只在最高档浮现、气泡从右向左流动、档位圆点、白色圆形滑块。
      const EFFORT_BUBBLES = [
        { top: 4, size: 2, duration: 2.6, delay: -0.4 },
        { top: 14, size: 3, duration: 3.2, delay: -2.1 },
        { top: 8, size: 4, duration: 2.8, delay: -1.1 },
        { top: 18, size: 2, duration: 3.6, delay: -0.8 },
        { top: 3, size: 3, duration: 3, delay: -2.5 },
        { top: 12, size: 2, duration: 3.4, delay: -1.7 },
        { top: 6, size: 3, duration: 3.1, delay: -0.9 },
        { top: 17, size: 4, duration: 2.9, delay: -2.3 },
        { top: 10, size: 2, duration: 3.5, delay: -0.2 },
        { top: 2, size: 2, duration: 2.7, delay: -1.8 },
        { top: 15, size: 3, duration: 3.3, delay: -1.2 },
        { top: 7, size: 4, duration: 3.6, delay: -3.1 },
      ];
      // ZCode 高速档（FlashX / Highspeed）：32 粒气泡、0.8~1.2s 的快速流动——
      // 直观表达「输出很快」；尺寸循环复用常规种子。
      const HIGHSPEED_BUBBLES = Array.from({ length: 32 }, (_, index) => ({
        ...EFFORT_BUBBLES[index % EFFORT_BUBBLES.length],
        duration: (8 + (index % 5)) / 10,
        delay: -index * 0.137,
      }));

      /**
       * 思考强度滑杆——ZCode composer-thought-slider 移植（紧凑档：28px 交互区、14px 轨道、22px 滑块）。
       * 交互协议（乐观 UI + 回滚）：
       *   onChange → onPreview（本地 pending 档位，滑块立即跟手）；
       *   pointerup/keyup → onCommit（提交 RPC，面板保持打开）。
       * pending 必须存在：value 绑定的是快照已提交档位，流式期间任何无关 re-render
       * 都会把受控 input 打回旧值——没有 pending，滑块就会在手底下往回弹。
       * 提交后 1.5s 未被快照确认则自动回弹（失败/超时都不卡死）；快照追平立即归位。
       */
      function EffortSlider({ levels, valueIndex, onPreview, onCommit, disabled, ariaLabel, valueName, highspeed }) {
        const frac = levels.length > 1 ? valueIndex / (levels.length - 1) : 0;
        const atMax = valueIndex === levels.length - 1;
        const off = disabled ?? false;
        const filled = !off;
        const commit = (event) => {
          if (off) return;
          if (typeof onCommit === 'function') onCommit(Number(event.target.value));
        };
        const bubbles = highspeed ? HIGHSPEED_BUBBLES : EFFORT_BUBBLES;
        return h('div', { className: 'dsc-slider', 'data-disabled': off ? 'true' : undefined },
          h('div', { key: 'visual', className: 'dsc-slider-visual', 'aria-hidden': true },
            h('div', { className: 'dsc-slider-track' },
              h('div', {
                className: 'dsc-slider-fill',
                'data-max': filled && atMax ? 'true' : undefined,
                // 高速档模型在所有档位都是蓝底（ZCode data-highspeed），最高档再叠蓝→紫渐变层（data-max）。
                'data-highspeed': filled && highspeed ? 'true' : undefined,
                style: { width: 'calc(11px + (100% - 22px) * ' + frac + ')' },
              },
                filled && atMax
                  ? h('div', { className: 'dsc-slider-bubbles' },
                      bubbles.map((bubble, index) =>
                        h('span', {
                          key: index,
                          className: 'dsc-slider-bubble',
                          style: {
                            top: Math.round(7 + bubble.top * (14 / 24)) + 'px',
                            height: Math.min(3, bubble.size) + 'px',
                            animationDuration: bubble.duration + 's',
                            animationDelay: bubble.delay + 's',
                          },
                        }, h('span', { className: 'dsc-slider-dot', style: { width: Math.min(3, bubble.size) + 'px', height: Math.min(3, bubble.size) + 'px' } }))),
                    )
                  : null,
              ),
            ),
            h('div', { className: 'dsc-slider-stops' },
              levels.map((level, index) =>
                h('span', {
                  key: level.key,
                  className: 'dsc-slider-stop',
                  'data-filled': filled && index <= valueIndex ? 'true' : undefined,
                })),
            ),
            h('div', { className: 'dsc-slider-thumb', style: { left: 'calc((100% - 22px) * ' + frac + ')' } }),
          ),
          h('input', {
            className: 'dsc-slider-range',
            type: 'range',
            min: 0,
            max: Math.max(0, levels.length - 1),
            step: 1,
            value: valueIndex,
            'aria-label': ariaLabel,
            'aria-valuetext': valueName,
            disabled: off,
            onChange: (event) => {
              if (typeof onPreview === 'function') onPreview(Number(event.target.value));
            },
            onPointerUp: commit,
            onKeyUp: commit,
          }),
        );
      }


      // ------------------------------------------------------------------
      // 回合触发标记：keyed 接管 conversation.chat.node 的 turn-trigger。
      // 团队/子代理事件（收到任务消息、子智能体已完成/停止…）原本只有一枚
      // 通用图标；这里按 senderSessionId 画上发送者的头像脸（九色板取色，
      // 结算事件按 stopReason 定脸），名字取会话标题，可展开看原始消息。
      // ------------------------------------------------------------------

      /** 触发消息的呈现规则：事件种类 → 文案键 + 头像状态 + 发送者会话 id。 */
      function triggerDetails(node) {
        const source = node && typeof node.source === 'object' && node.source !== null ? node.source : {};
        const kind = typeof source.kind === 'string' ? source.kind : '';
        switch (kind) {
          case 'agent-message':
            return { key: 'trigger.agent', face: 'running', senderId: source.senderSessionId };
          case 'team-message':
            return { key: 'trigger.team', face: 'running', senderId: source.senderId };
          case 'subagent-settled': {
            const reason = typeof source.stopReason === 'string' ? source.stopReason : '';
            const map = {
              completed: 'trigger.subagent.completed',
              aborted: 'trigger.subagent.aborted',
              error: 'trigger.subagent.error',
              'max-tokens': 'trigger.subagent.maxTokens',
              refusal: 'trigger.subagent.refusal',
            };
            return {
              key: map[reason] ?? 'trigger.subagent',
              face: reason === 'completed' ? 'done' : 'ended',
              senderId: source.senderSessionId,
            };
          }
          case 'retry':
            return { key: 'trigger.continue' };
          case 'goal':
            return { key: 'trigger.goal' };
          case 'schedule':
            return { key: 'trigger.schedule' };
          case 'tool-jobs':
            return { key: 'trigger.job' };
          case 'cordis-host-runner':
            return { key: 'trigger.plugin' };
          case 'webhook':
            return { key: source.provider === 'github' ? 'trigger.github' : 'trigger.webhook' };
          default:
            return { key: 'trigger.request' };
        }
      }

      function TriggerNode({ node, t, useSessions, lang }) {
        const [open, setOpen] = useState(false);
        const details = triggerDetails(node);
        const showFace = details.senderId !== undefined && details.senderId !== null;
        let senderName = null;
        if (showFace && typeof useSessions === 'function') {
          const sender = useSessions((state) => (state.byId ? state.byId[details.senderId] : undefined));
          senderName = sender && typeof sender.title === 'string' && sender.title !== '' ? sender.title : String(details.senderId);
        }
        let timeText = '';
        try {
          const date = new Date(node.time);
          if (!Number.isNaN(date.getTime())) timeText = date.toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' });
        } catch (error) {
          timeText = '';
        }
        const body = Array.isArray(node?.content)
          ? node.content.map((block) => (block && block.type === 'text' && typeof block.text === 'string' ? block.text : null)).filter(Boolean).join('\n')
          : '';
        return h(
          'div',
          { className: 'dsc-trigger' },
          showFace ? h('span', { className: 'dsc-trigger-face' }, h(Face, { name: senderName ?? details.senderId, state: details.face ?? 'idle', size: 14 })) : null,
          h(
            'button',
            { type: 'button', className: 'dsc-trigger-head', 'aria-expanded': open, onClick: () => setOpen((current) => !current) },
            h('span', { className: 'dsc-trigger-title' }, t(details.key)),
            senderName !== null ? h('span', { className: 'dsc-trigger-sender' }, senderName) : null,
            timeText !== '' ? h('time', { className: 'dsc-trigger-time' }, timeText) : null,
            h('span', { className: 'dsc-trigger-chevron', 'data-open': open ? '' : undefined }, ICON.chevronDown()),
          ),
          open && body !== '' ? h('pre', { className: 'dsc-trigger-body' }, body) : null,
        );
      }

      /** 「某目录 · N ›」入口行。 */
      function DirectoryRow({ icon, label, count, onOpen, kind }) {
        return h(
          'button',
          { type: 'button', className: 'dsc-item dsc-item--clickable', 'data-dsc-directory': kind, onClick: onOpen },
          h('span', { className: 'dsc-glyph' }, icon),
          h('span', { className: 'dsc-main' }, h('span', { className: 'dsc-title' }, label)),
          h('span', { className: 'dsc-count' }, count),
          h('span', { className: 'dsc-trailing' }, ICON.chevronRight()),
        );
      }

      /** 目录树的一行：可展开的子目录带 chevron；点击正文用「直接父会话 + 子会话」地址打开它。 */
      function TreeRow({ row, onBranch, onOpen, model, t }) {
        const { agent, parentId, level, expandable, open, loading } = row;
        const canOpen = !agent.external && typeof onOpen === 'function';
        const sub = [modeLabel(agent, t), agent.external ? null : stateLabel(agent, t), loading ? t('directory.loading') : null].filter(Boolean).join(' · ');
        return h(
          'li',
          { className: cls('dsc-item', canOpen && 'dsc-item--clickable'), 'data-state': agent.state, style: { paddingLeft: 8 + level * 14 } },
          canOpen ? h('button', { key: 'hit', type: 'button', className: 'dsc-item-hit', 'aria-label': t('agent.openFor', { name: agent.label }), onClick: () => onOpen(agent, parentId) }) : null,
          expandable
            ? h('button', { key: 'chevron', type: 'button', className: 'dsc-chevron', 'aria-expanded': open, 'aria-label': agent.label + ' · ' + t('directory.subagent'), onClick: () => onBranch(agent.id) }, ICON.chevronRight())
            : h('span', { key: 'space', className: 'dsc-chevron-space' }),
          h('span', { key: 'face', className: 'dsc-glyph' }, h(Face, { name: agentColorKey(agent), state: agent.state, size: 16 })),
          h(
            'span',
            { key: 'main', className: 'dsc-main' },
            h(TitleLine, { key: 'title', label: agent.label, model }),
            sub ? h('span', { className: 'dsc-sub', title: sub }, sub) : null,
          ),
        );
      }

      function SubagentDirectory({ sessionId, projections, summaries, statuses, expanded, onBranch, onOpen, onRefresh, catalog, t }) {
        const direct = projections?.[sessionId]?.values?.subagentCatalog;
        const loaded = Array.isArray(direct);
        useEffect(() => {
          if (!loaded && typeof onRefresh === 'function') onRefresh(sessionId);
        }, [loaded, sessionId, onRefresh]);
        const rows = useMemo(() => {
          const out = [];
          const seen = new Set([sessionId]);
          const walk = (parentId, level) => {
            const catalog = projections?.[parentId]?.values?.subagentCatalog;
            if (!Array.isArray(catalog)) return;
            for (const entry of catalog) {
              if (!entry || typeof entry.id !== 'string' || seen.has(entry.id)) continue;
              seen.add(entry.id);
              const agent = classifyChild(entry, summaries, statuses);
              const nested = projections?.[agent.id]?.values?.subagentCatalog;
              const knownLeaf = agent.external || (Array.isArray(nested) && nested.length === 0);
              const isOpen = !knownLeaf && expanded.has(agent.id);
              out.push({ agent, parentId, level, expandable: !knownLeaf, open: isOpen, loading: isOpen && !Array.isArray(nested) });
              if (isOpen) walk(agent.id, level + 1);
            }
          };
          walk(sessionId, 0);
          return out;
        }, [projections, summaries, statuses, sessionId, expanded]);
        // 行上的模型标签来自各子会话的 modelSelection 投影，只有挂载或刷新之后才有：目录里每个非外部的子智能体
        // 各补一次投影（每次打开最多 20 个），之后挂上的会话由控制流推送更新。
        const refreshed = useRef(new Set());
        const rowIds = rows.map((row) => row.agent.id).join(',');
        useEffect(() => {
          let budget = 20 - refreshed.current.size;
          for (const row of rows) {
            if (budget <= 0) return;
            if (row.agent.external || refreshed.current.has(row.agent.id)) continue;
            refreshed.current.add(row.agent.id);
            refreshQuietly({ refreshProjections: onRefresh }, row.agent.id);
            budget -= 1;
          }
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [rowIds]);
        const tagOf = (agent) => modelTag(projections?.[agent.id]?.values?.modelSelection, catalog);
        return h(
          'div',
          { key: 'subagents' },
          h(
            'div',
            { className: 'dsc-head' },
            h('button', { type: 'button', className: 'dsc-back', 'aria-label': t('directory.back'), onClick: () => onBranch(null) }, ICON.chevronLeft()),
            h('span', { className: 'dsc-title' }, t('directory.subagent')),
            loaded ? h('span', { key: 'count', className: 'dsc-count', style: { marginLeft: 'auto' } }, direct.length) : null,
          ),
          !loaded
            ? h('div', { className: 'dsc-empty' }, t('directory.loading'))
            : rows.length === 0
              ? h('div', { className: 'dsc-empty', style: { paddingLeft: 32, textAlign: 'left' } }, t('directory.empty'))
              : h('ul', { className: 'dsc-list dsc-scroll' }, rows.map((row) => h(TreeRow, { key: row.agent.id, row, onBranch, onOpen, model: tagOf(row.agent), t }))),
        );
      }

      const WORKFLOW_DOT = { running: 'ongoing', completed: 'done', cancelled: 'idle', failed: 'error', interrupted: 'idle' };

      function WorkflowDirectory({ runs, onBack, t }) {
        return h(
          'div',
          { key: 'workflows' },
          h(
            'div',
            { className: 'dsc-head' },
            h('button', { type: 'button', className: 'dsc-back', 'aria-label': t('directory.back'), onClick: onBack }, ICON.chevronLeft()),
            h('span', { className: 'dsc-title' }, t('directory.workflow')),
            h('span', { className: 'dsc-count', style: { marginLeft: 'auto' } }, runs.length),
          ),
          h(
            'ul',
            { className: 'dsc-list' },
            runs.map((run, index) => {
              const members = Array.isArray(run.phases) ? run.phases.flatMap((phase) => (Array.isArray(phase?.members) ? phase.members : EMPTY)) : EMPTY;
              const settled = members.filter((member) => member?.status !== 'running').length;
              const status = WORKFLOW_DOT[run.status] ? run.status : 'running';
              return h(
                'li',
                { key: index + ':' + (run.name ?? ''), className: 'dsc-item', 'data-state': status },
                h('span', { className: 'dsc-glyph' }, h('span', { className: 'dsc-lamp dsc-lamp--' + WORKFLOW_DOT[status], 'aria-hidden': true })),
                h(
                  'span',
                  { className: 'dsc-main' },
                  h('span', { className: 'dsc-title', title: run.name }, run.name || t('directory.workflow')),
                  h('span', { className: 'dsc-sub' }, [t('workflow.' + status), members.length ? t('workflow.members', { settled, total: members.length }) : null].filter(Boolean).join(' · ')),
                ),
              );
            }),
          ),
        );
      }

      /** 命令行（命令目录与活动名册共用）：状态灯 + 名称 + 参数摘要。 */
      function CommandRow({ run, t }) {
        return h(
          'li',
          { className: 'dsc-item', 'data-state': run.running ? 'running' : 'done' },
          h('span', { className: 'dsc-glyph' }, h('span', { className: 'dsc-lamp dsc-lamp--' + (run.running ? 'ongoing' : 'done'), 'aria-hidden': true })),
          h(
            'span',
            { className: 'dsc-main' },
            h('span', { className: 'dsc-title', title: run.name }, run.name),
            run.detail !== '' ? h('span', { className: 'dsc-sub', title: run.detail }, run.detail) : null,
          ),
        );
      }

      /**
       * 命令目录：对话窗口里的全部根工具调用（运行命令），新的在前；列表区限高 7 行（.dsc-scroll），超出在列表内滚动。
       * 对话快照是分页窗口：滚出窗口的更早命令，要先把对话往上翻加载出来才会出现——这本身不多发请求。
       */
      function CommandDirectory({ runs, onBack, t }) {
        const shown = runs.slice().reverse();
        return h(
          'div',
          { key: 'commands' },
          h(
            'div',
            { className: 'dsc-head' },
            h('button', { type: 'button', className: 'dsc-back', 'aria-label': t('directory.back'), onClick: onBack }, ICON.chevronLeft()),
            h('span', { className: 'dsc-title' }, t('directory.commands')),
            h('span', { className: 'dsc-count', style: { marginLeft: 'auto' } }, runs.length),
          ),
          shown.length === 0
            ? h('div', { className: 'dsc-empty' }, t('directory.emptyCommands'))
            : h('ul', { className: 'dsc-list dsc-scroll' }, shown.map((run) => h(CommandRow, { key: run.id, run, t }))),
        );
      }

      /**
       * 智能体活动胶囊。`activity` 是 deriveActivity 的结果：
       * live = 运行中的名册（可停止）+ 本轮已结束的 + 运行中的命令；
       * summary = 本轮明细（用量小结 + 已结束的子智能体 / 后台任务 / 工作流）+ 更早的成功数；
       *            只剩历史目录时浮层里只有目录（ZCode「仅目录，无顶部空白分割线」）。
       * 两者共用同一套下钻目录（子智能体 / 工作流 / 命令）。
       */
      function ActivityCapsule({ sessionId, activity, children, liveJobs, commands, workflowRuns, toolRuns, projections, summaries, statuses, jobs, open, onToggle, onClose, actions, t }) {
        const anchorRef = useRef(null);
        const [view, setView] = useState('root');
        const [expanded, setExpanded] = useState(() => new Set());
        const { mode, endedAgents, endedJobs, endedRuns, archiveAgents, archiveRuns } = activity;
        const live = mode === 'live';
        const now = useTicker(open && live);
        useEffect(() => {
          if (!open) {
            setView('root');
            setExpanded(new Set());
          }
        }, [open]);

        // 本轮已结束的：最近结束的排前面（按创建时间新→旧）。
        const ended = endedAgents.slice().sort((left, right) => right.createdAt - left.createdAt);
        // 头像条：live 给在跑的子智能体（活跃几个亮几个），summary 给本轮跑完的。
        const running = live ? activity.avatars : EMPTY;
        const title = mode === 'summary' ? t('activity.summaryTitle') : t('activity.title');
        const canNavigate = typeof actions.openSession === 'function';
        // 打不开时的可见反馈（侧栏与回退两路都失败）：顶部一条 toast；key 每次换新，连点也重新计时。
        const [openToast, setOpenToast] = useState(null);
        // 行上的模型标签：当前会话的模型目录翻名 + 各子会话的 modelSelection 投影（只有挂载或刷新之后才有）。
        const catalog = typeof actions.useModelCatalog === 'function' ? actions.useModelCatalog(sessionId) : EMPTY;
        const tagOf = (agent) => modelTag(projections?.[agent.id]?.values?.modelSelection, catalog);
        // 打开浮层时给名册里的子智能体各补一次投影（每次打开最多 20 个）；关上后清零，下次打开再补。
        const refreshed = useRef(new Set());
        const rosterIds = [...running, ...ended].map((agent) => agent.id).join(',');
        useEffect(() => {
          if (!open) {
            refreshed.current = new Set();
            return;
          }
          let budget = 20 - refreshed.current.size;
          for (const id of rosterIds ? rosterIds.split(',') : []) {
            if (budget <= 0) return;
            if (refreshed.current.has(id)) continue;
            refreshed.current.add(id);
            refreshQuietly(actions, id);
            budget -= 1;
          }
        }, [open, rosterIds]);
        // 点行打开子会话后顺手关掉浮层：宿主复用同一 composer 实例切会话时，
        // 浮层若留着会瞬间变成新会话的名册，视觉上闪变一次。
        // 打开失败（{ ok:false }）时反过来：浮层留着让用户能重试，只给一条可见提示，不再只写控制台。
        const openChild = (agent, parentId) => {
          const result = actions.openSession({ parentSessionId: parentId ?? sessionId, childSessionId: agent.id, mode: agent.mode });
          if (result && result.ok === false) {
            setOpenToast({ key: Date.now(), text: t('agent.openFailed') });
            return;
          }
          onClose();
        };
        const stopChild = (childId) => actions.stopSubagent(sessionId, childId);
        const switchView = (next) => {
          setView(next);
          setExpanded(new Set());
        };
        const toggleBranch = (childId) => {
          if (childId === null) {
            switchView('root');
            return;
          }
          setExpanded((current) => {
            const next = new Set(current);
            if (next.has(childId)) next.delete(childId);
            else next.add(childId);
            return next;
          });
          actions.refreshProjections(childId);
        };

        let body = null;
        let directories = null;
        if (view === 'subagents') {
          body = h(SubagentDirectory, {
            sessionId,
            projections,
            summaries,
            statuses,
            expanded,
            onBranch: toggleBranch,
            onOpen: canNavigate ? openChild : undefined,
            onRefresh: actions.refreshProjections,
            catalog,
            t,
          });
        } else if (view === 'workflows') {
          body = h(WorkflowDirectory, { runs: workflowRuns, onBack: () => switchView('root'), t });
        } else if (view === 'commands') {
          body = h(CommandDirectory, { runs: toolRuns, onBack: () => switchView('root'), t });
        } else {
          const sections = [];
          const liveJobsView = liveJobs.length > 0 && jobs
            ? h('ul', { key: 'jobs', className: 'dsc-list' }, liveJobs.map((job) => h(JobRow, { key: String(job.id), job, sessionId, service: jobs, now, t })))
            : null;
          const commandsView = live && commands.length > 0
            ? h('ul', { key: 'commands', className: 'dsc-list' }, commands.map((run) => h(CommandRow, { key: run.id, run, t })))
            : null;
          // 总结态顶部的用量小结（「各自用了多少个」）：本轮明细一行；更早的成功另起一行
          // （计入胶囊数字、不列明细）。本轮没有任何已结束的明细时两行都不画，浮层里只有目录。
          if (!live && (endedAgents.length > 0 || endedJobs.length > 0 || endedRuns.length > 0)) {
            sections.push(h('div', { key: 'summary', className: 'dsc-summary' }, t('summary.counts', { agents: endedAgents.length, jobs: endedJobs.length, flows: endedRuns.length })));
            if (archiveAgents.length > 0 || archiveRuns.length > 0) {
              sections.push(h('div', { key: 'earlier', className: 'dsc-summary' }, t('summary.earlier', { agents: archiveAgents.length, flows: archiveRuns.length })));
            }
          }
          if (running.length > 0) {
            sections.push(h('ul', { key: 'running', className: 'dsc-list' }, running.map((agent) => h(AgentRow, { key: agent.id, agent, now, onStop: stopChild, onOpen: canNavigate ? openChild : undefined, model: tagOf(agent), t }))));
          }
          if (liveJobsView) sections.push(liveJobsView);
          if (commandsView) sections.push(commandsView);
          // 已结束：最新的在前；后台任务顺排展示。
          // 名额封顶 7 行：活着的全展示，剩下的名额给本轮已结束的，超出部分不渲染也不滚动。
          let budget = Math.max(0, 7 - running.length - liveJobs.length - commands.length);
          const endedShown = ended.slice(0, budget);
          budget -= endedShown.length;
          if (endedShown.length > 0) {
            sections.push(h('ul', { key: 'ended', className: 'dsc-list' }, endedShown.map((agent) => h(AgentRow, { key: agent.id, agent, now, onOpen: canNavigate ? openChild : undefined, model: tagOf(agent), t }))));
          }
          const settledJobsView = endedJobs.length > 0 && jobs && budget > 0
            ? h('ul', { key: 'settled', className: 'dsc-list' }, endedJobs.slice().reverse().slice(0, budget).map((job) => h(JobRow, { key: String(job.id), job, sessionId, service: jobs, now, t })))
            : null;
          if (settledJobsView) sections.push(settledJobsView);
          if (sections.length > 0) body = h('div', { key: 'root' }, sections);
          if ((children.length > 0 && canNavigate) || workflowRuns.length > 0 || toolRuns.length > 0) {
            directories = h(
              'div',
              { key: 'directories' },
              body ? h('div', { className: 'dsc-sep' }) : null,
              children.length > 0 && canNavigate
                ? h(DirectoryRow, { icon: h(Face, { mono: true, size: 16 }), label: t('directory.subagent'), count: children.length, onOpen: () => switchView('subagents'), kind: 'subagents' })
                : null,
              workflowRuns.length > 0
                ? h(DirectoryRow, { icon: ICON.workflow(), label: t('directory.workflow'), count: workflowRuns.length, onOpen: () => switchView('workflows'), kind: 'workflows' })
                : null,
              toolRuns.length > 0
                ? h(DirectoryRow, { icon: h('span', { className: 'dsc-cmd-glyph' }, '>_'), label: t('directory.commands'), count: toolRuns.length, onOpen: () => switchView('commands'), kind: 'commands' })
                : null,
            );
          }
        }

        const label = t(activity.label);
        const capsuleLabel = t('activity.aria', { label, count: activity.count });
        // 外层不包盒子：出场 / 退场的动画盒由 Presence 提供（见 StatusRow）。
        return h(
          React.Fragment,
          null,
          h(Capsule, {
            key: 'capsule',
            anchorRef,
            open,
            onToggle,
            label: capsuleLabel,
            title,
            icon: activity.avatars.length > 0 ? h(AvatarStack, { agents: activity.avatars }) : ICON.pulse(),
            text: label,
            count: activity.count,
            'data-mode': mode,
          }),
          h(Popover, { key: 'popover', open, anchorRef, onClose, label: title }, body, directories),
          openToast ? h(SwitchToast, { key: openToast.key, text: openToast.text, onDone: () => setOpenToast(null) }) : null,
        );
      }

      // ------------------------------------------------------------------
      // 对话流中的子智能体工具卡：以 priority −1 注册 tool.call.toolview 的
      // subagent / subagent_fork key（keyed 命中替换内置 DetailsRow 行）。
      // 头像 + 实时状态 + 计时，让「哪一步派了子代理」在时间线上一眼可见；
      // 本卡出错被弃用时，同 key 的内置 DetailsRow（priority 0）自动接管。
      // ------------------------------------------------------------------

      /**
       * 这张卡对应的子会话 id。现行 `subagent` 工具的回执 meta 是 { kind: 'activation', name }
       * ——没有会话 id（meta.subagentId 只在更早的回执格式里有），所以按名字到本会话的
       * 子智能体目录里找：名字在同一个父会话的子智能体里唯一，同名（续接复用）取最新创建的。
       */
      function resolveChildId(block, name, sessionId, projections) {
        const meta = block?.meta;
        if (meta && typeof meta === 'object') {
          if (typeof meta.subagentId === 'string') return meta.subagentId;
          if (typeof meta.childId === 'string') return meta.childId;
        }
        if (!name) return undefined;
        const entries = projections?.[sessionId]?.values?.subagentCatalog;
        if (!Array.isArray(entries)) return undefined;
        let hit;
        for (const entry of entries) {
          if (entry && entry.name === name && (!hit || entry.createdAt > hit.createdAt)) hit = entry;
        }
        return hit?.id;
      }

      function SubagentToolRow(props) {
        const { toolName, block, phase, sessionId, useSessions, useSessionStatus, t: tProp, lang } = props;
        const t = useMemo(() => makeT(tProp, lang), [tProp, lang]);
        // args 是流式视图（preparing 阶段可能不全），全部容错读取。
        let name = '';
        let description = '';
        let prompt = '';
        if (block && typeof block.args?.text === 'function') {
          try { name = (block.args.text('name') ?? '').trim(); } catch (error) { name = ''; }
          try { description = (block.args.text('description') ?? '').trim(); } catch (error) { description = ''; }
          try { prompt = (block.args.text('prompt') ?? '').trim(); } catch (error) { prompt = ''; }
        }
        const display = name || description.split(/\r?\n/, 1)[0] || (toolName === 'subagent_fork' ? 'fork' : 'subagent');
        // preparing / start：工具调用还没返回。`subagent` 工具是派发后立刻返回的非阻塞调用，
        // 回执到了不等于子智能体干完了——这张卡之后跟着子会话的真实运行状态走。
        const pending = phase !== 'result';
        const projections = typeof useSessions === 'function' ? useSessions(selectProjections) : undefined;
        const meta = block?.meta;
        const receiptName = meta && typeof meta === 'object' && typeof meta.name === 'string' ? meta.name : '';
        const childId = resolveChildId(block, name || receiptName, sessionId, projections);
        const childSummary = typeof useSessions === 'function'
          ? useSessions((state) => (childId ? state?.byId?.[childId] : undefined))
          : undefined;
        const childStatusRunning = typeof useSessionStatus === 'function'
          ? useSessionStatus((statuses) => (childId && statuses && typeof statuses.get === 'function' ? statuses.get(childId)?.running : undefined))
          : undefined;
        // 与宿主 ui-subagent 同一口径：状态存储优先，其次会话摘要。
        const childRunning = (childStatusRunning ?? childSummary?.running) === true;
        const running = pending || childRunning;
        // 秒表：挂载时刻本地记录，子智能体停下的那一帧冻结为最后读数。
        const [startedAt] = useState(() => Date.now());
        // 挂载时调用还没返回 = 这是刚派发的那张卡：播到场动画、跑本地秒表。
        // 刷新页面加载出来的历史卡是完成态，不该整屏齐动，也没有本地起跑点。
        const [live] = useState(() => pending);
        const [now, setNow] = useState(() => Date.now());
        useEffect(() => {
          if (!running) return undefined;
          const timer = setInterval(() => setNow(Date.now()), 1000);
          return () => clearInterval(timer);
        }, [running]);
        // 子会话投影的权威耗时优先，没有投影时才用本地秒表。
        const timing = childSummary?.projectionValues?.subagentTiming;
        const childElapsed = timing
          ? timing.settledMs + (timing.active ? Math.max(0, (running ? now : timing.active.through) - timing.active.since) : 0)
          : undefined;
        const faceState = running
          ? 'running'
          : childId
            ? (timing?.lastTurnCompleted === false ? 'ended' : childSummary ? 'done' : 'idle')
            : 'idle';
        const [open, setOpen] = useState(false);
        const stateText = running
          ? t('tool.running')
          : faceState === 'ended'
            ? t('agent.ended')
            : faceState === 'done'
              ? t('agent.done')
              : t('tool.started');
        const localElapsed = live || childRunning ? now - startedAt : null;
        const dur = childElapsed !== undefined && childElapsed > 0
          ? formatDuration(childElapsed, t)
          : localElapsed !== null && localElapsed > 0
            ? formatDuration(localElapsed, t)
            : null;
        return h(
          'div',
          { className: cls('dsc-toolcard', live && 'dsc-arrive'), 'data-state': faceState },
          h(
            'button',
            { type: 'button', className: 'dsc-toolcard-head', 'aria-expanded': open, onClick: () => setOpen((current) => !current) },
            h('span', { className: 'dsc-glyph' }, h(Face, { name: childId || display, state: faceState, size: 16 })),
            h(
              'span',
              { className: 'dsc-main' },
              h('span', { className: 'dsc-title' }, t('tool.title') + ' · ' + display),
              h('span', { className: 'dsc-sub' }, [childSummary?.title !== display ? childSummary?.title : null, stateText, dur].filter(Boolean).join(' · ')),
            ),
            running ? h('span', { className: 'dsc-toolcard-state dsc-glyph dsc-glyph--spin' }, todoGlyph('in_progress')) : null,
            h('span', { className: 'dsc-toolcard-chevron' }, ICON.chevronRight()),
          ),
          open
            ? h(
                'div',
                { className: 'dsc-toolcard-body' },
                description ? h('p', { className: 'dsc-toolcard-desc' }, description) : null,
                prompt ? h('pre', { className: 'dsc-toolcard-pre' }, prompt) : null,
              )
            : null,
        );
      }

      // ------------------------------------------------------------------
      // 状态行（slot 条目组件）
      // ------------------------------------------------------------------

      function StatusRow(props) {
        const { sessionId, useProjection, useSessions, useSessionStatus, useConversation, t: tProp, actions, lang } = props;
        // jobs 是个 holder（见 apply）：服务到位 / 撤离时只换里面的值并通知重渲染，dock 不重挂。
        const jobsWatch = props.jobsWatch;
        const jobsRevision = typeof jobsWatch === 'object' && jobsWatch ? useSyncExternalStore(jobsWatch.subscribe, jobsWatch.getSnapshot) : 0;
        const holder = props.jobs;
        const jobs = holder && typeof holder === 'object' && Object.prototype.hasOwnProperty.call(holder, 'current') ? holder.current : holder;
        void jobsRevision;
        const t = useMemo(() => makeT(tProp, lang), [tProp, lang]);
        const todoValue = useProjection('todos');
        const projections = useSessions(selectProjections);
        const summaries = useSessions(selectById);
        const statuses = useSessionStatus(selectSelf);
        const workflowRuns = useConversation(selectWorkflowRuns);
        const toolRuns = useConversation(selectToolRuns);
        const turns = useConversation(selectTurns);
        const jobRows = useJobRows(jobs, sessionId);
        // 名册里的空行（宿主不会给，仅防御）：不滤掉的话下面取字段会抛，整条 dock 退到兜底。
        const safeRows = useMemo(() => (Array.isArray(jobRows) ? jobRows.filter(Boolean) : EMPTY), [jobRows]);
        const children = useMemo(() => buildChildren(projections?.[sessionId], summaries, statuses), [projections, summaries, statuses, sessionId]);
        // 任务名册里混着三类不算「活动」的行：
        // ① 前台 shell 调用——宿主把每条命令都登记成一条「工具自己等着它跑完」的任务（label 就是命令），
        //    跑完即结。对话里对应的根工具调用就是它的出处（见 jobOrigin）。
        //    不剔除的话每跑一条命令胶囊就弹上来又沉下去（ZCode 只有后台 bash 才算活动）；
        // ② 工作流运行自己登记的 workflow 任务——已由 workflow-run 节点表示，再算一次就重复。
        // 在跑的和已结算的都剔：已结算的前台任务若留下，离开期间只跑过命令的回合会在切回时冒出一个总结。
        const { calls: jobCalls, backgroundCalls } = useMemo(() => {
          const calls = new Map();
          const backgroundCalls = new Map();
          for (const run of toolRuns) {
            if (!run.command) continue;
            if (run.background) {
              // run_in_background 调用立刻返回任务 id：结算时刻就是它「认领」任务的凭据。
              if (run.running || typeof run.time !== 'number') continue;
              const acks = backgroundCalls.get(run.command);
              if (acks) acks.push(run.time);
              else backgroundCalls.set(run.command, [run.time]);
            } else {
              // 前台调用：命令 → { open：还开着（time 为起跑时刻）/ 已结算（time 为结算时刻） }；同一命令取最近一次。
              calls.set(run.command, { open: run.running, time: run.time });
            }
          }
          return { calls, backgroundCalls };
        }, [toolRuns]);
        // 宽限到期要重新判定：被暂时忽略的任务到点后自己变成活动，不用等名册或对话快照更新。
        const [graceTick, setGraceTick] = useState(0);
        const live = useMemo(() => {
          const now = Date.now();
          const kept = [];
          let expiry = Infinity;
          for (const job of safeRows) {
            if (!isLiveJob(job) || job.kind === 'workflow') continue;
            if (isForegroundJob(job, jobCalls, backgroundCalls, now)) {
              if (jobOrigin(job, jobCalls, backgroundCalls) === 'settled-call') {
                expiry = Math.min(expiry, jobCalls.get(normalizeText(job.label)).time + FOREGROUND_GRACE_MS);
              }
              continue;
            }
            kept.push(job);
          }
          return { jobs: kept, expiry };
        }, [safeRows, jobCalls, backgroundCalls, graceTick]);
        const liveJobs = live.jobs;
        useEffect(() => {
          if (!Number.isFinite(live.expiry)) return undefined;
          const timer = setTimeout(() => setGraceTick((tick) => tick + 1), Math.max(0, live.expiry - Date.now()) + 50);
          return () => clearTimeout(timer);
        }, [live.expiry]);
        const settledJobs = useMemo(
          () => safeRows.filter((job) => !isLiveJob(job) && job.kind !== 'workflow' && !isSettledForegroundJob(job, jobCalls, backgroundCalls)),
          [safeRows, jobCalls, backgroundCalls],
        );
        const todos = Array.isArray(todoValue) ? todoValue : EMPTY;
        const [openId, setOpenId] = useState(null);
        const toggle = useCallback((id) => setOpenId((current) => (current === id ? null : id)), []);
        const close = useCallback(() => setOpenId(null), []);
        const showTodo = todos.length > 0 || openId === 'todo';
        // 运行中的命令不点亮胶囊（见 deriveActivity），胶囊在时只在 live 浮层里列出。
        const runningCommands = useMemo(() => toolRuns.filter((run) => run.running), [toolRuns]);
        // 三态见 deriveActivity：有活在跑 → live；全部停下 → summary（本轮明细 + 更早的成功数，常驻）；
        // 什么都没有 → 不画。全部从持久数据推导（目录投影 + 回合时间线 + 任务名册），不靠页面内存。
        const scope = useMemo(
          () => scopeActivity({ turns, toolRuns, workflowRuns, children, settledJobs, sessionId, projections }),
          [turns, toolRuns, workflowRuns, children, settledJobs, sessionId, projections],
        );
        const activity = deriveActivity({ agents: children, liveJobs, scope, canNavigate: typeof actions.openSession === 'function' });
        const target = activity.mode === 'none' ? null : activity.mode;
        // 胶囊退场就没有锚点了：浮层随之收起（待办浮层不受影响，仍由用户自行收起）。
        useEffect(() => {
          if (openId === 'activity' && target === null) setOpenId(null);
        }, [openId, target]);
        // 行本身常驻（哪怕此刻是空的）：活动胶囊的退场动画要在这几帧里画完才卸载，
        // 提前 return null 会把动画连根拔掉。空行由 CSS（.dsc-row:empty）收成零高度。
        return h(
          'div',
          { className: 'dsc-row', 'data-dsc-row': '' },
          showTodo ? h(TodoCapsule, { key: 'todo', todos, open: openId === 'todo', onToggle: () => toggle('todo'), onClose: close, t }) : null,
          // 出场从输入框下方弹上来，退场沉回输入框之下；live ↔ summary 切换时旧胶囊退完新胶囊才进场。
          h(Presence, {
            key: 'activity',
            target,
            exitMs: DOCK_EXIT_MS,
            component: ActivityCapsule,
            build: () => ({
              sessionId,
              activity,
              children,
              liveJobs,
              commands: runningCommands,
              workflowRuns,
              toolRuns,
              projections,
              summaries,
              statuses,
              jobs,
              open: openId === 'activity',
              onToggle: () => toggle('activity'),
              onClose: close,
              actions,
              t,
            }),
          }),
        );
      }

      /** slot 条目：标准 props 不齐（极旧的 DSH）时退回最简待办胶囊。 */
      function StatusDock(props) {
        const { useProjection, useSessions, useSessionStatus, useConversation } = props;
        if (
          typeof useProjection !== 'function' ||
          typeof useSessions !== 'function' ||
          typeof useSessionStatus !== 'function' ||
          typeof useConversation !== 'function'
        ) {
          return h(FallbackDock, { ...props, reason: 'missing standard props: ' + missingHooks(props).join(',') });
        }
        return h(StatusRow, props);
      }

      function missingHooks(props) {
        return ['useProjection', 'useSessions', 'useSessionStatus', 'useConversation'].filter((name) => typeof props[name] !== 'function');
      }

      function errorText(error) {
        const text = error && error.stack ? String(error.stack) : String(error);
        return text.split('\n').slice(0, 6).join(' | ').slice(0, 480);
      }

      /**
       * 兜底：完整状态行出错时只依赖 `todos` 投影的最简待办胶囊。
       * 遮蔽发生在注册层，所以这个条目不能什么都不画——否则用户会连待办都看不到。
       * 出错原因写进 aria-label，便于从无障碍树/读屏里直接读到。
       */
      function FallbackDock(props) {
        const t = makeT(props.t, props.lang);
        const todos = (typeof props.useProjection === 'function' ? props.useProjection('todos') : null) ?? EMPTY;
        const summary = todoSummary(Array.isArray(todos) ? todos : EMPTY);
        const message = props.error ? errorText(props.error) : String(props.reason ?? 'fallback');
        return h(
          'div',
          { className: 'dsc-row', 'data-dsc-fallback': '' },
          h(
            'button',
            { type: 'button', className: 'dsc-capsule', 'aria-label': t('fallback.label'), title: 'dsc-status: ' + message },
            h('span', { className: 'dsc-capsule-icon' }, ICON.checks()),
            h('span', { className: 'dsc-capsule-label' }, t('todo.' + summary.status)),
            h('span', { className: 'dsc-capsule-count' }, summary.completed + '/' + summary.total),
          ),
        );
      }

      /** 条目级错误边界：渲染错误不弃用条目，改画兜底胶囊；8 秒后自动重试真实 UI，
       * 再崩再试、不设闩——瞬时性的数据抖动（如流式期间的短暂畸形投影）能自愈。 */
      class StatusBoundary extends React.Component {
        constructor(props) {
          super(props);
          this.state = { error: null };
          this.resetTimer = undefined;
        }
        static getDerivedStateFromError(error) {
          return { error };
        }
        componentDidCatch(error) {
          console.error('[' + PLUGIN_ID + '] status row crashed, retrying in ' + RECOVERY_MS + 'ms', error);
          clearTimeout(this.resetTimer);
          this.resetTimer = setTimeout(() => this.setState({ error: null }), RECOVERY_MS);
        }
        componentWillUnmount() {
          clearTimeout(this.resetTimer);
        }
        render() {
          if (!this.state.error) return this.props.children;
          return h(FallbackDock, { ...this.props.fallbackProps, error: this.state.error });
        }
      }

      // ------------------------------------------------------------------
      // 权限模式触发器配色（ZCode chat-input-toolbar/display.tsx）
      // 与模型座位同一机制：在 conversation.input.permission 的同一选举格里以更优优先级
      // 胜出，里面原样渲染被遮蔽的宿主条目，只是外面套一层 data-dsc-perm 供 CSS 上色。
      // 任何一步出错都直接抛出——槽错误边界会让本条目弃用，宿主条目原样复位，控件不会丢。
      // ------------------------------------------------------------------

      const PERMISSION_SLOT = 'conversation.input.permission';
      /** 宿主权限条目的 locale 命名空间：透传给宿主组件的 `t` 必须绑它，所以本条目也声明它。 */
      const PERMISSION_LOCALE = 'permission.access';
      /** DSH 预设值 → 色调档（色值与取色依据见 CSS 的 .dsc-perm 规则）。 */
      const PERMISSION_TONE = { 'danger-full-access': 'full', 'workspace-write': 'write', 'read-only': 'read', 'auto': 'auto' };

      /**
       * 同一槽里被本条目遮蔽的宿主条目：除自己之外优先级最高者。
       * 查不到就是真的没有（权限预设插件缺席）→ 返回 null，与宿主一致什么都不画；
       * 查询本身出错则直接抛出——本条目此刻赢着选举，吞掉异常会让宿主触发器凭空消失，
       * 抛出去才能让槽错误边界弃用本条目、宿主条目复位。
       */
      function shadowedPermissionEntry(ctx, self) {
        const entries = ctx.slots.entries(PERMISSION_SLOT);
        if (!Array.isArray(entries)) throw new Error('slots.entries returned a non-array for ' + PERMISSION_SLOT);
        let best = null;
        for (const entry of entries) {
          if (!entry || entry.component === self || typeof entry.component !== 'function') continue;
          if (!best || (entry.options?.priority ?? 0) < (best.options?.priority ?? 0)) best = entry;
        }
        return best;
      }

      /** 宿主条目 inject 结果按条目缓存：里面的 `select` 闭包不该每次渲染都换新。 */
      const permissionFaceCache = { entry: null, sessionId: null, rest: null, catalog: undefined };
      const permissionHookCache = typeof WeakMap === 'function' ? new WeakMap() : null;

      function permissionFace(entry, sessionId) {
        if (permissionFaceCache.entry !== entry || permissionFaceCache.sessionId !== sessionId) {
          // 与槽运行时同一调用约定：inject(sessionId) → { hooks, ...其余 }。
          // StoredEntry 的 inject 在顶层；极旧宿主只在 options 里带，两种形状都认。
          const inject = typeof entry.inject === 'function' ? entry.inject : entry.options?.inject;
          const face = typeof inject === 'function' ? inject(sessionId) ?? {} : {};
          const { hooks, ...rest } = face;
          permissionFaceCache.entry = entry;
          permissionFaceCache.sessionId = sessionId;
          permissionFaceCache.rest = rest;
          permissionFaceCache.catalog = hooks?.permissionCatalog;
        }
        return permissionFaceCache;
      }

      /**
       * 槽运行时会把 inject 结果里的 `hooks.xxx` 绑成 `useXxx` 可观察 hook；包一层时
       * 运行时只认本条目的 inject，宿主的 hook 得在这里自己绑（同一语义的 useSyncExternalStore）。
       */
      function observableHookOf(store) {
        let hook = permissionHookCache?.get(store);
        if (!hook) {
          const subscribe = (listener) => store.subscribe(listener);
          hook = (selector) =>
            React.useSyncExternalStore(subscribe, () => (typeof selector === 'function' ? selector(store.getSnapshot()) : store.getSnapshot()));
          permissionHookCache?.set(store, hook);
        }
        return hook;
      }

      function renderPermissionSeat(props, ctx, self) {
        // 查找会抛（见 shadowedPermissionEntry）：只有「宿主确实没有权限条目」才返回 null。
        const entry = shadowedPermissionEntry(ctx, self);
        if (!entry) return null;
        const selection = typeof props.useProjection === 'function' ? props.useProjection('permissions') : undefined;
        const mode = selection?.currentValue;
        const face = permissionFace(entry, props.sessionId);
        const extra = face.catalog ? { usePermissionCatalog: observableHookOf(face.catalog) } : {};
        return h(
          'div',
          { className: 'dsc-perm', 'data-dsc-perm': PERMISSION_TONE[mode] ?? 'default' },
          h(entry.component, { ...props, ...face.rest, ...extra }),
        );
      }

      // ------------------------------------------------------------------
      // 插件装配
      // ------------------------------------------------------------------

      return {
        // 只把缺了就跑不起来的服务列为必需；remote / sidebarRight / modelDirectories / jobs 都是可选项，
        // 缺席的宿主上对应功能不出现，其余部分照常（见 apply 里的 ctx.inject）。
        inject: ['slots', 'sessions', 'uiWorkspace', 'locale'],
        apply(ctx) {
          // 可选服务的落点：到位 / 撤离时由 ctx.inject 更新，使用处一律判空。
          const services = { remote: undefined, sidebarRight: undefined };
          ctx.inject(['remote'], (scope) => {
            services.remote = scope.remote;
            return () => {
              services.remote = undefined;
            };
          });
          ctx.inject(['sidebarRight'], (scope) => {
            services.sidebarRight = scope.sidebarRight;
            return () => {
              services.sidebarRight = undefined;
            };
          });
          let lang = 'zh';
          try {
            const active = ctx.locale?.getLocale?.()?.active;
            if (typeof active === 'string') lang = active.toLowerCase().startsWith('zh') ? 'zh' : 'en';
          } catch (error) {
            lang = 'zh';
          }
          // 界面语言可以在运行中切换：凡是要按语言格式化日期 / 时间的地方，渲染时现取一次，
          // 不要在加载时把语言钉死（额度面板的「12月6日 / Dec 6」就是这么来的）。
          const currentLang = () => {
            try {
              const active = ctx.locale?.getLocale?.()?.active;
              if (typeof active === 'string') return active.toLowerCase().startsWith('zh') ? 'zh' : 'en';
            } catch (error) {
              /* 取不到就沿用加载时的语言 */
            }
            return lang;
          };
          ctx.effect(() => ctx.locale.register(NS, DICTS), PLUGIN_ID + ': dictionaries');
          const t = ctx.locale.bind(NS);

          // 幂等注入：HMR 重建时若上一份样式的清理没跑到，旧标签会和新标签级联叠加，
          // 合并出错误的定位规则（历史 bug：面板被推离胶囊）。先扫掉再插入，保证唯一。
          for (const stale of document.head.querySelectorAll('style[data-plugin="' + PLUGIN_ID + '"]')) stale.remove();
          const style = document.createElement('style');
          style.textContent = CSS;
          style.setAttribute('data-plugin', PLUGIN_ID);
          document.head.appendChild(style);
          ctx.effect(() => () => style.remove(), PLUGIN_ID + ': styles');

          const actions = {
            // 名册 / 目录行上的模型标签：父会话的模型目录（可选服务 modelDirectories，现取）把型号 id 翻成显示名。
            // 这一层才拿得到真实的 ctx；做成身份稳定的 hook 经 actions 传进胶囊。
            useModelCatalog: makeModelCatalogHook(() => ctx.modelDirectories),
            /**
             * 打开一个子智能体子会话：送进**右侧边栏**（官方 openChildAside 同款：sidebarRight.openResource +
             * subagentchat 资源）。地址与官方 subagentChatAddress 逐字一致——必须是带主机名的
             * `dsh-resource://subagentchat/session/…`：宿主的第一道检查就是 startsWith('dsh-resource://')，
             * 少一道斜杠会同步抛错（曾经因此「点了没反应」）。
             * 模式判定与官方对齐：除 external（不是合法地址，宿主只认 one-shot / continuable / unknown）外都送侧栏。
             * 侧栏与回退各自独立 try：侧栏抛错（地址被拒、当前没有挂载的会话面）时 warn 并退回
             * uiWorkspace.openSession（主区切换）；回退也失败才返回 { ok:false }，由调用处给用户可见反馈。
             */
            openSession(address) {
              const sidebar = services.sidebarRight;
              if (address && typeof address === 'object' && address.mode !== 'external'
                && sidebar && typeof sidebar.openResource === 'function') {
                try {
                  const query = new URLSearchParams({ parent: address.parentSessionId, mode: address.mode });
                  const resource = 'dsh-resource://subagentchat/session/' + encodeURIComponent(address.childSessionId) + '?' + query;
                  sidebar.openResource(resource, { kind: 'subagentchat', preferNewPane: true });
                  return { ok: true, aside: true };
                } catch (error) {
                  console.warn('[' + PLUGIN_ID + '] right-sidebar open failed, falling back to the main column', error);
                }
              }
              try {
                ctx.uiWorkspace.openSession(address);
                return { ok: true, aside: false };
              } catch (error) {
                console.error('[' + PLUGIN_ID + '] openSession failed', error);
                return { ok: false, error };
              }
            },
            /**
             * 请求中断一个正在运行的子会话。
             * DSH 0.2.2-rc.5 起端点为 `subagents.interruptByUser(childId)`，
             * 成功返回 `{ accepted: true }`；更早的 Host 退回
             * `interruptByParent(childId, parentId, 'continuable')`（RemoteResult 形状）。
             */
            async stopSubagent(parentSessionId, childId) {
              const subagents = services.remote?.subagents;
              if (!subagents) return { ok: false };
              if (typeof subagents.interruptByUser === 'function') return subagents.interruptByUser(childId);
              if (typeof subagents.interruptByParent === 'function') return subagents.interruptByParent(childId, parentSessionId, 'continuable');
              return { ok: false };
            },
            refreshProjections(targetSessionId) {
              try {
                ctx.sessions.refreshProjections(targetSessionId);
              } catch (error) {
                /* 目标不可用时静默：目录行保持可展开，再点一次即可 */
              }
            },
            agentTeamsSetEnabled(targetSessionId, enabled) {
              const teams = services.remote?.agentTeams;
              if (!teams || typeof teams.setEnabled !== 'function') return { ok: false, error: { message: 'agentTeams service unavailable' } };
              return teams.setEnabled(targetSessionId, enabled);
            },
          };

          // jobs 是可选服务。dock 只注册一次：服务到位 / 撤离时只换 holder 里的值并发一次修订通知，
          // 让条目自己重渲染——不重挂（重挂会重放入场动画；卸载期重挂还会把条目留在垂死的 fiber 上）。
          const jobsHolder = { current: undefined };
          const jobsWatch = createRevisionSource();
          const entryProps = (props) => ({ ...props, jobs: jobsHolder, jobsWatch, actions, lang, t });
          ctx.slots.inject(SLOT, () =>
            ctx.slots.register({ name: SLOT, id: TODO_ID, priority: TODO_PRIORITY, order: 0, locale: NS }, (props) =>
              h(StatusBoundary, { fallbackProps: entryProps(props) }, h(StatusDock, entryProps(props))),
            ),
          );
          ctx.inject(['jobs'], (scope) => {
            jobsHolder.current = scope.jobs;
            jobsWatch.bump();
            return () => {
              jobsHolder.current = undefined;
              jobsWatch.bump();
            };
          });
          // 对话流中的子智能体工具卡（keyed 命中替换内置 DetailsRow；出错时它接管）。
          ctx.slots.inject('tool.call.toolview', () => {
            ctx.slots.register({ name: 'tool.call.toolview', key: 'subagent', priority: -1, locale: NS }, (props) => h(SubagentToolRow, { ...props, lang }));
            ctx.slots.register({ name: 'tool.call.toolview', key: 'subagent_fork', priority: -1, locale: NS }, (props) => h(SubagentToolRow, { ...props, lang }));
          });
          // 会话时间线里的回合触发标记（团队消息、子智能体结算…）：keyed 接管，
          // 事件带上发送者的头像脸（九色板取色）与身份（senderSessionId ↔ 会话标题）。
          ctx.slots.inject('conversation.chat.node', () => {
            ctx.slots.register({ name: 'conversation.chat.node', key: 'turn-trigger', priority: -1, locale: NS }, (props) => h(TriggerNode, { ...props, lang }));
          });
          // 权限模式触发器配色：同格更优优先级胜出，原样渲染被遮蔽的宿主条目，外面套一层上色属性。
          ctx.slots.inject(PERMISSION_SLOT, () => {
            const PermissionSeat = (props) => renderPermissionSeat(props, ctx, PermissionSeat);
            try {
              // 不写 id：与宿主条目落进同一个选举格（同模型座位）。
              return ctx.slots.register({ name: PERMISSION_SLOT, priority: -2, order: 0, locale: PERMISSION_LOCALE }, PermissionSeat);
            } catch (error) {
              console.error('[' + PLUGIN_ID + '] permission seat registration failed', error);
              return undefined;
            }
          });
          // 模型座位：modelDirectories 是可选服务。到位后接管 composer 自带的模型选择器
          // （同一份会话目录状态）；缺席的宿主上只是没有这一项，插件其余部分照常。
          ctx.inject(['modelDirectories'], (scope) => {
            const models = scope.modelDirectories;
            try {
              return ctx.slots.inject('conversation.input.model', () =>
                ctx.slots.register(
                  {
                    name: 'conversation.input.model',
                    // 不写 id：与宿主条目同样由系统生成 id → 落进同一个选举格，
                    // priority −2 压过宿主（若写不同 id，会各自成格、宿主先注册先赢）。
                    priority: -2,
                    order: 0,
                    locale: NS,
                    inject: (sessionId) => {
                      let directory;
                      let seatAvailable = false;
                      let seatFailed = false;
                      try {
                        directory = models.directoryFor(sessionId);
                        seatAvailable = ctx.sessions.subagentAddress(sessionId) === undefined;
                      } catch (injectError) {
                        directory = undefined;
                        seatAvailable = true;
                        seatFailed = true;
                      }
                      return {
                        available: seatAvailable,
                        seatFailed,
                        directory: seatAvailable && !seatFailed ? directory.store : undefined,
                        load: () => {
                          if (seatAvailable && directory) directory.load().catch(() => { /* 面板内呈现 */ });
                        },
                        resolveText: (text) => badgeText(ctx.locale && typeof ctx.locale.resolveText === 'function' ? ctx.locale.resolveText : undefined, text),
                        select: (selection) => (seatAvailable && directory ? directory.select(selection) : Promise.resolve(undefined)),
                      };
                    },
                  },
                  // 宿主的标准 props 里没有界面语言：按当前语言现取（语言可在运行中切换），
                  // 面板里的日期才会跟着界面语言走。
                  (props) => h(ModelSeat, { ...props, lang: currentLang() }),
                ),
              );
            } catch (error) {
              console.error('[' + PLUGIN_ID + '] model seat registration failed', error);
              return undefined;
            }
          });
        },
      };
    },
  });
})();

/**
 * Browser half of the Islands UI skin.
 *
 * Publishes the stylesheet, marks the host parts, and registers the skin's own
 * chrome. The stylesheet lives in src/*.css, the host bridge and the two DOM
 * controllers in src/host/, and build.mjs inlines all of them — the module
 * loader has no filesystem access, so the built client.js is self-contained.
 */
window.__ModuleLoader__.load({
  id: 'dsh-islands-ui',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;
    /**
     * The product icon set: `@deepseek-ai/dsh-client-ui-primitives` is a
     * platform seed module, so the skin may require it like React. Every glyph
     * this set already carries is drawn from it, which keeps Islands aligned
     * with the rest of the app and lets a theme's `icons` replacements reach
     * the skin too. Only artwork the set does not have stays local (the
     * Islands brand mark, the workspace house, the locate crosshair).
     */
    const {
      IconCheckOutlineRegular,
      IconChevronDownOutlineRegular,
      IconClockOutlineRegular,
      IconCordisPluginOutlineRegular,
      IconDataOutlineRegular,
      IconDownloadOutlineRegular,
      IconLayersOutlineMedium,
      IconPanelLeftOutlineRegular,
      IconPinFillRegular,
      IconPluginPinwheelOutlineRegular,
      IconPlusOutlineRegular,
      IconRefreshOutlineRegular,
      IconSettingsOutlineRegular,
      IconWarningTriangleOutlineRegular,
    } = require('@deepseek-ai/dsh-client-ui-primitives');
    /**
 * Host bridge for Islands UI.
 *
 * Two layers only:
 *   1. HOST holds the literals the host promises (slot anchors, phase marks,
 *      composer marks, row keys, roles). A hashed class name never appears here.
 *   2. PART_REGIONS maps the host's CSS-module local names to the skin's own
 *      part vocabulary. The walker writes those parts onto the element as
 *      `data-islands-part="sidebar-root sidebar-collapsed"`; stylesheets match
 *      one attribute whole with `~=`.
 *
 * The hash segment in `-l6A3q_root` or `_77Pn0W_navCell` is a build artifact.
 * `localClassName` keeps only the local segment, so a host rebuild changes
 * nothing; a host rename stops the mark from being written and the rule goes
 * quiet instead of matching a neighbour.
 *
 * This file is bundled into client.js by build.mjs, which strips the leading
 * `export ` tokens. The same file is imported by scripts/check-*.mjs.
 */

const PART_ATTR = 'data-islands-part';
const SKIN_ATTR = 'data-islands-ui';
/** Marks <html> on the browser surface (see `isBrowserSurface`). */
const SURFACE_ATTR = 'data-islands-web';

/** Host promises, never hashed class names. */
const HOST = Object.freeze({
  ROOT_SLOT: '[data-slot="root"]',
  SIDEBAR_SLOT: '[data-slot="sidebar"]',
  HEADER_SLOT: '[data-slot="conversation.header"]',
  PHASE: '[data-phase]',
  CONVERSATION_SCROLL: '[data-conversation-scroll]',
  CONVERSATION_CONTENT: '[data-conversation-content]',
  COMPOSER_CARD: '[data-composer-card]',
  COMPOSER_SEAT: '[data-composer-seat]',
  COMPOSER_OVERLAY: '[data-composer-overlay]',
  RIGHTBAR_COL: '[data-rightbar-col]',
  RIGHT_PANEL: '[data-sidebar-right-panel]',
  RIGHT_PANEL_OPEN: '[data-sidebar-right-open]',
  SETTINGS_OVERLAY: '[role="presentation"]:has(> [role="dialog"][data-shortcut-modal="settings"])',
  SETTINGS_DIALOG: '[role="dialog"][aria-modal="true"][data-shortcut-modal="settings"]',
  SETTINGS_TRIGGER: '[data-slot="sidebar"] button[aria-haspopup="dialog"]',
  ACCOUNT_TRIGGER: 'button[data-signed-out]',
  SESSION_ROW: '[data-row-key^="session:"]',
  WORKSPACE_ROW: '[data-row-key^="workspace:"]',
  TURN_TRIGGER: '[data-turn-trigger]',
  MENU: '[role="menu"]',
  MENU_MATERIAL: '[data-menu-material]',
  SHELL_BOTTOM: '[data-shell-bottom]',
  SHELL_OVERLAY: '[data-shell-overlay]',
  SHELL_LEADING: '[data-shell-leading]',
  SIDEBAR_MASK: '[data-sidebar-mask]',
  SIDEBAR_TOGGLE: '[data-sidebar-toggle]',
  WIDTH_HANDLE: '[data-width-handle]',
  PLATFORM: '[data-platform]',
  DARK: '[data-ds-dark-theme]',
  WINDOWS_TITLEBAR: '[data-windows-titlebar]',
});

/**
 * Attributes a stylesheet may read. Everything here is either the host's own
 * mark or the skin's; the CSS gate refuses anything else.
 */
const HOST_ATTRIBUTES = Object.freeze([
  'data-slot',
  'data-phase',
  'data-collapsed',
  'data-conversation-scroll',
  'data-conversation-content',
  'data-conversation-tabs',
  'data-conversation-header-corner',
  'data-conversation-region',
  'data-content-phase',
  'data-composer-card',
  'data-composer-seat',
  'data-composer-overlay',
  'data-composer-dock',
  'data-composer-input',
  'data-composer-composing',
  'data-composer-chip-selected',
  'data-input-scroll',
  'data-rightbar-col',
  'data-sidebar-right-panel',
  'data-sidebar-right-open',
  'data-sidebar-right-expand',
  'data-sidebar-right-toggle',
  'data-sidebar-collapsed',
  'data-sidebar-drawer',
  'data-sidebar-toggle',
  'data-sidebar-scrollport',
  'data-sidebar-mask',
  'data-rightbar-collapsed',
  'data-animating',
  'data-dragging',
  'data-side',
  'data-width-handle',
  'data-shell-bottom',
  'data-shell-overlay',
  'data-shell-leading',
  'data-signed-out',
  'data-row-key',
  'data-turn-trigger',
  'data-shortcut-modal',
  'data-menu-material',
  'data-platform',
  'data-windows-titlebar',
  'data-ds-dark-theme',
]);

/** Host-local name: one camelCase word, which is what the host's CSS modules emit. */
const LOCAL_NAME = /^[a-z][A-Za-z0-9]*$/;

/**
 * Extract the local segment from `<hash>_<local>` or `_<hash>_<local>`.
 * The hash may contain an underscore in the trailing form, so the second
 * segment is tried before the last one.
 */
function localClassName(token) {
  const parts = token.split('_');
  if (parts.length < 2) return null;
  const last = parts[parts.length - 1];
  if (parts[0] !== '') return LOCAL_NAME.test(last) ? last : null;
  return LOCAL_NAME.test(parts[1]) ? parts[1]
    : LOCAL_NAME.test(last) ? last : null;
}

/** Selector for one skin part. */
function partSelector(name) {
  return `[${PART_ATTR}~="${name}"]`;
}

/** The shell frame and its three columns. */
const FRAME_PARTS = {
  centerCol: 'center-column',
  sidebarCol: 'sidebar-column',
  mainPanel: 'main-panel',
};

/** The sidebar shell, its workspace browser, its rows and its foot seats. */
const SIDEBAR_PARTS = {
  topStrip: 'sidebar-top-strip',
  logoRow: 'logo-row',
  brand: 'brand-button',
  brandName: 'brand-name',
  brandMark: 'brand-mark',
  localBuildBrand: 'local-build-brand',
  newSessionRow: 'new-session-row',
  newSession: 'new-session',
  newSessionContent: 'new-session-content',
  panelList: 'panel-list',
  panelRow: 'panel-row',
  panelActive: 'panel-active',
  panelEntryActive: 'panel-entry-active',
  panelTitle: 'panel-title',
  regionArea: 'region-area',
  footArea: 'foot-area',
  settingsArea: 'settings-area',
  footerActions: 'footer-actions',
  toggle: 'sidebar-toggle',
  scrollRegion: 'sidebar-scroll-region',
  scrollArea: 'sidebar-scroll-area',
  scrollFade: 'sidebar-scroll-fade',
  sectionHeader: 'section-header',
  sectionLabel: 'section-label',
  list: 'list',
  fade: 'list-fade',
  searchExpanded: 'search-expanded',
  searchButton: 'search-button',
  treeBody: 'tree-body',
  // The workspace row's leading cell. The host draws its own folder there;
  // the skin appends a Lucide glyph and hides the native one while the row
  // carries data-islands-workspace-icon.
  folder: 'workspace-folder',
  triggerRow: 'settings-trigger-row',
  pinIndicator: 'pin-indicator',
};

/** The conversation header. */
const HEADER_PARTS = {
  header: 'conversation-header',
  headerBlank: 'conversation-header-blank',
  crumb: 'header-crumb',
  headerUtilities: 'header-utilities',
  headerCorner: 'header-corner',
};

/** The hero frame: its headline and workspace chip. */
const HERO_PARTS = {
  headline: 'hero-headline',
  workspace: 'hero-workspace',
};

/** The composer card's own parts. */
const COMPOSER_PARTS = {
  cardWorkspaceTrigger: 'composer-card-workspace-trigger',
  notice: 'composer-notice',
  // The send circle. Its stock fill is an info token the accent does not
  // remap, so the skin reaches it through a part instead of its class name.
  primary: 'composer-primary',
};

/** The conversation body wrapper, which embeds a second conversation. */
const CONTENT_PARTS = {
  embeddedBody: 'embedded-body',
};

/** The settings dialog and its navigation. */
const SETTINGS_PARTS = {
  overlay: 'settings-overlay',
  mask: 'settings-mask',
  balanceCard: 'account-balance-card',
};

/**
 * The dialog's own four seats. These local names (`header`, `options`,
 * `close`, `nav`) are generic enough to appear inside a settings page's
 * content, so they are only read from the dialog's direct children.
 */
const SETTINGS_SHELL_PARTS = {
  navTitle: 'settings-nav-title',
  nav: 'settings-nav',
  header: 'settings-header',
  options: 'settings-options',
};

/** The header's own close control, one level below the header seat. */
const SETTINGS_HEADER_PARTS = {
  close: 'settings-close',
};

/**
 * The navigation's inner parts. `active` is especially common, so this region
 * is anchored to the navigation itself and never sees page content.
 */
const SETTINGS_NAV_PARTS = {
  navList: 'settings-nav-list',
  navCell: 'settings-nav-cell',
  active: 'settings-nav-active',
  navIcon: 'settings-nav-icon',
};

/** The skin's own update entry, read from the host's foot and toggle seats. */
const FOOT_PARTS = {
  indicator: 'update-indicator',
};

/** The account trigger's label, kept out of the generic `label` name. */
const ACCOUNT_PARTS = {
  label: 'account-label',
};

/** The account wrapper inside the settings area: its root and anchor boxes. */
const ACCOUNT_SHELL_PARTS = {
  root: 'account-root',
  anchor: 'account-anchor',
};

/** The settings trigger's label. */
const SETTINGS_TRIGGER_PARTS = {
  triggerLabel: 'settings-trigger-label',
};

/** The sidebar toggle's update badge. */
const TOGGLE_PARTS = {
  badge: 'update-badge',
};

/**
 * Regions, in walk order. `within` is always a host promise or a part the
 * parent region wrote. `rootParts` reads the anchor's direct children; `skip`
 * keeps a region out of a subtree the host mounts inside its own box.
 */
const PART_REGIONS = Object.freeze([
  {
    id: 'frame',
    within: HOST.ROOT_SLOT,
    parts: FRAME_PARTS,
    rootParts: { frame: 'layout-frame' },
  },
  {
    id: 'sidebar',
    within: HOST.SIDEBAR_SLOT,
    parts: SIDEBAR_PARTS,
    rootParts: { root: 'sidebar-root', collapsed: 'sidebar-collapsed' },
  },
  {
    id: 'settings-trigger',
    within: HOST.SETTINGS_TRIGGER,
    parts: SETTINGS_TRIGGER_PARTS,
  },
  {
    id: 'sidebar-foot',
    within: partSelector('foot-area'),
    parts: FOOT_PARTS,
  },
  {
    id: 'account-shell',
    within: partSelector('settings-area'),
    parts: ACCOUNT_SHELL_PARTS,
  },
  {
    id: 'account-trigger',
    within: HOST.ACCOUNT_TRIGGER,
    parts: ACCOUNT_PARTS,
  },
  {
    id: 'sidebar-toggle',
    within: HOST.SIDEBAR_TOGGLE,
    parts: TOGGLE_PARTS,
  },
  {
    id: 'conversation-header',
    within: HOST.HEADER_SLOT,
    parts: HEADER_PARTS,
  },
  {
    id: 'conversation-content',
    within: HOST.CONVERSATION_CONTENT,
    parts: CONTENT_PARTS,
    skip: HOST.CONVERSATION_SCROLL,
  },
  {
    id: 'hero',
    within: '[data-slot="conversation.hero.frame"]',
    parts: HERO_PARTS,
  },
  {
    id: 'composer-card',
    within: HOST.COMPOSER_CARD,
    parts: COMPOSER_PARTS,
  },
  {
    // `panel` is a root part: only the dialog itself may take it. The plugin
    // settings pages also use a local `.panel` for their tab body, and
    // broadcasting the panel part into page content resized that body to the
    // skin's 860px dialog (issue #5, item 2).
    id: 'settings',
    within: HOST.SETTINGS_OVERLAY,
    parts: SETTINGS_PARTS,
    rootParts: { panel: 'settings-panel' },
  },
  {
    // The dialog's seats are direct children. Keeping them as rootParts stops
    // a page's own `.header`, `.options` or `.close` from inheriting them.
    id: 'settings-shell',
    within: partSelector('settings-panel'),
    parts: {},
    rootParts: SETTINGS_SHELL_PARTS,
  },
  {
    // `navCell`/`active`/`navIcon` stay inside the navigation subtree.
    id: 'settings-nav',
    within: partSelector('settings-nav'),
    parts: SETTINGS_NAV_PARTS,
  },
  {
    // The close button sits inside the header, so it gets its own seat.
    id: 'settings-header',
    within: partSelector('settings-header'),
    parts: {},
    rootParts: SETTINGS_HEADER_PARTS,
  },
]);

/** Every part name the table defines. */
function partNames() {
  const names = new Set();
  for (const region of PART_REGIONS) {
    for (const name of Object.values(region.parts)) names.add(name);
    for (const name of Object.values(region.rootParts ?? {})) names.add(name);
  }
  return [...names].sort();
}

/** Compile one region's lookup once. */
function compile(region) {
  return {
    id: region.id,
    within: region.within,
    parts: new Map(Object.entries(region.parts)),
    rootParts: region.rootParts === undefined ? null : new Map(Object.entries(region.rootParts)),
    skip: region.skip ?? null,
  };
}

/** Read the parts one element plays, or null when it plays none. */
function partsOf(element, regions, skipped) {
  if (element.classList.length === 0) return null;
  let parts = null;
  for (const region of regions) {
    if (skipped.has(region.id)) continue;
    const directChild = region.rootParts !== null && element.parentElement !== null
      && element.parentElement.matches(region.within);
    for (const token of element.classList) {
      const local = localClassName(token);
      if (local === null) continue;
      const part = region.parts.get(local) ?? (directChild ? region.rootParts.get(local) : undefined);
      if (part === undefined) continue;
      parts ??= new Set();
      parts.add(part);
    }
  }
  return parts === null ? null : [...parts].sort().join(' ');
}

/** Write one element's parts, or take the attribute off when it plays none. */
function writeParts(element, regions, skipped) {
  const value = partsOf(element, regions, skipped);
  if (value === null) {
    if (element.hasAttribute(PART_ATTR)) element.removeAttribute(PART_ATTR);
    return;
  }
  if (element.getAttribute(PART_ATTR) !== value) element.setAttribute(PART_ATTR, value);
}

/**
 * Install the marking pass: one walk, then an observer for later mounts and
 * class flips. Returns the teardown.
 */
function installParts() {
  if (typeof document === 'undefined' || document.body === null) return () => {};
  const lookups = PART_REGIONS.map(compile);
  const ANCHORS = lookups.map((lookup) => lookup.within).join(',');
  /** Regions in force for a marked element's subtree. */
  const active = new WeakMap();
  let observer = null;

  function inheritedOf(element) {
    for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
      const found = active.get(parent);
      if (found !== undefined) return found;
    }
    return { regions: [], skipped: new Set() };
  }

  function mark(element, inherited) {
    const regions = inherited.regions.slice();
    const skipped = new Set(inherited.skipped);
    const enterRegions = () => {
      if (!element.matches(ANCHORS)) return false;
      let entered = false;
      for (const lookup of lookups) {
        if (regions.includes(lookup)) continue;
        if (element.matches(lookup.within)) {
          regions.push(lookup);
          entered = true;
        }
      }
      for (const lookup of regions) {
        if (lookup.skip !== null && element.matches(lookup.skip)) skipped.add(lookup.id);
      }
      return entered;
    };
    enterRegions();
    writeParts(element, regions, skipped);
    // A region may stand on a part the parent region just wrote (the sidebar
    // foot, the settings panel). Reconsider once the mark exists.
    if (enterRegions()) writeParts(element, regions, skipped);
    active.set(element, { regions, skipped });
    for (const child of element.children) mark(child, { regions, skipped });
  }

  function remark(element) {
    const inherited = inheritedOf(element);
    mark(element, inherited);
  }

  function markAdded(node) {
    if (!(node instanceof Element)) return;
    const inherited = inheritedOf(node);
    mark(node, inherited);
  }

  function onMutations(records) {
    for (const record of records) {
      if (record.type === 'childList') {
        for (const node of record.addedNodes) markAdded(node);
        continue;
      }
      if (record.type === 'attributes' && record.target instanceof Element) {
        // A region anchor's class or contract attribute can change the regions
        // in force below it; a plain element's change only rewrites its parts.
        if (record.target.matches(ANCHORS)) markAdded(record.target);
        else remark(record.target);
      }
    }
  }

  function start() {
    active.delete(document.body);
    mark(document.body, { regions: [], skipped: new Set() });
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'class',
        'data-phase',
        'data-content-phase',
        'data-sidebar-collapsed',
        'data-sidebar-drawer',
        'data-rightbar-collapsed',
        'data-sidebar-right-open',
        'data-sidebar-toggle',
        'data-signed-out',
        'data-composer-card',
        'data-conversation-scroll',
        'data-turn-trigger',
      ],
    });
  }

  start();

  return () => {
    observer?.disconnect();
    observer = null;
    for (const element of document.querySelectorAll(`[${PART_ATTR}]`)) {
      element.removeAttribute(PART_ATTR);
    }
  };
}

/**
 * Whether the page is the browser surface rather than the desktop shell.
 *
 * The desktop shell serves this UI from its own `dsh-app:` protocol and gives
 * the page a `dshDesktop` bridge; a browser serving the same UI over http(s)
 * has neither. Both halves are read together: the top bar's left lead is a
 * window-chrome question, and a shell that changes either mark must not
 * silently inherit the browser one.
 */
function isBrowserSurface({ protocol, bridge }) {
  const served = protocol === 'http:' || protocol === 'https:';
  const bridged = bridge !== undefined && bridge !== null;
  return served && !bridged;
}

/**
 * Write the surface mark onto <html>, where the stylesheet reads it, and
 * report the answer. Idempotent, so it can run again after a shell reload.
 */
function markSurface(win = typeof window === 'undefined' ? null : window) {
  const root = win?.document?.documentElement ?? null;
  if (root === null) return false;
  const browser = isBrowserSurface({
    protocol: win.location?.protocol ?? '',
    bridge: win.dshDesktop,
  });
  if (browser) root.setAttribute(SURFACE_ATTR, '');
  else root.removeAttribute(SURFACE_ATTR);
  return browser;
}
    /**
 * The skin's workspace-icon palette: a curated Lucide set, drawn locally.
 *
 * Lucide is the icon library this skin offers for workspace icons. The set is
 * deliberately small and workspace-oriented: project types, security, health,
 * knowledge, transport, work, plants and coding. Names are stable Lucide names;
 * the SVG body is the official 24px outline path (stroke width 2,
 * currentColor), generated from the lucide-react package (v1.77.0).
 *
 * Every glyph is inlined at build time, so the picker and the sidebar need no
 * network. The selection is curated for this skin; it is not copied wholesale
 * from another plugin.
 *
 * @license Lucide ISC
 * Copyright (c) Lucide Icons and Contributors (https://lucide.dev)
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 *
 * Some glyphs are derived from the Feather project and are additionally
 * available under the MIT License, Copyright (c) 2013-present Cole Bemis.
 */

/** One Lucide glyph: a stable name and the body of its 24px outline SVG. */
const LUCIDE_ICONS = [
  {"name":"rocket","viewBox":"0 0 24 24","body":"<path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/><path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\"/><path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\"/><path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\"/>"},
  {"name":"folder","viewBox":"0 0 24 24","body":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>"},
  {"name":"folder-code","viewBox":"0 0 24 24","body":"<path d=\"M10 10.5 8 13l2 2.5\"/><path d=\"m14 10.5 2 2.5-2 2.5\"/><path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z\"/>"},
  {"name":"terminal","viewBox":"0 0 24 24","body":"<path d=\"M12 19h8\"/><path d=\"m4 17 6-6-6-6\"/>"},
  {"name":"database","viewBox":"0 0 24 24","body":"<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/><path d=\"M3 5V19A9 3 0 0 0 21 19V5\"/><path d=\"M3 12A9 3 0 0 0 21 12\"/>"},
  {"name":"server","viewBox":"0 0 24 24","body":"<rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\"/><rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\"/><line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\"/><line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\"/>"},
  {"name":"cloud","viewBox":"0 0 24 24","body":"<path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z\"/>"},
  {"name":"bug","viewBox":"0 0 24 24","body":"<path d=\"M12 20v-9\"/><path d=\"M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z\"/><path d=\"M14.12 3.88 16 2\"/><path d=\"M21 21a4 4 0 0 0-3.81-4\"/><path d=\"M21 5a4 4 0 0 1-3.55 3.97\"/><path d=\"M22 13h-4\"/><path d=\"M3 21a4 4 0 0 1 3.81-4\"/><path d=\"M3 5a4 4 0 0 0 3.55 3.97\"/><path d=\"M6 13H2\"/><path d=\"m8 2 1.88 1.88\"/><path d=\"M9 7.13V6a3 3 0 1 1 6 0v1.13\"/>"},
  {"name":"wrench","viewBox":"0 0 24 24","body":"<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z\"/>"},
  {"name":"palette","viewBox":"0 0 24 24","body":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>"},
  {"name":"book-open","viewBox":"0 0 24 24","body":"<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\"/>"},
  {"name":"graduation-cap","viewBox":"0 0 24 24","body":"<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>"},
  {"name":"flask-conical","viewBox":"0 0 24 24","body":"<path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\"/><path d=\"M6.453 15h11.094\"/><path d=\"M8.5 2h7\"/>"},
  {"name":"chart-line","viewBox":"0 0 24 24","body":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"m19 9-5 5-4-4-3 3\"/>"},
  {"name":"target","viewBox":"0 0 24 24","body":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>"},
  {"name":"flag","viewBox":"0 0 24 24","body":"<path d=\"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528\"/>"},
  {"name":"star","viewBox":"0 0 24 24","body":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>"},
  {"name":"heart","viewBox":"0 0 24 24","body":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/>"},
  {"name":"zap","viewBox":"0 0 24 24","body":"<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\"/>"},
  {"name":"shield","viewBox":"0 0 24 24","body":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/>"},
  {"name":"lock","viewBox":"0 0 24 24","body":"<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>"},
  {"name":"globe","viewBox":"0 0 24 24","body":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>"},
  {"name":"map","viewBox":"0 0 24 24","body":"<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>"},
  {"name":"compass","viewBox":"0 0 24 24","body":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\"/>"},
  {"name":"route","viewBox":"0 0 24 24","body":"<path d=\"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><circle cx=\"6\" cy=\"5\" r=\"3\"/>"},
  {"name":"layers","viewBox":"0 0 24 24","body":"<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>"},
  {"name":"box","viewBox":"0 0 24 24","body":"<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\"/><path d=\"m3.3 7 8.7 5 8.7-5\"/><path d=\"M12 22V12\"/>"},
  {"name":"package","viewBox":"0 0 24 24","body":"<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><polyline points=\"3.29 7 12 12 20.71 7\"/><path d=\"m7.5 4.27 9 5.15\"/>"},
  {"name":"cpu","viewBox":"0 0 24 24","body":"<path d=\"M12 20v2\"/><path d=\"M12 2v2\"/><path d=\"M17 20v2\"/><path d=\"M17 2v2\"/><path d=\"M2 12h2\"/><path d=\"M2 17h2\"/><path d=\"M2 7h2\"/><path d=\"M20 12h2\"/><path d=\"M20 17h2\"/><path d=\"M20 7h2\"/><path d=\"M7 20v2\"/><path d=\"M7 2v2\"/><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><rect x=\"8\" y=\"8\" width=\"8\" height=\"8\" rx=\"1\"/>"},
  {"name":"bot","viewBox":"0 0 24 24","body":"<path d=\"M12 8V4H8\"/><rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"/><path d=\"M2 14h2\"/><path d=\"M20 14h2\"/><path d=\"M15 13v2\"/><path d=\"M9 13v2\"/>"},
  {"name":"coffee","viewBox":"0 0 24 24","body":"<path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/>"},
  {"name":"camera","viewBox":"0 0 24 24","body":"<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>"},
  {"name":"film","viewBox":"0 0 24 24","body":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 3v18\"/><path d=\"M3 7.5h4\"/><path d=\"M3 12h18\"/><path d=\"M3 16.5h4\"/><path d=\"M17 3v18\"/><path d=\"M17 7.5h4\"/><path d=\"M17 16.5h4\"/>"},
  {"name":"gamepad-2","viewBox":"0 0 24 24","body":"<line x1=\"6\" x2=\"10\" y1=\"11\" y2=\"11\"/><line x1=\"8\" x2=\"8\" y1=\"9\" y2=\"13\"/><line x1=\"15\" x2=\"15.01\" y1=\"12\" y2=\"12\"/><line x1=\"18\" x2=\"18.01\" y1=\"10\" y2=\"10\"/><path d=\"M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z\"/>"},
  {"name":"plane","viewBox":"0 0 24 24","body":"<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/>"},
  {"name":"car","viewBox":"0 0 24 24","body":"<path d=\"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2\"/><circle cx=\"7\" cy=\"17\" r=\"2\"/><path d=\"M9 17h6\"/><circle cx=\"17\" cy=\"17\" r=\"2\"/>"},
  {"name":"telescope","viewBox":"0 0 24 24","body":"<path d=\"m10.065 12.493-6.18 1.318a.934.934 0 0 1-1.108-.702l-.537-2.15a1.07 1.07 0 0 1 .691-1.265l13.504-4.44\"/><path d=\"m13.56 11.747 4.332-.924\"/><path d=\"m16 21-3.105-6.21\"/><path d=\"M16.485 5.94a2 2 0 0 1 1.455-2.425l1.09-.272a1 1 0 0 1 1.212.727l1.515 6.06a1 1 0 0 1-.727 1.213l-1.09.272a2 2 0 0 1-2.425-1.455z\"/><path d=\"m6.158 8.633 1.114 4.456\"/><path d=\"m8 21 3.105-6.21\"/><circle cx=\"12\" cy=\"13\" r=\"2\"/>"},
  {"name":"atom","viewBox":"0 0 24 24","body":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><path d=\"M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z\"/><path d=\"M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z\"/>"},
  {"name":"scroll","viewBox":"0 0 24 24","body":"<path d=\"M19 17V5a2 2 0 0 0-2-2H4\"/><path d=\"M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\"/>"},
  {"name":"shopping-cart","viewBox":"0 0 24 24","body":"<path d=\"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18\"/><path d=\"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25\"/><circle cx=\"18\" cy=\"20\" r=\"2\"/><circle cx=\"8\" cy=\"20\" r=\"2\"/>"},
  {"name":"wallet","viewBox":"0 0 24 24","body":"<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>"},
  {"name":"calendar","viewBox":"0 0 24 24","body":"<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/>"},
  {"name":"mail","viewBox":"0 0 24 24","body":"<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>"},
  {"name":"message-circle","viewBox":"0 0 24 24","body":"<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>"},
  {"name":"phone","viewBox":"0 0 24 24","body":"<path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\"/>"},
  {"name":"battery","viewBox":"0 0 24 24","body":"<path d=\"M 22 14 L 22 10\"/><rect x=\"2\" y=\"6\" width=\"16\" height=\"12\" rx=\"2\"/>"},
  {"name":"sun","viewBox":"0 0 24 24","body":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>"},
  {"name":"moon","viewBox":"0 0 24 24","body":"<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>"},
  {"name":"flame","viewBox":"0 0 24 24","body":"<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\"/>"},
  {"name":"droplet","viewBox":"0 0 24 24","body":"<path d=\"M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z\"/>"},
  {"name":"mountain","viewBox":"0 0 24 24","body":"<path d=\"m8 3 4 8 5-5 5 15H2L8 3z\"/>"},
  {"name":"tent","viewBox":"0 0 24 24","body":"<path d=\"M3.5 21 14 3\"/><path d=\"M20.5 21 10 3\"/><path d=\"M15.5 21 12 15l-3.5 6\"/><path d=\"M2 21h20\"/>"},
  {"name":"ship","viewBox":"0 0 24 24","body":"<path d=\"M12 2v2\"/><path d=\"M12 9.189V13\"/><path d=\"M19 12V6a2 2 0 00-2-2H7a2 2 0 00-2 2v6\"/><path d=\"M19.38 19A11.6 11.6 0 0021 13l-8.188-3.639a2 2 0 00-1.624 0L3 13.001a11.6 11.6 0 002.81 7.76\"/><path d=\"M2 20c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\"/>"},
  {"name":"bike","viewBox":"0 0 24 24","body":"<circle cx=\"18.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"5.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"15\" cy=\"5\" r=\"1\"/><path d=\"M12 17.5V14l-3-3 4-3 2 3h2\"/>"},
  {"name":"truck","viewBox":"0 0 24 24","body":"<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/>"},
  {"name":"sparkles","viewBox":"0 0 24 24","body":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>"},
  {"name":"tree-pine","viewBox":"0 0 24 24","body":"<path d=\"m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z\"/><path d=\"M12 22v-3\"/>"},
  {"name":"binary","viewBox":"0 0 24 24","body":"<rect x=\"14\" y=\"14\" width=\"4\" height=\"6\" rx=\"2\"/><rect x=\"6\" y=\"4\" width=\"4\" height=\"6\" rx=\"2\"/><path d=\"M6 20h4\"/><path d=\"M14 10h4\"/><path d=\"M6 14h2v6\"/><path d=\"M14 4h2v6\"/>"},
  {"name":"apple","viewBox":"0 0 24 24","body":"<path d=\"M12 6.528V3a1 1 0 0 1 1-1h0\"/><path d=\"M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21\"/>"},
  {"name":"pill","viewBox":"0 0 24 24","body":"<path d=\"m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z\"/><path d=\"m8.5 8.5 7 7\"/>"},
  {"name":"file-image","viewBox":"0 0 24 24","body":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><circle cx=\"10\" cy=\"12\" r=\"2\"/><path d=\"m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22\"/>"},
  {"name":"building-complex","viewBox":"0 0 24 24","body":"<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>"},
  {"name":"briefcase","viewBox":"0 0 24 24","body":"<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>"},
  {"name":"handshake","viewBox":"0 0 24 24","body":"<path d=\"m11 17 2 2a1 1 0 1 0 3-3\"/><path d=\"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\"/><path d=\"m21 3 1 11h-2\"/><path d=\"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\"/><path d=\"M3 4h8\"/>"},
  {"name":"scan-face","viewBox":"0 0 24 24","body":"<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M8 14s1.5 2 4 2 4-2 4-2\"/><path d=\"M9 9h.01\"/><path d=\"M15 9h.01\"/>"},
  {"name":"traffic-cone","viewBox":"0 0 24 24","body":"<path d=\"M16.05 10.966a5 2.5 0 0 1-8.1 0\"/><path d=\"m16.923 14.049 4.48 2.04a1 1 0 0 1 .001 1.831l-8.574 3.9a2 2 0 0 1-1.66 0l-8.574-3.91a1 1 0 0 1 0-1.83l4.484-2.04\"/><path d=\"M16.949 14.14a5 2.5 0 1 1-9.9 0L10.063 3.5a2 2 0 0 1 3.874 0z\"/><path d=\"M9.194 6.57a5 2.5 0 0 0 5.61 0\"/>"},
  {"name":"bus","viewBox":"0 0 24 24","body":"<path d=\"M8 6v6\"/><path d=\"M15 6v6\"/><path d=\"M2 12h19.6\"/><path d=\"M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/><path d=\"M9 18h5\"/><circle cx=\"16\" cy=\"18\" r=\"2\"/>"},
  {"name":"dna","viewBox":"0 0 24 24","body":"<path d=\"m10 16 1.5 1.5\"/><path d=\"m14 8-1.5-1.5\"/><path d=\"M15 2c-1.798 1.998-2.518 3.995-2.807 5.993\"/><path d=\"m16.5 10.5 1 1\"/><path d=\"m17 6-2.891-2.891\"/><path d=\"M2 15c6.667-6 13.333 0 20-6\"/><path d=\"m20 9 .891.891\"/><path d=\"M3.109 14.109 4 15\"/><path d=\"m6.5 12.5 1 1\"/><path d=\"m7 18 2.891 2.891\"/><path d=\"M9 22c1.798-1.998 2.518-3.995 2.807-5.993\"/>"},
  {"name":"sprout","viewBox":"0 0 24 24","body":"<path d=\"M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3\"/><path d=\"M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4\"/><path d=\"M5 21h14\"/>"},];

/** Name lookup for storage validation, the picker and the row glyph. */
const LUCIDE_BY_NAME = new Map(LUCIDE_ICONS.map((icon) => [icon.name, icon]));
    /**
 * Workspace icon marks.
 *
 * DSH's workspace row has no icon slot: the leading 16px cell is the host's
 * own folder glyph (the local class `folder`, marked here as the
 * `workspace-folder` part). A plugin cannot replace that React-owned node, so
 * the skin appends one Lucide glyph to the cell and hides the native folder
 * with CSS while the row carries `data-islands-workspace-icon`. Each pass is
 * idempotent, and a MutationObserver re-applies it when React re-renders the
 * row (the className is rewritten every time; children can be replaced when
 * the group expands or collapses).
 *
 * The choice is per workspace and lives in local storage — it belongs to the
 * skin, not to the Harness registry, so it never touches DSH's workspace
 * records. The pure storage helpers are unit tested from Node; the DOM
 * controller is installed only while the skin chrome is mounted.
 */

const WORKSPACE_ICON_STORAGE_KEY = 'dsh-islands-ui:workspace-icons';
/** Workspace ids that have been offered the automatic defaults already. */
const WORKSPACE_ICON_SEEN_KEY = 'dsh-islands-ui:workspace-icons-seen';
/**
 * The one default glyph. Every Workspace — the first-use one included — starts
 * as `folder`; nothing special-cases the default Workspace, because DSH does
 * not expose which row that is and users do not all keep it at its canonical
 * path.
 */
const DEFAULT_WORKSPACE_ICON = 'folder';
/** Row marker: the workspace id's chosen glyph name, read by the stylesheet. */
const WORKSPACE_ICON_ATTR = 'data-islands-workspace-icon';
/** The skin-owned glyph appended to the host folder cell. */
const WORKSPACE_ICON_GLYPH_ATTR = 'data-islands-workspace-icon-glyph';

const WORKSPACE_ROW = '[data-row-key^="workspace:"]';
const WORKSPACE_FOLDER = '[data-islands-part~="workspace-folder"]';
const ROW_PREFIX = 'workspace:';
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Read a stored map, dropping anything this build cannot draw. The storage
 * key is a plain map of workspace id to Lucide name.
 * @param {string | null | undefined} raw - stored JSON, possibly absent.
 * @returns {Record<string, string>} the valid subset.
 */
function parseWorkspaceIcons(raw) {
  if (typeof raw !== 'string' || raw === '') return {};
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const icons = {};
  for (const [workspaceId, name] of Object.entries(value)) {
    if (workspaceId === '') continue;
    if (typeof name !== 'string' || !LUCIDE_BY_NAME.has(name)) continue;
    icons[workspaceId] = name;
  }
  return icons;
}

/**
 * Pull the workspace id out of a row key (`workspace:<id>`).
 * @param {string | null | undefined} rowKey - the host row's data-row-key.
 * @returns {string | null} the id, or null for any other row.
 */
function workspaceIdOfRowKey(rowKey) {
  if (typeof rowKey !== 'string' || !rowKey.startsWith(ROW_PREFIX)) return null;
  const workspaceId = rowKey.slice(ROW_PREFIX.length);
  return workspaceId === '' ? null : workspaceId;
}

/**
 * Read the "already seen" id set. `null` means this profile has never run the
 * defaulting pass, in which case a fresh install seeds every existing row.
 * @returns {string[] | null} stored ids, or null when absent/corrupt.
 */
function readWorkspaceIconSeen() {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(WORKSPACE_ICON_SEEN_KEY);
    if (raw === null) return null;
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return null;
    return value.filter((id) => typeof id === 'string' && id !== '');
  } catch {
    return null;
  }
}

function writeWorkspaceIconSeen(ids) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WORKSPACE_ICON_SEEN_KEY, JSON.stringify(ids));
    }
  } catch {
    /* private mode: the in-memory set still prevents duplicate seeding. */
  }
}

/**
 * Decide which workspaces receive the automatic default. Pure so the policy is
 * testable without a browser:
 *
 * - the first pass (when `seen` is null — a fresh install) seeds every
 *   existing Workspace with `folder`;
 * - later frames seed only ids the plugin has never seen, also `folder`;
 * - an explicit choice (`hasIcon`) always wins, and a seen Workspace is never
 *   re-seeded after "restore default".
 * @param {readonly { workspaceId?: string }[]} items - Workspace rows.
 * @param {readonly string[] | null} seen - ids from a previous pass.
 * @param {(workspaceId: string) => boolean} hasIcon - whether a choice is stored.
 * @returns {{ seen: string[], assignments: { workspaceId: string, icon: string }[] }} next state.
 */
function workspaceIconDefaults(items, seen, hasIcon) {
  const known = seen === null ? null : new Set(seen);
  const next = new Set(seen ?? []);
  const assignments = [];
  for (const item of items ?? []) {
    const workspaceId = item?.workspaceId;
    if (typeof workspaceId !== 'string' || workspaceId === '') continue;
    next.add(workspaceId);
    if (known !== null && known.has(workspaceId)) continue;
    if (typeof hasIcon === 'function' && hasIcon(workspaceId)) continue;
    assignments.push({ workspaceId, icon: DEFAULT_WORKSPACE_ICON });
  }
  return { seen: [...next], assignments };
}

/** @returns {Record<string, string>} the current page's stored choices. */
function readWorkspaceIcons() {
  try {
    if (typeof window === 'undefined') return {};
    return parseWorkspaceIcons(window.localStorage.getItem(WORKSPACE_ICON_STORAGE_KEY));
  } catch {
    return {};
  }
}

/** Lazily read storage once so tests can import the module without a window. */
let icons = null;
function allIcons() {
  if (icons === null) icons = readWorkspaceIcons();
  return icons;
}

const iconListeners = new Set();

/**
 * @param {string} workspaceId - the workspace row's id.
 * @returns {string | null} its chosen Lucide name, or null for the native folder.
 */
function storedWorkspaceIcon(workspaceId) {
  return allIcons()[workspaceId] ?? null;
}

/**
 * Subscribe to local changes (a save from this page or another window).
 * @param {() => void} listener - called after the map changes.
 * @returns {() => void} unsubscribe.
 */
function subscribeWorkspaceIcons(listener) {
  iconListeners.add(listener);
  return () => iconListeners.delete(listener);
}

function notifyIcons() {
  for (const listener of iconListeners) listener();
}

/**
 * Persist one workspace's glyph and repaint the rows immediately.
 * @param {string} workspaceId - the workspace row's id.
 * @param {string | null} name - a Lucide name, or null to restore the folder.
 * @returns {boolean} whether the value was accepted and written.
 */
function applyWorkspaceIcon(workspaceId, name) {
  if (typeof workspaceId !== 'string' || workspaceId === '') return false;
  const next = { ...allIcons() };
  if (name === null || name === '') delete next[workspaceId];
  else if (LUCIDE_BY_NAME.has(name)) next[workspaceId] = name;
  else return false;
  icons = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WORKSPACE_ICON_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* private mode: the choice still applies for this page. */
  }
  syncWorkspaceIconMarks();
  notifyIcons();
  return true;
}

/**
 * Keep the automatic icon defaults in step with the Workspace list.
 *
 * The first ready list seeds every current Workspace with `folder` and records
 * every id as seen. Later list frames seed `folder` for ids the plugin has
 * never seen; a row with an explicit choice is left alone. The seen set is
 * persisted, so a workspace created while DSH was closed still gets the default
 * on the next launch, and "restore default" is not undone by a later frame.
 * @param {{ getSnapshot: () => { phase?: string, items?: readonly unknown[] } | null, subscribe?: (listener: () => void) => () => void }} source - workspaces.list.
 * @returns {() => void} teardown.
 */
function installWorkspaceIconDefaults(source) {
  if (typeof window === 'undefined' || source === null || source === undefined
    || typeof source.getSnapshot !== 'function') return () => {};
  let seen = readWorkspaceIconSeen();
  let disposed = false;

  const reconcile = () => {
    if (disposed) return;
    let snapshot;
    try {
      snapshot = source.getSnapshot();
    } catch {
      return;
    }
    if (snapshot?.phase !== 'ready') return;
    const items = Array.isArray(snapshot.items) ? snapshot.items : [];
    const result = workspaceIconDefaults(
      items,
      seen,
      (workspaceId) => storedWorkspaceIcon(workspaceId) !== null,
    );
    for (const assignment of result.assignments) applyWorkspaceIcon(assignment.workspaceId, assignment.icon);
    if (JSON.stringify(result.seen) !== JSON.stringify(seen)) {
      seen = result.seen;
      writeWorkspaceIconSeen(seen);
    }
  };

  let unsubscribe = () => {};
  try {
    if (typeof source.subscribe === 'function') unsubscribe = source.subscribe(reconcile) ?? (() => {});
  } catch {
    unsubscribe = () => {};
  }
  reconcile();
  return () => {
    disposed = true;
    unsubscribe();
  };
}

/**
 * Draw one Lucide glyph for the row cell.
 * @param {{ name: string, viewBox: string, body: string }} icon - a palette entry.
 * @returns {SVGSVGElement} the skin-owned glyph.
 */
function createGlyph(icon) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', icon.viewBox);
  // Lucide icon nodes are geometry only; the stroke lives on the wrapper.
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-icon', `lucide-${icon.name}`);
  svg.setAttribute(WORKSPACE_ICON_GLYPH_ATTR, '');
  // Static, build-time Lucide path data; no user input reaches this string.
  svg.innerHTML = icon.body;
  return svg;
}

/**
 * Reconcile one workspace row with the stored map. The row marker drives the
 * stylesheet that hides the native folder, so it is removed the moment a
 * workspace has no custom icon or the folder cell is not marked yet.
 * @param {Element} row - a `[data-row-key^="workspace:"]` element.
 */
function decorateRow(row) {
  const workspaceId = workspaceIdOfRowKey(row.getAttribute('data-row-key'));
  const name = workspaceId === null ? null : allIcons()[workspaceId] ?? null;
  const folder = row.querySelector(WORKSPACE_FOLDER);
  if (folder === null) {
    row.removeAttribute(WORKSPACE_ICON_ATTR);
    return;
  }
  if (name === null) {
    row.removeAttribute(WORKSPACE_ICON_ATTR);
    for (const glyph of folder.querySelectorAll(`[${WORKSPACE_ICON_GLYPH_ATTR}]`)) glyph.remove();
    return;
  }
  if (row.getAttribute(WORKSPACE_ICON_ATTR) !== name) row.setAttribute(WORKSPACE_ICON_ATTR, name);
  let glyph = folder.querySelector(`:scope > [${WORKSPACE_ICON_GLYPH_ATTR}]`);
  if (glyph !== null && glyph.getAttribute('data-icon') !== `lucide-${name}`) {
    glyph.remove();
    glyph = null;
  }
  if (glyph === null) {
    const icon = LUCIDE_BY_NAME.get(name);
    if (icon === undefined) return;
    folder.appendChild(createGlyph(icon));
  }
}

/** Reconcile every mounted workspace row. */
function syncWorkspaceIconMarks() {
  if (typeof document === 'undefined') return;
  for (const row of document.querySelectorAll(WORKSPACE_ROW)) decorateRow(row);
}

function clearWorkspaceIconMarks() {
  if (typeof document === 'undefined') return;
  for (const row of document.querySelectorAll(WORKSPACE_ROW)) {
    row.removeAttribute(WORKSPACE_ICON_ATTR);
    for (const glyph of row.querySelectorAll(`[${WORKSPACE_ICON_GLYPH_ATTR}]`)) glyph.remove();
  }
}

/**
 * Install the repaint loop: one pass now, then a frame-batched pass whenever
 * the sidebar re-renders, a row is replaced, the part walker marks a folder
 * cell, or another window writes the same storage key.
 * @returns {() => void} teardown that also removes every injected glyph.
 */
function installWorkspaceIconMarks() {
  if (typeof document === 'undefined' || document.body === null) return () => {};
  let disposed = false;
  let frame = null;

  const paint = () => {
    frame = null;
    if (!disposed) syncWorkspaceIconMarks();
  };
  const schedule = () => {
    if (disposed || frame !== null) return;
    frame = requestAnimationFrame(paint);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'data-row-key', 'data-islands-part'],
  });
  const offIcons = subscribeWorkspaceIcons(schedule);
  const onStorage = (event) => {
    if (event.key !== WORKSPACE_ICON_STORAGE_KEY) return;
    icons = readWorkspaceIcons();
    schedule();
    notifyIcons();
  };
  window.addEventListener('storage', onStorage);
  syncWorkspaceIconMarks();

  return () => {
    disposed = true;
    if (frame !== null) cancelAnimationFrame(frame);
    observer.disconnect();
    offIcons();
    window.removeEventListener('storage', onStorage);
    clearWorkspaceIconMarks();
  };
}
    /**
 * Smooth composer caret.
 *
 * A contenteditable caret is painted by the browser, so CSS cannot make it
 * glide. While the setting is on, the stylesheet makes that composer's native
 * caret transparent and this module paints one at the collapsed selection's
 * rect, transitioning `transform` between positions. It is scoped to the
 * conversation composer's `[data-composer-input]`; every other editable field
 * keeps its native caret.
 *
 * Compatibility is read from the composer's own hooks and from other caret
 * plugins' `data-*caret*` markers, never from a DSH release number: a build
 * that stops exposing a positioned anchor inside the scrollport, or a foreign
 * caret in the same area, falls back to the native caret and says so in the
 * matching settings row. Nothing here can turn the skin off.
 *
 * `build.mjs` inlines this file into `client.js` the same way as
 * `src/host/runtime.js`, so it must stay free of template internals: it may
 * only touch the DOM and the attributes it documents below.
 */

/** Storage key for the user's preference; on by default. */
const SMOOTH_CARET_KEY = 'dsh-islands-ui:smooth-caret';
/** Set on `<body>` while the overlay owns the composer caret. */
const SMOOTH_CARET_ATTR = 'data-islands-smooth-caret';
/** Marks the composer input whose caret the overlay is currently painting. */
const CARET_ACTIVE_ATTR = 'data-islands-caret-active';
/** The skin's own body attribute; mirrors `SKIN_ATTR` in `./runtime.js`. */
const CARET_SKIN_ATTR = 'data-islands-ui';
const COMPOSER_INPUT_SELECTOR = '[data-composer-input]';
const COMPOSER_SCROLL_SELECTOR = '[data-input-scroll]';
/** The composer card scopes foreign-caret detection to the caret area. */
const COMPOSER_CARD_SELECTOR = '[data-composer-card]';

function readSmoothCaretSetting() {
  try {
    const stored = window.localStorage.getItem(SMOOTH_CARET_KEY);
    return stored === null ? true : stored === '1';
  } catch {
    return true;
  }
}

/** The user's preference, kept across incompatible builds and foreign carets. */
let smoothCaret = readSmoothCaretSetting();

/**
 * Caret-specific compatibility. This is intentionally separate from the
 * global shell gate: an incompatible composer, or another caret plugin on
 * the same composer, must disable only the smooth caret (and explain
 * itself in the settings row), never the whole skin.
 */
let caretCompat = { status: 'unknown', missing: [] };
const caretCompatListeners = new Set();
let caretProbeInput = null;
let caretForeignObserver = null;
let caretForeignScope = null;

function subscribeCaretCompat(listener) {
  caretCompatListeners.add(listener);
  return () => caretCompatListeners.delete(listener);
}

function getCaretCompatSnapshot() {
  return caretCompat;
}


function setCaretCompat(next) {
  if (
    next.status === caretCompat.status &&
    next.missing.length === caretCompat.missing.length &&
    next.missing.every((value, index) => value === caretCompat.missing[index])
  ) {
    return;
  }
  caretCompat = next;
  for (const listener of caretCompatListeners) listener();
  // The user's preference is kept; an incompatible build or a foreign caret
  // taker only suppresses the effective state, so the caret returns later.
  applySmoothCaretSetting();
  syncCaretOverlay();
}

function smoothCaretActive() {
  return smoothCaret && caretCompat.status !== 'missing' && caretCompat.status !== 'yielded';
}

function applySmoothCaretSetting() {
  const body = document.body;
  if (body === null) return;
  if (smoothCaretActive()) body.setAttribute(SMOOTH_CARET_ATTR, '');
  else body.removeAttribute(SMOOTH_CARET_ATTR);
}

function setSmoothCaret(next) {
  smoothCaret = next === true;
  try {
    window.localStorage.setItem(SMOOTH_CARET_KEY, smoothCaret ? '1' : '0');
  } catch {
    /* private mode: the choice still applies for this page. */
  }
  applySmoothCaretSetting();
  syncCaretOverlay();
}

/** A foreign caret marker is any `data-*caret*` attribute outside our own namespace. */
function foreignCaretAttribute(element) {
  for (const attribute of element.attributes) {
    const name = attribute.name.toLowerCase();
    if (!name.startsWith('data-') || name.startsWith('data-islands-')) continue;
    if (name.includes('caret')) return true;
  }
  return false;
}

/**
 * Whether the composer area already carries another caret plugin's marker.
 * Scoped to the composer card/scrollport so unrelated fields elsewhere in
 * the app cannot make the smooth caret yield.
 */
function foreignCaretIn(scope) {
  if (!(scope instanceof Element)) return false;
  if (foreignCaretAttribute(scope)) return true;
  for (const element of scope.querySelectorAll('*')) {
    if (foreignCaretAttribute(element)) return true;
  }
  return false;
}

function caretScopeFor(input) {
  return (
    input.closest(COMPOSER_CARD_SELECTOR) ??
    input.closest(COMPOSER_SCROLL_SELECTOR) ??
    input.parentElement
  );
}

function caretMutationRelevant(records) {
  for (const record of records) {
    if (record.type === 'attributes') {
      const name = (record.attributeName ?? '').toLowerCase();
      if (name.startsWith('data-') && name.includes('caret') && !name.startsWith('data-islands-')) return true;
      continue;
    }
    if (record.type !== 'childList') continue;
    for (const node of record.addedNodes) {
      if (node instanceof Element && foreignCaretIn(node)) return true;
    }
    for (const node of record.removedNodes) {
      if (node instanceof Element && foreignCaretIn(node)) return true;
    }
  }
  return false;
}

/**
 * Watch the composer area for a foreign caret appearing or leaving. This is
 * what lets islands-ui yield only its own caret, and pick its caret back up
 * when the other plugin is disabled, without turning any other feature off.
 */
function observeForeignCaret(scope) {
  if (typeof MutationObserver !== 'function' || caretForeignScope === scope) return;
  caretForeignObserver?.disconnect();
  caretForeignScope = scope;
  if (!(scope instanceof Element)) return;
  if (caretForeignObserver === null) {
    caretForeignObserver = new MutationObserver((records) => {
      if (caretMutationRelevant(records)) probeCaretCompatibility();
    });
  }
  caretForeignObserver.observe(scope, { childList: true, subtree: true, attributes: true });
}

/**
 * Caret-specific compatibility probe. The global gate protects the shell;
 * this only decides whether the smooth overlay can trust the composer. It
 * checks the public composer hooks the overlay relies on — a positioned
 * anchor inside the scrollport — never a release number and never a
 * CSS-module class name. A foreign caret in the composer area becomes a
 * 'yielded' status rather than a skin failure.
 */
function probeCaretCompatibility() {
  const missing = [];
  const input = document.querySelector(COMPOSER_INPUT_SELECTOR);
  let foreign = false;
  if (input !== null) {
    const scroll = input.closest(COMPOSER_SCROLL_SELECTOR);
    if (scroll === null) missing.push('composer-scroll');
    const anchor = caretAnchorFor(input);
    if (
      anchor === null ||
      anchor === scroll ||
      window.getComputedStyle(anchor).position === 'static' ||
      (scroll !== null && !scroll.contains(anchor))
    ) {
      missing.push('composer-anchor');
    }
    const scope = caretScopeFor(input);
    observeForeignCaret(scope);
    foreign = foreignCaretIn(scope);
  } else {
    observeForeignCaret(null);
  }
  // With no composer mounted the structure cannot be judged; leave the
  // switch usable and probe again when the composer appears.
  const status =
    missing.length > 0 ? 'missing' : input === null ? 'unknown' : foreign ? 'yielded' : 'ok';
  setCaretCompat({ status, missing: foreign && missing.length === 0 ? ['foreign-caret'] : missing });
}

/** Skip repeated probes while the same composer is known-good. */
function maybeProbeCaretCompatibility() {
  const input = document.querySelector(COMPOSER_INPUT_SELECTOR);
  if (input !== null && input === caretProbeInput && caretCompat.status === 'ok') return;
  caretProbeInput = input;
  probeCaretCompatibility();
}

/* ---- Smooth composer caret -------------------------------------------
   A contenteditable caret is painted by the browser, so CSS cannot make it
   glide. With the setting on, the native caret is made transparent by the
   stylesheet and this controller paints one at the collapsed selection's
   rect, transitioning `transform` between positions. It is scoped to the
   conversation composer's `[data-composer-input]`; every other editable
   field keeps its native caret. */
let caretInstalled = false;
let caretElement = null;
let caretAnchor = null;
let caretInput = null;
let caretResize = null;
let caretResizeInput = null;
let caretObserver = null;
let caretFrame = 0;
let caretJumpFrame = 0;
let caretIdleTimer = 0;
let caretLastX = Number.NaN;
let caretLastY = Number.NaN;

/** Nearest positioned ancestor of the contenteditable (the composer's wrapper). */
function caretAnchorFor(input) {
  let node = input.parentElement;
  while (node !== null && node !== document.body) {
    if (window.getComputedStyle(node).position !== 'static') return node;
    node = node.parentElement;
  }
  return input.parentElement;
}

function hideCaret() {
  if (caretElement !== null) caretElement.classList.remove('is-on', 'is-typing');
  if (caretIdleTimer !== 0) {
    window.clearTimeout(caretIdleTimer);
    caretIdleTimer = 0;
  }
  if (caretInput !== null) caretInput.removeAttribute(CARET_ACTIVE_ATTR);
  caretLastX = Number.NaN;
  caretLastY = Number.NaN;
}

/** Hold the blink while the caret moves; resume it after a short idle. */
function markCaretMoving() {
  if (caretElement === null) return;
  const element = caretElement;
  element.classList.add('is-typing');
  if (caretIdleTimer !== 0) window.clearTimeout(caretIdleTimer);
  caretIdleTimer = window.setTimeout(() => {
    caretIdleTimer = 0;
    if (caretElement === element) element.classList.remove('is-typing');
  }, 260);
}

function dropCaret() {
  hideCaret();
  if (caretElement !== null) caretElement.remove();
  caretElement = null;
  caretAnchor = null;
  caretInput = null;
  caretResize?.disconnect();
  caretResizeInput = null;
  caretObserver?.disconnect();
}

/** Width/layout changes reflow the draft without a selectionchange. */
function observeCaretInput(input) {
  if (typeof ResizeObserver !== 'function' || caretResizeInput === input) return;
  if (caretResize === null) caretResize = new ResizeObserver(onCaretChange);
  caretResize.disconnect();
  caretResize.observe(input);
  caretResizeInput = input;
}

/**
 * React owns the wrapper's children. If a re-render ever drops our overlay,
 * the input's transparent native caret would otherwise stay invisible until
 * the next keystroke; re-create it on the next frame instead.
 */
function observeCaretHost(anchor) {
  if (typeof MutationObserver !== 'function') return;
  if (caretObserver === null) {
    caretObserver = new MutationObserver(() => {
      if (caretElement !== null && !caretElement.isConnected) scheduleCaretPaint();
    });
  }
  caretObserver.disconnect();
  caretObserver.observe(anchor, { childList: true });
}

function ensureCaret(input) {
  if (caretElement !== null && caretInput === input && caretElement.isConnected) return caretElement;
  dropCaret();
  const anchor = caretAnchorFor(input);
  if (anchor === null) return null;
  const element = document.createElement('span');
  element.className = 'isl-caret';
  element.dataset.islandsCaret = '';
  element.setAttribute('aria-hidden', 'true');
  anchor.append(element);
  caretElement = element;
  caretAnchor = anchor;
  caretInput = input;
  observeCaretInput(input);
  observeCaretHost(anchor);
  return element;
}

/**
 * Caret geometry in viewport coordinates. Some collapsed ranges report no
 * rect at all — an empty paragraph, or a caret sitting on a soft `<br>`
 * line — so the child at the range offset supplies the glyph box, and the
 * editable root is the last resort. The caret is as tall as the text, not
 * the line box, so it reads like a native caret.
 */
function measureCaret(input) {
  const selection = window.getSelection();
  if (selection === null || selection.rangeCount === 0 || !selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!input.contains(range.commonAncestorContainer)) return null;
  const style = window.getComputedStyle(input);
  const lineHeight = Number.parseFloat(style.lineHeight);
  const rects = range.getClientRects();
  let rect = rects.length > 0 ? rects[rects.length - 1] : range.getBoundingClientRect();
  let fallbackBlock = false;
  let emptySurface = false;
  if (rect.width === 0 && rect.height === 0) {
    const node = range.startContainer;
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    let candidate = null;
    if (node.nodeType === Node.ELEMENT_NODE) {
      const children = node.childNodes;
      const at = range.startOffset;
      for (const index of [at, at - 1]) {
        const child = children[index];
        if (child === undefined || child.nodeType !== Node.ELEMENT_NODE) continue;
        const childRect = child.getBoundingClientRect();
        if (childRect.width !== 0 || childRect.height !== 0) {
          candidate = childRect;
          break;
        }
      }
    }
    if (candidate !== null) {
      rect = candidate;
    } else {
      const block = element?.closest('p, li, blockquote, h1, h2, h3, h4, h5, h6') ?? input.firstElementChild ?? input;
      rect = block.getBoundingClientRect();
      fallbackBlock = true;
      emptySurface = block === input;
    }
  }
  if (rect.width === 0 && rect.height === 0) return null;
  const lineBox = Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : Math.max(rect.height, 16);
  const fontSize = Number.parseFloat(style.fontSize);
  const fontHeight = Number.isFinite(fontSize) && fontSize > 0 ? fontSize * 1.2 : 16;
  // The caret matches the text height, not the line box: use the glyph box
  // the browser reported when it is smaller than the line box, otherwise
  // the font's own height.
  const glyphHeight = rect.height > 0 && rect.height < lineBox ? rect.height : fontHeight;
  const height = Math.max(1, Math.min(glyphHeight, lineBox));
  let left = rect.left;
  let top;
  if (emptySurface) {
    // An empty Lexical surface has no paragraph at all: its selection sits
    // on the editable root, so align with the padding box the placeholder
    // uses instead of the input's border box.
    left += (Number.parseFloat(style.paddingLeft) || 0) + input.clientLeft;
    const lineTop = rect.top + (Number.parseFloat(style.paddingTop) || 0) + input.clientTop;
    top = lineTop + (lineBox - height) / 2;
  } else if (fallbackBlock) {
    // The block's rect starts at its first line box, not at a glyph box.
    top = rect.top + (lineBox - height) / 2;
  } else {
    // Glyph/candidate box: keep the caret inside that box.
    top = rect.top + (rect.height - height) / 2;
  }
  return { left, top, height };
}

function paintCaret() {
  caretFrame = 0;
  if (!caretInstalled || !smoothCaretActive() || document.body?.hasAttribute(CARET_SKIN_ATTR) !== true) {
    dropCaret();
    return;
  }
  const input = document.activeElement;
  if (
    !(input instanceof HTMLElement) ||
    !input.matches(COMPOSER_INPUT_SELECTOR) ||
    !document.hasFocus()
  ) {
    // The composer may have unmounted between events; drop the overlay and
    // its references with it instead of retaining a detached subtree.
    if (caretElement !== null && !caretElement.isConnected) dropCaret();
    else hideCaret();
    return;
  }
  // IME composition and selected command chips hide the native caret in the
  // stock composer; the overlay defers to the same states. The workspace
  // trigger is a focusable but non-editable div, so it gets no caret either.
  if (
    !input.isContentEditable ||
    input.getAttribute('aria-disabled') === 'true' ||
    input.hasAttribute('data-composer-composing') ||
    input.hasAttribute('data-composer-chip-selected')
  ) {
    hideCaret();
    return;
  }
  const measurement = measureCaret(input);
  if (measurement === null) {
    hideCaret();
    return;
  }
  const element = ensureCaret(input);
  if (element === null || caretAnchor === null) {
    hideCaret();
    return;
  }
  const anchorRect = caretAnchor.getBoundingClientRect();
  // The overlay is positioned against the anchor's padding box; subtract
  // its border so a bordered wrapper still lines up.
  const x = measurement.left - anchorRect.left - caretAnchor.clientLeft;
  const y = measurement.top - anchorRect.top - caretAnchor.clientTop;
  const changed =
    Number.isNaN(caretLastX) || Math.abs(x - caretLastX) > 0.1 || Math.abs(y - caretLastY) > 0.1;
  // Glide along a line; a vertical move is a line change, where a diagonal
  // slide would read as noise. The first placement also jumps into place.
  // 2px absorbs sub-pixel differences between the empty-surface and glyph
  // paths without hiding a real 24px line step.
  const lineChanged = !Number.isNaN(caretLastY) && Math.abs(y - caretLastY) > 2;
  const jumped = Number.isNaN(caretLastX) || lineChanged;
  caretLastX = x;
  caretLastY = y;
  element.style.height = `${measurement.height}px`;
  if (jumped) {
    element.classList.add('is-jump');
    if (caretJumpFrame !== 0) cancelAnimationFrame(caretJumpFrame);
    caretJumpFrame = requestAnimationFrame(() => {
      caretJumpFrame = 0;
      if (caretElement === element) element.classList.remove('is-jump');
    });
  } else {
    element.classList.remove('is-jump');
  }
  element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  input.setAttribute(CARET_ACTIVE_ATTR, '');
  if (changed) markCaretMoving();
  element.classList.add('is-on');
}

function scheduleCaretPaint() {
  if (!caretInstalled || caretFrame !== 0) return;
  caretFrame = requestAnimationFrame(paintCaret);
}

function syncCaretOverlay() {
  if (!caretInstalled) return;
  if (!smoothCaretActive() || document.body?.hasAttribute(CARET_SKIN_ATTR) !== true) {
    dropCaret();
    return;
  }
  scheduleCaretPaint();
}

function onCaretChange() {
  maybeProbeCaretCompatibility();
  scheduleCaretPaint();
}

function installCaretController() {
  if (caretInstalled) return;
  caretInstalled = true;
  probeCaretCompatibility();
  applySmoothCaretSetting();
  document.addEventListener('selectionchange', onCaretChange);
  document.addEventListener('focusin', onCaretChange);
  document.addEventListener('focusout', onCaretChange);
  document.addEventListener('input', onCaretChange, true);
  document.addEventListener('keyup', onCaretChange, true);
  document.addEventListener('mouseup', onCaretChange, true);
  document.addEventListener('compositionstart', onCaretChange, true);
  document.addEventListener('compositionend', onCaretChange, true);
  document.addEventListener('scroll', onCaretChange, true);
  document.addEventListener('visibilitychange', onCaretChange);
  window.addEventListener('resize', onCaretChange, { passive: true });
  // Cmd-Tab can deactivate the window without a DOM focus event; the paint
  // hides the overlay and restores it when the window comes back.
  window.addEventListener('blur', onCaretChange);
  window.addEventListener('focus', onCaretChange);
  scheduleCaretPaint();
}

function uninstallCaretController() {
  if (!caretInstalled) return;
  caretInstalled = false;
  document.removeEventListener('selectionchange', onCaretChange);
  document.removeEventListener('focusin', onCaretChange);
  document.removeEventListener('focusout', onCaretChange);
  document.removeEventListener('input', onCaretChange, true);
  document.removeEventListener('keyup', onCaretChange, true);
  document.removeEventListener('mouseup', onCaretChange, true);
  document.removeEventListener('compositionstart', onCaretChange, true);
  document.removeEventListener('compositionend', onCaretChange, true);
  document.removeEventListener('scroll', onCaretChange, true);
  document.removeEventListener('visibilitychange', onCaretChange);
  window.removeEventListener('resize', onCaretChange);
  window.removeEventListener('blur', onCaretChange);
  window.removeEventListener('focus', onCaretChange);
  if (caretFrame !== 0) {
    cancelAnimationFrame(caretFrame);
    caretFrame = 0;
  }
  if (caretJumpFrame !== 0) {
    cancelAnimationFrame(caretJumpFrame);
    caretJumpFrame = 0;
  }
  caretResize?.disconnect();
  caretResize = null;
  caretResizeInput = null;
  caretObserver?.disconnect();
  caretObserver = null;
  caretForeignObserver?.disconnect();
  caretForeignObserver = null;
  caretForeignScope = null;
  dropCaret();
}
    /**
 * Rail foot measurement.
 *
 * The skin's rail chrome — the settings gear and the desktop update entry —
 * is fixed to the viewport, while the rail's remaining foot seat (settings and
 * the account launcher) stacks upward. Anchoring those controls with constants
 * assumes the foot is always one account row, so a taller settings row either
 * lands under the gear or pushes the account into it. This module measures the
 * marked settings seat and publishes its height as `--isl-foot-height`; the
 * stylesheets derive every anchor from that value.
 *
 * Contributed `sidebar.footer.action` guests no longer sit in this stack: they
 * live at the bottom of the workspace island (see `src/host/footer.js`), so
 * the rail reserve only has to track the settings/account seat.
 *
 * The walker writes the part asynchronously and the sidebar can remount, so
 * the module watches the part attribute; box changes come from the
 * ResizeObserver. It publishes on `requestAnimationFrame` (before paint) and
 * skips identical values, which keeps streaming conversation DOM out of this
 * path.
 *
 * `build.mjs` inlines this file into `client.js` the same way as
 * `src/host/runtime.js`, `src/host/caret.js` and `src/host/footer.js`, so it
 * must stay free of template internals: it may only touch the DOM and the
 * attribute below.
 */

/** The walker's marker for the host's rail foot seat. */
const FOOT_SELECTOR = '[data-islands-part~="settings-area"]';
/** The property the stylesheets read, with the bare-account fallback. */
const FOOT_HEIGHT_PROPERTY = '--isl-foot-height';

/**
 * Start measuring the foot seat.
 *
 * @returns {() => void} teardown, which removes the published property.
 */
function installFootMeasure() {
  if (typeof document === 'undefined' || document.body === null) return () => {};

  const body = document.body;
  let foot = null;
  let frame = 0;
  let published = '';
  let resize = null;

  const publish = () => {
    frame = 0;
    const next = document.querySelector(FOOT_SELECTOR);
    if (next === null) {
      if (foot !== null) {
        resize?.disconnect();
        foot = null;
      }
      if (published !== '') {
        body.style.removeProperty(FOOT_HEIGHT_PROPERTY);
        published = '';
      }
      return;
    }
    if (foot !== next) {
      foot = next;
      resize?.disconnect();
      resize?.observe(foot);
    }
    const height = foot.getBoundingClientRect().height;
    // Windows hides the foot seat when the sidebar collapses. A hidden seat is
    // not an empty stack: keep the stylesheet fallback instead of anchoring
    // the gear to the canvas edge.
    if (height === 0) {
      if (published !== '') {
        body.style.removeProperty(FOOT_HEIGHT_PROPERTY);
        published = '';
      }
      return;
    }
    const value = `${Math.round(height)}px`;
    if (value !== published) {
      body.style.setProperty(FOOT_HEIGHT_PROPERTY, value);
      published = value;
    }
  };

  const schedule = () => {
    if (frame !== 0) return;
    frame = window.requestAnimationFrame(publish);
  };

  if (typeof ResizeObserver === 'function') resize = new ResizeObserver(schedule);

  // A part write means the seat appeared, moved or was replaced. The seat's
  // own box changes are the ResizeObserver's job, so this observer never sees
  // streaming conversation DOM.
  const mutation = new MutationObserver(schedule);
  mutation.observe(body, {
    attributes: true,
    attributeFilter: ['data-islands-part'],
    subtree: true,
  });
  window.addEventListener('resize', schedule);

  publish();

  return () => {
    if (frame !== 0) window.cancelAnimationFrame(frame);
    resize?.disconnect();
    mutation.disconnect();
    window.removeEventListener('resize', schedule);
    body.style.removeProperty(FOOT_HEIGHT_PROPERTY);
  };
}
    /**
 * Workspace footer panel controller.
 *
 * `sidebar.footer.action` is a wide seat at the bottom of the workspace island
 * (see `src/20-sidebar.css`). The host owns the seat and a plugin owns the
 * content; this module owns the container's *user state*: whether the panel is
 * collapsed, the height the user dragged it to, the height cap, and the two
 * skin-owned affordances — a click bar that toggles the panel and a thin
 * strip above it that resizes. Everything is published on the body as the
 * `data-islands-footer-*` attributes and the `--isl-footer-*` properties, so
 * the stylesheet stays declarative and only the DOM is touched here.
 *
 * Both affordances are `position: fixed` elements appended to `<body>` instead
 * of children of the host's `footerActions`: React owns that container, and
 * injecting nodes into it would be reconciled away on the next render.
 * A body-level overlay also escapes the footer's own scroll clip, so the bar
 * can mask scrolling content and the resize strip can sit above the seam.
 *
 * `build.mjs` inlines this file into `client.js` like the other host modules,
 * so it must stay free of template internals.
 */

/** The walker's marker for the host's contributed-footer seat. */
const FOOTER_SEAT_SELECTOR = '[data-islands-part~="footer-actions"]';
/** The host's outlet wrapper inside that seat. */
const FOOTER_SLOT_SELECTOR = '[data-slot="sidebar.footer.action"]';
/** Persisted `{ v, collapsed, height }`. */
const FOOTER_STORAGE_KEY = 'dsh-islands-ui:footer';
/** Bumped when the stored shape or its meaning changes. */
const FOOTER_STATE_VERSION = 2;
const FOOTER_COLLAPSED_ATTR = 'data-islands-footer-collapsed';
const FOOTER_EMPTY_ATTR = 'data-islands-footer-empty';
const FOOTER_HEIGHT_PROPERTY = '--isl-footer-height';
const FOOTER_MIN_PROPERTY = '--isl-footer-min';
const FOOTER_MAX_PROPERTY = '--isl-footer-max';
const FOOTER_HANDLE_CLASS = 'isl-footerHandle';
const FOOTER_RESIZE_CLASS = 'isl-footerResize';
/** Comfort baseline; a shorter guest keeps only its own height. */
const FOOTER_MIN_HEIGHT = 200;
/** A scrollbar for a few px of content is noise; grow to the content instead. */
const FOOTER_SLIVER_PX = 16;
/** Absolute cap; also capped to a share of the sidebar height. */
const FOOTER_MAX_PX = 800;
const FOOTER_MAX_SHARE = 0.45;
/** The resize strip sits this far above the bar, outside the button itself. */
const FOOTER_RESIZE_STRIP = 5;
/** Must match `.isl-footerHandle { height }`. */
const FOOTER_HANDLE_HEIGHT = 20;

/**
 * The height stored by a previous session. 1.2.x persisted the 200px drag
 * floor whenever a drag ended there; that value cannot be told apart from
 * "never dragged", and it is exactly what keeps a short footer padded to
 * 200px. Normalize it away once. A versioned 200px is a deliberate choice and
 * survives a reload.
 */
function footerStoredHeight(parsed) {
  const height = Number.isFinite(parsed?.height) ? Number(parsed.height) : null;
  if (parsed?.v !== FOOTER_STATE_VERSION && height !== null && height <= FOOTER_MIN_HEIGHT) {
    return null;
  }
  return height;
}

function readFooterState() {
  try {
    const raw = window.localStorage.getItem(FOOTER_STORAGE_KEY);
    if (raw === null) return { collapsed: false, height: null };
    const parsed = JSON.parse(raw);
    const collapsed = parsed?.collapsed === true;
    const height = footerStoredHeight(parsed);
    const state = { collapsed, height };
    // Stamp the current version so a later, deliberate 200px drag survives.
    if (parsed?.v !== FOOTER_STATE_VERSION) writeFooterState(state);
    return state;
  } catch {
    return { collapsed: false, height: null };
  }
}

function writeFooterState(state) {
  try {
    window.localStorage.setItem(
      FOOTER_STORAGE_KEY,
      JSON.stringify({ v: FOOTER_STATE_VERSION, collapsed: state.collapsed, height: state.height }),
    );
  } catch {
    /* private mode / quota: the state simply does not survive the reload */
  }
}

/**
 * The effective height cap: the absolute 800px ceiling or 45% of the sidebar,
 * whichever is smaller.
 */
function footerMaxHeight(sidebarHeight) {
  return sidebarHeight > 0
    ? Math.min(FOOTER_MAX_PX, Math.round(sidebarHeight * FOOTER_MAX_SHARE))
    : FOOTER_MAX_PX;
}

/**
 * The effective floor of the expanded seat: the 200px comfort baseline, or the
 * content's own natural height when that is shorter. The natural height already
 * contains the 20px click-bar gap and the 8px bottom inset, so a short guest
 * never gets padded with blank space. The cap wins on short sidebars.
 */
function footerMinHeight(contentHeight, sidebarHeight) {
  const cap = footerMaxHeight(sidebarHeight);
  const natural = contentHeight > 0 ? contentHeight : FOOTER_MIN_HEIGHT;
  return Math.min(FOOTER_MIN_HEIGHT, natural, cap);
}

/**
 * Clamp a requested footer height. The floor follows the content
 * (`footerMinHeight`), so dragging can never squash a short footer into the
 * old fixed 200px, and the 200px floor still yields to the cap on short
 * sidebars so the workspace is not crushed.
 */
function clampFooterHeight(value, sidebarHeight, contentHeight = FOOTER_MIN_HEIGHT) {
  const cap = footerMaxHeight(sidebarHeight);
  const floor = footerMinHeight(contentHeight, sidebarHeight);
  return Math.min(Math.max(value, floor), cap);
}

/**
 * The fixed height to publish, or `null` for `auto`.
 *
 * A stored height at the content floor is redundant when `auto` already equals
 * the content (a short guest). But when the content is taller than the floor
 * (the 200px baseline or the 45% cap), `auto` means the full content height:
 * keeping the fixed floor is what stops a bottom drag from snapping back to
 * the full content.
 */
function footerRenderedHeight(storedHeight, naturalHeight, sidebarHeight) {
  if (storedHeight === null) return null;
  const cap = footerMaxHeight(sidebarHeight);
  const floor = footerMinHeight(naturalHeight, sidebarHeight);
  if (floor >= naturalHeight && storedHeight <= floor) return null;
  const clamped = Math.ceil(clampFooterHeight(storedHeight, sidebarHeight, naturalHeight));
  // A scrollbar for a sliver of the last guest is just noise. Unless the cap
  // itself forces the scroll, grow to the content when the overflow is small.
  if (clamped < naturalHeight && naturalHeight <= cap && naturalHeight - clamped <= FOOTER_SLIVER_PX) {
    return Math.ceil(naturalHeight);
  }
  return clamped;
}

/**
 * Whether a footer seat holds a rendered guest.
 *
 * The host wraps its outlet and every guest in `display: contents` anchors, so
 * a guest that renders nothing (a launcher that only appears on its own state,
 * for example) still leaves a zero-height wrapper behind. Treat those wrappers
 * as transparent: only a real element — or text — counts as content.
 *
 * Presence, not geometry, decides: the empty state hides the seat, and a guest
 * mounting afterwards then has zero-size children, so a rect test would keep
 * the seat hidden forever. A child set to `display: none` is still empty.
 *
 * @param root - the seat's `[data-slot]` outlet, or the seat without one.
 * @param readStyle - computed-style reader, injectable for tests.
 * @returns whether the seat has content to show.
 */
function footerSlotHasContent(root, readStyle = (element) => getComputedStyle(element)) {
  if (root == null) return false;
  // Only text owned by a visible node counts: `textContent` would also read the
  // text of a `display: none` child and keep an empty footer open.
  const hasText = (node) => node.nodeType === 3 && String(node.data ?? '').trim() !== '';
  const visit = (element) => {
    const { display } = readStyle(element);
    if (display === 'none') return false;
    if (display !== 'contents') return true;
    for (const node of element.childNodes ?? []) {
      if (hasText(node)) return true;
      if (node.nodeType === 1 && visit(node)) return true;
    }
    return false;
  };
  for (const node of root.childNodes ?? []) {
    if (hasText(node)) return true;
    if (node.nodeType === 1 && visit(node)) return true;
  }
  return false;
}

/**
 * Install the workspace footer panel.
 *
 * @returns {() => void} teardown that restores the host's default footer.
 */
function installFooterPanel() {
  if (typeof document === 'undefined' || document.body === null) return () => {};

  const body = document.body;
  const state = readFooterState();
  let seat = null;
  let handle = null;
  let resize = null;
  let seatObserver = null;
  let bodyObserver = null;
  let langObserver = null;
  let seatResize = null;
  let emptyFrame = 0;
  let placeFrame = 0;
  let drag = null;
  let lastToggle = 0;

  const seatHeight = () => (seat === null ? 0 : seat.getBoundingClientRect().height);

  const rootHeight = () => {
    const root = seat?.closest('[data-islands-part~="sidebar-root"]');
    return root?.getBoundingClientRect().height ?? 0;
  };

  /**
   * The seat's natural height: flow content plus the seat's own vertical
   * padding and row gap. `sidebar.footer.action` is `display: contents`, so its
   * guests are the seat's flex items; recurse through such wrappers instead of
   * reading their zero-height box. Only called when a height has to be clamped
   * (a restored height or the start of a drag), never per frame.
   */
  const measureNatural = () => {
    if (seat === null) return FOOTER_MIN_HEIGHT;
    const style = getComputedStyle(seat);
    const rowGap = parseFloat(style.rowGap) || 0;
    let total = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    let items = 0;
    const visit = (element) => {
      const childStyle = getComputedStyle(element);
      if (childStyle.display === 'none') return;
      if (childStyle.position === 'absolute' || childStyle.position === 'fixed') return;
      if (childStyle.display === 'contents') {
        for (const child of element.children) visit(child);
        return;
      }
      total +=
        element.getBoundingClientRect().height +
        (parseFloat(childStyle.marginTop) || 0) +
        (parseFloat(childStyle.marginBottom) || 0);
      items += 1;
    };
    const root = seat.querySelector(FOOTER_SLOT_SELECTOR) ?? seat;
    for (const child of root.children) visit(child);
    return total + rowGap * Math.max(0, items - 1);
  };

  /** Natural height, reusing the drag-start measurement during a gesture. */
  const naturalHeight = () => (drag === null ? measureNatural() : drag.content);

  const clampHeight = (value, natural = naturalHeight()) =>
    clampFooterHeight(value, rootHeight(), natural);

  /**
   * Publish the CSS floor. Re-measuring during a drag would read layout every
   * pointer move, so the gesture reuses the height captured at drag start.
   * Returns the unrounded floor so `publish` can tell a meaningful stored
   * height from one that merely sits at the content floor.
   */
  const publishMin = (natural = naturalHeight(), sidebar = rootHeight()) => {
    const floor = footerMinHeight(natural, sidebar);
    body.style.setProperty(FOOTER_MIN_PROPERTY, `${Math.ceil(floor)}px`);
    return floor;
  };

  /** The footer is hidden when the sidebar is in its collapsed rail. */
  const onRail = () =>
    seat === null ? false : seat.closest('[data-islands-part~="sidebar-collapsed"]') !== null;

  /** The host sets documentElement.lang (zh-CN / en), so follow it. */
  const footerLabel = () =>
    (document.documentElement.lang || 'en').toLowerCase().startsWith('zh') ? '底部栏' : 'Footer';

  const place = () => {
    placeFrame = 0;
    if (handle === null) return;
    if (seat === null) {
      handle.hidden = true;
      if (resize !== null) resize.hidden = true;
      return;
    }
    const empty = body.hasAttribute(FOOTER_EMPTY_ATTR);
    const workspaceCollapsed = body.hasAttribute('data-islands-workspace-collapsed');
    const rect = seat.getBoundingClientRect();
    const visible = !empty && !onRail() && !workspaceCollapsed && rect.width > 0 && rect.height > 0;
    handle.hidden = !visible;
    if (resize !== null) resize.hidden = !visible || state.collapsed;
    if (!visible) return;
    const style = getComputedStyle(seat);
    const padLeft = parseFloat(style.paddingLeft) || 0;
    const padRight = parseFloat(style.paddingRight) || 0;
    // The horizontal inset is the footer's own padding in both states, so the
    // bar keeps one width instead of jumping wider when the panel collapses.
    // Collapsed adds a 1px vertical inset to keep the island's bottom border
    // visible instead of covering it.
    const verticalInset = state.collapsed ? 1 : 0;
    const left = rect.left + padLeft;
    const width = Math.max(0, rect.width - padLeft - padRight);
    handle.style.left = `${left}px`;
    handle.style.top = `${rect.top + verticalInset}px`;
    handle.style.width = `${width}px`;
    handle.style.height = state.collapsed ? `${FOOTER_HANDLE_HEIGHT - verticalInset * 2}px` : '';
    if (resize !== null && !state.collapsed) {
      resize.style.left = `${left}px`;
      resize.style.top = `${rect.top - FOOTER_RESIZE_STRIP}px`;
      resize.style.width = `${width}px`;
      resize.style.height = `${FOOTER_RESIZE_STRIP}px`;
    }
  };

  const schedulePlace = () => {
    if (placeFrame !== 0) return;
    placeFrame = window.requestAnimationFrame(place);
  };

  const publish = () => {
    body.toggleAttribute(FOOTER_COLLAPSED_ATTR, state.collapsed);
    const natural = naturalHeight();
    const sidebar = rootHeight();
    publishMin(natural, sidebar);
    body.style.setProperty(FOOTER_MAX_PROPERTY, `${footerMaxHeight(sidebar)}px`);
    const rendered = footerRenderedHeight(state.height, natural, sidebar);
    if (rendered === null) body.style.removeProperty(FOOTER_HEIGHT_PROPERTY);
    else body.style.setProperty(FOOTER_HEIGHT_PROPERTY, `${rendered}px`);
    if (handle !== null) {
      handle.setAttribute('aria-expanded', state.collapsed ? 'false' : 'true');
      handle.setAttribute('aria-label', footerLabel());
    }
    schedulePlace();
  };

  const persist = () => writeFooterState({ collapsed: state.collapsed, height: state.height });

  const setCollapsed = (collapsed) => {
    state.collapsed = collapsed;
    persist();
    publish();
  };

  const applyHeight = (value) => {
    state.height = Math.round(clampHeight(value));
    publish();
  };

  const hasContent = () => {
    if (seat === null) return false;
    // Older shells have no [data-slot] anchor; there the guests are the seat's
    // direct children.
    return footerSlotHasContent(seat.querySelector(FOOTER_SLOT_SELECTOR) ?? seat);
  };

  const updateEmpty = () => {
    emptyFrame = 0;
    // Toggle first: a hidden seat measures as zero, so removing the empty
    // marker before measuring is what lets a newly mounted guest report its
    // real height.
    body.toggleAttribute(FOOTER_EMPTY_ATTR, !hasContent());
    // Publish, not just the floor: the rendered height also follows content
    // changes (a sliver may grow, a shrunk guest may reveal a stored height).
    publish();
  };

  const scheduleEmpty = () => {
    if (emptyFrame !== 0) return;
    emptyFrame = window.requestAnimationFrame(updateEmpty);
  };

  const onClick = () => {
    // Some pointer stacks deliver both the pointer click and a synthetic
    // click; swallow the duplicate so one press is one toggle.
    const now = Date.now();
    if (now - lastToggle < 200) return;
    lastToggle = now;
    setCollapsed(!state.collapsed);
  };

  const onResizeDown = (event) => {
    if (event.button !== 0 || seat === null) return;
    // Measure once for the whole gesture: the drag floor follows the content,
    // so a short footer can be pulled back down to its own height.
    drag = {
      id: event.pointerId,
      startY: event.clientY,
      startHeight: seatHeight(),
      content: measureNatural(),
    };
    resize.classList.add('is-dragging');
    handle?.classList.add('is-dragging');
    resize.setPointerCapture?.(event.pointerId);
    resize.addEventListener('pointermove', onResizeMove);
    resize.addEventListener('pointerup', onResizeUp);
    resize.addEventListener('pointercancel', onResizeUp);
    event.preventDefault();
  };

  const onResizeMove = (event) => {
    if (drag === null || event.pointerId !== drag.id) return;
    const delta = event.clientY - drag.startY;
    if (delta === 0) return;
    // The footer is bottom-anchored, so dragging its top edge up grows it.
    applyHeight(drag.startHeight - delta);
  };

  const onResizeUp = () => {
    if (drag === null) return;
    resize.classList.remove('is-dragging');
    handle?.classList.remove('is-dragging');
    resize.removeEventListener('pointermove', onResizeMove);
    resize.removeEventListener('pointerup', onResizeUp);
    resize.removeEventListener('pointercancel', onResizeUp);
    drag = null;
    persist();
  };

  const ensureHandle = () => {
    if (handle === null) {
      handle = document.createElement('button');
      handle.type = 'button';
      handle.className = FOOTER_HANDLE_CLASS;
      // The product icon sprite spends one symbol per glyph; referencing it
      // keeps this affordance on the same artwork (and the same theme icon
      // replacements) as every other chevron in the app. The controller is a
      // plain DOM module with no React, so it writes the same `<svg><use>`
      // shape the primitives components render: the symbol carries the
      // viewBox, so the outer element only sets the pixel size.
      handle.innerHTML =
        '<svg width="12" height="12" aria-hidden="true"><use href="#dsw-icon-chevron-up-outline-regular"></use></svg>';
      handle.addEventListener('click', onClick);
      handle.hidden = true;
    }
    if (handle.parentElement !== body) body.appendChild(handle);
    if (seat !== null) {
      if (!seat.id) seat.id = 'isl-footer-seat';
      handle.setAttribute('aria-controls', seat.id);
    }
    if (resize === null) {
      resize = document.createElement('div');
      resize.className = FOOTER_RESIZE_CLASS;
      resize.setAttribute('aria-hidden', 'true');
      resize.addEventListener('pointerdown', onResizeDown);
      resize.hidden = true;
    }
    if (resize.parentElement !== body) body.appendChild(resize);
    publish();
  };

  const observeSeat = () => {
    seatObserver?.disconnect();
    seatResize?.disconnect();
    if (seat === null) return;
    seatObserver = new MutationObserver(scheduleEmpty);
    // The empty state hides the seat with `display: none`, and a ResizeObserver
    // stays silent under a hidden subtree — so this observer is the only way a
    // guest that mounts later can bring the seat back. Watch every attribute and
    // text change rather than a whitelist: a guest may flip its own visibility
    // through a `data-*`/`aria-*` attribute, and a missed mutation would hide
    // the footer for good. The callback is rAF-coalesced and the check is cheap.
    seatObserver.observe(seat, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
    if (typeof ResizeObserver === 'function') {
      seatResize = new ResizeObserver(() => {
        schedulePlace();
        scheduleEmpty();
      });
      seatResize.observe(seat);
    }
    scheduleEmpty();
    schedulePlace();
  };

  const locate = () => {
    const next = document.querySelector(FOOTER_SEAT_SELECTOR);
    if (next === seat) return;
    seat = next;
    observeSeat();
  };

  const onBodyAttributeChange = (records) => {
    let parts = false;
    let layout = false;
    for (const record of records) {
      if (record.attributeName === 'data-islands-part') parts = true;
      if (record.attributeName === 'data-islands-workspace-collapsed') layout = true;
      if (record.attributeName === 'data-sidebar-drawer') layout = true;
    }
    if (parts) {
      locate();
      ensureHandle();
    }
    if (parts || layout) {
      schedulePlace();
      scheduleEmpty();
    }
  };

  const onResize = () => {
    publish();
    schedulePlace();
  };

  langObserver = new MutationObserver(publish);
  langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  bodyObserver = new MutationObserver(onBodyAttributeChange);
  bodyObserver.observe(body, {
    attributes: true,
    attributeFilter: ['data-islands-part', 'data-islands-workspace-collapsed', 'data-sidebar-drawer'],
    subtree: true,
  });

  // The narrow workspace drawer opens/closes with a transform, which does not
  // resize the seat. Reposition after the drawer's transition settles.
  const onTransitionEnd = (event) => {
    if (event.target instanceof Element && event.target.closest('[data-islands-part~="layout-frame"], [data-islands-part~="sidebar-root"]')) {
      schedulePlace();
    }
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', schedulePlace, true);
  document.addEventListener('transitionend', onTransitionEnd, true);

  locate();
  ensureHandle();
  publish();
  scheduleEmpty();

  return () => {
    window.cancelAnimationFrame(placeFrame);
    window.cancelAnimationFrame(emptyFrame);
    seatObserver?.disconnect();
    seatResize?.disconnect();
    bodyObserver?.disconnect();
    langObserver?.disconnect();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', schedulePlace, true);
    document.removeEventListener('transitionend', onTransitionEnd, true);
    handle?.remove();
    resize?.remove();
    body.removeAttribute(FOOTER_COLLAPSED_ATTR);
    body.removeAttribute(FOOTER_EMPTY_ATTR);
    body.style.removeProperty(FOOTER_HEIGHT_PROPERTY);
    body.style.removeProperty(FOOTER_MIN_PROPERTY);
    body.style.removeProperty(FOOTER_MAX_PROPERTY);
  };
}
    /**
 * Host collapse policy.
 *
 * The skin keeps the host sidebar expanded in both states; the host can still
 * enter `data-sidebar-collapsed` on its own — below the 1024px breakpoint, on
 * a viewport resize, or when the right panel opens on a narrow frame. The
 * conversion must not treat those automatic collapses as the user pressing
 * ⌘B: toggling the skin state there flips the workspace the user explicitly
 * collapsed. Only a collapse with no auto context is a user gesture.
 *
 * `build.mjs` inlines this file into `client.js`; unit tests import it from
 * source.
 */

/** The host's own narrow breakpoint (`SIDEBAR_AUTO_COLLAPSE` in ui-layout). */
const HOST_NARROW_MAX = 1024;
/** How long after a viewport resize the host collapse is considered automatic. */
const RESIZE_GRACE_MS = 300;

/**
 * What the skin should do with its own collapse state for a host collapse.
 *
 * @param {object} input
 * @param {boolean} input.skinEnabled - the skin is on (`body[data-islands-ui]`).
 * @param {boolean} input.drawer - the host is in its narrow drawer mode.
 * @param {number} input.width - viewport width.
 * @param {boolean} input.recentResize - a resize happened within the grace window.
 * @param {boolean} input.skinCollapsed - the skin's workspace is currently hidden.
 * @returns {'ignore' | 'clear' | 'collapse' | 'expand'}
 *   ignore: skin off, do nothing;
 *   clear: drawer mode owns the state, show the workspace;
 *   collapse: hide the workspace (automatic collapse, or the user collapsed it);
 *   expand: the user asked to expand while the skin was collapsed.
 */
function hostCollapseAction({ skinEnabled, drawer, width, recentResize, skinCollapsed }) {
  if (!skinEnabled) return 'ignore';
  if (drawer) return 'clear';
  if (width < HOST_NARROW_MAX || recentResize) return 'collapse';
  return skinCollapsed ? 'expand' : 'collapse';
}
    /**
 * Compatibility gate for the Islands UI skin.
 *
 * The plugin's own chrome is plain React and keeps rendering no matter what
 * DSH does, while every layout rule is keyed to host contracts and skin parts.
 * A renamed anchor therefore yields a half-skinned, overlapping UI instead of
 * a clean fallback, so a mismatched build must stay on the untouched default.
 *
 * Everything here is injected (`doc`, `win`, `now`, the contract probe and the
 * callbacks), which keeps the state machine free of template internals and
 * unit testable from source — the same split as `collapse.js`.
 *
 * Timeline, and why it is shaped this way:
 *   1. the shell mounts *after* the skin boots, and a cold start can take
 *      seconds, so slowness must never be read as a rename — the gate waits
 *      for the root slot up to `timeout`;
 *   2. once it is there, the frame parts get `partGrace` to commit; only their
 *      absence after that counts as a mismatch;
 *   3. a failed gate keeps watching for `healWindow` and turns the skin on by
 *      itself if the anchors arrive late;
 *   4. every deadline is measured on *visible* time and the notice is only
 *      shown to a visible window — a hidden or minimised window throttles
 *      timers (rAF stops outright), and judging it there used to disable the
 *      skin for a user who could not see why.
 */

const COMPAT_TIMING = Object.freeze({
  /** Poll cadence while the gate waits for the shell. */
  poll: 100,
  /** No root slot at all after this long (visible time): the shell never mounted. */
  timeout: 10000,
  /** Root slot present but the frame parts never followed: a rename, not slowness. */
  partGrace: 1500,
  /** Hold the notice back this long so a mount that merely ran late is silent. */
  toastDelay: 1500,
  /** Keep watching a failed gate this long (visible time); a late mount may heal it. */
  healWindow: 60000,
  healInterval: 400,
});

/**
 * @param {object} deps
 * @param {Document} deps.doc            page to observe; only `visibilityState`,
 *                                       `querySelector` and the visibility event are read
 * @param {Window} deps.win              timer host
 * @param {() => string[]} deps.missingAnchors contract probe (empty = the build matches)
 * @param {string} deps.rootSlot         selector that only exists once the shell mounted
 * @param {(state: {status: 'ok'|'missing', missing: string[]}) => void} deps.publish
 * @param {() => boolean} deps.readStored whether the user wants the skin at all
 * @param {() => void} deps.showToast
 * @param {() => void} deps.dismissToast idempotent; a no-op when nothing is on screen
 * @param {() => void} deps.activate
 * @param {(message: string, detail: object) => void} [deps.warn]
 * @param {(message: string) => void} [deps.info]
 * @param {() => number} [deps.now]      injectable clock (tests drive it)
 * @param {Partial<typeof COMPAT_TIMING>} [deps.timing]
 * @returns {{ start: () => void, stop: () => void }}
 */
function createCompatGate(deps) {
  const timing = { ...COMPAT_TIMING, ...(deps.timing ?? {}) };
  const doc = deps.doc;
  const win = deps.win;
  const now = deps.now ?? (() => Date.now());
  const warn = deps.warn ?? (() => {});
  const info = deps.info ?? (() => {});

  let timer = null;
  let toastTimer = null;
  /** 'pending' while waiting, then 'ok' or 'missing' — never back to pending. */
  let decision = 'pending';
  let mountedAt = null;
  let failedAt = 0;
  /** Wall-clock milliseconds spent hidden, so deadlines only burn visible time. */
  let paused = 0;
  let hiddenAt = doc.visibilityState === 'hidden' ? now() : null;
  let pendingToast = false;
  let stopped = false;

  const startedAt = now();

  /** Visible-time clock: frozen while the page is hidden. */
  const clock = () => (hiddenAt === null ? now() : hiddenAt) - paused;

  const clearTimers = () => {
    if (timer !== null) win.clearTimeout(timer);
    if (toastTimer !== null) win.clearTimeout(toastTimer);
    timer = null;
    toastTimer = null;
  };

  const schedule = (run, ms) => {
    if (stopped) return;
    if (timer !== null) win.clearTimeout(timer);
    timer = win.setTimeout(run, ms);
  };

  const showToast = () => {
    if (decision !== 'missing') return;
    // A hidden window would create the notice, never show it and then run its
    // auto-dismiss: keep it owed until someone is actually looking.
    if (doc.visibilityState === 'hidden') {
      pendingToast = true;
      return;
    }
    pendingToast = false;
    deps.showToast();
  };

  const fail = (missing) => {
    if (decision !== 'pending') return;
    decision = 'missing';
    failedAt = clock();
    deps.publish({ status: 'missing', missing });
    warn('[islands-ui] host contracts missing; the skin stayed off:', { missing });
    // Someone who already switched the skin off does not need a popup; the
    // settings page still carries the explanation.
    if (deps.readStored()) {
      if (toastTimer !== null) win.clearTimeout(toastTimer);
      toastTimer = win.setTimeout(() => {
        toastTimer = null;
        showToast();
      }, timing.toastDelay);
    }
    schedule(heal, timing.healInterval);
  };

  const pass = () => {
    if (decision === 'ok') return;
    const recovered = decision === 'missing';
    decision = 'ok';
    clearTimers();
    deps.publish({ status: 'ok', missing: [] });
    if (recovered) {
      // The notice may already be on screen; the skin is about to cover the
      // same surface, so take it down rather than leave it stranded.
      deps.dismissToast();
      info('[islands-ui] host contracts arrived after the gate gave up; the skin turned itself back on');
    }
    deps.activate();
  };

  function heal() {
    timer = null;
    if (stopped || decision !== 'missing') return;
    if (deps.missingAnchors().length === 0) {
      pass();
      return;
    }
    if (clock() - failedAt > timing.healWindow) return;
    schedule(heal, timing.healInterval);
  }

  function tick() {
    timer = null;
    if (stopped || decision !== 'pending') return;
    const missing = deps.missingAnchors();
    if (missing.length === 0) {
      pass();
      return;
    }
    if (doc.querySelector(deps.rootSlot) !== null) {
      // The shell mounted: give its parts the rest of the commit to show up,
      // then treat their absence as a renamed build. Note that `#root` having
      // any child is NOT this signal — the boot skeleton renders there
      // seconds before the shell does.
      if (mountedAt === null) mountedAt = clock();
      if (clock() - mountedAt >= timing.partGrace) {
        fail(missing);
        return;
      }
    } else if (clock() - startedAt >= timing.timeout) {
      fail(missing);
      return;
    }
    schedule(tick, timing.poll);
  }

  const onVisibility = () => {
    if (stopped) return;
    if (doc.visibilityState === 'hidden') {
      if (hiddenAt === null) hiddenAt = now();
      return;
    }
    if (hiddenAt !== null) {
      paused += now() - hiddenAt;
      hiddenAt = null;
    }
    // Waking up after a long hidden stretch: decide immediately instead of
    // waiting out a timer the browser throttled to the next minute.
    if (pendingToast) showToast();
    if (decision === 'pending') schedule(tick, 0);
    else if (decision === 'missing') schedule(heal, 0);
  };

  return {
    start() {
      doc.addEventListener('visibilitychange', onVisibility);
      schedule(tick, 0);
    },
    stop() {
      stopped = true;
      clearTimers();
      doc.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
    /**
 * Runtime yield policy: when the skin should step aside, and when it may return.
 *
 * The skin's layout premise is that the host sidebar stays expanded. Another
 * plugin that owns the shell can meanwhile ask the host to collapse the very
 * same sidebar, and answer every expand with another collapse: measured on
 * 0.2.2-rc.5 with ds-bot in Bot mode, the two trade the sidebar about once a
 * second, and on a build where the trade closes inside one task it freezes the
 * page instead. Neither side is broken on its own, so the skin is the one that
 * has to give way.
 *
 * Deciding *that* cannot live in a timer: a synchronous trade never returns to
 * the event loop, so a `setTimeout` verdict would never run. The counter is
 * therefore fed from the collapse observer itself, on the same synchronous path
 * that does the conversion, and the yield happens from inside that path.
 *
 * Counting only the attribute's *appearance* is enough, and needs no
 * self-filtering: the skin only ever removes `data-sidebar-collapsed` (it
 * expands the sidebar), so an appearance always came from someone else.
 *
 * Everything here is injected (`now`, timers, the collapse probe and the
 * apply/publish callbacks), which keeps the machine free of template internals
 * and unit testable from source — the same split as `collapse.js`.
 *
 * Timing, and why it is shaped this way:
 *   1. a user who presses ⌘B twice in a row must not be read as a fight, so it
 *      takes `strikes` collapses inside `window` before the skin stands down;
 *   2. every attempt waits for the attribute to stay gone for a while, so an
 *      ongoing fight is never probed in the middle of itself. The waits form a
 *      short ladder (500ms, 1s, 1.5s) rather than one long fixed wait: the
 *      counterpart re-collapses 240-280ms after every restore, so half a second
 *      already separates "still fighting" from "done", and someone who just
 *      left Bot mode gets their skin back almost at once;
 *   3. three failed attempts mean this is persistent rather than a race, so the
 *      guard asks the user (`onPrompt`) instead of trading silently. Holding on
 *      a slow `holdGap` afterwards keeps recovery alive if the other side does
 *      eventually leave, without flickering every second until then;
 *   4. surviving one whole window resets the ladder, so a single recovery does
 *      not leave the skin slow to come back for the rest of the session.
 */

const YIELD_TIMING = Object.freeze({
  /** Collapses inside this window count as one contention. */
  window: 3000,
  /** Collapses within the window that stand the skin down. */
  strikes: 3,
  /** How long the attribute must stay gone before attempts 1, 2, 3… */
  ladder: Object.freeze([500, 1000, 1500]),
  /** Wait between attempts once the ladder is used up. */
  holdGap: 30000,
  /** Consecutive failed attempts that make this worth telling the user about. */
  promptAfter: 3,
  /** A hidden window throttles timers; look again later instead of probing. */
  hiddenRetry: 5000,
});

/**
 * @param {object} deps
 * @param {() => number} [deps.now]        injectable clock (tests drive it)
 * @param {(run: () => void, ms: number) => unknown} deps.schedule timer host
 * @param {(id: unknown) => void} deps.cancel           timer host
 * @param {(active: boolean) => void} deps.apply       attach/detach the skin
 * @param {() => boolean} deps.read                    is the host still collapsed?
 * @param {() => boolean} [deps.isHidden]              page hidden?
 * @param {(state: {status: string, since: number|null, attempts: number}) => void} [deps.onChange]
 * @param {(state: {attempts: number}) => void} [deps.onPrompt]  three failures and counting
 * @param {Partial<typeof YIELD_TIMING>} [deps.timing]
 * @returns {{
 *   observe: (collapsed: boolean, now?: number) => 'convert'|'skip',
 *   retry: (now?: number) => boolean,
 *   wake: (now?: number) => void,
 *   snapshot: () => {status: string, since: number|null, attempts: number},
 *   stop: () => void,
 * }}
 */
function createYieldGuard(deps) {
  const timing = { ...YIELD_TIMING, ...(deps.timing ?? {}) };
  const ladder = [...(timing.ladder ?? YIELD_TIMING.ladder)];
  const now = deps.now ?? (() => Date.now());
  const schedule = deps.schedule;
  const cancel = deps.cancel;
  const apply = deps.apply;
  const read = deps.read;
  const isHidden = deps.isHidden ?? (() => false);
  const onChange = deps.onChange ?? (() => {});
  const onPrompt = deps.onPrompt ?? (() => {});

  /** 'active' while the skin shows, 'yielded' while it stands down. */
  let state = 'active';
  /** Collapse timestamps still inside the current window. */
  let strikes = [];
  /** When the attribute was first seen gone, while yielded. */
  let absenceSince = null;
  /** When the skin last stood down. */
  let yieldedSince = null;
  /** Failed attempts since the last recovery; drives the wait and the prompt. */
  let attempts = 0;
  /** While set, a yield counts as a failed attempt. */
  let probationSince = null;
  /** The prompt fires once per hold, not once per failed attempt. */
  let prompted = false;
  let timer = null;
  let stopped = false;

  const snapshot = () => ({ status: state, since: yieldedSince, attempts });

  /** Wait before attempt `attempts + 1` once the sidebar has settled. */
  const waitBefore = (count) =>
    count < ladder.length ? ladder[count] : timing.holdGap;

  const clearTimer = () => {
    if (timer !== null) cancel(timer);
    timer = null;
  };

  /** Re-arm the probe from the current absence. */
  function arm(t) {
    clearTimer();
    if (stopped || state !== 'yielded') return;
    if (absenceSince === null) return;
    timer = schedule(() => probe(now()), Math.max(0, absenceSince + waitBefore(attempts) - t));
  }

  function settle(t) {
    timer = null;
    if (stopped || state !== 'active' || probationSince === null) return;
    const elapsed = t - probationSince;
    if (elapsed < timing.window) {
      timer = schedule(() => settle(now()), timing.window - elapsed);
      return;
    }
    // A whole window without a strike: the contention is over.
    probationSince = null;
    if (attempts !== 0 || prompted) {
      attempts = 0;
      prompted = false;
      onChange(snapshot());
    }
  }

  function standDown(t, fromProbation) {
    if (fromProbation) attempts += 1;
    state = 'yielded';
    strikes = [];
    absenceSince = null;
    probationSince = null;
    yieldedSince = t;
    clearTimer();
    apply(false);
    onChange(snapshot());
    if (fromProbation && attempts >= timing.promptAfter && !prompted) {
      prompted = true;
      onPrompt(snapshot());
    }
  }

  function probe(t) {
    timer = null;
    if (stopped || state !== 'yielded') return;
    if (read()) {
      // Collapsed again while waiting: the wait clock starts over.
      absenceSince = null;
      return;
    }
    if (isHidden()) {
      timer = schedule(() => probe(now()), timing.hiddenRetry);
      return;
    }
    state = 'active';
    strikes = [];
    yieldedSince = null;
    probationSince = t;
    apply(true);
    onChange(snapshot());
    timer = schedule(() => settle(now()), timing.window);
  }

  return {
    /**
     * Feed one observation of the host attribute. `convert` means the caller
     * may run its normal collapse conversion; `skip` means leave it alone.
     */
    observe(collapsed, at) {
      if (stopped) return 'skip';
      const t = typeof at === 'number' ? at : now();
      if (collapsed) {
        if (state === 'yielded') {
          // Still being collapsed while standing down: keep the wait clock off.
          absenceSince = null;
          clearTimer();
          return 'skip';
        }
        strikes = strikes.filter((stamp) => t - stamp < timing.window);
        strikes.push(t);
        if (strikes.length >= timing.strikes) {
          standDown(t, probationSince !== null);
          return 'skip';
        }
        return 'convert';
      }
      if (state === 'yielded') {
        if (absenceSince === null) absenceSince = t;
        arm(t);
      }
      return 'skip';
    },

    /** The settings page's and the toast's "try again": never waits. */
    retry(at) {
      if (stopped || state !== 'yielded' || read()) return false;
      probe(typeof at === 'number' ? at : now());
      return state === 'active';
    },

    /** Re-evaluate after the page became visible again. */
    wake(at) {
      if (stopped || state !== 'yielded') return;
      arm(typeof at === 'number' ? at : now());
    },

    snapshot,

    stop() {
      stopped = true;
      clearTimer();
    },
  };
}
    const PLUGIN_VERSION = "1.3.0";
    const CSS = "/* ---- 00-tokens.css ---- */\n/* ==========================================================================\n   Islands UI · 00 tokens\n   One source of truth for the skin. Every rule below reads these variables,\n   so light/dark, radius, elevation and spacing are changed in one place.\n   `--dsw-*` aliases are re-pointed at the Islands scale so shipped components\n   inherit the new language without per-component overrides.\n   ========================================================================== */\n\nbody[data-islands-ui] {\n  /* Canvas: the unified background all islands float on. */\n  --isl-canvas: #f7f7f7;\n  --isl-canvas-veil: rgba(232, 234, 239, 0.72);\n  /* Island surfaces. */\n  --isl-surface: #ffffff;\n  --isl-surface-muted: #f3f5f8;\n  --isl-surface-sunken: #eceef3;\n  /* Hairlines: Islands uses tinted, very quiet borders. */\n  --isl-border-soft: rgba(17, 24, 39, 0.06);\n  --isl-border: rgba(17, 24, 39, 0.09);\n  --isl-border-strong: rgba(17, 24, 39, 0.14);\n  --isl-hover: rgba(17, 24, 39, 0.055);\n  --isl-active: rgba(17, 24, 39, 0.09);\n  --isl-accent: #4176e6;\n  /* Rail hover label: an inverted chip on light canvases. */\n  --isl-tooltip-bg: #17181b;\n  --isl-tooltip-fg: #ffffff;\n  --isl-tooltip-ring: transparent;\n  --isl-tooltip-shadow:\n    0 2px 6px rgba(17, 24, 39, 0.16), 0 10px 24px -12px rgba(17, 24, 39, 0.4);\n  /* Geometry. */\n  --isl-radius-xl: 20px;\n  --isl-radius-lg: 16px;\n  --isl-radius-md: 12px;\n  --isl-radius-sm: 8px;\n  --isl-gap: 5px;\n  --isl-topbar-height: 40px;\n  /* Extra chrome above the app top bar (the Windows title bar). */\n  --isl-chrome-top: 0px;\n  --isl-rail-width: 48px;\n  /* The collapsed track is the rail column by definition. */\n  --isl-rail-collapsed-width: var(--isl-rail-width);\n  /* Rail foot band: the space between the measured foot stack and the gear,\n     and between the gear and the update entry. */\n  --isl-foot-gap: 20px;\n  --isl-update-gap: 8px;\n  /* Elevation: a hairline ring plus one soft, deep shadow. */\n  --isl-shadow-island: none;\n  --isl-shadow-float:\n    0 0 0 1px rgba(17, 24, 39, 0.05), 0 10px 24px -10px rgba(17, 24, 39, 0.14),\n    0 28px 64px -32px rgba(17, 24, 39, 0.3);\n\n  /* ---- DSH alias layer -------------------------------------------------- */\n  --dsw-alias-bg-base: var(--isl-surface);\n  --dsw-alias-bg-layer-1: var(--isl-surface);\n  --dsw-alias-bg-layer-2: var(--isl-surface);\n  --dsw-alias-bg-layer-3: var(--isl-surface-muted);\n  --dsw-alias-bg-overlay: var(--isl-surface);\n  --dsw-alias-bg-module-platform: var(--isl-surface-muted);\n  --dsw-alias-bg-multi-select: var(--isl-surface-muted);\n  --dsw-alias-bg-skeleton: rgba(17, 24, 39, 0.06);\n  --dsw-specific-sidebar-fill: var(--isl-surface);\n  --dsw-specific-input-major: var(--isl-surface);\n  --dsw-specific-selector: var(--isl-surface-muted);\n  --dsw-specific-tip: var(--isl-surface-muted);\n  --dsw-specific-bubble: var(--isl-surface-muted);\n  --dsw-specific-bubble-highlight: #eef1f6;\n  --dsw-specific-sidebar-nav-item-active: var(--isl-surface-muted);\n  --dsw-specific-sidebar-nav-item-active-accent: color-mix(\n    in srgb,\n    var(--dsw-alias-state-business-primary) 16%,\n    transparent\n  );\n  --dsw-specific-menu: color-mix(in srgb, var(--isl-surface) 90%, transparent);\n  --dsw-alias-menu-group-header-fill: color-mix(in srgb, var(--isl-surface-muted) 92%, transparent);\n  --dsw-alias-markdown-code-block: var(--isl-surface-muted);\n  --dsw-alias-markdown-code-block-banner: var(--isl-surface-muted);\n  --dsw-alias-markdown-inline-code: var(--isl-surface-muted);\n  --dsw-alias-markdown-tag: var(--isl-surface-muted);\n  --dsw-alias-settings-card-fill: color-mix(in srgb, var(--isl-surface-muted) 68%, var(--isl-surface));\n  --dsw-alias-settings-card-stroke: var(--isl-border-soft);\n  --dsw-alias-border-l1: var(--isl-border-soft);\n  --dsw-alias-border-l2: var(--isl-border-soft);\n  --dsw-alias-border-l3: var(--isl-border);\n  --dsw-alias-border-l4: var(--isl-border-strong);\n  --dsw-alias-interactive-bg-hover: var(--isl-hover);\n  --dsw-alias-interactive-bg-active: var(--isl-active);\n  --dsw-alias-interactive-bg-hover-solid: var(--isl-surface-muted);\n  --dsw-alias-button-elevated-fill: var(--isl-surface);\n  --dsw-alias-button-floating-fill: var(--isl-surface);\n  --dsw-alias-button-floating-hover: var(--isl-surface-muted);\n  --dsw-radius-xs: 6px;\n  --dsw-radius-sm: 8px;\n  --dsw-radius-md: 10px;\n  --dsw-radius-lg: 14px;\n  --dsw-radius-xl: 18px;\n  --dsw-radius-panel: 20px;\n  --dsw-menu-backdrop-filter: blur(18px) saturate(140%);\n  --dsw-mask-blur: blur(3px);\n  --dsw-alias-bg-mask-1: rgba(107, 114, 128, 0.3);\n  --dsw-alias-bg-mask-2: rgba(107, 114, 128, 0.18);\n\n  background-color: var(--isl-canvas) !important;\n}\n\n/* Elevation tokens are declared on `body, body *` by the shipped theme, so the\n   override has to be declared on descendants too, not only on body. */\nbody[data-islands-ui] * {\n  --dsw-elevation-stroke-color: var(--isl-border);\n  --dsw-elevation-stroke: 0 0 0 0.5px var(--isl-border);\n  --dsw-elevation-soft:\n    0 0 0 0.5px var(--isl-border), 0 6px 16px -6px rgba(17, 24, 39, 0.1),\n    0 18px 40px -24px rgba(17, 24, 39, 0.24);\n  --dsw-elevation-panel:\n    0 0 0 0.5px var(--isl-border), 0 8px 20px -8px rgba(17, 24, 39, 0.12),\n    0 24px 48px -28px rgba(17, 24, 39, 0.24);\n  --dsw-elevation-prominent:\n    0 0 0 0.5px var(--isl-border), 0 12px 28px -10px rgba(17, 24, 39, 0.16),\n    0 32px 64px -32px rgba(17, 24, 39, 0.3);\n  --dsw-shadow-lv1: 0 2px 4px rgba(17, 24, 39, 0.05);\n  --dsw-shadow-lv2: 0 4px 12px rgba(17, 24, 39, 0.06), 0 2px 8px rgba(17, 24, 39, 0.04);\n  --dsw-shadow-lv3:\n    0 0 1px rgba(17, 24, 39, 0.2), 0 12px 32px rgba(17, 24, 39, 0.08);\n}\n\n/* ---- Dark --------------------------------------------------------------- */\nbody[data-islands-ui][data-ds-dark-theme] {\n  --isl-canvas: #0f1012;\n  --isl-canvas-veil: rgba(15, 16, 18, 0.72);\n  --isl-surface: #1b1c1f;\n  --isl-surface-muted: #232428;\n  --isl-surface-sunken: #151619;\n  --isl-border-soft: rgba(255, 255, 255, 0.06);\n  --isl-border: rgba(255, 255, 255, 0.09);\n  --isl-border-strong: rgba(255, 255, 255, 0.16);\n  --isl-hover: rgba(255, 255, 255, 0.06);\n  --isl-active: rgba(255, 255, 255, 0.1);\n  /* On a dark canvas the chip cannot invert, so it lifts instead: one step\n     above the rail surface, a faint ring and a deeper shadow. */\n  --isl-tooltip-bg: #2c2d31;\n  --isl-tooltip-fg: #f4f5f7;\n  --isl-tooltip-ring: rgba(255, 255, 255, 0.09);\n  --isl-tooltip-shadow: 0 10px 26px -12px rgba(0, 0, 0, 0.72);\n  --isl-shadow-island: none;\n  --isl-shadow-float:\n    0 0 0 1px rgba(0, 0, 0, 0.55), 0 12px 28px -12px rgba(0, 0, 0, 0.6),\n    0 32px 72px -36px rgba(0, 0, 0, 0.85);\n\n  --dsw-alias-bg-skeleton: rgba(255, 255, 255, 0.07);\n  --dsw-specific-bubble-highlight: #2a2c31;\n  --dsw-specific-menu: color-mix(in srgb, var(--isl-surface) 88%, transparent);\n  --dsw-alias-bg-mask-1: rgba(0, 0, 0, 0.55);\n  --dsw-alias-bg-mask-2: rgba(0, 0, 0, 0.32);\n}\n\nbody[data-islands-ui][data-ds-dark-theme] * {\n  --dsw-elevation-stroke-color: var(--isl-border);\n  --dsw-elevation-stroke: 0 0 0 0.5px var(--isl-border);\n  --dsw-elevation-soft:\n    0 0 0 0.5px var(--isl-border), 0 8px 20px -8px rgba(0, 0, 0, 0.55),\n    0 20px 44px -24px rgba(0, 0, 0, 0.7);\n  --dsw-elevation-panel:\n    0 0 0 0.5px var(--isl-border), 0 10px 24px -10px rgba(0, 0, 0, 0.55),\n    0 28px 56px -30px rgba(0, 0, 0, 0.75);\n  --dsw-elevation-prominent:\n    0 0 0 0.5px var(--isl-border), 0 14px 32px -12px rgba(0, 0, 0, 0.6),\n    0 36px 72px -36px rgba(0, 0, 0, 0.85);\n  --dsw-shadow-lv1: 0 2px 6px rgba(0, 0, 0, 0.35);\n  --dsw-shadow-lv2: 0 6px 16px rgba(0, 0, 0, 0.4);\n  --dsw-shadow-lv3: 0 0 1px rgba(0, 0, 0, 0.6), 0 16px 40px rgba(0, 0, 0, 0.45);\n}\n\n/* Windows keeps its native title bar above the app top bar. The title bar is\n   the only chrome there: the island top bar is not rendered, so its 40px\n   reservation collapses and the islands start directly below the caption. */\nhtml[data-windows-titlebar] body[data-islands-ui] {\n  --isl-chrome-top: var(--dsh-windows-titlebar-height, 32px);\n  --isl-topbar-height: 0px;\n}\n\n/* User-selected accent: remap the business tokens everywhere. */\nbody[data-islands-ui][data-islands-accent],\nbody[data-islands-ui][data-islands-accent] * {\n  --dsw-alias-state-business-primary: var(--isl-accent);\n  --dsw-alias-state-business-tertiary: color-mix(in srgb, var(--isl-accent) 16%, transparent);\n}\n\n/* macOS ships a tinted, translucent sidebar. Islands wants an opaque canvas\n   instead, so the tint is replaced everywhere it is declared. */\nhtml[data-platform='darwin'] body[data-islands-ui],\nhtml[data-platform='darwin'] body[data-islands-ui][data-ds-dark-theme] {\n  --dsw-specific-menu: color-mix(in srgb, var(--isl-surface) 88%, transparent);\n  --dsw-alias-menu-group-header-fill: color-mix(in srgb, var(--isl-surface-muted) 94%, transparent);\n}\n\n/* DSH shapes every corner through a global `*` rule\n   (`corner-shape: superellipse(1.5)`), which renders a 50% radius as the\n   host's iOS-style squircle instead of a circle. The islands keep that\n   language, but anything the skin means as a true circle — or as a pill whose\n   ends must stay round — opts back to round arcs. Chromium supports\n   `corner-shape`; elsewhere the declaration is ignored and the radius alone\n   already draws a circle. */\nbody[data-islands-ui] .isl-updateButton,\nbody[data-islands-ui] .isl-updateErrorDot,\nbody[data-islands-ui] .isl-railRipple,\nbody[data-islands-ui] .isl-modelBack,\nbody[data-islands-ui] .isl-effortReset,\nbody[data-islands-ui] .isl-effortDot,\nbody[data-islands-ui] .isl-effortSlider::-webkit-slider-thumb,\nbody[data-islands-ui] .isl-switch,\nbody[data-islands-ui] .isl-switchThumb,\nbody[data-islands-ui] .isl-accentSwatch,\nbody[data-islands-ui] .isl-accentCustom {\n  corner-shape: round;\n}\n\n/* ---- 10-shell.css ---- */\n/* ==========================================================================\n   Islands UI · 10 shell\n   The frame becomes a canvas; the three columns become detachable islands.\n   ========================================================================== */\n\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"] {\n  /* The ocean is a solid surface, never the desktop showing through vibrancy. */\n  background: var(--isl-canvas);\n  padding: calc(var(--isl-chrome-top) + var(--isl-topbar-height) + var(--isl-gap)) var(--isl-gap) var(--isl-gap);\n  /* Column gap only: the empty bottom track must not steal an extra row gap,\n     so the islands stay symmetric top and bottom. */\n  gap: 0 var(--isl-gap);\n}\n\n/* A real bottom panel (terminal, banner) still gets breathing room. */\nbody[data-islands-ui] [data-shell-bottom]:has([data-slot='shell.bottom'] > *) {\n  margin-top: var(--isl-gap);\n}\n\n/* The closed right column is a zero-width track, but the grid still reserves a\n   gap beside it; pull the centre island over that gap so the canvas margin on\n   the right equals the margin on the left. */\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-rightbar-collapsed] [data-islands-part~=\"center-column\"] {\n  margin-right: calc(-1 * var(--isl-gap));\n}\n\n/* Center column: the conversation island. */\nbody[data-islands-ui] [data-islands-part~=\"center-column\"] {\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-lg);\n  box-shadow: var(--isl-shadow-island);\n  overflow: hidden;\n}\n\n/* Shipped desktop rules paint the sidebar with a gradient and give the center\n   column a left hairline; both are removed so the canvas reads as one plane. */\n[data-platform='darwin'] body[data-islands-ui] [data-islands-part~=\"layout-frame\"] {\n  background: var(--isl-canvas);\n}\n\n[data-platform='darwin'] body[data-islands-ui] [data-islands-part~=\"layout-frame\"]:not([data-sidebar-drawer]) [data-islands-part~=\"sidebar-column\"] {\n  background: transparent;\n  border-right: 0;\n  backdrop-filter: none;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-column\"] {\n  background: transparent;\n  border-right: 0;\n}\n\n[data-platform='darwin'] body[data-islands-ui] [data-islands-part~=\"center-column\"],\nbody[data-islands-ui] [data-islands-part~=\"center-column\"] {\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  border-left: 1px solid var(--isl-border-soft);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"main-panel\"] {\n  background: transparent;\n}\n\n/* Right workbench: only while a pane is open does the column render an island. */\nbody[data-islands-ui] [data-rightbar-col] {\n  background: transparent;\n}\n\nbody[data-islands-ui] [data-sidebar-right-panel][data-sidebar-right-open]:not([data-sidebar-right-panel='fullscreen']) {\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-lg);\n  box-shadow: var(--isl-shadow-island);\n  overflow: clip;\n}\n\n/* Drawer mask on narrow windows: Islands keeps the veil light and blurred. */\nbody[data-islands-ui] [data-sidebar-mask] {\n  background: var(--dsw-alias-bg-mask-1);\n  backdrop-filter: var(--dsw-mask-blur);\n}\n\n/* A fullscreen right pane is still mounted inside the frame's right track and\n   positioned with `right: 0`. While that track is zero-width the pane covers\n   the window almost by accident; as soon as the track has any width the pane is\n   pushed off-screen, so the window shows plain canvas while the toggle still\n   reports the pane as open. A fullscreen pane owns the window, so pin it to the\n   viewport and stop letting the grid decide where it lands. */\nbody[data-islands-ui] [data-sidebar-right-panel][data-sidebar-right-panel='fullscreen'][data-sidebar-right-open] {\n  position: fixed;\n  inset:\n    calc(var(--isl-chrome-top) + var(--isl-topbar-height) + var(--isl-gap))\n    0\n    var(--isl-gap)\n    0;\n  width: auto !important;\n  height: auto !important;\n  max-width: none !important;\n  max-height: none !important;\n  /* Above the drawer mask (70), the drawer (71) and the shell overlay (72). */\n  z-index: 78;\n}\n\n/* The shell overlay layer is where the rail and window top bar live. In\n   drawer mode it must paint above the drawer mask (70) and the drawer (71),\n   otherwise the persistent rail disappears under the open workspace drawer. */\n@media (width <= 767px) {\n  body[data-islands-ui] [data-shell-overlay] {\n    z-index: 72;\n  }\n}\n\n/* The resize handle is invisible chrome; keep it grabbable but quiet. */\nbody[data-islands-ui] [data-side=\"sidebar\"],\nbody[data-islands-ui] [data-side=\"rightbar\"] {\n  width: 10px;\n  margin-left: -5px;\n}\n\n/* The shell computes the right handle's inline `left` from the frame's\n   border-box width, but its absolute containing block is the padded grid area\n   and the panel itself sits inside the right padding. That shifts the handle\n   two gaps to the right — wholly inside the right island. Cancel the frame's\n   horizontal padding so the strip straddles the right island's left edge\n   (covering the whole canvas gap plus 5px of the panel) like the left one. */\nbody[data-islands-ui] [data-side=\"rightbar\"] {\n  margin-left: calc(-5px - 2 * var(--isl-gap));\n}\n\n/* Windows title bar keeps its native height; the frame padding already gives\n   the rounded content corner room, so only the radius is unified. */\n[data-windows-titlebar] body[data-islands-ui] [data-islands-part~=\"center-column\"] {\n  border-radius: var(--isl-radius-lg);\n}\n\n[data-windows-titlebar] body[data-islands-ui] [data-islands-part~=\"layout-frame\"] {\n  background: var(--isl-canvas);\n}\n\n/* Collapsed sidebar on macOS drops the center column's left hairline; the\n   island keeps its outline regardless. */\n[data-platform='darwin'] body[data-islands-ui] [data-sidebar-collapsed] [data-islands-part~=\"center-column\"] {\n  border-left: 1px solid var(--isl-border-soft);\n}\n\n/* ==========================================================================\n   Workbench panels (better-sidebar bottom dock + native right sidebar)\n   Both must read as independent islands, not as sheets pasted onto the\n   conversation island.\n   ========================================================================== */\n\n/* The bottom workbench reserves its height on the conversation column, not on\n   the inner panel, so the island itself shrinks and a canvas gap opens between\n   the two islands. The peer-specific rules live in 60-peers.css. */\nbody[data-islands-ui] [data-islands-part~=\"center-column\"] {\n  margin-bottom: var(--dsh-sidebar-height, 0px);\n  transition: margin-bottom var(--ds-transition-duration-slow) var(--ds-ease-in-out);\n}\n\n/* The native right sidebar keeps its own width preference, which can exceed\n   the track the frame grants; clamp it to the track so it never hangs over\n   the conversation island. */\nbody[data-islands-ui] [data-sidebar-right-panel][data-sidebar-right-open]:not([data-sidebar-right-panel='fullscreen']) {\n  box-sizing: border-box;\n  width: 100% !important;\n  max-width: 100% !important;\n  min-width: 0;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  body[data-islands-ui] [data-islands-part~=\"center-column\"] {\n    transition: none;\n  }\n}\n\n/* ==========================================================================\n   Independent workspace collapse\n   The DSH collapse swaps the whole sidebar render tree for its rail-only\n   variant. Instead the expanded rail stays mounted and only the workspace\n   column hides, so the left column never re-renders or re-flows.\n   ========================================================================== */\n\n/* The width handle keeps its expanded inline position while the workspace is\n   collapsed, which would leave an invisible drag target over the conversation.\n   The workspace must be expanded to resize it. */\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-side=\"sidebar\"] {\n  display: none;\n}\n\n/* The right column must keep its own track while the workspace is collapsed.\n   Pin it to 0 only while the right pane is closed; when it opens, use the\n   pane's PREFERRED width (published by the client). Reading the current\n   column width here deadlocks: it is 0 while closed, so opening the pane\n   could never grow the track, and the panel's `width: 100%` clamp would keep\n   it at two border pixels. The fallback keeps the pane visible even before\n   the width source has been located. */\nbody[data-islands-ui][data-islands-workspace-collapsed]\n  [data-islands-part~=\"layout-frame\"]:not(\n    :has([data-sidebar-right-panel][data-sidebar-right-open]:not([data-sidebar-right-panel='fullscreen']))\n  ) {\n  grid-template-columns:\n    var(--isl-rail-collapsed-width) minmax(0, 1fr) 0 !important;\n}\n\nbody[data-islands-ui][data-islands-workspace-collapsed]\n  [data-islands-part~=\"layout-frame\"]:has(\n    [data-sidebar-right-panel][data-sidebar-right-open]:not([data-sidebar-right-panel='fullscreen'])\n  ) {\n  grid-template-columns:\n    var(--isl-rail-collapsed-width) minmax(0, 1fr)\n    var(--isl-rightbar-w, max(300px, 45vw)) !important;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-islands-animating] {\n  transition: grid-template-columns var(--ds-transition-duration-slow) var(--ds-ease-in-out);\n}\n\n/* ---- 15-topbar.css ---- */\n/* ==========================================================================\n   Islands UI · 15 top bar\n   A window-chrome strip above the three islands on platforms that need one.\n   It clears the macOS traffic lights and docks the header tools; Windows\n   renders neither, using its native caption row and conversation header. A\n   browser has no chrome to clear and borrows the island grid instead.\n   ========================================================================== */\n\n/* Registered even when the skin is off; the base rule keeps it out of the way. */\n.isl-topbar {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-topbar {\n  position: fixed;\n  inset: var(--isl-chrome-top) 0 auto;\n  z-index: 30;\n  box-sizing: border-box;\n  display: flex;\n  align-items: flex-start;\n  gap: 6px;\n  height: var(--isl-topbar-height);\n  /* macOS centers the traffic lights in its 48px window-chrome band; the\n     controls follow that center (10 + 14 = 24), not the 40px bar's own. */\n  padding: 10px 10px 0 8px;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 13px;\n  line-height: 20px;\n  /* The bar itself must never swallow clicks meant for controls that are\n     docked over it; only the toggle and the drag handle opt back in. */\n  pointer-events: none;\n  -webkit-app-region: no-drag;\n  user-select: none;\n}\n\n/* Left lead (traffic-light strip) and the centre of the bar are draggable;\n   both stop short of the docked controls so clicks keep working. */\n/* The 88px lead exists only for the macOS traffic lights. */\nbody[data-islands-ui] .isl-topbarLead {\n  display: none;\n}\n\n/* The traffic-light lead replaces the browser lead instead of stacking with\n   it: a page that reports both darwin and a browser surface takes the browser\n   branch, and a shell — which never carries the mark — keeps this one. */\nhtml[data-platform='darwin']:not([data-islands-web]) body[data-islands-ui] .isl-topbar {\n  padding-left: 88px;\n}\n\nhtml[data-platform='darwin']:not([data-islands-web]) body[data-islands-ui] .isl-topbarLead {\n  position: absolute;\n  inset: 0 auto 0 0;\n  display: block;\n  width: 88px;\n  pointer-events: auto;\n  -webkit-app-region: drag;\n}\n\n/* A browser window has no chrome to clear, so the bar starts on the island\n   grid instead of the window corner: the rail, its two gutters and the\n   workspace island's own row inset place the toggle over the browser's first\n   row, the same relationship the desktop keeps after the traffic lights. Only\n   the browser surface carries the mark, so no shell layout changes. */\nhtml[data-islands-web] body[data-islands-ui] .isl-topbar {\n  padding-left: calc(var(--isl-gap) * 2 + var(--isl-rail-width) + 6px);\n}\n\nbody[data-islands-ui] .isl-topbarDrag {\n  flex: 1;\n  align-self: stretch;\n  min-width: 0;\n  margin-right: 250px;\n  pointer-events: auto;\n  -webkit-app-region: drag;\n}\n\n/* Windows has no island top bar: every control lives in the native caption row\n   or the conversation header, so the strip and its 40px reservation are gone. */\nhtml[data-windows-titlebar] body[data-islands-ui] .isl-topbar {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-topbarToggle {\n  box-sizing: border-box;\n  flex: none;\n  display: grid;\n  place-items: center;\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  border: 0;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n  pointer-events: auto;\n  -webkit-app-region: no-drag;\n}\n\nbody[data-islands-ui] .isl-topbarToggle:hover {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-topbarToggle:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: -2px;\n}\n\n/* Narrow desktop: the top bar remains the window chrome (drag strip + right\n   panel toggle), but the rail's home button owns the workspace drawer. The\n   chrome must paint above the drawer mask (70) and the drawer (71). */\n@media (width <= 767px) {\n  body[data-islands-ui] .isl-topbar {\n    z-index: 72;\n  }\n\n  body[data-islands-ui] .isl-topbarToggle {\n    display: none;\n  }\n\n  body[data-islands-ui] .isl-topbarDrag {\n    margin-right: 40px;\n  }\n}\n\n/* ---- 16-rail.css ---- */\n/* ==========================================================================\n   Islands UI · 16 left rail\n   Every registered panel launcher lives directly in the rail. Drag an icon to\n   reorder it; right-click the rail to show or hide launchers.\n   ========================================================================== */\n\n/* Registered even while the skin is off; the base rule keeps the launchers\n   out of the page until the attribute says otherwise. */\n.isl-rail {\n  display: none;\n}\n\n.isl-railGhost {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-rail {\n  position: fixed;\n  top: calc(var(--isl-chrome-top) + var(--isl-topbar-height) + 10px);\n  left: var(--isl-gap);\n  z-index: 25;\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 4px;\n  width: var(--isl-rail-width);\n  /* Reserve the measured foot stack plus the fixed band above it: one foot\n     gap, the gear, and one more gap before the list. The fallback is the bare\n     account row, so a shell without the measure keeps the shipped geometry. */\n  max-height: calc(\n    100vh - var(--isl-chrome-top) - var(--isl-topbar-height)\n      - var(--isl-foot-height, 36px) - var(--isl-foot-gap) - 36px - var(--isl-foot-gap)\n  );\n  padding: 2px 6px;\n  overflow-x: hidden;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: none;\n  pointer-events: auto;\n  user-select: none;\n}\n\nbody[data-islands-ui] .isl-rail::-webkit-scrollbar {\n  width: 0;\n  height: 0;\n}\n\n/* The settings seat on the sidebar foot renders a launcher into a host slot\n   with no skin wrapper, so the button hides itself when the skin is off. */\n.isl-railBtn {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-railBtn {\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  flex: none;\n  width: 36px;\n  height: 36px;\n  padding: 0;\n  border: 0;\n  border-radius: var(--isl-radius-md);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n  touch-action: none;\n  transition:\n    background-color 0.12s var(--ds-ease-in-out),\n    color 0.12s var(--ds-ease-in-out),\n    opacity 0.12s var(--ds-ease-in-out);\n}\n\nbody[data-islands-ui] .isl-railBtn:hover {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n/* ---- Hover label ------------------------------------------------------- */\n/* The rail clips horizontally (`overflow-x: hidden`) and scrolls vertically,\n   so the label cannot be a pseudo-element of the tile: it is a fixed-position\n   pill portalled to <body> and parked just right of the hovered tile, centred\n   on it. It never takes pointer events, so it cannot steal the hover it\n   belongs to. */\nbody[data-islands-ui] .isl-railTip {\n  position: fixed;\n  z-index: 1200;\n  box-sizing: border-box;\n  max-width: 220px;\n  padding: 6px 12px;\n  border-radius: 10px;\n  background: var(--isl-tooltip-bg);\n  box-shadow:\n    0 0 0 1px var(--isl-tooltip-ring),\n    var(--isl-tooltip-shadow);\n  color: var(--isl-tooltip-fg);\n  font-family: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 18px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  pointer-events: none;\n  user-select: none;\n  transform: translateY(-50%);\n  animation: isl-rail-tip-in 120ms var(--ds-ease-in-out) both;\n}\n\n@keyframes isl-rail-tip-in {\n  from {\n    opacity: 0;\n    transform: translate(-4px, -50%);\n  }\n\n  to {\n    opacity: 1;\n    transform: translate(0, -50%);\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  body[data-islands-ui] .isl-railTip {\n    animation: none;\n  }\n}\n\n/* The house is a pure navigation trigger (conversation / workspace drawer),\n   not a destination in the panel model. It has no persistent selected state;\n   hover keeps the standard rail feedback and a click paints a translucent\n   ripple clipped to the rounded tile. */\nbody[data-islands-ui] .isl-railBtn[data-rail-id='workspace'] {\n  position: relative;\n  overflow: hidden;\n}\n\nbody[data-islands-ui] .isl-railRipple {\n  position: absolute;\n  display: block;\n  border-radius: 50%;\n  background: currentColor;\n  pointer-events: none;\n  transform: translate(-50%, -50%) scale(0.2);\n  animation: isl-rail-ripple 560ms cubic-bezier(0.2, 0.6, 0.3, 1) forwards;\n  will-change: transform, opacity;\n}\n\n@keyframes isl-rail-ripple {\n  0% {\n    transform: translate(-50%, -50%) scale(0.2);\n    opacity: 0.2;\n  }\n\n  100% {\n    transform: translate(-50%, -50%) scale(1);\n    opacity: 0;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  body[data-islands-ui] .isl-railRipple {\n    animation-duration: 1ms;\n  }\n}\n\nbody[data-islands-ui] .isl-railBtn.is-active {\n  background: var(--isl-active);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-railBtn:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: -2px;\n}\n\nbody[data-islands-ui] .isl-rail.is-dragging,\nbody[data-islands-ui] .isl-rail.is-dragging .isl-railBtn {\n  cursor: grabbing;\n}\n\nbody[data-islands-ui] .isl-railBtn.is-dragging {\n  background: var(--isl-active);\n  opacity: 0.45;\n}\n\n/* Floating copy of the dragged icon; follows the pointer at 90% opacity. */\nbody[data-islands-ui] .isl-railGhost {\n  position: fixed;\n  top: 0;\n  left: 0;\n  z-index: 1200;\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  width: 36px;\n  height: 36px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-md);\n  background: var(--isl-surface);\n  box-shadow: var(--isl-shadow-float);\n  color: var(--dsw-alias-label-primary);\n  opacity: 0.9;\n  pointer-events: none;\n  will-change: transform;\n}\n\nbody[data-islands-ui] .isl-railAdd {\n  color: var(--dsw-alias-label-tertiary);\n}\n\nbody[data-islands-ui] .isl-railDivider {\n  flex: none;\n  width: 24px;\n  height: 1px;\n  margin: 2px 0;\n  background: var(--isl-border-soft);\n}\n\n/* ---- Rail management menu --------------------------------------------- */\nbody[data-islands-ui] .isl-railMenu {\n  position: fixed;\n  z-index: 35;\n  box-sizing: border-box;\n  width: 248px;\n  max-height: min(60vh, 440px);\n  padding: 6px;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: thin;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-md);\n  background: var(--isl-surface);\n  box-shadow: var(--isl-shadow-float);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  user-select: none;\n}\n\nbody[data-islands-ui] .isl-railMenuTitle {\n  padding: 4px 8px 6px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\nbody[data-islands-ui] .isl-railMenuRow {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  min-height: 36px;\n  padding: 5px 8px;\n  border: 0;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-railMenuRow:hover,\nbody[data-islands-ui] .isl-railMenuRow.is-current {\n  background: var(--isl-hover);\n}\n\nbody[data-islands-ui] .isl-railMenuRow.is-hidden .isl-railMenuIcon,\nbody[data-islands-ui] .isl-railMenuRow.is-hidden .isl-railMenuText {\n  opacity: 0.5;\n}\n\nbody[data-islands-ui] .isl-railMenuIcon {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n\nbody[data-islands-ui] .isl-railMenuText {\n  display: flex;\n  flex-direction: column;\n  flex: 1;\n  gap: 1px;\n  min-width: 0;\n}\n\nbody[data-islands-ui] .isl-railMenuLabel {\n  min-width: 0;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-railMenuSub {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 10px;\n  line-height: 14px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-railMenuCheck {\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  flex: none;\n  width: 18px;\n  height: 18px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: 6px;\n  color: transparent;\n}\n\nbody[data-islands-ui] .isl-railMenuCheck.is-on {\n  border-color: transparent;\n  background: color-mix(in srgb, var(--isl-accent) 14%, transparent);\n  color: var(--isl-accent);\n}\n\nbody[data-islands-ui] .isl-railMenuHint {\n  margin-top: 4px;\n  padding: 6px 8px 2px;\n  border-top: 1px solid var(--isl-border-soft);\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 10px;\n  line-height: 14px;\n}\n\nbody[data-islands-ui] .isl-railMenuEmpty {\n  padding: 8px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n}\n\n/* Settings gear pinned above the account avatar. The offset is the measured\n   foot stack plus the rail gap: contributed footer actions grow the stack and\n   the gear moves with it instead of sitting on their row. */\nbody[data-islands-ui] .isl-railSettings {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-railSettings {\n  position: fixed;\n  left: calc(var(--isl-gap) + (var(--isl-rail-width) - 36px) / 2);\n  bottom: calc(var(--isl-foot-height, 36px) + var(--isl-foot-gap));\n  z-index: 26;\n  display: grid;\n  place-items: center;\n}\n\n/* Narrow desktop: the rail is the persistent navigation; the workspace is a\n   drawer opened from its home button. Both the rail and its menus must sit\n   above the drawer (71) and the drawer mask (70). */\n@media (width <= 767px) {\n  body[data-islands-ui] .isl-rail {\n    z-index: 72;\n  }\n\n  body[data-islands-ui] .isl-railSettings {\n    z-index: 72;\n  }\n\n  body[data-islands-ui] .isl-railMenu {\n    z-index: 1100;\n  }\n}\n\n/* ---- 17-update.css ---- */\n/* ==========================================================================\n   Islands UI · 17 desktop update\n   One 30px circular update entry above the settings gear. The skin owns the\n   whole surface: the shipped indicator lives in the settings row, overflows\n   beside the account avatar and exposes no phase attribute.\n\n   Busy phases draw a progress ring inside the disc edge. `downloading` is\n   determinate (`percent` from `dshDesktop.updates`); `verifying` and\n   `installing` carry no percentage, so the same ring runs an indeterminate\n   sweep — steady for verification, faster and breathing while the app\n   prepares to restart.\n   ========================================================================== */\n\n/* The native indicator (and its tiny toggle badge) would duplicate the rail\n   button. The walker marks both seats, so the rules survive a host rebuild\n   without naming a hashed class. */\nbody[data-islands-ui] [data-islands-part~=\"update-indicator\"],\nbody[data-islands-ui] [data-islands-part~=\"update-badge\"] {\n  display: none !important;\n}\n\nbody[data-islands-ui] {\n  /* The update entry is an accent surface like the send button and the caret:\n     it reads the business token, which the skin remaps to the user's accent.\n     Deriving the hover shade here keeps the two in step — a separate literal\n     would stay brand blue while everything else moved. */\n  --isl-update-bg: var(--dsw-alias-state-business-primary);\n  --isl-update-bg-hover: color-mix(in srgb, var(--isl-update-bg) 88%, #111214);\n  --isl-update-danger: #d93a40;\n  /* Ring on the accent disc: white bar, translucent track. */\n  --isl-update-ring-bar: #fff;\n  --isl-update-ring-track: rgba(255, 255, 255, 0.22);\n}\n\nbody[data-islands-ui][data-ds-dark-theme] {\n  --isl-update-bg-hover: color-mix(in srgb, var(--isl-update-bg) 88%, #fff);\n  --isl-update-danger: #ff6369;\n}\n\nbody[data-islands-ui] .isl-updateButton {\n  position: fixed;\n  left: calc(var(--isl-gap) + (var(--isl-rail-width) - 30px) / 2);\n  /* Stacked above the gear, so it follows the measured foot stack too. The\n     36px below is the gear tile, not this button. */\n  bottom: calc(\n    var(--isl-foot-height, 36px) + var(--isl-foot-gap) + 36px + var(--isl-update-gap)\n  );\n  z-index: 26;\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  width: 30px;\n  height: 30px;\n  margin: 0;\n  padding: 0;\n  border: 1px solid transparent;\n  border-radius: 50%;\n  background: var(--isl-update-bg);\n  color: #fff;\n  cursor: default;\n  /* Flat on purpose: the disc is the whole entry, and a coloured shadow made a\n     30px button read as a floating pill that competed with the rail tiles. */\n  box-shadow: none;\n  transition:\n    background-color 0.15s var(--ds-ease-in-out),\n    transform 0.15s var(--ds-ease-in-out),\n    border-color 0.15s var(--ds-ease-in-out);\n}\n\nbody[data-islands-ui] .isl-updateButton.is-clickable {\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-updateButton.is-clickable:hover {\n  background: var(--isl-update-bg-hover);\n  transform: translateY(-1px);\n}\n\nbody[data-islands-ui] .isl-updateButton.is-clickable:active {\n  transform: translateY(0) scale(0.96);\n}\n\nbody[data-islands-ui] .isl-updateButton:focus-visible {\n  outline: 2px solid color-mix(in srgb, var(--isl-update-bg) 40%, transparent);\n  outline-offset: 2px;\n}\n\n/* The click guard between pressing the entry and the update panel opening.\n   It must not fade the element: `opacity` lightened the surface towards the\n   canvas, so the entry read as a pale disc. Keep the surface saturated and\n   drop the lift; the hover state is covered too because the pointer is still\n   resting on the button while the panel opens. */\nbody[data-islands-ui] .isl-updateButton.is-pending,\nbody[data-islands-ui] .isl-updateButton.is-pending.is-clickable:hover {\n  background: var(--isl-update-bg-hover);\n  transform: none;\n  cursor: default;\n}\n\n/* Busy phases keep the circle but let the matrix carry the state. */\nbody[data-islands-ui] .isl-updateButton[aria-busy='true'] {\n  cursor: default;\n}\n\n/* Error: a translucent danger surface, danger stroke, status dot and a retry\n   glyph. The dot keeps the state readable without relying on color alone. */\nbody[data-islands-ui] .isl-updateButton.is-error {\n  border-color: color-mix(in srgb, var(--isl-update-danger) 55%, transparent);\n  background: color-mix(in srgb, var(--isl-update-danger) 14%, transparent);\n  color: var(--isl-update-danger);\n}\n\nbody[data-islands-ui] .isl-updateButton.is-error.is-clickable:hover {\n  border-color: color-mix(in srgb, var(--isl-update-danger) 72%, transparent);\n  background: color-mix(in srgb, var(--isl-update-danger) 22%, transparent);\n}\n\nbody[data-islands-ui] .isl-updateButton.is-error:focus-visible {\n  outline-color: color-mix(in srgb, var(--isl-update-danger) 55%, transparent);\n}\n\n/* Busy phases keep the accent disc: the ring is the state, the disc is the\n   surface it belongs to. */\nbody[data-islands-ui] .isl-updateButton.is-downloading,\nbody[data-islands-ui] .isl-updateButton.is-verifying,\nbody[data-islands-ui] .isl-updateButton.is-installing {\n  cursor: default;\n}\n\nbody[data-islands-ui] .isl-updateErrorDot {\n  position: absolute;\n  top: 0;\n  right: 0;\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--isl-update-danger);\n  box-shadow: 0 0 0 1.5px var(--isl-surface);\n}\n\n/* ---- Progress ring ------------------------------------------------------ */\n\n/* Covers the 1px transparent border as well (`inset: -1px`). The circle is\n   r=12 with a 2px stroke, so the ring sits 2px inside the disc edge: that rim\n   keeps the arc from reading as a border and leaves room for the round caps. */\nbody[data-islands-ui] .isl-updateRing {\n  position: absolute;\n  inset: -1px;\n  /* Start the arc at twelve o’clock. */\n  transform: rotate(-90deg);\n  pointer-events: none;\n}\n\nbody[data-islands-ui] .isl-updateRing circle {\n  fill: none;\n  stroke-width: 2;\n}\n\nbody[data-islands-ui] .isl-updateRingTrack {\n  stroke: var(--isl-update-ring-track);\n}\n\nbody[data-islands-ui] .isl-updateRingBar {\n  stroke: var(--isl-update-ring-bar);\n  stroke-linecap: round;\n  /* The circle carries pathLength=\"100\", so the dash is a plain percentage. */\n  transition: stroke-dasharray 0.3s var(--ds-ease-in-out);\n}\n\n/* Verification: one steady sweep around the ring. */\nbody[data-islands-ui] .isl-updateRing.is-verify .isl-updateRingBar {\n  stroke-dasharray: 24 76;\n  animation: isl-update-ring-sweep 1.6s linear infinite;\n}\n\n/* Installation: the same sweep, faster, breathing while the app packs up. */\nbody[data-islands-ui] .isl-updateRing.is-install .isl-updateRingBar {\n  stroke-dasharray: 24 76;\n  animation:\n    isl-update-ring-sweep 0.9s linear infinite,\n    isl-update-ring-breathe 1.2s var(--ds-ease-in-out) infinite;\n}\n\n@keyframes isl-update-ring-sweep {\n  from {\n    stroke-dashoffset: 0;\n  }\n\n  to {\n    stroke-dashoffset: -100;\n  }\n}\n\n@keyframes isl-update-ring-breathe {\n  0%,\n  100% {\n    opacity: 1;\n  }\n\n  50% {\n    opacity: 0.55;\n  }\n}\n\n/* Narrow desktop: the rail floats above the workspace drawer. */\n@media (width <= 767px) {\n  body[data-islands-ui] .isl-updateButton {\n    z-index: 72;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  body[data-islands-ui] .isl-updateButton {\n    transition: none;\n  }\n\n  body[data-islands-ui] .isl-updateRingBar {\n    transition: none;\n    animation: none !important;\n  }\n\n  /* No sweep: hold a static quarter arc so the ring still reads as \"working\". */\n  body[data-islands-ui] .isl-updateRing.is-verify .isl-updateRingBar,\n  body[data-islands-ui] .isl-updateRing.is-install .isl-updateRingBar {\n    stroke-dasharray: 24 76;\n  }\n}\n\n/* ---- 20-sidebar.css ---- */\n/* ==========================================================================\n   Islands UI · 20 sidebar\n   The expanded sidebar is one full-height island: a persistent icon rail on\n   the left and the workspace browser on the same surface. The island spans the\n   exact same top and bottom edges as the conversation island. Collapsed mode\n   keeps the shipped rail untouched.\n   ========================================================================== */\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"] {\n  background: transparent;\n}\n\n/* ---- Expanded: chrome rail + workspace island --------------------------- */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) {\n  display: grid;\n  grid-template-columns: var(--isl-rail-width) minmax(0, 1fr);\n  grid-template-rows: var(--isl-gap) auto minmax(0, 1fr) auto auto;\n  column-gap: var(--isl-gap);\n  padding: 0;\n  background: transparent;\n  border: 0;\n  border-radius: 0;\n  box-shadow: none;\n  overflow: hidden;\n  position: relative;\n  isolation: isolate;\n}\n\n/* The workspace browser is the sidebar's only island. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"])::after {\n  content: '';\n  position: absolute;\n  z-index: -1;\n  inset: 0 0 0 calc(var(--isl-rail-width) + var(--isl-gap));\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-lg);\n  box-shadow: var(--isl-shadow-island);\n  pointer-events: none;\n}\n\n/* The top band is a small breathing gap inside the sidebar column. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"sidebar-top-strip\"] {\n  grid-area: 1 / 1 / 2 / -1;\n  height: 100%;\n  margin: 0;\n  padding: 0 4px 0 0;\n  justify-content: flex-end;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"logo-row\"] {\n  grid-area: 2 / 1;\n  height: 36px;\n  margin: 0 0 6px;\n  padding: 0;\n  justify-content: center;\n  overflow: visible;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"brand-button\"] {\n  justify-content: center;\n  overflow: visible;\n}\n\n/* The brand wordmark and build stamp belong to window chrome, not the rail. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"brand-name\"],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"local-build-brand\"] {\n  display: none;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"brand-mark\"] {\n  width: 28px;\n  height: 28px;\n}\n\n/* Two host shapes share this rule set: before 0.2.2-rc.3 the button itself is\n   the sidebar grid item; from rc.3 a `newSessionRow` wrapper carries the\n   session-action slot and is the grid item. The button keeps its grid-area so\n   the older shape still lays out; inside the row the property is inert and the\n   row owns the outer margin. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session\"] {\n  grid-area: 2 / 2;\n  height: 36px;\n  margin: 0 6px 6px;\n  padding: 0 8px;\n  justify-content: flex-start;\n  border: 0;\n  border-radius: var(--isl-radius-md);\n  background: transparent;\n  box-shadow: none;\n  color: var(--dsw-alias-label-primary);\n  font-weight: 400;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session-row\"] {\n  grid-area: 2 / 2;\n  height: 36px;\n  margin: 0 6px 6px;\n  padding: 0;\n  align-items: center;\n}\n\n/* rc.3: the row owns the outer spacing; the button fills it. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session-row\"] [data-islands-part~=\"new-session\"] {\n  margin: 0;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session-content\"] {\n  justify-content: flex-start;\n  width: 100%;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session\"]:hover {\n  background: var(--isl-hover);\n}\n\n/* The global panel list becomes the rail's primary navigation. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"panel-list\"] {\n  grid-area: 3 / 1;\n  align-self: start;\n  align-items: center;\n  gap: 4px;\n  margin: 2px 0 0;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"panel-row\"] {\n  width: 36px;\n  height: 36px;\n  justify-content: center;\n  padding: 0;\n  border: 0;\n  border-radius: var(--isl-radius-md);\n  background-clip: border-box;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"panel-row\"][data-islands-part~=\"panel-active\"] {\n  background: var(--dsw-specific-sidebar-nav-item-active-accent);\n  color: var(--dsw-alias-state-business-primary);\n}\n\n/* The label leaves the visual rail but stays in the accessibility tree. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"panel-title\"] {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  clip: rect(0 0 0 0);\n  white-space: nowrap;\n  overflow: hidden;\n}\n\n/* ---- Workspace browser: same surface, full height ----------------------- */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"region-area\"] {\n  grid-area: 3 / 2 / 5 / 3;\n  margin: 0;\n  padding: 0 4px 0;\n  background: transparent;\n  border: 0;\n  border-radius: 0;\n  box-shadow: none;\n  overflow: hidden;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"region-area\"] {\n  --dsh-session-list-edge-inset: 4px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"section-header\"] {\n  padding-inline: 8px;\n  margin-right: 0;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  letter-spacing: 0.01em;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"section-label\"] {\n  font-weight: 500;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"list\"] {\n  padding-bottom: 8px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"list-fade\"] {\n  background: linear-gradient(to bottom, transparent, var(--isl-surface));\n}\n\nbody[data-islands-ui] [data-row-key^=\"session:\"],\nbody[data-islands-ui] [data-row-key^=\"workspace:\"] {\n  border-radius: var(--isl-radius-sm);\n  padding-inline: 8px;\n}\n\n/* ---- Rail foot: settings gear ------------------------------------------\n   `foot-area` is the host's wrapper for `footer-actions` + `settings-area`.\n   In the expanded layout the two children take different seats, so the\n   wrapper becomes layout-neutral: settings keeps the rail's bottom-left\n   corner and footer actions take the workspace column's bottom row. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"foot-area\"] {\n  display: contents;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"settings-area\"] {\n  /* Spans the settings row and the footer row, bottom-aligned, so the account\n     stays at the rail's bottom edge whatever height the footer takes. */\n  grid-area: 4 / 1 / 6 / 2;\n  align-self: end;\n  display: flex;\n  flex-direction: column;\n  width: auto;\n  align-items: center;\n  justify-content: center;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"settings-trigger-row\"] {\n  flex-direction: column;\n  width: auto;\n  height: auto;\n  margin: 4px 0 2px;\n  gap: 2px;\n  justify-content: center;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-slot=\"sidebar\"] button[aria-haspopup=\"dialog\"] {\n  flex: none;\n  width: 36px;\n  height: 36px;\n  margin: 0;\n  padding: 0;\n  justify-content: center;\n  border-inline: 0;\n  border-radius: var(--isl-radius-md);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"settings-trigger-label\"] {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  clip: rect(0 0 0 0);\n  white-space: nowrap;\n  overflow: hidden;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-slot=\"sidebar\"] button[aria-haspopup=\"dialog\"]:hover,\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-slot=\"sidebar\"] button[aria-haspopup=\"dialog\"][aria-expanded='true'] {\n  background: var(--isl-hover);\n}\n\n/* ---- Workspace footer: plugin footer actions ----------------------------\n   `sidebar.footer.action` is a WIDE seat at the bottom of the workspace\n   island, not a 48px rail tile. The host already reports `wide` because the\n   sidebar is expanded; giving the seat the workspace column's width makes that\n   contract true again, so wide-aware plugins (cost meters, gateways) render\n   their normal layout instead of overflowing a narrow rail.\n\n   The skin owns the CONTAINER, not the guest: it stacks the footer under the\n   workspace, caps/collapses it, lets it scroll, and remembers the height.\n   Guest geometry is not rewritten here; the 36px-tile normalization now lives\n   on the collapsed rail below. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] {\n  grid-area: 5 / 2;\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  /* The seat is a vertical stack. `wrap` would turn a vertical overflow into\n     extra columns to the right, pushing the other guests out of the island. */\n  flex-wrap: nowrap;\n  align-items: stretch;\n  gap: 6px;\n  width: 100%;\n  min-width: 0;\n  margin: 0;\n  /* The top gap is the click bar's seat. No border: the gap is the separator. */\n  padding: 20px 8px 8px;\n  /* The controller publishes the floor: min(200px, natural content height).\n     A short guest therefore keeps the seat at its own height instead of\n     carrying blank space, while a restored height can never clip content. */\n  min-height: var(--isl-footer-min, 0px);\n  height: var(--isl-footer-height, auto);\n  max-height: var(--isl-footer-max, 800px);\n  /* Vertical overflow stays inside the seat; a guest that is wider than the\n     island must wrap or scroll inside itself, never widen the footer. The\n     scrollbar is hidden like the rail's: a 5px bar inside a 227px seat is\n     visual noise, and the wheel/trackpad still scrolls. */\n  overflow-x: hidden;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: none;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"]::-webkit-scrollbar {\n  width: 0;\n  height: 0;\n}\n\n/* Direct guests are flex items of that column. Cap their width so a guest with\n   its own intrinsic width cannot push its siblings out of the island, and keep\n   their height: a guest taller than the seat should scroll, not be squashed. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > *,\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] > * {\n  min-width: 0;\n  max-width: 100%;\n  flex-shrink: 0;\n}\n\n/* The click bar is the skin's affordance for collapse/expand and the opaque\n   mask over the footer's top gap. It is portalled to <body> so React never\n   reconciles it away and the footer's own scroll clip cannot cut it. */\n.isl-footerHandle {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-footerHandle {\n  position: fixed;\n  z-index: 30;\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  width: auto;\n  min-width: 0;\n  height: 20px;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  border-radius: 0;\n  background: var(--isl-surface, #fff);\n  color: var(--dsw-alias-label-tertiary);\n  cursor: pointer;\n  touch-action: none;\n  user-select: none;\n  -webkit-user-select: none;\n  transition: color 0.12s var(--ds-ease-in-out);\n}\n\n/* Rounded full-row highlight drawn above the opaque mask. */\n.isl-footerHandle::before {\n  content: '';\n  position: absolute;\n  inset: 1px 0;\n  border-radius: var(--isl-radius-sm);\n  background: var(--isl-hover);\n  opacity: 0;\n  transition: opacity 0.25s var(--ds-ease-in-out);\n}\n\n.isl-footerHandle:hover::before,\n.isl-footerHandle.is-dragging::before {\n  opacity: 1;\n}\n\n/* The resize strip sits 5px ABOVE the bar, outside the button's hit area, so\n   the click target and the height-drag target never overlap. */\n.isl-footerResize {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-footerResize {\n  position: fixed;\n  z-index: 30;\n  display: block;\n  height: 5px;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  background: transparent;\n  cursor: row-resize;\n  touch-action: none;\n}\n\n/* Accent bar while the resize strip is hovered or dragged: the trigger area\n   itself lights up, not just the row below it. */\n.isl-footerResize::before {\n  content: '';\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 50%;\n  height: 3px;\n  transform: translateY(-50%);\n  border-radius: 999px;\n  background: var(--dsw-alias-state-business-primary);\n  opacity: 0;\n  transition: opacity 0.12s var(--ds-ease-in-out);\n}\n\n.isl-footerResize:hover::before,\n.isl-footerResize.is-dragging::before {\n  opacity: 1;\n}\n\n.isl-footerHandle svg {\n  position: relative;\n  z-index: 1;\n  transition: transform 0.15s var(--ds-ease-in-out);\n}\n\n/* The skin rules above set `display` on both affordances, and an author rule\n   always beats the UA's `[hidden] { display: none }` — a bare `[hidden]` rule\n   here loses on specificity, so the controller's `hidden` property would leave\n   a floating bar (and its resize strip) over an empty footer. Repeat the\n   `<body>` prefix so the hidden state still wins. */\nbody[data-islands-ui] .isl-footerHandle[hidden],\nbody[data-islands-ui] .isl-footerResize[hidden] {\n  display: none;\n}\n\n.isl-footerHandle[aria-expanded='true'] svg {\n  transform: rotate(180deg);\n}\n\n.isl-footerHandle:hover,\n.isl-footerHandle:focus-visible {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.isl-footerHandle:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 2px;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .isl-footerHandle,\n  .isl-footerHandle::before,\n  .isl-footerHandle svg {\n    transition: none;\n  }\n}\n\n/* Narrow desktop: the workspace is a drawer (mask 70, panel 71, rail 72).\n   The body-level bar and resize strip must paint above it; the controller\n   repositions them on drawer transitions. */\n@media (width <= 767px) {\n  .isl-footerHandle,\n  .isl-footerResize {\n    z-index: 72;\n  }\n}\n\n/* Collapsed: the footer keeps only the handle strip; the workspace gets the\n   space back. The slot content (not the handle, which lives on <body>) is what\n   disappears. */\nbody[data-islands-ui][data-islands-footer-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] {\n  height: 20px;\n  min-height: 20px;\n  max-height: 20px;\n  /* Keep the same horizontal inset as the expanded footer so the bar does\n     not jump wider when the panel collapses. */\n  padding: 0 8px;\n  overflow: hidden;\n}\n\n/* The collapsed bar is the island's bottom cap: follow the card's bottom\n   rounding instead of covering it with square corners. */\nbody[data-islands-ui][data-islands-footer-collapsed] .isl-footerHandle {\n  border-bottom-left-radius: calc(var(--isl-radius-lg) - 1px);\n  border-bottom-right-radius: calc(var(--isl-radius-lg) - 1px);\n}\n\nbody[data-islands-ui][data-islands-footer-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] {\n  /* The host writes `style=\"display: contents\"` on the outlet wrapper, so the\n     collapsed hide must beat the inline declaration. */\n  display: none !important;\n}\n\n/* No guest content: hide the seat entirely so the workspace keeps full\n   height; the controller owns the `data-islands-footer-empty` marker. */\nbody[data-islands-ui][data-islands-footer-empty] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] {\n  display: none;\n}\n\n/* ---- Collapsed rail: guest footer controls ------------------------------\n   In the 48px rail the host reports a narrow foot of additive actions, so the\n   1.2.2 normalization stays here only: every top-level guest control becomes a\n   36px tile and an icon-bearing control's text label moves to the accessible\n   tree. The expanded footer above is a wide seat and must NOT inherit these\n   pixel rules. The host wraps every slot outlet in a `display: contents`\n   `[data-slot]` anchor, so each rule names the anchor path and the direct\n   child fallback. */\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button']),\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button']) {\n  box-sizing: border-box !important;\n  flex: none !important;\n  align-items: center !important;\n  justify-content: center !important;\n  gap: 0 !important;\n  width: 36px !important;\n  min-width: 0 !important;\n  max-width: 36px !important;\n  height: 36px !important;\n  min-height: 0 !important;\n  max-height: 36px !important;\n  margin: 3px 0 !important;\n  padding: 0 !important;\n  overflow: clip !important;\n  white-space: nowrap !important;\n  border-radius: var(--isl-radius-md);\n  cursor: pointer;\n  transition: background-color 0.12s var(--ds-ease-in-out);\n}\n\n/* Icon-bearing controls: hide only the bare text span (an icon wrapper may\n   itself be a span and must stay visible). This is a visual hide rather than\n   `display: none`, so a plugin without an aria-label keeps its accessible\n   name. Controls with no icon keep their label and are clipped instead. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button']):has(svg, img) > span:not(:has(*)),\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button']):has(svg, img) > span:not(:has(*)) {\n  position: absolute !important;\n  width: 1px !important;\n  height: 1px !important;\n  clip: rect(0 0 0 0) !important;\n  white-space: nowrap !important;\n  overflow: hidden !important;\n}\n\n/* Guest tiles borrow the rail's interaction states. The background needs\n   `!important` because plugins commonly write `background: transparent`\n   inline, which would otherwise leave the tile with no feedback. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button']):hover,\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button']):hover {\n  background: var(--isl-hover) !important;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button']):focus-visible,\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button']):focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)) !important;\n  outline-offset: 1px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button'])[aria-pressed='true'],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button'])[aria-expanded='true'],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button'])[aria-pressed='true'],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button'])[aria-expanded='true'] {\n  background: var(--isl-active) !important;\n}\n\n/* A control that expands a panel in place must not clip that panel. The\n   label is clipped by its own rule, so only the panel benefits. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button'])[aria-expanded='true'],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button'])[aria-expanded='true'] {\n  overflow: visible !important;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  body[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > [data-slot=\"sidebar.footer.action\"] > :is(button, a, [role='button']),\n  body[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"footer-actions\"] > :is(button, a, [role='button']) {\n    transition: none;\n  }\n}\n\n/* ---- Collapsed rail ------------------------------------------------------ */\n/* Collapsing hides the workspace browser only; the rail keeps its own island. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] {\n  /* The rail is chrome, not an island: it sits directly on the ocean. */\n  background: transparent;\n  border: 0;\n  border-radius: 0;\n  box-shadow: none;\n  padding: 8px 6px 6px;\n  overflow: hidden;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"][data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"sidebar-top-strip\"] {\n  height: 36px;\n  margin: 0;\n  padding: 0;\n  justify-content: center;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-collapsed\"] [data-islands-part~=\"new-session\"] {\n  border-radius: var(--isl-radius-md);\n}\n\n/* The window top bar / rail own the collapse controls; the in-island toggle\n   would duplicate them at every width. Windows is the exception: DSH pins its\n   native toggle in the caption row, so there the skin must not hide or restyle\n   it — the top bar drops its own copy and leaves the native control alone. */\nhtml:not([data-windows-titlebar]) body[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"sidebar-toggle\"] {\n  display: none;\n}\n\n@media (min-width: 768px) {\n  /* On macOS the shipped frame gives a collapsed sidebar zero width, hiding\n     the rail too. Restore one rail-wide track (right panel still closed). */\n  [data-platform='darwin'] body[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-sidebar-collapsed][data-rightbar-collapsed] {\n    grid-template-columns: var(--isl-rail-collapsed-width) minmax(0, 1fr) 0 !important;\n  }\n\n  /* The rail itself is the expand control; do not reserve header space for the\n     floating seat and do not show a second expand button over the island. */\n  [data-platform='darwin'] body[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-sidebar-collapsed] {\n    --dsh-frame-leading-clearance: 0px;\n  }\n}\n\n/* The window chrome and the rail own the sidebar controls; the floating seat\n   is redundant (and at narrow widths would sit under the traffic lights). */\nbody[data-islands-ui] [data-shell-leading] {\n  display: none;\n}\n\n/* ---- Search / section chrome inside the island --------------------------- */\nbody[data-islands-ui] [data-islands-part~=\"search-expanded\"] {\n  border-color: var(--isl-border-soft);\n  background: var(--isl-surface-muted);\n  border-radius: var(--isl-radius-sm);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"search-expanded\"] [data-islands-part~=\"search-button\"]:hover {\n  background: transparent;\n}\n\n/* ---- Narrow drawer ------------------------------------------------------- */\n/* Below the top bar's breakpoint the workspace becomes an overlay drawer. It\n   starts at the frame's content top (below the top bar and its 5px gap) and\n   leaves the window's 5px canvas margin on the left; the workspace card inside\n   keeps the right/bottom 5px so the drawer still reads as an island. */\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-sidebar-drawer] [data-islands-part~=\"sidebar-column\"] {\n  top: calc(var(--isl-chrome-top) + var(--isl-topbar-height) + var(--isl-gap));\n  bottom: 0;\n  left: var(--isl-gap);\n  background: var(--isl-canvas);\n  border-right: 0;\n  box-shadow: var(--isl-shadow-float);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-sidebar-drawer] [data-islands-part~=\"sidebar-root\"]::after {\n  inset: 0 var(--isl-gap) var(--isl-gap) calc(var(--isl-rail-width) + var(--isl-gap));\n}\n\n/* The sidebar's grid track is zero in drawer mode, but its column gap remains;\n   shift the conversation island right by the persistent rail so the closed\n   drawer leaves the rail visible and the island keeps its 5px gap. */\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-sidebar-drawer] [data-islands-part~=\"center-column\"] {\n  margin-left: var(--isl-rail-width);\n}\n\n/* The drawer card keeps a canvas gap at the bottom; the footer row must end at\n   the card's bottom, not below it. */\nbody[data-islands-ui] [data-islands-part~=\"layout-frame\"][data-sidebar-drawer] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"] {\n  margin-bottom: var(--isl-gap);\n}\n\n/* ---- Account launcher (settings.launcher) --------------------------------\n   In this build the sidebar foot is the account menu rather than the bare\n   settings gear, so the same rail geometry applies to its trigger. The\n   trigger itself is the host's `data-signed-out` button; its label is marked\n   by the walker. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"account-root\"] {\n  flex: none;\n  width: 36px;\n  margin-inline: 0;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"account-anchor\"] {\n  width: 36px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"foot-area\"] [data-signed-out],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"foot-area\"] [data-signed-out][data-signed-out='false']:not([data-collapsed='true']),\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"foot-area\"] [data-signed-out][data-signed-out='true']:not([data-collapsed='true']) {\n  width: 36px;\n  height: 36px;\n  padding: 0;\n  justify-content: center;\n  border-inline: 0;\n  border-radius: var(--isl-radius-md);\n  background-clip: border-box;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"foot-area\"] [data-islands-part~=\"account-label\"] {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  clip: rect(0 0 0 0);\n  white-space: nowrap;\n  overflow: hidden;\n}\n\n/* ---- Guests in the rail seat --------------------------------------------\n   Plugins add their entries to the host's settings row. The skin's seat is\n   the 48px rail column, cannot hold the account plus a wide action side by\n   side, and the host still reports `wide=true`, so entries arrive in their\n   wide shape. The skin folds every direct guest into one rail tile: natural\n   36px width, wrapping (a multi-icon group becomes a vertical pill), `order:\n   -1` above the account. Guest text moves into the accessibility tree, the\n   same way the rail treats its own tiles. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"settings-area\"] > [data-slot=\"sidebar.settings\"] > * > :not([data-slot]):not([data-islands-part]):not([role='status']):not([aria-live]) {\n  order: -1;\n  flex: none;\n  box-sizing: border-box;\n  min-width: 0;\n  max-width: 36px;\n  flex-wrap: wrap;\n  justify-content: center;\n}\n\n/* An icon-bearing guest keeps its icon and moves a leaf text label into the\n   accessibility tree. Text left in flow would wrap inside the 36px column and\n   grow the foot, pushing the gear and the rail reserve up. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"settings-area\"] > [data-slot=\"sidebar.settings\"] > * > :not([data-slot]) :is(a, button) > span:not(:has(*)) {\n  position: absolute !important;\n  width: 1px !important;\n  height: 1px !important;\n  clip: rect(0 0 0 0) !important;\n  white-space: nowrap !important;\n  overflow: hidden !important;\n}\n\n/* A launcher that replaces the account menu (dsh-quick-restart, DS-Bot) uses\n   flat class names the walker cannot mark, and the host still reports `wide`,\n   so it renders its name. The rail keeps the avatar: every leaf child after\n   the first moves into the accessibility tree. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"settings-area\"] button[aria-haspopup] > :not(:first-child):not(:has(*)) {\n  position: absolute !important;\n  width: 1px !important;\n  height: 1px !important;\n  clip: rect(0 0 0 0) !important;\n  white-space: nowrap !important;\n  overflow: hidden !important;\n}\n\n/* ---- Independent workspace collapse ------------------------------------- */\n/* Hide the workspace island only; the rail keeps its expanded-layout DOM and\n   position, so nothing in the left column is re-rendered by the toggle. */\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session-row\"],\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"new-session\"],\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"region-area\"],\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"footer-actions\"],\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"])::after {\n  display: none !important;\n}\n\n/* The hidden workspace column no longer needs a layout track; keeping it at 0\n   stops the clipped workspace from laying out behind the 48px rail. */\nbody[data-islands-ui][data-islands-workspace-collapsed] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) {\n  grid-template-columns: var(--isl-rail-width) 0;\n}\n\n/* ---- Custom rail replaces the shipped brand + panel icon column ---------- */\n/* Windows is the one platform that keeps the logo row in the tree: DSH's\n   fixed caption-row toggle is a child, and `display: none` on the ancestor\n   would remove the native button. The row loses its own box below instead. */\nhtml:not([data-windows-titlebar]) body[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"logo-row\"],\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"panel-list\"] {\n  display: none !important;\n}\n\nhtml[data-windows-titlebar] body[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"logo-row\"] {\n  display: contents;\n}\n\nhtml[data-windows-titlebar] body[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) [data-islands-part~=\"logo-row\"] [data-islands-part~=\"brand-button\"] {\n  display: none;\n}\n\n/* ---- Aggregate pinned sessions ------------------------------------------ */\n.isl-pinnedHost {\n  display: none;\n  flex: none;\n}\n\nbody[data-islands-ui] .isl-pinnedHost {\n  display: block;\n}\n\n.isl-pinned {\n  display: none;\n  padding: 2px 0 0;\n}\n\nbody[data-islands-ui] .isl-pinned {\n  display: block;\n}\n\n/* Pinned rows stay in place in their workspace groups and are also collected\n   in the aggregate block above. The original row keeps a subtle tint. */\nbody[data-islands-ui] [data-islands-part~=\"pin-indicator\"] {\n  color: var(--dsw-alias-state-business-primary);\n}\n\nbody[data-islands-ui] [data-row-key^=\"session:\"]:has([data-islands-part~=\"pin-indicator\"]) {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 6%, transparent);\n}\n\nbody[data-islands-ui] [data-row-key^=\"session:\"]:has([data-islands-part~=\"pin-indicator\"]):hover {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent);\n}\n\n.isl-pinnedHead {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  width: 100%;\n  height: 32px;\n  padding: 0 6px;\n  border: 0;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  font: inherit;\n  font-size: 14px;\n  font-weight: 400;\n  line-height: 20px;\n  text-align: left;\n  cursor: pointer;\n}\n\n/* Collapsible header mirrors the quiet workspace section header: colour only. */\n.isl-pinnedHead:hover {\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n}\n\n.isl-pinnedChevron {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-tertiary);\n  transform: rotate(-90deg);\n  transition: transform 0.12s var(--ds-ease-in-out);\n}\n\n.isl-pinned[data-open] .isl-pinnedChevron {\n  transform: rotate(0deg);\n}\n\n.isl-pinnedTitle {\n  min-width: 0;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.isl-pinnedCount {\n  margin-left: auto;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  font-weight: 400;\n}\n\n.isl-pinnedList {\n  display: flex;\n  flex-direction: column;\n  gap: 0;\n  padding: 1px 0 3px;\n}\n\n/* One item, shaped like a shipped session item: the host wraps every tree row\n   in `_root_l6gf9_3` (`display: block`, `margin-top: 2px`), and the row inside\n   spans the full list width. Mirroring that wrapper is what keeps the pinned\n   rows on the same 34px pitch and the same left edge as the session list. */\n.isl-pinnedItem {\n  display: block;\n  margin: 2px 0 0;\n}\n\n/* The row copies the shipped session row's box model: 3px transparent inline\n   border (the host's paint inset, so the hover fill starts where a session\n   row's fill starts), 8px padding, then a 16px leading slot and the label's\n   6px margin — the host's exact 33px title offset. */\n.isl-pinnedRow {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  gap: 0;\n  width: 100%;\n  height: 32px;\n  padding: 0 8px;\n  border: 0;\n  border-inline: 3px solid transparent;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  background-clip: padding-box;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 14px;\n  line-height: 20px;\n  text-align: left;\n  cursor: pointer;\n}\n\n.isl-pinnedRow:hover {\n  background-color: var(--dsw-alias-interactive-bg-hover);\n}\n\n/* The shipped row's leading slot (`.JoiKIa_slot`): 16x20, reserved even when\n   empty so the title indents by the host's offset rather than a magic padding. */\n.isl-pinnedSlot {\n  display: inline-flex;\n  flex: none;\n  justify-content: center;\n  align-items: center;\n  width: 16px;\n  height: 20px;\n}\n\n.isl-pinnedName {\n  flex: 1;\n  min-width: 0;\n  margin: 0 6px;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n/* Hover marquee: clip the ellipsis, fade both edges as the title crawls. */\n.isl-pinnedRow:hover .isl-pinnedName {\n  text-overflow: clip;\n}\n\n.isl-pinnedRow .isl-pinnedName[data-scrolled] {\n  mask-image: linear-gradient(90deg, #0000, #000 12px);\n}\n\n.isl-pinnedRow .isl-pinnedName[data-clipped] {\n  mask-image: linear-gradient(270deg, #0000, #000 12px);\n}\n\n.isl-pinnedRow .isl-pinnedName[data-scrolled][data-clipped] {\n  mask-image: linear-gradient(90deg, #0000, #000 12px calc(100% - 12px), #0000);\n}\n\n.isl-pinnedRow:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: -2px;\n}\n\n/* Action cluster. Mirrors the shipped row actions\n   (`sidebar.workspaces.session.row.action`): the two 24px buttons carry a\n   -4px margin and the cluster's 13px gap, so the visual gap between them is\n   5px and the last button bleeds 4px into the row padding — exactly what\n   `JoiKIa_rowActions` + `JoiKIa_iconButton` do. */\n.isl-pinnedActions {\n  display: none;\n  flex: none;\n  align-items: center;\n  gap: 13px;\n}\n\n.isl-pinnedRow:hover .isl-pinnedActions,\n.isl-pinnedRow:focus-within .isl-pinnedActions {\n  display: inline-flex;\n}\n\n.isl-pinnedPinBtn,\n.isl-pinnedLocate {\n  box-sizing: border-box;\n  display: inline-flex;\n  flex: none;\n  justify-content: center;\n  align-items: center;\n  width: 24px;\n  height: 24px;\n  margin: -4px;\n  padding: 0;\n  border: 0;\n  border-radius: var(--dsw-radius-xs);\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  cursor: pointer;\n  transition: color 0.12s var(--ds-ease-in-out);\n}\n\n.isl-pinnedPinBtn:hover,\n.isl-pinnedLocate:hover {\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n}\n\n.isl-pinnedPinBtn:focus-visible,\n.isl-pinnedLocate:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: -2px;\n}\n\n/* Brief highlight on the session the locate action focuses. */\nbody[data-islands-ui] [data-row-key^=\"session:\"].isl-located {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent) !important;\n}\n\n/* ==========================================================================\n   Sidebar scroll containers\n   Releases from 0.2.2-rc.2 wrap the panel list and workspace browser in\n   `scrollRegion > scrollArea`. The parts are only written when those wrappers\n   exist, so the same sheet covers the older flat shell without a variant.\n   ========================================================================== */\n\n/* The browser column replaces the old direct regionArea grid item. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) > [data-islands-part~=\"sidebar-scroll-region\"] {\n  grid-area: 3 / 2 / 5 / 3;\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  margin: 0;\n}\n\n/* The shipped grid only made sense inside the full-height shell; the island\n   grid wants a plain column so the workspace browser can fill the island. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) > [data-islands-part~=\"sidebar-scroll-region\"] > [data-islands-part~=\"sidebar-scroll-area\"] {\n  display: flex;\n  flex: 1;\n  flex-direction: column;\n  min-height: 0;\n  margin: 0;\n  overflow: hidden;\n}\n\nbody[data-islands-ui]\n  [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"])\n  > [data-islands-part~=\"sidebar-scroll-region\"]\n  > [data-islands-part~=\"sidebar-scroll-area\"]\n  > [data-islands-part~=\"region-area\"] {\n  flex: 1;\n  min-height: 0;\n}\n\n/* The shipped bottom fade reads as a panel edge; the island supplies its own. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"]:not([data-islands-part~=\"sidebar-collapsed\"]) > [data-islands-part~=\"sidebar-scroll-region\"] > [data-islands-part~=\"sidebar-scroll-fade\"] {\n  display: none;\n}\n\n/* The selected-panel state moved from the row onto the wrapping entry; mirror\n   the base active rule for the shipped rail. */\nbody[data-islands-ui] [data-islands-part~=\"sidebar-root\"] [data-islands-part~=\"panel-entry-active\"] [data-islands-part~=\"panel-row\"] {\n  background: var(--dsw-specific-sidebar-nav-item-active-accent);\n  color: var(--dsw-alias-state-business-primary);\n}\n\n/* ---- 30-conversation.css ---- */\n/* ==========================================================================\n   Islands UI · 30 conversation & composer\n   ========================================================================== */\n\nbody[data-islands-ui] [data-phase] {\n  background: transparent;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"conversation-header\"] {\n  border-bottom-color: var(--isl-border-soft);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"conversation-header-blank\"] {\n  border-bottom-color: transparent;\n}\n\nbody[data-islands-ui] [data-conversation-scroll] {\n  margin-right: 0;\n}\n\n/* Composer: the one element that should visibly float above the island. */\nbody[data-islands-ui] [data-composer-card] {\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  box-shadow: none;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"composer-card-workspace-trigger\"]:after {\n  border-radius: var(--dsw-radius-panel);\n  color: var(--isl-border-strong);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"composer-notice\"] {\n  border-radius: var(--isl-radius-md);\n  background: var(--isl-surface-muted);\n}\n\n/* Sticky composer seat fades into the island surface, not into a raw token. */\nbody[data-islands-ui] [data-phase='active'] [data-composer-seat],\nbody[data-islands-ui] [data-islands-part~=\"embedded-body\"][data-content-phase='active'] [data-composer-seat] {\n  background: linear-gradient(\n    180deg,\n    color-mix(in srgb, var(--isl-surface) 0%, transparent) 0px,\n    var(--isl-surface) 36px\n  );\n}\n\n/* Hero: a calmer, slightly tighter headline on the open island. */\nbody[data-islands-ui] [data-islands-part~=\"hero-headline\"] {\n  letter-spacing: -0.01em;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"hero-workspace\"] {\n  border-radius: 999px;\n  background: var(--isl-surface-muted);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"hero-workspace\"]:hover {\n  background: var(--isl-hover);\n}\n\n/* Tool / turn cards keep their own hierarchy but gain island hairlines. */\nbody[data-islands-ui] [data-turn-trigger] {\n  border-color: var(--isl-border-soft);\n  background: var(--isl-surface-muted);\n}\n\nbody[data-islands-ui] [data-turn-trigger]:hover {\n  background: var(--isl-surface-sunken);\n}\n\n/* Header chips and breadcrumbs. */\nbody[data-islands-ui] [data-islands-part~=\"header-crumb\"] {\n  border-radius: var(--isl-radius-sm);\n}\n\n/* View tabs sit on the island as a quiet segmented row. */\nbody[data-islands-ui] [data-conversation-tabs] {\n  gap: 22px;\n}\n\nbody[data-islands-ui] [data-conversation-tabs] [role=\"tab\"][aria-selected=\"true\"]:after {\n  border-radius: 999px;\n  height: 2px;\n}\n\n/* ==========================================================================\n   Header utilities live in the window bar\n   The three trailing controls (session tools, side panel, right panel) leave\n   the conversation island and dock at the bar's right edge, vertically aligned\n   with the workspace toggle on the left.\n   ========================================================================== */\n@media (min-width: 768px) {\n  /* Windows leaves these controls in the conversation header: the native\n     caption row already exists, so the skin keeps no extra strip to dock\n     them into. */\n  html:not([data-windows-titlebar]) body[data-islands-ui] [data-islands-part~=\"header-utilities\"] {\n    position: fixed;\n    top: calc(var(--isl-chrome-top) + 10px);\n    right: 41px; /* frame gap 5 + corner 28 + gap 8 */\n    z-index: 31;\n    height: 28px;\n    margin: 0;\n    align-items: center;\n  }\n\n  html:not([data-windows-titlebar]) body[data-islands-ui] [data-islands-part~=\"header-corner\"] {\n    position: fixed;\n    top: calc(var(--isl-chrome-top) + 10px);\n    right: var(--isl-gap);\n    z-index: 31;\n    height: 28px;\n    margin: 0;\n    align-items: center;\n  }\n}\n\n/* ==========================================================================\n   Always-visible right sidebar toggle\n   The native header button unmounts while the panel is open and the panel\n   carries its own collapse control. On every platform except Windows the top\n   bar owns one persistent toggle instead, and closes through the native\n   collapse action. Windows keeps DSH's own controls: the header corner opens\n   the panel and the panel header closes it.\n   ========================================================================== */\n/* Body-portaled (see RightPanelToggle): keep it out of the DOM flow while the\n   skin is off, so the base rule cannot leak a raw button into the page. */\n.isl-rightToggle {\n  display: none;\n}\n\n/* z-index 900: above the workbench panel host (dsh-better-sidebar: host 25,\n   dock 40, float 60, floating window 90) and the app's transient tooltip/\n   hovercard layer (100), below menus and dialogs (1000+). The button is\n   portaled to <body>, so this value competes with the body-level layers\n   directly instead of being trapped in the frame's z-index-20 overlay layer. */\nbody[data-islands-ui] .isl-rightToggle {\n  position: fixed;\n  top: calc(var(--isl-chrome-top) + 10px);\n  right: var(--isl-gap);\n  z-index: 900;\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  border: 0;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n  pointer-events: auto;\n  -webkit-app-region: no-drag;\n}\n\n/* The product icon set has one panel glyph, drawn with its divider on the\n   left. The right-hand toggle mirrors it, the same way DSH's own right rail\n   flips the same symbol for its collapse control. */\nbody[data-islands-ui] .isl-rightToggle svg {\n  transform: scaleX(-1);\n}\n\nbody[data-islands-ui] .isl-rightToggle:hover,\nbody[data-islands-ui] .isl-rightToggle[aria-pressed='true'] {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-rightToggle:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: -2px;\n}\n\n/* Windows has no island top bar, so the portalled copy steps aside and DSH's\n   own expand/collapse buttons below are left alone. */\nhtml[data-windows-titlebar] body[data-islands-ui] .isl-rightToggle {\n  display: none;\n}\n\n/* Outside Windows the top bar owns open and close; the island's own\n   expand/collapse controls would duplicate it. */\nhtml:not([data-windows-titlebar]) body[data-islands-ui] [data-sidebar-right-expand] {\n  /* Keep the native expand button's box in the layout even though the top\n     bar's toggle paints over it. Other header plugins anchor to this\n     button's rect (dsh-better-sidebar's blank-session dock fallback does),\n     and `display: none` collapses that rect to 0x0, sending them to the\n     top-left corner where they collide with the workspace toggle. */\n  visibility: hidden !important;\n  pointer-events: none !important;\n}\n\nhtml:not([data-windows-titlebar]) body[data-islands-ui] [data-sidebar-right-toggle] {\n  display: none !important;\n}\n\n/* ---- 31-caret.css ---- */\n/* ==========================================================================\n   Islands UI · 31 composer caret\n   The send circle and the smooth caret of the conversation composer. Both are\n   driven by the accent token, so a custom Islands accent reaches them without\n   naming a host class: the send button is read through its skin part, and the\n   caret through the composer's own `data-composer-*` hooks.\n   ========================================================================== */\n\n/* The send circle is the composer's primary action. The stock sheet paints it\n   with the info-fill token, which a custom accent does not remap; use the\n   accent token so the setting reaches it. The stock hover still applies while\n   following the theme; a custom accent derives its own shade in the direction\n   the stock token uses for that theme. */\nbody[data-islands-ui] [data-islands-part~=\"composer-primary\"] {\n  background-color: var(--dsw-alias-state-business-primary);\n}\n\nbody[data-islands-ui][data-islands-accent] [data-islands-part~=\"composer-primary\"]:hover:not(:disabled) {\n  background-color: color-mix(in srgb, var(--isl-accent) 86%, #fff);\n}\n\nbody[data-islands-ui][data-islands-accent][data-ds-dark-theme] [data-islands-part~=\"composer-primary\"]:hover:not(:disabled) {\n  background-color: color-mix(in srgb, var(--isl-accent) 86%, #000);\n}\n\n/* ---- Caret ---------------------------------------------------------------\n   The caret always follows the theme accent: a custom Islands accent remaps\n   `--dsw-alias-state-business-primary`, so both the native caret and the\n   smooth overlay below read the same token. */\n\nbody[data-islands-ui] [data-composer-input] {\n  caret-color: var(--dsw-alias-state-business-primary);\n}\n\n/* Smooth caret: while the overlay is painting a composer, that composer's\n   native caret is hidden. Every fallback state (IME composition, no\n   measurement, a non-collapsed selection) removes the marker first, so the\n   native caret is never lost. A selected command chip suppresses the caret\n   entirely, as in the stock composer. */\nbody[data-islands-ui][data-islands-smooth-caret] [data-composer-input][data-islands-caret-active] {\n  caret-color: transparent;\n}\n\nbody[data-islands-ui][data-islands-smooth-caret] [data-composer-input][data-composer-composing]:not([data-composer-chip-selected]) {\n  caret-color: var(--dsw-alias-state-business-primary);\n}\n\nbody[data-islands-ui] [data-composer-input][data-composer-chip-selected] {\n  caret-color: transparent;\n}\n\n/* The overlay is a sibling of the contenteditable inside its positioned\n   wrapper, so it scrolls and clips with the draft instead of floating over\n   the island. 2px is a deliberate accent treatment at the composer's 14px\n   type size (the native caret is 1px); height matches the text glyph box. */\n.isl-caret {\n  position: absolute;\n  top: 0;\n  left: 0;\n  z-index: 1;\n  display: block;\n  width: 2px;\n  border-radius: 1px;\n  background: var(--dsw-alias-state-business-primary, var(--isl-accent, #4176e6));\n  opacity: 0;\n  pointer-events: none;\n  will-change: transform;\n  transition: transform 150ms cubic-bezier(0.2, 0.7, 0.2, 1);\n}\n\n.isl-caret.is-jump {\n  transition: none;\n}\n\n.isl-caret.is-on {\n  opacity: 1;\n  animation: isl-caret-blink 1.06s step-end infinite;\n}\n\n/* Keep the caret solid while it is moving; the blink resumes after a short\n   idle, like a native caret. */\n.isl-caret.is-typing {\n  animation: none;\n  opacity: 1;\n}\n\n@keyframes isl-caret-blink {\n  0%,\n  49% {\n    opacity: 1;\n  }\n\n  50%,\n  100% {\n    opacity: 0;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .isl-caret,\n  .isl-caret.is-jump {\n    transition: none;\n  }\n}\n\n/* ---- 40-settings.css ---- */\n/* ==========================================================================\n   Islands UI · 40 settings (and shared dialog surfaces)\n   The settings window is an island; its navigation is a recessed island.\n   ========================================================================== */\n\nbody[data-islands-ui] [data-islands-part~=\"settings-overlay\"] {\n  background: transparent;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-mask\"] {\n  background: var(--dsw-alias-bg-mask-1);\n  backdrop-filter: var(--dsw-mask-blur);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-panel\"] {\n  width: 860px;\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  border-radius: 24px;\n  box-shadow: var(--isl-shadow-float);\n  padding: 10px;\n  gap: 8px;\n  grid-template-columns: 188px minmax(0, 1fr);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-title\"] {\n  padding: 8px 8px 6px;\n  font-size: 15px;\n  font-weight: 600;\n  letter-spacing: -0.01em;\n}\n\n/* The navigation mirrors the workspace list: no recessed panel, quiet rows. */\nbody[data-islands-ui] [data-islands-part~=\"settings-nav\"] {\n  padding: 4px;\n  background: transparent;\n  border: 0;\n  border-radius: 0;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-list\"] {\n  gap: 2px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-cell\"] {\n  height: 32px;\n  padding: 6px 8px;\n  border-radius: var(--isl-radius-sm);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 18px;\n  gap: 8px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-cell\"]:hover {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-cell\"][data-islands-part~=\"settings-nav-active\"] {\n  background: var(--isl-active);\n  color: var(--dsw-alias-label-primary);\n  font-weight: 500;\n  box-shadow: none;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-icon\"] {\n  width: 16px;\n  height: 16px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-nav-icon\"] svg {\n  width: 100%;\n  height: 100%;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-header\"] {\n  height: 48px;\n  padding: 6px 6px 0 8px;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-options\"] {\n  padding: 0 8px 16px;\n  background: transparent;\n}\n\nbody[data-islands-ui] [data-islands-part~=\"settings-close\"] {\n  border-radius: var(--isl-radius-sm);\n}\n\n/* Cards and sections inside settings pages keep the host's own geometry and\n   use the skin's card tokens (00-tokens). They are deliberately not matched by\n   local class name: the plugin settings pages also ship `.card`/`.section`,\n   and a broad match restyles their internals. */\n\n/* The general-page rows keep their separators but at island quietness. */\nbody[data-islands-ui] [data-slot='settings.general.item'] > * {\n  border-bottom-color: var(--isl-border-soft);\n}\n\nbody[data-islands-ui] [data-slot='settings.general.item']:last-child > * {\n  border-bottom: 0;\n}\n\n/* Dialogs opened from settings (confirmations, pickers). */\nbody[data-islands-ui] [role='dialog'] {\n  border-radius: var(--isl-radius-xl);\n}\n\n/* Account page cards. */\nbody[data-islands-ui] [data-islands-part~=\"account-balance-card\"] {\n  border-radius: var(--isl-radius-lg);\n  border: 1px solid var(--isl-border-soft);\n  background: var(--isl-surface);\n}\n\n/* ---- 45-model-picker.css ---- */\n/* ==========================================================================\n   Islands UI · 45 composer model picker\n   Trigger chip + model list + reasoning slider, in the Islands language.\n   ========================================================================== */\n\n/* Mounted into the composer slot whether or not the skin is on; the base rule\n   keeps a raw chip out of the composer when the attribute is absent. */\n.isl-model {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-model {\n  position: relative;\n  display: flex;\n  align-items: center;\n  min-width: 0;\n}\n\nbody[data-islands-ui] .isl-modelTrigger {\n  box-sizing: border-box;\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  max-width: 260px;\n  height: 28px;\n  padding: 0 8px;\n  border: 1px solid transparent;\n  border-radius: 999px;\n  background: var(--isl-surface-muted);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  cursor: pointer;\n  transition: background-color 0.12s var(--ds-ease-in-out);\n}\n\nbody[data-islands-ui] .isl-modelTrigger:hover:not(:disabled) {\n  background: var(--isl-surface-sunken);\n}\n\nbody[data-islands-ui] .isl-modelTrigger:disabled {\n  opacity: 0.55;\n  cursor: default;\n}\n\nbody[data-islands-ui] .isl-modelTrigger:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n\nbody[data-islands-ui] .isl-modelIcon {\n  display: var(--dsh-composer-model-icon-display, none);\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n\nbody[data-islands-ui] .isl-modelName {\n  display: var(--dsh-composer-model-text-display, inline);\n  min-width: 0;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-modelEffort {\n  display: var(--dsh-composer-model-text-display, inline);\n  flex-shrink: 1000;\n  min-width: 0;\n  color: var(--dsw-alias-label-caption);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-modelChevron {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-caption);\n  transition: transform 0.12s var(--ds-ease-in-out);\n}\n\nbody[data-islands-ui] .isl-modelChevron.is-open {\n  transform: rotate(180deg);\n}\n\n/* ---- Menu ---------------------------------------------------------------- */\nbody[data-islands-ui] .isl-modelMenu {\n  position: fixed;\n  z-index: 1100;\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  max-height: min(460px, calc(100vh - 24px));\n  padding: 6px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-lg);\n  background: var(--isl-surface);\n  box-shadow: var(--isl-shadow-float);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-y: auto;\n  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);\n  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);\n}\n\nbody[data-islands-ui] .isl-modelPaneHead {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  padding: 0 4px 6px;\n}\n\nbody[data-islands-ui] .isl-modelMenuTitle {\n  padding: 2px 4px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\nbody[data-islands-ui] .isl-modelBack {\n  display: grid;\n  place-items: center;\n  flex: none;\n  width: 24px;\n  height: 24px;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-modelBack:hover {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-modelBackIcon {\n  display: inline-flex;\n  transform: rotate(90deg);\n}\n\nbody[data-islands-ui] .isl-modelGroups {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\nbody[data-islands-ui] .isl-modelGroup + .isl-modelGroup {\n  margin-top: 6px;\n}\n\nbody[data-islands-ui] .isl-modelGroupName {\n  padding: 6px 8px 2px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\nbody[data-islands-ui] .isl-modelOption {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  min-height: 34px;\n  padding: 6px 8px;\n  border: 0;\n  border-radius: var(--isl-radius-md);\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-modelOption:hover {\n  background: var(--isl-hover);\n}\n\nbody[data-islands-ui] .isl-modelOption.is-selected {\n  background: var(--isl-surface-muted);\n}\n\nbody[data-islands-ui] .isl-modelOptionName {\n  flex: 1;\n  min-width: 0;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-modelCheck {\n  display: inline-flex;\n  flex: none;\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-modelEmpty {\n  padding: 10px 8px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n}\n\n/* ---- Reasoning effort ---------------------------------------------------- */\nbody[data-islands-ui] .isl-effortPopup {\n  position: relative;\n  padding: 9px 10px 8px;\n  text-align: center;\n}\n\nbody[data-islands-ui] .isl-effortReset {\n  position: absolute;\n  top: 5px;\n  right: 5px;\n  display: grid;\n  place-items: center;\n  width: 24px;\n  height: 24px;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-effortReset:hover:not(:disabled) {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-effortReset:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\nbody[data-islands-ui] .isl-effortName {\n  color: var(--dsw-alias-state-business-primary);\n  font-size: 18px;\n  line-height: 24px;\n  font-weight: 600;\n  letter-spacing: -0.01em;\n}\n\nbody[data-islands-ui] .isl-effortModel {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  max-width: 100%;\n  margin-top: 1px;\n  padding: 1px 6px;\n  border: 0;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 13px;\n  line-height: 18px;\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-effortModel:hover {\n  background: var(--isl-hover);\n  color: var(--dsw-alias-label-secondary);\n}\n\nbody[data-islands-ui] .isl-effortModelName {\n  min-width: 0;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-effortModelChevron {\n  display: inline-flex;\n  flex: none;\n  color: inherit;\n  transform: rotate(-90deg);\n}\n\nbody[data-islands-ui] .isl-effortSliderWrap {\n  position: relative;\n  margin: 7px 2px 0;\n}\n\nbody[data-islands-ui] .isl-effortSlider {\n  -webkit-appearance: none;\n  appearance: none;\n  display: block;\n  width: 100%;\n  height: 24px;\n  margin: 0;\n  padding: 0;\n  background: transparent;\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-effortSlider::-webkit-slider-runnable-track {\n  height: 20px;\n  border-radius: 999px;\n  background: linear-gradient(\n    90deg,\n    var(--dsw-alias-state-business-primary) 0\n      calc(12px + (100% - 24px) * var(--isl-ratio, 0)),\n    var(--isl-surface-sunken) calc(12px + (100% - 24px) * var(--isl-ratio, 0)) 100%\n  );\n}\n\nbody[data-islands-ui] .isl-effortSlider::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  appearance: none;\n  box-sizing: border-box;\n  width: 24px;\n  height: 24px;\n  margin-top: -2px;\n  border: 0;\n  border-radius: 50%;\n  background: #fff;\n  box-shadow:\n    0 1px 4px rgba(17, 24, 39, 0.22),\n    0 0 0 0.5px rgba(17, 24, 39, 0.06);\n}\n\nbody[data-islands-ui] .isl-effortSlider:focus-visible {\n  outline: none;\n}\n\nbody[data-islands-ui] .isl-effortSlider:focus-visible::-webkit-slider-thumb {\n  box-shadow:\n    0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-business-primary) 26%, transparent),\n    0 1px 4px rgba(17, 24, 39, 0.22);\n}\n\nbody[data-islands-ui] .isl-effortDots {\n  position: absolute;\n  inset: 0;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 0 12px;\n  pointer-events: none;\n}\n\nbody[data-islands-ui] .isl-effortDot {\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: var(--isl-border-strong);\n}\n\nbody[data-islands-ui] .isl-effortDot.is-filled {\n  background: rgba(255, 255, 255, 0.55);\n}\n\nbody[data-islands-ui] .isl-modelError {\n  margin: 8px 8px 2px;\n  padding: 6px 8px;\n  border-radius: var(--isl-radius-sm);\n  background: var(--dsw-alias-interactive-bg-hover-danger);\n  color: var(--dsw-alias-state-error-primary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\n/* ---- 47-workspace-icon.css ---- */\n/* ==========================================================================\n   Islands UI · 47 workspace icons\n   The per-workspace Lucide glyph in the sidebar row, and its picker dialog.\n   ========================================================================== */\n\n/* The host's folder cell is marked as the workspace-folder part. While a\n   workspace has a chosen glyph the row carries data-islands-workspace-icon:\n   the native folder hides and the appended Lucide svg shows. Outside the skin\n   the glyph is hidden and the host folder returns untouched. */\n[data-islands-workspace-icon-glyph] {\n  display: none;\n}\n\nbody[data-islands-ui]\n  [data-row-key^='workspace:'][data-islands-workspace-icon]\n  [data-islands-part~=\"workspace-folder\"]\n  > [data-islands-workspace-icon-glyph] {\n  display: block;\n}\n\nbody[data-islands-ui]\n  [data-row-key^='workspace:'][data-islands-workspace-icon]\n  [data-islands-part~=\"workspace-folder\"]\n  > svg:not([data-islands-workspace-icon-glyph]) {\n  display: none;\n}\n\n/* ---- Picker -------------------------------------------------------------- */\n\n/* Mounted with the skin chrome and portaled to body; the base rule keeps it\n   out of the page on a cold start without the skin attribute. */\n.isl-wsIconMask {\n  display: none;\n}\n\nbody[data-islands-ui] .isl-wsIconMask {\n  position: fixed;\n  inset: 0;\n  z-index: 2000;\n  display: grid;\n  place-items: center;\n  box-sizing: border-box;\n  padding: 24px;\n  background: var(--dsw-alias-bg-mask-1);\n  backdrop-filter: var(--dsw-mask-blur);\n}\n\nbody[data-islands-ui] .isl-wsIconDialog {\n  box-sizing: border-box;\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  width: 520px;\n  max-width: 100%;\n  max-height: min(640px, calc(100vh - 48px));\n  padding: 16px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-xl);\n  background: var(--isl-surface);\n  box-shadow: var(--isl-shadow-float);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n}\n\nbody[data-islands-ui] .isl-wsIconHead {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  min-width: 0;\n}\n\nbody[data-islands-ui] .isl-wsIconPreview {\n  box-sizing: border-box;\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 44px;\n  height: 44px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-md);\n  background: var(--isl-surface-muted);\n  color: var(--dsw-alias-state-business-primary);\n}\n\nbody[data-islands-ui] .isl-wsIconPreviewDefault {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 14px;\n}\n\nbody[data-islands-ui] .isl-wsIconHeading {\n  min-width: 0;\n}\n\nbody[data-islands-ui] .isl-wsIconTitleRow {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\nbody[data-islands-ui] .isl-wsIconTitle {\n  flex: none;\n  font-size: 14px;\n  font-weight: 600;\n  line-height: 20px;\n}\n\n/* The package badge doubles as the shortcut to the skin's settings section. */\nbody[data-islands-ui] .isl-wsIconBrand {\n  box-sizing: border-box;\n  flex: none;\n  height: 20px;\n  padding: 0 7px;\n  border: 1px solid var(--isl-border);\n  border-radius: 999px;\n  background: var(--isl-surface-muted);\n  color: var(--dsw-alias-label-tertiary);\n  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);\n  font-size: 10px;\n  line-height: 18px;\n  letter-spacing: 0.01em;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-wsIconBrand:hover {\n  border-color: var(--isl-border-strong);\n  background: var(--isl-surface-sunken);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-wsIconBrand:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid\n    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n\nbody[data-islands-ui] .isl-wsIconHint {\n  overflow: hidden;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\nbody[data-islands-ui] .isl-wsIconSearch {\n  box-sizing: border-box;\n  flex: none;\n  width: 100%;\n  height: 34px;\n  padding: 0 10px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-md);\n  background: var(--isl-surface-muted);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  outline: none;\n}\n\nbody[data-islands-ui] .isl-wsIconSearch::placeholder {\n  color: var(--dsw-alias-label-tertiary);\n}\n\nbody[data-islands-ui] .isl-wsIconSearch:focus-visible {\n  border-color: var(--dsw-alias-state-business-primary);\n  box-shadow: 0 0 0 2px\n    color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent);\n}\n\nbody[data-islands-ui] .isl-wsIconGrid {\n  display: grid;\n  flex: 1 1 auto;\n  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));\n  align-content: start;\n  gap: 6px;\n  min-height: 0;\n  padding: 2px;\n  overflow-y: auto;\n  scrollbar-width: thin;\n  scrollbar-color: var(--isl-border-strong) transparent;\n}\n\nbody[data-islands-ui] .isl-wsIconCell {\n  box-sizing: border-box;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  aspect-ratio: 1;\n  padding: 0;\n  border: 1px solid transparent;\n  border-radius: var(--isl-radius-sm);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-wsIconCell:hover {\n  background: var(--isl-surface-muted);\n  color: var(--dsw-alias-label-primary);\n}\n\nbody[data-islands-ui] .isl-wsIconCell.is-selected {\n  border-color: var(--dsw-alias-state-business-primary);\n  background: color-mix(\n    in srgb,\n    var(--dsw-alias-state-business-primary) 12%,\n    transparent\n  );\n  color: var(--dsw-alias-state-business-primary);\n}\n\nbody[data-islands-ui] .isl-wsIconCell:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid\n    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n\nbody[data-islands-ui] .isl-wsIconEmpty {\n  grid-column: 1 / -1;\n  padding: 24px 0;\n  color: var(--dsw-alias-label-tertiary);\n  text-align: center;\n}\n\nbody[data-islands-ui] .isl-wsIconFoot {\n  display: flex;\n  flex: none;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding-top: 2px;\n}\n\nbody[data-islands-ui] .isl-wsIconActions {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\nbody[data-islands-ui] .isl-wsIconBtn {\n  box-sizing: border-box;\n  height: 32px;\n  padding: 0 12px;\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-md);\n  background: var(--isl-surface);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  cursor: pointer;\n}\n\nbody[data-islands-ui] .isl-wsIconBtn:hover:not(:disabled) {\n  background: var(--isl-surface-muted);\n}\n\nbody[data-islands-ui] .isl-wsIconBtn:disabled {\n  opacity: 0.45;\n  cursor: default;\n}\n\nbody[data-islands-ui] .isl-wsIconBtn.is-primary {\n  border-color: transparent;\n  background: var(--dsw-alias-state-business-primary);\n  color: #fff;\n}\n\nbody[data-islands-ui] .isl-wsIconBtn.is-primary:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 88%, #000);\n}\n\nbody[data-islands-ui] .isl-wsIconBtn:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid\n    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n\n/* ---- Settings: bulk action ---------------------------------------------- */\n\n/* These stay unscoped: the Islands settings page is also visible while the\n   skin is off, and the row must look like a normal plugin setting there. */\n.isl-bulkIconsBtn {\n  box-sizing: border-box;\n  flex: none;\n  height: 30px;\n  padding: 0 12px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  background: var(--dsw-alias-bg-layer-3);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 12px;\n  line-height: 20px;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\n.isl-bulkIconsBtn:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(17, 24, 39, 0.06));\n}\n\n.isl-bulkIconsBtn:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid\n    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n\n.isl-bulkStatus {\n  margin-top: 2px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\n.isl-bulkIconsPop {\n  position: fixed;\n  z-index: 30;\n  box-sizing: border-box;\n  width: 300px;\n  max-width: calc(100vw - 24px);\n  padding: 12px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 12px;\n  background: var(--dsw-alias-bg-layer-1);\n  box-shadow: var(--dsw-elevation-panel, 0 12px 32px rgba(17, 24, 39, 0.18));\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.isl-bulkIconsPopTitle {\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 20px;\n}\n\n.isl-bulkIconsPopDesc {\n  margin-top: 4px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.isl-bulkIconsPopActions {\n  display: flex;\n  justify-content: flex-end;\n  gap: 8px;\n  margin-top: 12px;\n}\n\n.isl-bulkIconsPopCancel,\n.isl-bulkIconsPopConfirm {\n  box-sizing: border-box;\n  height: 28px;\n  padding: 0 10px;\n  border-radius: 8px;\n  font: inherit;\n  font-size: 12px;\n  line-height: 20px;\n  cursor: pointer;\n}\n\n.isl-bulkIconsPopCancel {\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n}\n\n.isl-bulkIconsPopCancel:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(17, 24, 39, 0.06));\n}\n\n.isl-bulkIconsPopConfirm {\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93a40) 45%, transparent);\n  background: transparent;\n  color: var(--dsw-alias-state-error-primary, #d93a40);\n}\n\n.isl-bulkIconsPopConfirm:hover {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93a40) 70%, transparent);\n  background: var(\n    --dsw-alias-interactive-bg-hover-danger,\n    color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93a40) 12%, transparent)\n  );\n}\n\n.isl-bulkIconsPopCancel:focus-visible,\n.isl-bulkIconsPopConfirm:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid\n    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 1px;\n}\n\n.isl-bulkIconsPopConfirm:focus-visible {\n  outline-color: var(--dsw-alias-state-error-primary, #d93a40);\n}\n\n/* ---- 50-components.css ---- */\n/* ==========================================================================\n   Islands UI · 50 shared components\n   Small, reusable pieces used by the skin's own surfaces. All values come from\n   the token layer, so nothing here is page-specific.\n   ========================================================================== */\n\n/* ---- Preference row (rendered into settings.general.item) ---------------- */\nbody[data-islands-ui] .isl-prefRow,\n.isl-prefRow {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n  padding: 16px 0;\n  border-bottom: 0.5px solid var(--dsw-alias-border-l2);\n  color: var(--dsw-alias-label-primary);\n  font-size: 14px;\n  line-height: 20px;\n}\n\nbody[data-islands-ui] .isl-prefRow:last-child,\n.isl-prefRow:last-child {\n  border-bottom: 0;\n}\n\n.isl-prefText {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n}\n\n.isl-prefTitle {\n  color: var(--dsw-alias-label-primary);\n  font-size: 14px;\n  line-height: 20px;\n}\n\n.isl-prefDesc {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* Inline compatibility hint on a preference row (never a global notice). */\n.isl-prefWarn {\n  margin-top: 2px;\n  color: #a86b00;\n  font-size: 11px;\n  line-height: 16px;\n}\n\nbody[data-ds-dark-theme] .isl-prefWarn {\n  color: #f0c274;\n}\n\n/* ---- Switch -------------------------------------------------------------- */\n.isl-switch {\n  position: relative;\n  flex: none;\n  width: 38px;\n  height: 22px;\n  padding: 0;\n  border: 0;\n  border-radius: 999px;\n  cursor: pointer;\n  background: var(--dsw-alias-bg-layer-3);\n  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l2);\n  transition: background-color 0.15s var(--ds-ease-in-out);\n}\n\n.isl-switch[aria-checked='true'] {\n  background: var(--dsw-alias-state-business-primary);\n  box-shadow: none;\n}\n\n.isl-switch:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 2px;\n}\n\n.isl-switchThumb {\n  position: absolute;\n  top: 3px;\n  left: 3px;\n  width: 16px;\n  height: 16px;\n  border-radius: 50%;\n  background: #fff;\n  box-shadow: 0 1px 2px rgba(17, 24, 39, 0.25);\n  transition: transform 0.15s var(--ds-ease-in-out);\n}\n\n.isl-switch[aria-checked='true'] .isl-switchThumb {\n  transform: translateX(16px);\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .isl-switch,\n  .isl-switchThumb {\n    transition: none;\n  }\n}\n\n/* ---- Popover / menu materials ------------------------------------------- */\nbody[data-islands-ui] [data-menu-material] {\n  border-radius: var(--isl-radius-lg);\n  border: 1px solid var(--isl-border-soft);\n  box-shadow: var(--isl-shadow-float);\n}\n\nbody[data-islands-ui] [role='dialog'],\nbody[data-islands-ui] [role='menu'],\nbody[data-islands-ui] [role='listbox'] {\n  border-radius: var(--isl-radius-lg);\n}\n\n/* ---- Scrollbars ---------------------------------------------------------- */\nbody[data-islands-ui] ::-webkit-scrollbar-thumb {\n  border-radius: 999px;\n}\n\n/* ---- Focus --------------------------------------------------------------- */\nbody[data-islands-ui] :focus-visible {\n  outline-offset: 1px;\n}\n\n/* ---- Dedicated settings page ------------------------------------------- */\n.isl-settingsPage {\n  box-sizing: border-box;\n  max-width: 760px;\n  padding: 4px 8px 24px;\n}\n\n.isl-settingsPageHead {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n\n.isl-settingsPageLogo {\n  display: inline-flex;\n  flex: none;\n}\n\n.isl-settingsPageHeadText {\n  min-width: 0;\n}\n\n.isl-settingsPageTitle {\n  color: var(--dsw-alias-label-primary);\n  font-size: 15px;\n  font-weight: 600;\n  line-height: 22px;\n}\n\n.isl-settingsPageDesc {\n  margin-top: 4px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* Master switch: one standalone card above the grouped settings. */\n.isl-settingsMaster {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n  margin-top: 16px;\n  padding: 14px 16px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 12px;\n  background: var(--dsw-alias-bg-layer-3);\n}\n\n.isl-settingsMasterTitle {\n  color: var(--dsw-alias-label-primary);\n  font-size: 14px;\n  font-weight: 600;\n  line-height: 20px;\n}\n\n.isl-settingsMasterDesc {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* Grouped settings: a heading (accent bar + subtitle) opens each layer. The\n   heading's top hairline replaces the previous row's bottom hairline so the\n   section break stays a single line. */\n.isl-settingsPage .isl-prefRow:has(+ .isl-settingsGroupHead) {\n  border-bottom: 0;\n}\n\n.isl-settingsGroupHead {\n  margin: 26px 0 0;\n  padding: 16px 0 0;\n  border-top: 1px solid var(--dsw-alias-border-l2);\n}\n\n.isl-settingsGroupTitle {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 20px;\n}\n\n.isl-settingsGroupTitle::before {\n  content: '';\n  flex: none;\n  width: 3px;\n  height: 12px;\n  border-radius: 2px;\n  background: var(--dsw-alias-state-business-primary);\n}\n\n/* Detected DSH release + sidebar dialect: diagnosis for support reports. */\n.isl-settingsMeta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  margin-top: 10px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\n.isl-settingsMetaValue {\n  padding: 0 5px;\n  border-radius: 4px;\n  background: var(--isl-surface-muted);\n  color: var(--dsw-alias-label-secondary);\n  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);\n  font-size: 11px;\n}\n\n.isl-settingsMetaSeparator {\n  opacity: 0.6;\n}\n\n.isl-accentPicker {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n\n.isl-accentSwatch {\n  box-sizing: border-box;\n  width: 24px;\n  height: 24px;\n  padding: 0;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 50%;\n  background-clip: padding-box;\n  cursor: pointer;\n  transition:\n    transform 0.12s var(--ds-ease-in-out),\n    box-shadow 0.12s var(--ds-ease-in-out);\n}\n\n.isl-accentSwatch:hover {\n  transform: scale(1.08);\n}\n\n.isl-accentSwatch.is-selected {\n  box-shadow:\n    0 0 0 2px var(--dsw-alias-bg-base),\n    0 0 0 3.5px var(--dsw-alias-label-primary);\n}\n\n.isl-accentSwatch.is-default {\n  background: linear-gradient(135deg, #ffffff 0 47%, #c4c8ce 47% 53%, #1b1c1f 53% 100%);\n}\n\n.isl-accentCustom {\n  position: relative;\n  display: grid;\n  place-items: center;\n  width: 24px;\n  height: 24px;\n  border: 1px dashed var(--dsw-alias-border-l3);\n  border-radius: 50%;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n}\n\n.isl-accentCustom::before {\n  content: '+';\n  font-size: 14px;\n  line-height: 1;\n}\n\n.isl-accentCustom input {\n  position: absolute;\n  inset: -4px;\n  width: 32px;\n  height: 32px;\n  opacity: 0;\n  cursor: pointer;\n}\n\n\n/* ---- Compatibility notice ------------------------------------------------\n   Rendered while the skin is OFF, so nothing here may rely on the `--isl-*`\n   scale or on `body[data-islands-ui]`. Every custom property carries a\n   fallback and every color comes from the public DSH theme tokens. */\n\n.isl-compatToast {\n  position: fixed;\n  right: 16px;\n  bottom: 16px;\n  z-index: 2000;\n  box-sizing: border-box;\n  display: flex;\n  align-items: flex-start;\n  gap: 6px;\n  width: min(380px, calc(100vw - 32px));\n  padding: 12px 10px 12px 14px;\n  border: 1px solid rgba(224, 160, 24, 0.5);\n  border-left: 3px solid #e0a018;\n  border-radius: var(--isl-radius-lg, 16px);\n  background: var(--dsw-alias-bg-overlay, #ffffff);\n  color: var(--dsw-alias-label-primary, #1f2328);\n  box-shadow: 0 14px 36px -14px rgba(0, 0, 0, 0.35);\n  font-size: 13px;\n  line-height: 19px;\n  cursor: pointer;\n  opacity: 0;\n  transform: translateY(10px);\n  transition:\n    opacity 0.16s ease,\n    transform 0.16s ease;\n}\n\n.isl-compatToast.is-visible {\n  opacity: 1;\n  transform: none;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .isl-compatToast {\n    transition: none;\n  }\n}\n\n.isl-compatToastBody {\n  flex: 1;\n  min-width: 0;\n}\n\n.isl-compatToastTitle {\n  font-weight: 600;\n}\n\n.isl-compatToastText {\n  margin-top: 2px;\n  color: var(--dsw-alias-label-secondary, #555b63);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.isl-compatToastAction {\n  margin-top: 6px;\n  color: #a86b00;\n  font-size: 12px;\n  font-weight: 600;\n}\n\n.isl-compatToastClose {\n  flex: none;\n  width: 22px;\n  height: 22px;\n  padding: 0;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary, #737a82);\n  font-size: 16px;\n  line-height: 1;\n  cursor: pointer;\n}\n\n.isl-compatToastClose:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(17, 24, 39, 0.06));\n  color: var(--dsw-alias-label-primary, #1f2328);\n}\n\n/* The yield prompt. Same shell as the compatibility toast, but it is a\n   decision rather than a notice: it does not respond to a click anywhere, it\n   has real buttons, and it stays until answered. Blue accent, not amber. */\n.isl-yieldToast {\n  position: fixed;\n  right: 16px;\n  bottom: 16px;\n  z-index: 2001;\n  box-sizing: border-box;\n  display: flex;\n  align-items: flex-start;\n  gap: 6px;\n  width: min(400px, calc(100vw - 32px));\n  padding: 12px 10px 12px 14px;\n  border: 1px solid color-mix(in srgb, var(--isl-accent, #4176e6) 45%, transparent);\n  border-left: 3px solid var(--isl-accent, #4176e6);\n  border-radius: var(--isl-radius-lg, 16px);\n  background: var(--dsw-alias-bg-overlay, #ffffff);\n  color: var(--dsw-alias-label-primary, #1f2328);\n  box-shadow: 0 14px 36px -14px rgba(0, 0, 0, 0.35);\n  font-size: 13px;\n  line-height: 19px;\n  opacity: 0;\n  transform: translateY(10px);\n  /* Clip the countdown bar to the rounded corners. */\n  overflow: hidden;\n  transition:\n    opacity 0.16s ease,\n    transform 0.16s ease;\n}\n\n.isl-yieldToast.is-visible {\n  opacity: 1;\n  transform: none;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .isl-yieldToast {\n    transition: none;\n  }\n}\n\n.isl-yieldToastBody {\n  flex: 1;\n  min-width: 0;\n}\n\n.isl-yieldToastTitle {\n  font-weight: 600;\n}\n\n.isl-yieldToastText {\n  margin-top: 2px;\n  color: var(--dsw-alias-label-secondary, #555b63);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.isl-yieldToastActions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  margin-top: 8px;\n}\n\n.isl-yieldToastPrimary,\n.isl-yieldToastAction {\n  padding: 4px 10px;\n  border-radius: 8px;\n  font-size: 12px;\n  line-height: 18px;\n  cursor: pointer;\n}\n\n.isl-yieldToastPrimary {\n  border: 1px solid transparent;\n  background: var(--isl-accent, #4176e6);\n  color: #ffffff;\n  font-weight: 600;\n}\n\n.isl-yieldToastPrimary:hover {\n  background: color-mix(in srgb, var(--isl-accent, #4176e6) 86%, #000);\n}\n\n.isl-yieldToastAction {\n  border: 1px solid var(--dsw-alias-border-secondary, rgba(17, 24, 39, 0.16));\n  background: transparent;\n  color: var(--dsw-alias-label-primary, #1f2328);\n}\n\n/* Session-only \"don't ask again\": quiet enough to sit beside the buttons. */\n.isl-yieldToastMute {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  margin-left: 2px;\n  color: var(--dsw-alias-label-secondary, #555b63);\n  font-size: 12px;\n  line-height: 18px;\n  cursor: pointer;\n}\n\n.isl-yieldToastMute input {\n  width: 13px;\n  height: 13px;\n  margin: 0;\n  accent-color: var(--isl-accent, #4176e6);\n  cursor: pointer;\n}\n\n/* Countdown: a two-pixel bar draining along the top edge, clipped by the\n   prompt's rounded corners. No digits, nothing round beside the buttons. */\n.isl-yieldToastTimebar {\n  position: absolute;\n  top: 0;\n  left: 0;\n  right: 0;\n  height: 2px;\n  background: var(--isl-accent, #4176e6);\n  transform: scaleX(1);\n  transform-origin: left center;\n  pointer-events: none;\n  will-change: transform;\n}\n\n/* A dark theme needs the same hue lifted rather than swapped for blue. */\nbody[data-ds-dark-theme] .isl-yieldToastTimebar {\n  background: color-mix(in srgb, var(--isl-accent, #4176e6) 70%, #fff);\n}\n\n/* The drain itself: one compositor-driven transform over the whole window,\n   so it stays smooth no matter what the page's JavaScript is doing. */\n@keyframes isl-yield-countdown {\n  from {\n    transform: scaleX(1);\n  }\n\n  to {\n    transform: scaleX(0);\n  }\n}\n\n.isl-yieldToast.is-counting .isl-yieldToastTimebar {\n  animation: isl-yield-countdown 8000ms linear forwards;\n}\n\n.isl-yieldToast.is-paused .isl-yieldToastTimebar {\n  animation-play-state: paused;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .isl-yieldToast.is-counting .isl-yieldToastTimebar {\n    animation: none;\n  }\n}\n\n.isl-yieldToastAction:hover {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(17, 24, 39, 0.06));\n}\n\n/* The settings-page warning bar. */\n.isl-compatBanner {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  margin: 12px 0 4px;\n  padding: 12px 14px;\n  border: 1px solid rgba(224, 160, 24, 0.45);\n  border-radius: var(--isl-radius-lg, 16px);\n  background: rgba(240, 180, 41, 0.14);\n  background: color-mix(in srgb, #f0b429 14%, transparent);\n  color: var(--dsw-alias-label-primary, #1f2328);\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.isl-compatBannerIcon {\n  flex: none;\n  display: inline-flex;\n  margin-top: 1px;\n  color: #b47400;\n}\n\n.isl-compatBannerText {\n  flex: 1;\n  min-width: 0;\n}\n\n.isl-compatBannerTitle {\n  font-weight: 600;\n}\n\n.isl-compatBannerBody,\n.isl-compatBannerHint {\n  margin-top: 2px;\n  color: var(--dsw-alias-label-secondary, #555b63);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.isl-compatBannerHint {\n  margin-top: 6px;\n}\n\n.isl-compatBannerList {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px;\n  margin-top: 6px;\n  color: var(--dsw-alias-label-secondary, #555b63);\n  font-size: 12px;\n}\n\n.isl-compatAnchor {\n  padding: 0 4px;\n  border-radius: 4px;\n  background: rgba(17, 24, 39, 0.06);\n  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;\n  font-size: 11px;\n}\n\n.isl-compatBannerAction,\n.isl-yieldAction {\n  flex: none;\n  align-self: flex-start;\n  padding: 5px 10px;\n  border: 1px solid rgba(224, 160, 24, 0.5);\n  border-radius: 8px;\n  background: transparent;\n  color: #8a5a00;\n  font: inherit;\n  font-size: 12px;\n  cursor: pointer;\n}\n\n.isl-compatBannerAction:hover,\n.isl-yieldAction:hover {\n  background: rgba(240, 180, 41, 0.18);\n}\n\n.isl-compatForced {\n  margin: 8px 0 0;\n  color: var(--dsw-alias-label-tertiary, #737a82);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.isl-switch:disabled {\n  opacity: 0.45;\n  cursor: not-allowed;\n}\n\n/* The notice renders while the skin is off, so darkness is read straight from\n   the host theme attribute its own stylesheet uses. */\nbody[data-ds-dark-theme] .isl-compatBannerIcon {\n  color: #e8b451;\n}\n\nbody[data-ds-dark-theme] .isl-compatBannerAction,\nbody[data-ds-dark-theme] .isl-yieldAction {\n  border-color: rgba(240, 180, 41, 0.45);\n  color: #f2c879;\n}\n\nbody[data-ds-dark-theme] .isl-compatBannerAction:hover,\nbody[data-ds-dark-theme] .isl-yieldAction:hover {\n  background: rgba(240, 180, 41, 0.16);\n}\n\nbody[data-ds-dark-theme] .isl-compatAnchor {\n  background: rgba(255, 255, 255, 0.08);\n}\n\nbody[data-ds-dark-theme] .isl-compatToastAction {\n  color: #f0c274;\n}\n\n/* ---- 60-peers.css ---- */\n/* ==========================================================================\n   Islands UI · 60 peer adapters\n   Rules for plugins that mount their own surfaces inside the frame. These are\n   not host contracts: each peer owns the attributes and class names below, and\n   the core stylesheets never read them. The CSS gate allows [class*=...] only\n   in this file; a peer that renames its internals degrades these rules alone.\n   ========================================================================== */\n\n/* dsh-better-sidebar: the bottom workbench reserves its height on the\n   conversation column, not on the inner panel. `data-dsh-center-col` and\n   `--dsh-sidebar-height` are the peer's own marks. */\nbody[data-islands-ui] #root [data-dsh-center-col] {\n  margin-bottom: 0;\n}\n\nbody[data-islands-ui]:has([data-dsh-bottom-panel]:not([class*='Hidden'])) [data-islands-part~=\"center-column\"] {\n  /* one gap above the panel and one below it */\n  margin-bottom: calc(var(--dsh-sidebar-height, 0px) + var(--isl-gap));\n}\n\nbody[data-islands-ui] [data-dsh-bottom-panel] {\n  box-sizing: border-box;\n  /* Align the panel with the conversation island edges and let the frame\n     padding provide the bottom gap, so every island shares one gap width. */\n  margin: 0;\n  bottom: var(--isl-gap);\n  background: var(--isl-surface);\n  border: 1px solid var(--isl-border-soft);\n  border-radius: var(--isl-radius-lg);\n  box-shadow: none;\n  /* The rounded island clips its content, but NOT the height-drag strip: the\n     strip must reach into the canvas gap above the panel to be reachable\n     there. Clip the body instead (below), so the strip can overhang. */\n  overflow: visible;\n}\n\n/* Keep the island's rounded content edge with the panel's own clipping gone:\n   the body carries the radius, while the absolute resize strip and the close\n   control stay outside this clip. */\nbody[data-islands-ui] [data-dsh-bottom-panel] > [class*='panelBody'] {\n  overflow: clip;\n  border-radius: calc(var(--isl-radius-lg) - 1px);\n}\n\n/* The peer centers its strip on the panel's top border (`top: -4px;\n   height: 8px`), which was right before the skin opened a canvas gap between\n   the conversation island and the panel. Anchor the 10px strip to that gap\n   instead: 5px above the border box top (the whole gap) and 5px inside the\n   panel, matching the side handles' straddle. `top` is relative to the panel's\n   padding box, hence the extra 1px border compensation. */\nbody[data-islands-ui] [data-dsh-bottom-panel] > [class*='bottomResize'] {\n  top: calc(-1px - var(--isl-gap));\n  height: 10px;\n}";

    // The top bar's left lead is window chrome: on the desktop it clears the
    // traffic lights, in a browser there is nothing to clear. `data-platform`
    // answers that only for the shells that write it, so the browser surface is
    // marked explicitly, before the stylesheet below lands, and the bar's first
    // paint is already on the right side of the question.
    markSurface();

    const ATTRIBUTE = SKIN_ATTR;
    const STORAGE_KEY = 'dsh-islands-ui:enabled';
    const WORKSPACE_ATTR = 'data-islands-workspace-collapsed';
    /** Inline no-op that wakes the desktop caption-colour observer. */
    const CAPTION_SYNC_PROPERTY = '--isl-caption-sync';
    /** Escape hatch, session scoped so the next launch re-runs the check. */
    const FORCE_KEY = 'dsh-islands-ui:force';
    /**
     * Contracts every Islands layout depends on. They do not exist when
     * `apply()` runs (the shell mounts afterwards), so the gate waits for the
     * root slot and only then decides whether this build still matches.
     */
    const CORE_CONTRACTS = [HOST.ROOT_SLOT, HOST.SIDEBAR_SLOT];
    const CORE_PARTS = ['layout-frame', 'center-column', 'sidebar-root'];
    const FRAME = partSelector('layout-frame');

    let animateTimer;
    let skinRegistrar = null;
    let publishRightbarWidth = null;
    let activated = false;
    /** Release reported by the client boot, and the structure observed on the page. */
    let shellVersion = null;
    let shellStructure = 'unknown';
    let styleTag = null;
    let compatState = { status: 'checking', missing: [], forced: false, version: null, structure: 'unknown' };
    const compatListeners = new Set();
    /** Dismisses the compatibility toast while one is on screen. */
    let compatToastDismiss = null;
    /** Runtime yield state; `active` until another participant wins the sidebar. */
    let yieldState = { status: 'active', since: null, retries: 0 };
    const yieldListeners = new Set();

    /** Copy for the preference row; the row is the only user-facing string. */
    const COPY = {
      zh: {
        title: 'Islands 界面',
        description: '悬浮岛屿式布局：圆角面板、常驻左侧导航栏与独立的工作区列表。关闭后立即恢复默认外观。',
        topbarCollapse: '折叠工作区',
        topbarExpand: '展开工作区',
        openRight: '打开侧边栏',
        closeRight: '关闭侧边栏',
        workspace: '工作区',
        pinned: '置顶',
        untitled: '未命名会话',
        changeWorkspaceIcon: '更改图标…',
        iconDialogTitle: '工作区图标',
        iconDialogHint: '图标来自Lucide',
        iconBrandAria: '打开 dsh-islands-ui 设置',
        iconSearch: '搜索图标…',
        iconNoResults: '没有匹配的图标',
        iconDefault: '默认',
        iconReset: '恢复默认',
        iconCancel: '取消',
        iconSave: '保存',
        workspaceIconsBulkTitle: '统一工作区图标',
        workspaceIconsBulkDesc:
          '一键把所有工作区的图标改成 folder；之后仍可单独修改任何一个工作区。',
        workspaceIconsBulkButton: '全部改为 folder',
        workspaceIconsBulkConfirmTitle: '把所有工作区图标改为 folder？',
        workspaceIconsBulkConfirmDesc:
          '会覆盖每个工作区当前的图标。此操作可随时再次执行。',
        workspaceIconsBulkConfirm: '确认修改',
        workspaceIconsBulkCancel: '取消',
        workspaceIconsBulkDone: '已更新 {count} 个工作区',
        workspaceIconsBulkEmpty: '没有找到工作区',
        locate: '定位到会话',
        unpin: '取消置顶',
        schedules: '自动化任务',
        plugins: '插件',
        settings: '设置',
        railTitle: '左侧栏图标',
        railHint: '点击切换显示；按住图标拖动可排序',
        railShow: '显示在左侧栏',
        railHide: '从左侧栏移除',
        noExtras: '左侧栏还没有图标',
        enable: '启用 Islands 界面',
        enableDesc: '关闭后立即恢复 DSH 默认外观，设置会保留。',
        settingsGroupBasic: '基础设置',
        settingsGroupInput: '输入设置',
        settingsGroupIcons: '图标设置',
        accent: '强调色',
        accentDesc: '用于选中状态、滑块、发送按钮等。',
        accentDefault: '跟随主题',
        accentCustom: '自定义颜色',
        modelOverride: '覆写模型选择器',
        modelOverrideDesc:
          '开启后由 Islands 的模型与推理等级菜单接管；关闭时使用 DSH 原生选择器，可访问「启用智能体团队协作」等原生选项。',
        models: '选择模型',
        effort: '推理等级',
        back: '返回',
        noEffort: '该模型没有可调推理等级',
        reset: '恢复默认',
        loading: '加载中…',
        pick: '选择模型',
        empty: '没有可用模型',
        failed: '切换失败',
        updateAvailable: '发现新版本 {version}',
        updateAvailablePlain: '发现新版本',
        updateDownloading: '正在下载更新 {percent}%',
        updateDownloadingPlain: '正在下载更新',
        updateDownloadingDetail: '正在下载更新：{percent}%\n目标版本：{version}',
        updateVerifying: '正在校验更新文件…',
        updateInstalling: '正在准备重启…',
        updateReady: '安装并重启',
        updateReadyDetail: '新版本 {version} 已准备就绪，点击安装并重启',
        updateRetry: '重试更新',
        updateFailedCheck: '检查更新失败，请稍后重试。',
        updateFailedCheckNetwork: '检查更新失败，请检查网络连接后重试。',
        updateFailedDownload: '下载更新失败，请重试。',
        updateFailedDownloadNetwork: '下载更新失败，请检查网络连接后重试。',
        updateFailedInstall: '安装更新失败，请稍后重试。',
        updateFailedInstallNetwork: '安装更新失败，请检查网络连接后重试。',
        updateFailedStop: '未能安全停止任务，更新尚未安装，请稍后重试。',
        updateFailedTasksChanged: '有新任务开始运行，请重新确认是否停止任务并更新。',
        updateFailedTasksUnavailable: '无法确认任务状态，请在工作区就绪后重试更新。',
        updateFailedFullscreen: '无法退出全屏，请退出全屏后重试更新。',
        updateFailedGeneric: '更新失败，请稍后重试。',
        updateConfigUnavailable: '配置不可用',
        updateConfigRead: '更新已暂停：无法读取配置文件',
        updateConfigFormat: '更新已暂停：配置文件格式有误',
        updateConfigChannel: '更新已暂停：channel 只能是 nightly 或 stable',
        updateConfigCleanup: '更新已暂停：无法清理旧更新，请重启应用',
        updateConfigGeneric: '更新已暂停：配置不可用',
        compatTitle: 'Islands UI 已自动关闭',
        compatBody: '当前 DSH 构建的界面结构与插件不匹配，皮肤已回退到默认外观，以免出现双栏重叠或控件遮挡。',
        compatView: '查看插件设置',
        compatMissing: '缺失的界面契约',
        compatBannerTitle: '皮肤已自动停用：界面结构不匹配',
        compatBannerBody:
          'Islands UI 的样式依赖 DSH 公开的插槽、相位等契约，以及皮肤写回的部件标记。当前构建缺少核心契约，浮岛布局、原生导航隐藏和工作区折叠都会失效，因此插件没有启用皮肤，DSH 保持默认外观。',
        compatFix: '处理方式：把 Islands UI 更新到适配当前 DSH 的版本，或回退 DSH。若确认界面正常，可临时强制启用（下次启动会重新检测）。',
        compatForce: '仍然启用',
        compatForced: '已强制启用，本次会话跳过自动检测。',
        compatDismiss: '关闭提示',
        compatDetected: '检测到 DSH',
        compatStructure: '侧栏结构',
        pluginVersion: 'Islands UI 版本',
        compatStructureFlat: '平铺',
        compatStructureScroll: '滚动容器',
        yieldTitle: '皮肤已临时让位',
        yieldBody:
          '检测到其他插件或模式在反复收起侧栏，皮肤已暂停显示，避免双方互相打断。你的启用设置没有改变。',
        yieldHint: '侧栏一旦稳定展开就会自动恢复；连续三次失败会询问你怎么处理。也可以立即重试。',
        yieldRetry: '立即重试',
        yieldDisable: '关闭皮肤',
        yieldDismiss: '取消',
        yieldSince: '发生于',
        yieldToastTitle: 'Islands UI 主题没有生效',
        yieldToastBody: '可能是其他插件影响，没有主题生效的条件，你可以关闭主题，或者立即再试一次。',
        yieldMute: '不再提示',
        smoothCaret: '平滑输入光标',
        smoothCaretDesc: '仅作用于对话输入框：光标随文字平滑滑动，颜色跟随强调色；关闭后使用原生输入光标。',
        smoothCaretCompat: '当前 DSH 构建与平滑光标不兼容，已自动回退原生光标；此开关暂不可用。',
        smoothCaretYielded: '检测到其他光标插件，平滑光标已让位；停用该插件后会自动恢复。',
      },
      en: {
        title: 'Islands interface',
        description:
          'Floating-island layout with rounded panels, a persistent rail and an islanded workspace list. Turn off to return to the default look immediately.',
        topbarCollapse: 'Collapse workspace',
        topbarExpand: 'Expand workspace',
        openRight: 'Open side panel',
        closeRight: 'Close side panel',
        workspace: 'Workspace',
        pinned: 'Pinned',
        untitled: 'Untitled session',
        changeWorkspaceIcon: 'Change icon…',
        iconDialogTitle: 'Workspace icon',
        iconDialogHint: 'Icons from Lucide',
        iconBrandAria: 'Open dsh-islands-ui settings',
        iconSearch: 'Search icons…',
        iconNoResults: 'No matching icons',
        iconDefault: 'Default',
        iconReset: 'Reset to default',
        iconCancel: 'Cancel',
        iconSave: 'Save',
        workspaceIconsBulkTitle: 'Set all workspace icons',
        workspaceIconsBulkDesc:
          'Set every workspace icon to folder in one click; any workspace can still be changed individually afterwards.',
        workspaceIconsBulkButton: 'Set all to folder',
        workspaceIconsBulkConfirmTitle: 'Set every workspace icon to folder?',
        workspaceIconsBulkConfirmDesc:
          "This overwrites each workspace's current icon. You can run it again at any time.",
        workspaceIconsBulkConfirm: 'Change all',
        workspaceIconsBulkCancel: 'Cancel',
        workspaceIconsBulkDone: 'Updated {count} workspaces',
        workspaceIconsBulkEmpty: 'No workspaces found',
        locate: 'Reveal in workspace',
        unpin: 'Unpin session',
        schedules: 'Automation',
        plugins: 'Plugins',
        settings: 'Settings',
        railTitle: 'Left rail icons',
        railHint: 'Click to show or hide; drag an icon to reorder',
        railShow: 'Show in the left rail',
        railHide: 'Remove from the left rail',
        noExtras: 'No icons on the left rail',
        enable: 'Enable Islands UI',
        enableDesc: 'Turn off to restore the default appearance immediately; your settings are kept.',
        settingsGroupBasic: 'Basic settings',
        settingsGroupInput: 'Input settings',
        settingsGroupIcons: 'Icon settings',
        accent: 'Accent color',
        accentDesc: 'Used for selected states, sliders, the send button and more.',
        accentDefault: 'Follow theme',
        accentCustom: 'Custom color',
        modelOverride: 'Override the model selector',
        modelOverrideDesc:
          'Let the Islands model and reasoning menu replace the native selector. Turn off to use the native selector and its built-in options, such as agent team collaboration.',
        models: 'Select model',
        effort: 'Reasoning',
        back: 'Back',
        noEffort: 'This model has no adjustable reasoning level',
        reset: 'Reset to default',
        loading: 'Loading…',
        pick: 'Select model',
        empty: 'No models available',
        failed: 'Selection failed',
        updateAvailable: 'Update {version} available',
        updateAvailablePlain: 'Update available',
        updateDownloading: 'Downloading update {percent}%',
        updateDownloadingPlain: 'Downloading update',
        updateDownloadingDetail: 'Downloading update: {percent}%\nTarget version: {version}',
        updateVerifying: 'Verifying update files…',
        updateInstalling: 'Preparing to restart…',
        updateReady: 'Install and restart',
        updateReadyDetail: 'Version {version} is ready. Click to install and restart.',
        updateRetry: 'Retry update',
        updateFailedCheck: 'Could not check for updates. Please try again later.',
        updateFailedCheckNetwork: 'Could not check for updates. Check your connection and try again.',
        updateFailedDownload: 'Could not download the update. Please try again.',
        updateFailedDownloadNetwork: 'Could not download the update. Check your connection and try again.',
        updateFailedInstall: 'Could not install the update. Please try again later.',
        updateFailedInstallNetwork: 'Could not install the update. Check your connection and try again.',
        updateFailedStop: 'Could not safely stop the tasks. The update has not been installed. Please try again later.',
        updateFailedTasksChanged: 'New tasks have started. Confirm again to stop the tasks and update.',
        updateFailedTasksUnavailable: 'Task status is unavailable. Try updating again when the workspace is ready.',
        updateFailedFullscreen: 'Could not exit fullscreen. Exit fullscreen, then retry the update.',
        updateFailedGeneric: 'The update failed. Please try again later.',
        updateConfigUnavailable: 'Configuration unavailable',
        updateConfigRead: 'Updates paused: cannot read settings file',
        updateConfigFormat: 'Updates paused: invalid settings file',
        updateConfigChannel: 'Updates paused: channel must be nightly or stable',
        updateConfigCleanup: 'Updates paused: cannot discard previous update; restart the app',
        updateConfigGeneric: 'Updates paused: configuration unavailable',
        compatTitle: 'Islands UI turned itself off',
        compatBody:
          'This DSH build no longer matches the plugin, so the skin fell back to the default look instead of overlapping panels.',
        compatView: 'Open plugin settings',
        compatMissing: 'Missing interface contracts',
        compatBannerTitle: 'Skin disabled: interface structure changed',
        compatBannerBody:
          'Islands UI styles itself against the host contracts for slots and phases, plus the part marks the skin writes back. This build is missing the core contracts, so the island layout, the hidden native navigation and the workspace collapse would all break. The skin therefore stayed off and DSH keeps its default look.',
        compatFix:
          'Update Islands UI to a release that matches this DSH build, or roll DSH back. If the interface looks fine, you can enable it anyway for this session.',
        compatForce: 'Enable anyway',
        compatForced: 'Enabled manually; automatic detection is skipped for this session.',
        compatDismiss: 'Dismiss',
        compatDetected: 'Detected DSH',
        compatStructure: 'Sidebar structure',
        pluginVersion: 'Islands UI version',
        compatStructureFlat: 'flat',
        compatStructureScroll: 'scroll containers',
        yieldTitle: 'Skin stepped aside',
        yieldBody:
          'Another plugin or mode keeps collapsing the sidebar, so the skin stopped drawing instead of trading it back and forth. Your enabled setting is unchanged.',
        yieldHint: 'It comes back once the sidebar settles; after three failed attempts it asks you what to do. You can also retry now.',
        yieldRetry: 'Try again',
        yieldDisable: 'Turn skin off',
        yieldDismiss: 'Cancel',
        yieldSince: 'Since',
        yieldToastTitle: 'The Islands UI theme is not applying',
        yieldToastBody: 'Another plugin is probably in the way, so the theme has nothing to apply to. Turn the skin off, or try again now.',
        yieldMute: "Don't ask again",
        smoothCaret: 'Smooth input caret',
        smoothCaretDesc:
          'Applies to the conversation composer: the caret glides between positions and follows the accent color; turn off to use the native caret.',
        smoothCaretCompat:
          'This DSH build is not compatible with the smooth caret; the native caret is used and this switch is unavailable.',
        smoothCaretYielded:
          'Another caret plugin is active; the smooth caret yields to it and resumes when that plugin is disabled.',
      },
    };

    let localeService;
    let layoutService;
    let slotsService;
    let shortcutsService;
    let uiWorkspaceService;
    let workspacesService;
    let modelDirectories;
    const RAIL_PIN_KEY = 'dsh-islands-ui:rail-pins';
    /** Order + visibility of every left-rail panel entry. */
    const RAIL_CONFIG_KEY = 'dsh-islands-ui:rail';
    const ACCENT_KEY = 'dsh-islands-ui:accent';
    /** Off by default: the native selector keeps its options, team mode included. */
    const MODEL_OVERRIDE_KEY = 'dsh-islands-ui:model-override';
    const DEFAULT_ACCENT = '#4176e6';
    const ACCENT_PRESETS = ['#4176e6', '#7c5cff', '#1f9d63', '#e07a2e', '#d94f8a', '#d64545'];
    const listeners = new Set();
    const modelOverrideListeners = new Set();

    function readStored() {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        return stored === null ? true : stored === '1';
      } catch {
        return true;
      }
    }

    let enabled = readStored();
    let modelOverride = readModelOverride();

    /**
     * Set while the yield guard has stood the skin down: the host sidebar is
     * being collapsed by someone else faster than the skin can restore it, and
     * keeping the skin on would turn that into a fight. The user's preference
     * (`enabled`) is untouched; only the attribute and the host writes stop.
     */
    let skinSuspended = false;
    /**
     * Installed by the model picker controller. `syncAttribute` calls it so a
     * skin that steps aside hands the native selector back, and one that
     * returns takes the composer over again only if the user asked for it.
     */
    let syncModelPickerOverride = null;
    /** Filled by the conversion effect so the settings page can ask for a retry. */
    let yieldRetry = null;
    /** Dismisses the yield prompt while one is on screen. */
    let yieldToastDismiss = null;
    /** "Don't ask again" — session only, never persisted, gone on reload. */
    let yieldPromptMuted = false;

    function syncAttribute() {
      const body = document.body;
      if (body === null) return;
      if (enabled && !skinSuspended) {
        body.setAttribute(ATTRIBUTE, '');
        // Desktop colours the Windows caption buttons from a probe that reads
        // --dsw-specific-sidebar-fill. Its observer watches body's style and
        // data-ds-dark-theme, not the skin's data-islands-ui, so the caption is
        // otherwise measured before this attribute turns the token white.
        // Writing the custom property nudges that observer to re-measure.
        body.style.setProperty(CAPTION_SYNC_PROPERTY, '1');
      } else {
        body.removeAttribute(ATTRIBUTE);
        body.style.removeProperty(CAPTION_SYNC_PROPERTY);
        // The skin's collapse is its own state; turning the skin off must hand
        // the sidebar back to the host exactly as it was. Publishing through
        // the helper also resets the top bar's aria state.
        setWorkspaceCollapsed(false);
        body.removeAttribute('data-islands-animating');
      }
      syncModelPickerOverride?.();
    }

    function subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }

    function getSnapshot() {
      return enabled;
    }

    function setEnabled(next) {
      enabled = next === true;
      try {
        window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
      } catch {
        /* private mode: the choice still applies for this page. */
      }
      if (!enabled) closeWorkspaceIconDialog();
      syncAttribute();
      syncCaretOverlay();
      for (const listener of listeners) listener();
    }

    /**
     * The workspace-icon picker: one occurrence at a time. The workspace row's
     * context-menu action opens it; the overlay entry below renders it.
     */
    let workspaceIconDialog = null;
    const workspaceIconDialogListeners = new Set();
    let workspaceIconDialogSeq = 0;

    function openWorkspaceIconDialog(workspaceId, displayTitle) {
      if (!enabled || skinSuspended) return;
      workspaceIconDialogSeq += 1;
      workspaceIconDialog = { workspaceId, displayTitle, seq: workspaceIconDialogSeq };
      for (const listener of workspaceIconDialogListeners) listener();
    }

    function closeWorkspaceIconDialog() {
      if (workspaceIconDialog === null) return;
      workspaceIconDialog = null;
      for (const listener of workspaceIconDialogListeners) listener();
    }

    function subscribeWorkspaceIconDialog(listener) {
      workspaceIconDialogListeners.add(listener);
      return () => workspaceIconDialogListeners.delete(listener);
    }

    function getWorkspaceIconDialogSnapshot() {
      return workspaceIconDialog;
    }

    function readModelOverride() {
      try {
        return window.localStorage.getItem(MODEL_OVERRIDE_KEY) === '1';
      } catch {
        return false;
      }
    }

    function subscribeModelOverride(listener) {
      modelOverrideListeners.add(listener);
      return () => modelOverrideListeners.delete(listener);
    }

    function getModelOverrideSnapshot() {
      return modelOverride;
    }

    function useModelOverride() {
      return React.useSyncExternalStore(subscribeModelOverride, getModelOverrideSnapshot);
    }

    function setModelOverride(next) {
      modelOverride = next === true;
      try {
        window.localStorage.setItem(MODEL_OVERRIDE_KEY, modelOverride ? '1' : '0');
      } catch {
        /* private mode: the choice still applies for this page. */
      }
      // The controller removes or re-registers the slot occupant; the settings
      // switch itself renders from the same store.
      for (const listener of modelOverrideListeners) listener();
    }

    function shortcutKeys(id, fallback = '') {
      try {
        const row = shortcutsService?.catalog?.getSnapshot?.().find((value) => value.id === id);
        const keys = row?.keys;
        if (Array.isArray(keys) && keys.length > 0) {
          const mac =
            document.documentElement.getAttribute('data-platform') === 'darwin' ||
            /Mac/i.test(navigator.platform ?? '');
          return keys.join(mac ? '' : '+');
        }
      } catch {
        /* ignore */
      }
      return fallback;
    }

    function withShortcut(label, id, fallback = '') {
      const keys = shortcutKeys(id, fallback);
      return keys === '' ? label : `${label} (${keys})`;
    }

    function useEnabled() {
      return React.useSyncExternalStore(subscribe, getSnapshot);
    }

    function setCompat(next) {
      compatState = next;
      for (const listener of compatListeners) listener();
    }

    function subscribeCompat(listener) {
      compatListeners.add(listener);
      return () => compatListeners.delete(listener);
    }

    function getCompatSnapshot() {
      return compatState;
    }

    function useCompat() {
      return React.useSyncExternalStore(subscribeCompat, getCompatSnapshot);
    }

    function setYieldState(next) {
      yieldState = next;
      for (const listener of yieldListeners) listener();
    }

    function subscribeYield(listener) {
      yieldListeners.add(listener);
      return () => yieldListeners.delete(listener);
    }

    function getYieldSnapshot() {
      return yieldState;
    }

    function useYield() {
      return React.useSyncExternalStore(subscribeYield, getYieldSnapshot);
    }

    /** The smooth caret keeps its own compatibility state; see src/host/caret.js. */
    function useCaretCompat() {
      return React.useSyncExternalStore(subscribeCaretCompat, getCaretCompatSnapshot);
    }

    function currentCopy() {
      try {
        return String(localeService?.getSnapshot?.().active ?? 'en').toLowerCase().startsWith('zh')
          ? COPY.zh
          : COPY.en;
      } catch {
        return COPY.en;
      }
    }

    function isForced() {
      try {
        return window.sessionStorage.getItem(FORCE_KEY) === '1';
      } catch {
        return false;
      }
    }

    /**
     * The DSH release this page booted with. The client module system publishes
     * it in `window.__DSH_BOOT__.release` (shared with the CLI version), so a
     * plugin can pick the stylesheet written for the running shell without a
     * Host round trip.
     */
    function readDshVersion() {
      try {
        const release = window.__DSH_BOOT__?.release;
        return typeof release?.version === 'string' && release.version !== '' ? release.version : null;
      } catch {
        return null;
      }
    }

    /**
     * Structure the mounted shell actually uses, read from the parts the walker
     * wrote. This is display information only: the stylesheet never branches on
     * a release number.
     */
    function detectStructure() {
      if (document.querySelector(partSelector('sidebar-scroll-region')) !== null) return 'scroll';
      if (document.querySelector(partSelector('region-area')) !== null) return 'flat';
      return 'unknown';
    }

    /** Which host contracts or core parts of the running build are gone. */
    function missingAnchors() {
      const missing = [];
      for (const selector of CORE_CONTRACTS) {
        if (document.querySelector(selector) === null) missing.push(selector);
      }
      for (const part of CORE_PARTS) {
        if (document.querySelector(partSelector(part)) === null) missing.push(partSelector(part));
      }
      return missing;
    }

    function readAccent() {
      try {
        const stored = window.localStorage.getItem(ACCENT_KEY);
        return stored !== null && /^#[0-9a-f]{6}$/iu.test(stored) ? stored : null;
      } catch {
        return null;
      }
    }

    function applyAccent(color) {
      const body = document.body;
      if (body === null) return;
      if (color === null) {
        body.removeAttribute('data-islands-accent');
        body.style.removeProperty('--isl-accent');
      } else {
        body.setAttribute('data-islands-accent', '');
        body.style.setProperty('--isl-accent', color);
      }
    }

    function storeAccent(color) {
      try {
        if (color === null) window.localStorage.removeItem(ACCENT_KEY);
        else window.localStorage.setItem(ACCENT_KEY, color);
      } catch {
        /* private mode: keep the session choice. */
      }
    }

    function useLocale() {
      return React.useSyncExternalStore(
        (listener) => (localeService === undefined ? () => {} : localeService.subscribe(listener)),
        () => (localeService === undefined ? 'en' : localeService.getSnapshot().active),
      );
    }

    /**
     * The window-side sidebar toggle. The product set already carries the
     * divider-on-the-left panel glyph, so the skin renders it instead of
     * drawing its own.
     */
    function PanelGlyph() {
      return h(IconPanelLeftOutlineRegular, { size: 16 });
    }

    /**
     * The right sidebar toggle. The set has no mirror panel glyph, so the same
     * symbol is flipped with `scaleX(-1)` exactly as the host's own right rail
     * does (`.isl-rightToggle svg` in `src/30-conversation.css`).
     */
    function RightPanelGlyph() {
      return h(IconPanelLeftOutlineRegular, { size: 16 });
    }

    /** Model glyph for the composer chip; the host's own selector uses data-outline. */
    function ModelGlyph() {
      return h(IconDataOutlineRegular, { size: 14 });
    }

    function CheckGlyph({ size = 14 }) {
      return h(IconCheckOutlineRegular, { size });
    }

    function ChevronGlyph() {
      return h(IconChevronDownOutlineRegular, { size: 12 });
    }

    /** Restore-default control; the set's refresh arrow carries that meaning. */
    function ResetGlyph() {
      return h(IconRefreshOutlineRegular, { size: 14 });
    }

    function DownloadGlyph({ size = 16 }) {
      return h(IconDownloadOutlineRegular, { size });
    }

    /** Restart-to-apply control; the set's refresh arrow carries that meaning. */
    function RestartGlyph({ size = 16 }) {
      return h(IconRefreshOutlineRegular, { size });
    }

    /** Clamped download percentage, or null when the host reported none. */
    function updatePercent(state) {
      const raw = Number(state?.percent);
      if (!Number.isFinite(raw)) return null;
      return Math.max(0, Math.min(100, Math.round(raw)));
    }

    /**
     * Progress ring drawn inside the disc edge. `downloading` is determinate:
     * the circle carries `pathLength="100"`, so the dash is a percentage and
     * the CSS transition smooths the steps. The other busy phases have no
     * numbers to show, so the same ring sweeps instead — steady while files
     * are verified, faster and breathing while the app prepares to restart.
     */
    function UpdateRing({ phase, percent }) {
      const indeterminate = percent === null || phase !== 'downloading';
      const motion = phase === 'installing' ? 'is-install' : 'is-verify';
      return h(
        'svg',
        {
          className: `isl-updateRing${indeterminate ? ` ${motion}` : ''}`,
          viewBox: '0 0 30 30',
          'aria-hidden': true,
          focusable: 'false',
        },
        h('circle', { className: 'isl-updateRingTrack', cx: 15, cy: 15, r: 12, pathLength: 100 }),
        h('circle', {
          className: 'isl-updateRingBar',
          cx: 15,
          cy: 15,
          r: 12,
          pathLength: 100,
          strokeDasharray: indeterminate ? undefined : `${percent} ${100 - percent}`,
        }),
      );
    }

    /**
     * Glyph for the rail update button. A download in flight has none: the ring
     * is the whole state, and the centre stays clear so the arc reads as
     * progress instead of decoration.
     */
    function UpdateGlyph({ phase, size = 16 }) {
      if (phase === 'downloading') return null;
      if (phase === 'available' || phase === 'error') return h(DownloadGlyph, { size });
      if (phase === 'verifying') return h(CheckGlyph, { size });
      return h(RestartGlyph, { size });
    }

    function readRailPins() {
      try {
        const raw = window.localStorage.getItem(RAIL_PIN_KEY);
        const parsed = raw === null ? [] : JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
      } catch {
        return [];
      }
    }

    function uniqueRailIds(values) {
      const seen = new Set();
      const result = [];
      for (const value of values) {
        if (typeof value !== 'string' || value === '' || seen.has(value)) continue;
        seen.add(value);
        result.push(value);
      }
      return result;
    }

    /**
     * The rail shows every panel entry by default and remembers the user's
     * order and the entries they hid. Configurations written by 1.0.x only
     * stored pins, so they are read once and migrated into an order prefix.
     */
    function readRailConfig() {
      try {
        const raw = window.localStorage.getItem(RAIL_CONFIG_KEY);
        if (raw !== null) {
          const parsed = JSON.parse(raw);
          return {
            order: uniqueRailIds(Array.isArray(parsed?.order) ? parsed.order : []),
            hidden: uniqueRailIds(Array.isArray(parsed?.hidden) ? parsed.hidden : []),
          };
        }
      } catch {
        /* fall through to the legacy pin list */
      }
      return { order: uniqueRailIds(['schedules', 'plugins', ...readRailPins()]), hidden: [] };
    }

    function writeRailConfig(config) {
      try {
        window.localStorage.setItem(RAIL_CONFIG_KEY, JSON.stringify(config));
        // The legacy key only seeds the first migration; drop it once the new
        // configuration exists so clearing that key really resets the rail.
        window.localStorage.removeItem(RAIL_PIN_KEY);
      } catch {
        /* private mode: keep the arrangement for this session only. */
      }
    }

    function HouseGlyph() {
      return h('svg', { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M3 8.6 10 3l7 5.6V16a1 1 0 0 1-1 1h-4v-4.5H8V17H4a1 1 0 0 1-1-1V8.6Z', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }));
    }

    function ClockGlyph() {
      return h(IconClockOutlineRegular, { size: 18 });
    }

    /**
     * The Plugins panel's own icon: DSH's sidebar paints the same pinwheel for
     * its `plugins` entry, so a fallback tile reads as the same destination.
     */
    function PluginsGlyph() {
      return h(IconPluginPinwheelOutlineRegular, { size: 18 });
    }

    function PlugGlyph() {
      return h(IconCordisPluginOutlineRegular, { size: 17 });
    }

    function PlusGlyph() {
      return h(IconPlusOutlineRegular, { size: 18 });
    }

    function GearGlyph() {
      return h(IconSettingsOutlineRegular, { size: 18 });
    }

    /**
     * Best effort selection of one settings section once the dialog is up. The
     * settings navigation has no service of its own, so the row is matched by
     * its label inside the dialog and simply skipped when it is not there.
     */
    function revealSettingsSection(label) {
      if (typeof label !== 'string' || label === '') return;
      let attempts = 0;
      const tick = () => {
        attempts += 1;
        const scope = document.querySelector(HOST.SETTINGS_DIALOG) ?? document;
        const cells = [
          ...scope.querySelectorAll(`button, a, [role="tab"], [role="option"], ${partSelector('settings-nav-cell')}`),
        ];
        const target = cells.find((cell) => (cell.textContent ?? '').trim() === label);
        if (target instanceof HTMLElement) {
          target.click();
          return;
        }
        if (attempts < 12) window.setTimeout(tick, 120);
      };
      window.setTimeout(tick, 140);
    }

    /** The Settings row inside the account menu, if that menu is open. */
    function accountSettingsItem() {
      return [
        ...document.querySelectorAll('[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemradio"], [role="menu"] button, [role="menu"] a'),
      ].find((element) => /设置|Settings|偏好|Preferences/i.test(element.textContent ?? '')) ?? null;
    }

    function openSettings(options) {
      const section = options?.section;
      // The dialog may already be open (the compatibility banner lives inside
      // it); clicking the toggle again would close it.
      if (document.querySelector(HOST.SETTINGS_DIALOG) !== null) {
        revealSettingsSection(section);
        return;
      }
      // Some builds expose a direct settings trigger in the sidebar foot; the
      // account menu path remains for builds that fold Settings into a menu.
      const direct = document.querySelector(HOST.SETTINGS_TRIGGER);
      if (direct instanceof HTMLElement) {
        direct.click();
        revealSettingsSection(section);
        return;
      }
      const trigger = document.querySelector(`${partSelector('foot-area')} button[aria-haspopup="menu"]`);
      if (trigger instanceof HTMLElement) {
        // Click the account menu's Settings row as soon as it exists. Waiting a
        // fixed delay lets the account menu paint and reads as an extra step.
        // A mutation observer fires before the next paint, so the menu never
        // becomes the visible intermediate state.
        let observer = null;
        let timer = null;
        const stop = () => {
          observer?.disconnect();
          observer = null;
          if (timer !== null) window.clearTimeout(timer);
          timer = null;
        };
        const clickSettings = () => {
          if (document.querySelector(HOST.SETTINGS_DIALOG) !== null) {
            stop();
            return true;
          }
          const item = accountSettingsItem();
          if (!(item instanceof HTMLElement)) return false;
          stop();
          item.click();
          return true;
        };
        if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
        if (!clickSettings()) {
          observer = new MutationObserver(() => {
            clickSettings();
          });
          observer.observe(document.body, { childList: true, subtree: true });
          timer = window.setTimeout(stop, 800);
        }
        revealSettingsSection(section);
        return;
      }
      try {
        const row = (shortcutsService?.catalog?.getSnapshot?.() ?? []).find(
          (value) => value.id === 'settings.open' && value.binding !== null && value.binding !== undefined,
        );
        if (row?.binding !== undefined) {
          const modifiers = new Set(row.binding.modifiers ?? []);
          window.dispatchEvent(
            new KeyboardEvent('keydown', {
              code: row.binding.code,
              key: ',',
              metaKey: modifiers.has('meta'),
              ctrlKey: modifiers.has('control'),
              altKey: modifiers.has('alt'),
              shiftKey: modifiers.has('shift'),
              bubbles: true,
              cancelable: true,
            }),
          );
        }
      } catch {
        /* ignore */
      }
      revealSettingsSection(section);
    }

    /**
     * Locate-in-list affordance on a pinned session row. The product set has no
     * crosshair glyph, so this one stays local artwork.
     */
    function LocateGlyph() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('circle', { cx: 8, cy: 8, r: 4, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { d: 'M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }));
    }

    function defaultPinIcon() {
      try {
        const entries = slotsService?.entriesOfSlot?.('contextMenu.icon') ?? [];
        const entry =
          entries.find((value) => value.options?.key === 'workspace.unpin') ??
          entries.find((value) => value.options?.key === 'workspace.pin');
        if (entry?.component !== undefined) return h(entry.component, { size: 14 });
      } catch {
        /* fall back to the local glyph */
      }
      return h(PinGlyph);
    }

    /** A second click while the list is still opening must not race the first. */
    let locating = false;

    /**
     * Escape a value for a quoted attribute selector. Row keys are ids, but a
     * session id never gets concatenated into a selector without this.
     */
    function rowKeyValue(value) {
      return String(value).replaceAll('\\', '\\\\').replaceAll('"', '\\"');
    }

    /** One paint, with a timer fallback for a background window. */
    function nextFrame() {
      return new Promise((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        requestAnimationFrame(done);
        window.setTimeout(done, 120);
      });
    }

    /**
     * Reveal a pinned session in the workspace list.
     *
     * The Workspace row is the host's `treeitem` and toggles on a plain click,
     * but its descendants also carry `aria-expanded`: the "..." context-menu
     * trigger and the overflow button. Expanding through a descendant lookup
     * therefore clicked the menu trigger, opened the Workspace menu at the
     * viewport origin (the row actions are hidden until hover, so the trigger
     * has no rect) and left the group collapsed. Match the session by its row
     * key instead of by title, and toggle the row itself.
     */
    async function revealPinnedSession(sessionId, workspaceId) {
      if (locating) return;
      locating = true;
      try {
        const sessionSelector = `[data-row-key="session:${rowKeyValue(sessionId)}"]`;
        const findSession = () => document.querySelector(sessionSelector);
        const projectRows = () => [...document.querySelectorAll(HOST.WORKSPACE_ROW)];
        const expanded = (row) => row.getAttribute('aria-expanded') === 'true';
        const rowKey = (row) => row.getAttribute('data-row-key');
        const findWorkspace = (id) =>
          document.querySelector(`[data-row-key="workspace:${rowKeyValue(id)}"]`);
        // HoverCard wraps both Workspace and session anchors in a span, so a
        // row's parent is not its group section. A section is the child of the
        // tree itself or of an enclosing role=group.
        const sectionOf = (row) => {
          let node = row.parentElement;
          while (node !== null) {
            const parent = node.parentElement;
            if (parent === null) return null;
            const role = parent.getAttribute('role');
            if (role === 'group' || role === 'tree') return node;
            node = parent;
          }
          return null;
        };

        let row = findSession();
        const reopened = new Set();

        // Expand collapsed Workspaces until the target mounts. A single pass
        // is not enough: opening a nested Workspace mounts its children
        // collapsed, and those children need their own click.
        for (let pass = 0; row === null && pass < 16; pass += 1) {
          const collapsed = projectRows().filter((project) => !expanded(project));
          if (collapsed.length === 0) break;
          for (const project of collapsed) {
            if (!project.isConnected || expanded(project)) continue;
            project.click();
            reopened.add(rowKey(project));
          }
          await nextFrame();
          row = findSession();
        }

        // The host only paints a small window of sessions per group. The
        // target is normally pinned to the front, but when it sits behind the
        // overflow button, raise that group's watermark until the row exists.
        for (let step = 0; row === null && step < 10; step += 1) {
          const owner = workspaceId === undefined ? null : findWorkspace(workspaceId);
          const section = owner === null ? null : sectionOf(owner);
          const overflow =
            section?.querySelector(':scope > [data-row-key^="overflow:"]') ??
            (workspaceId === undefined
              ? document.querySelector('[data-row-key="overflow:"]')
              : null);
          if (!(overflow instanceof HTMLElement)) break;
          overflow.click();
          await nextFrame();
          row = findSession();
        }

        // The owning Workspace is the project row in the same group section;
        // nested ancestors are the project rows above each enclosing
        // role=group. Keep them open after undoing the temporary expansion.
        const keep = new Set();
        if (row !== null) {
          let section = sectionOf(row);
          let owner = section?.querySelector(HOST.WORKSPACE_ROW) ?? null;
          while (section !== null && owner !== null) {
            keep.add(rowKey(owner));
            const group = section.parentElement;
            if (!(group instanceof HTMLElement) || group.getAttribute('role') !== 'group') break;
            section = group.parentElement;
            owner = section instanceof HTMLElement ? section.querySelector(HOST.WORKSPACE_ROW) : null;
          }
        }

        // Restore the groups this run opened only to make the target
        // reachable. Walk deepest first so a child's expansion state is
        // reverted before its parent unmounts it.
        for (const key of [...reopened].reverse()) {
          if (keep.has(key)) continue;
          const project = projectRows().find((candidate) => rowKey(candidate) === key);
          if (project !== undefined && project.isConnected && expanded(project)) project.click();
        }

        if (row === null) return;
        await nextFrame();

        const target = findSession();
        if (!(target instanceof HTMLElement)) return;
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.classList.add('isl-located');
        window.setTimeout(() => target.classList.remove('isl-located'), 1400);
      } catch {
        /* The sidebar belongs to the host; a failed locate leaves it as it is. */
      } finally {
        locating = false;
      }
    }

    /**
     * The pinned row's unpin affordance. The host already paints the same glyph
     * for its own `workspace.unpin` menu entry, and `defaultPinIcon` prefers
     * that registration; this is the fallback when the menu table is empty.
     */
    function PinGlyph() {
      return h(IconPinFillRegular, { size: 14 });
    }

    /** Hover label delay; moving between tiles swaps the label without it. */
    const RAIL_TIP_DELAY_MS = 340;

    /**
     * One hover label for the rail chain (panel tiles and the settings gear).
     * The rail clips horizontally, so the pill is portalled to <body> and
     * parked at fixed coordinates beside the tile that owns it: it must not be
     * a child of the focused button or a sibling inside the scrolling rail.
     */
    function useRailTip() {
      const [tip, setTip] = React.useState(null);
      const timerRef = React.useRef(0);
      const shownRef = React.useRef(false);
      shownRef.current = tip !== null;

      const hide = React.useCallback(() => {
        window.clearTimeout(timerRef.current);
        timerRef.current = 0;
        setTip(null);
      }, []);

      const anchorRef = React.useRef(null);

      // Re-measures the tile that owns the label. Identity is preserved when
      // nothing moved so a scroll elsewhere in the app costs no re-render.
      const place = React.useCallback((node, label) => {
        const rect = node.getBoundingClientRect();
        setTip((prev) => {
          const left = Math.round(rect.right) + 8;
          const top = Math.round(rect.top + rect.height / 2);
          if (prev !== null && prev.left === left && prev.top === top && prev.label === label) return prev;
          return { label, left, top };
        });
      }, []);

      const show = React.useCallback((node, label, immediate = false) => {
        if (!(node instanceof Element) || typeof label !== 'string' || label === '') return;
        window.clearTimeout(timerRef.current);
        anchorRef.current = { node, label };
        // A second tile while the label is already open swaps it in place;
        // only the first hover waits, so the rail never flickers on the way
        // down the column.
        if (immediate || shownRef.current) place(node, label);
        else timerRef.current = window.setTimeout(() => place(node, label), RAIL_TIP_DELAY_MS);
      }, [place]);

      React.useEffect(() => () => window.clearTimeout(timerRef.current), []);

      // Keep the parked label glued to its tile: the rail scrolls, the window
      // resizes, and the transcript streaming above must not evict it either —
      // only a tile that left the document takes the label with it.
      React.useEffect(() => {
        if (tip === null) return undefined;
        const sync = () => {
          const anchor = anchorRef.current;
          if (anchor === null || !anchor.node.isConnected) {
            hide();
            return;
          }
          place(anchor.node, anchor.label);
        };
        window.addEventListener('scroll', sync, true);
        window.addEventListener('resize', sync);
        return () => {
          window.removeEventListener('scroll', sync, true);
          window.removeEventListener('resize', sync);
        };
      }, [tip, hide, place]);

      const node = tip === null
        ? null
        : ReactDOM.createPortal(
            h(
              'div',
              {
                className: 'isl-railTip',
                'aria-hidden': true,
                style: { left: `${tip.left}px`, top: `${tip.top}px` },
              },
              tip.label,
            ),
            document.body,
          );
      return { show, hide, node };
    }

    /**
     * Left rail: the workspace home plus every panel launcher registered in
     * `sidebar.panellist`. Entries are shown directly, reordered by dragging,
     * and shown or hidden from the right-click management menu.
     */
    function IslandsRail({ usePanelInfo }) {
      const active = usePanelInfo((info) => info.activePanelId ?? null);
      const [config, setConfig] = React.useState(readRailConfig);
      const [menu, setMenu] = React.useState(null);
      const [dragId, setDragId] = React.useState(null);
      const [ripples, setRipples] = React.useState([]);
      const rippleSeq = React.useRef(0);
      const [, refreshEntries] = React.useState(0);
      const railRef = React.useRef(null);
      const menuRef = React.useRef(null);
      const itemRefs = React.useRef(new Map());
      const configRef = React.useRef(config);
      const dragRef = React.useRef(null);
      const suppressClickRef = React.useRef(false);
      const tip = useRailTip();
      const lang = useLocale() ?? 'en';
      const copy = String(lang).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      configRef.current = config;

      const allEntries = (() => {
        try {
          const seen = new Set();
          return (slotsService?.entriesOfSlot('sidebar.panellist') ?? []).flatMap((entry) => {
            const id = entry.options.id;
            if (typeof id !== 'string' || id === '' || seen.has(id)) return [];
            seen.add(id);
            return [{
              id,
              order: entry.options.order ?? 0,
              label: typeof entry.options.label === 'function' ? entry.options.label() : entry.options.label,
              registrant: entry.registrant,
              component: entry.component,
            }];
          });
        } catch {
          return [];
        }
      })();

      const byId = new Map(allEntries.map((entry) => [entry.id, entry]));
      const storedIndex = new Map(config.order.map((id, index) => [id, index]));
      // The two shipped panels lead on a fresh install; every other launcher
      // follows registration order until the user drags it somewhere else.
      const defaultIds = [
        ...['schedules', 'plugins'].filter((id) => byId.has(id)),
        ...allEntries.map((entry) => entry.id).filter((id) => id !== 'schedules' && id !== 'plugins'),
      ];
      const defaultIndex = new Map(defaultIds.map((id, index) => [id, index]));
      const orderedEntries = [...allEntries].sort((left, right) => {
        const leftIndex = storedIndex.get(left.id);
        const rightIndex = storedIndex.get(right.id);
        if (leftIndex !== undefined || rightIndex !== undefined) {
          if (leftIndex === undefined) return 1;
          if (rightIndex === undefined) return -1;
          if (leftIndex !== rightIndex) return leftIndex - rightIndex;
        }
        return (defaultIndex.get(left.id) ?? 0) - (defaultIndex.get(right.id) ?? 0);
      });
      const visible = orderedEntries.filter((entry) => !config.hidden.includes(entry.id));

      // A plugin can register a panel after the shell is already mounted.
      React.useEffect(() => {
        try {
          const unsubscribe = slotsService?.subscribe?.('sidebar.panellist', () => refreshEntries((value) => value + 1));
          return typeof unsubscribe === 'function' ? unsubscribe : undefined;
        } catch {
          return undefined;
        }
      }, []);

      React.useEffect(() => {
        if (menu === null) return;
        const onDown = (event) => {
          if (railRef.current?.contains(event.target) === true) return;
          if (menuRef.current?.contains(event.target) === true) return;
          setMenu(null);
        };
        const onKey = (event) => {
          if (event.key === 'Escape') setMenu(null);
        };
        document.addEventListener('mousedown', onDown, true);
        document.addEventListener('keydown', onKey, true);
        return () => {
          document.removeEventListener('mousedown', onDown, true);
          document.removeEventListener('keydown', onKey, true);
        };
      }, [menu]);

      React.useEffect(
        () => () => {
          dragRef.current?.detach?.();
          dragRef.current = null;
        },
        [],
      );

      const iconFor = (id, size) => {
        const entry = byId.get(id);
        if (entry?.component !== undefined) {
          // The registration contract hands a plugin's `inject` face to its
          // component; the shell renders it through the slot renderer, so this
          // rail resolves the same face itself. A factory that refuses the
          // owner props still renders without them, exactly as before.
          let injected;
          try {
            injected = typeof entry.options?.inject === 'function'
              ? entry.options.inject({ size, active: active === id })
              : undefined;
          } catch {
            injected = undefined;
          }
          try {
            return h(entry.component, { size, active: active === id, ...(injected ?? {}) });
          } catch {
            /* fall back to the generic glyph */
          }
        }
        if (id === 'schedules') return h(ClockGlyph);
        if (id === 'plugins') return h(PluginsGlyph);
        return h(PlugGlyph);
      };

      // A registration only knows the fiber that made it. The bundled client
      // registers under its internal name (`WC`, older bundles `wc`), and
      // third-party plugins that register from that same fiber land there too —
      // so the code identifies neither the owner nor "built in". Show an owner
      // only when the registration names a real plugin, and show nothing when
      // the owner cannot be confirmed (a built-in panel included).
      const ownerFor = (registrant) => {
        if (typeof registrant !== 'string') return undefined;
        const code = registrant.trim();
        if (code === '') return undefined;
        return code.toLowerCase() === 'wc' ? undefined : code;
      };

      const labelFor = (id) => {
        const entry = byId.get(id);
        const label = entry?.label ?? id;
        const owner = ownerFor(entry?.registrant);
        return owner === undefined ? label : `${label} · ${owner}`;
      };

      const openMenuAt = (x, y, contextId) => {
        tip.hide();
        const width = 248;
        const height = Math.min(window.innerHeight - 16, 76 + orderedEntries.length * 36);
        const left = Math.max(8, Math.min(x, window.innerWidth - width - 8));
        const top = y + height + 8 <= window.innerHeight ? y : Math.max(8, y - height);
        setMenu({ left, top, contextId });
      };

      const toggleHidden = (id) => {
        const current = configRef.current;
        const hidden = current.hidden.includes(id)
          ? current.hidden.filter((value) => value !== id)
          : [...current.hidden, id];
        const next = { order: current.order, hidden };
        configRef.current = next;
        setConfig(next);
        writeRailConfig(next);
      };

      const addRipple = (event) => {
        const button = event.currentTarget;
        if (button === null) return;
        const rect = button.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 2.4;
        // Keyboard activation (Enter/Space) reports detail 0 and no pointer
        // position; centre the ripple on the tile instead.
        const centered = event.detail === 0 || (event.clientX === 0 && event.clientY === 0);
        const x = centered ? rect.width / 2 : event.clientX - rect.left;
        const y = centered ? rect.height / 2 : event.clientY - rect.top;
        const key = `ripple-${rippleSeq.current++}`;
        setRipples((values) => [...values, { key, x, y, size }]);
      };

      const removeRipple = (key) => {
        setRipples((values) => values.filter((value) => value.key !== key));
      };

      const select = (id) => {
        setMenu(null);
        // The home button is the workspace drawer's opener in the narrow
        // layout; on desktop it returns to the conversation as before.
        if (id === null) {
          const frame = document.querySelector(FRAME);
          if (frame !== null && frame.hasAttribute('data-sidebar-drawer')) {
            layoutService?.toggleSidebar();
            return;
          }
        }
        // The rail is the navigation while the workspace is hidden: selecting
        // a destination opens the workspace on it, matching the host's rail.
        if (document.body.hasAttribute(WORKSPACE_ATTR)) toggleWorkspace();
        layoutService?.selectPanel(id);
        // Panels that take over the center column without owning a `main` key
        // (task board, SSH, image studio …) cannot be closed by selecting the
        // conversation alone: they hear it through the activation event the
        // same surfaces already announce themselves with.
        if (id === null) {
          document.dispatchEvent(new CustomEvent('dsh-panel-activate', { detail: null }));
        }
      };

      const autoScroll = (clientY) => {
        const rail = railRef.current;
        if (rail === null) return;
        const rect = rail.getBoundingClientRect();
        if (clientY < rect.top + 32) rail.scrollTop -= 12;
        else if (clientY > rect.bottom - 32) rail.scrollTop += 12;
      };

      const beforeIdAt = (clientY, id) => {
        for (const entry of visible) {
          if (entry.id === id) continue;
          const node = itemRefs.current.get(entry.id);
          if (node === undefined) continue;
          const rect = node.getBoundingClientRect();
          if (clientY < rect.top + rect.height / 2) return entry.id;
        }
        return null;
      };

      const moveEntryBefore = (id, beforeId) => {
        const current = configRef.current;
        const baseOrder = orderedEntries.map((entry) => entry.id);
        const currentOrder = uniqueRailIds([...current.order, ...baseOrder]);
        const without = currentOrder.filter((value) => value !== id);
        let index = beforeId === null ? without.length : without.indexOf(beforeId);
        if (index === -1) index = without.length;
        without.splice(index, 0, id);
        if (without.length === currentOrder.length && without.every((value, at) => value === currentOrder[at])) return;
        const next = { order: without, hidden: current.hidden };
        configRef.current = next;
        setConfig(next);
      };

      const beginDrag = (event, id) => {
        if (event.button !== 0 || dragRef.current !== null) return;
        tip.hide();
        const pointerId = event.pointerId;
        const startX = event.clientX;
        const startY = event.clientY;
        const source = event.currentTarget;
        const origin = source.getBoundingClientRect();
        const state = {
          id,
          active: false,
          detach: null,
          ghost: null,
          offsetX: startX - origin.left,
          offsetY: startY - origin.top,
        };
        const positionGhost = (x, y) => {
          if (state.ghost === null) return;
          state.ghost.style.transform = `translate3d(${x - state.offsetX}px, ${y - state.offsetY}px, 0)`;
        };
        const detach = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp, true);
          window.removeEventListener('pointercancel', onUp, true);
          if (state.ghost !== null) {
            state.ghost.remove();
            state.ghost = null;
          }
        };
        const onMove = (moveEvent) => {
          if (moveEvent.pointerId !== pointerId) return;
          if (!state.active) {
            if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 4) return;
            state.active = true;
            suppressClickRef.current = true;
            setDragId(id);
            setMenu(null);
            // Clone the rendered icon so the ghost keeps the exact glyph and
            // size of the row, then park it under the pointer at the grab
            // offset. It must never intercept pointer events.
            const ghost = source.cloneNode(true);
            ghost.className = 'isl-railGhost';
            ghost.removeAttribute('data-rail-id');
            ghost.removeAttribute('data-draggable');
            ghost.removeAttribute('title');
            ghost.removeAttribute('aria-label');
            ghost.removeAttribute('aria-pressed');
            ghost.setAttribute('aria-hidden', 'true');
            ghost.tabIndex = -1;
            state.ghost = ghost;
            positionGhost(moveEvent.clientX, moveEvent.clientY);
            document.body.appendChild(ghost);
          }
          moveEvent.preventDefault();
          positionGhost(moveEvent.clientX, moveEvent.clientY);
          autoScroll(moveEvent.clientY);
          moveEntryBefore(id, beforeIdAt(moveEvent.clientY, id));
        };
        const onUp = (upEvent) => {
          if (upEvent.pointerId !== pointerId) return;
          detach();
          dragRef.current = null;
          if (!state.active) return;
          upEvent.preventDefault();
          setDragId(null);
          writeRailConfig(configRef.current);
          // The click that follows a drag must not select the icon; clear the
          // guard after the browser has dispatched it.
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
        };
        state.detach = detach;
        dragRef.current = state;
        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onUp, true);
      };

      const button = (id, label, glyph, extraClass, draggable = false) => {
        // The house is a navigation trigger (conversation / workspace drawer),
        // not a destination in the panel model. It therefore never carries the
        // persistent selected fill; hover and focus still show that it is live.
        const selected = id !== null && active === id;
        // `dragId` is null while idle, so the house (id null) must not match it.
        const dragging = id !== null && dragId === id;
        // The pill names the destination only; the owner suffix stays in the
        // aria-label and the right-click menu.
        const tipLabel = id === null ? copy.workspace : byId.get(id)?.label ?? id;
        return h(
          'button',
          {
            type: 'button',
            key: id ?? 'workspace',
            ref: draggable
              ? (node) => {
                  if (node === null) itemRefs.current.delete(id);
                  else itemRefs.current.set(id, node);
                }
              : undefined,
            className:
              'isl-railBtn' +
              (selected ? ' is-active' : '') +
              (dragging ? ' is-dragging' : '') +
              (extraClass ? ` ${extraClass}` : ''),
            'aria-label': label,
            'aria-pressed': id === null ? undefined : selected,
            'data-rail-id': id ?? 'workspace',
            'data-draggable': draggable ? '' : undefined,
            onClick: (event) => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (id === null) addRipple(event);
              tip.hide();
              select(id);
            },
            onPointerEnter: (event) => {
              if (event.pointerType === 'touch' || dragRef.current !== null) return;
              tip.show(event.currentTarget, tipLabel);
            },
            onPointerLeave: tip.hide,
            onPointerCancel: tip.hide,
            // Keyboard focus gets the label at once; a mouse click focuses the
            // tile without `:focus-visible`, so it does not pop the pill back.
            onFocus: (event) => {
              if (event.currentTarget.matches(':focus-visible')) {
                tip.show(event.currentTarget, tipLabel, true);
              }
            },
            onBlur: tip.hide,
            onPointerDown: draggable ? (event) => beginDrag(event, id) : undefined,
          },
          glyph,
          id === null
            ? ripples.map((ripple) =>
                h('span', {
                  key: ripple.key,
                  className: 'isl-railRipple',
                  'aria-hidden': true,
                  style: {
                    left: `${ripple.x}px`,
                    top: `${ripple.y}px`,
                    width: `${ripple.size}px`,
                    height: `${ripple.size}px`,
                  },
                  onAnimationEnd: () => removeRipple(ripple.key),
                }),
              )
            : null,
        );
      };

      const menuNode = menu !== null
        ? ReactDOM.createPortal(
            h(
              'div',
              {
                ref: menuRef,
                className: 'isl-railMenu',
                role: 'menu',
                style: { left: menu.left, top: menu.top },
                onContextMenu: (event) => event.preventDefault(),
              },
              h('div', { className: 'isl-railMenuTitle' }, copy.railTitle),
              orderedEntries.length === 0
                ? h('div', { className: 'isl-railMenuEmpty' }, copy.noExtras)
                : orderedEntries.map((entry) => {
                    const shown = !config.hidden.includes(entry.id);
                    const owner = ownerFor(entry.registrant);
                    return h(
                      'button',
                      {
                        type: 'button',
                        key: entry.id,
                        className:
                          'isl-railMenuRow' +
                          (menu.contextId === entry.id ? ' is-current' : '') +
                          (shown ? '' : ' is-hidden'),
                        role: 'menuitemcheckbox',
                        'aria-checked': shown,
                        title: shown ? copy.railHide : copy.railShow,
                        onClick: () => toggleHidden(entry.id),
                      },
                      h('span', { className: 'isl-railMenuIcon' }, iconFor(entry.id, 16)),
                      h(
                        'span',
                        { className: 'isl-railMenuText' },
                        h('span', { className: 'isl-railMenuLabel' }, entry.label ?? entry.id),
                        owner === undefined
                          ? null
                          : h('span', { className: 'isl-railMenuSub' }, owner),
                      ),
                      h(
                        'span',
                        { className: 'isl-railMenuCheck' + (shown ? ' is-on' : ''), 'aria-hidden': true },
                        shown ? h(CheckGlyph) : null,
                      ),
                    );
                  }),
              h('div', { className: 'isl-railMenuHint' }, copy.railHint),
            ),
            document.body,
          )
        : null;

      return h(
        'nav',
        {
          ref: railRef,
          className: 'isl-rail' + (dragId === null ? '' : ' is-dragging'),
          'data-islands-rail': '',
          'aria-label': copy.workspace,
          // Safety net: a tile removed mid-hover never fires `pointerleave`.
          onPointerLeave: tip.hide,
          onContextMenu: (event) => {
            event.preventDefault();
            const target = event.target instanceof Element ? event.target.closest('[data-rail-id]') : null;
            const id = target?.getAttribute('data-rail-id') ?? null;
            const anchor = target?.getBoundingClientRect() ?? railRef.current?.getBoundingClientRect();
            // Shift+F10 and the context-menu key dispatch a contextmenu event
            // without a pointer position; anchor that menu on the focused row.
            const point = event.clientX === 0 && event.clientY === 0
              ? { x: (anchor?.right ?? 48) + 8, y: anchor?.top ?? 8 }
              : { x: event.clientX, y: event.clientY };
            openMenuAt(point.x, point.y, id === 'workspace' ? null : id);
          },
        },
        button(null, copy.workspace, h(HouseGlyph)),
        h('div', { className: 'isl-railDivider', 'aria-hidden': true }),
        visible.map((entry) => button(entry.id, labelFor(entry.id), iconFor(entry.id, 18), null, true)),
        visible.length === 0
          ? h(
              'button',
              {
                type: 'button',
                className: 'isl-railBtn isl-railAdd',
                'aria-label': copy.railTitle,
                'aria-haspopup': 'menu',
                'aria-expanded': menu !== null,
                onClick: (event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  openMenuAt(rect.right + 8, rect.top, null);
                },
                onPointerEnter: (event) => {
                  if (event.pointerType === 'touch') return;
                  tip.show(event.currentTarget, copy.railTitle);
                },
                onPointerLeave: tip.hide,
                onPointerCancel: tip.hide,
                onFocus: (event) => {
                  if (event.currentTarget.matches(':focus-visible')) {
                    tip.show(event.currentTarget, copy.railTitle, true);
                  }
                },
                onBlur: tip.hide,
              },
              h(PlusGlyph),
            )
          : null,
        menuNode,
        tip.node,
      );
    }

    function IslandsRailSettings() {
      const lang = useLocale() ?? 'en';
      const copy = String(lang).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      const tip = useRailTip();
      const label = withShortcut(copy.settings, 'settings.open');
      // The host's modal restores focus to its own account trigger, not to the
      // rail gear that opened it. Hand focus back to the gear once the dialog
      // is gone; if the dialog never appears, do nothing.
      const openFromGear = (event) => {
        const gear = event.currentTarget;
        openSettings?.();
        let seen = false;
        let tries = 0;
        const tick = () => {
          if (!(gear instanceof HTMLElement) || !gear.isConnected) return;
          if (document.querySelector(HOST.SETTINGS_OVERLAY) !== null) {
            seen = true;
          } else if (seen) {
            gear.focus({ preventScroll: true });
            return;
          }
          if (tries++ >= 300) return;
          window.setTimeout(tick, 100);
        };
        window.setTimeout(tick, 100);
      };
      return h(
        'button',
        {
          type: 'button',
          className: 'isl-railBtn isl-railSettings',
          'aria-label': label,
          onClick: openFromGear,
          onPointerEnter: (event) => {
            if (event.pointerType === 'touch') return;
            tip.show(event.currentTarget, label);
          },
          onPointerLeave: tip.hide,
          onPointerCancel: tip.hide,
          onFocus: (event) => {
            if (event.currentTarget.matches(':focus-visible')) {
              tip.show(event.currentTarget, label, true);
            }
          },
          onBlur: tip.hide,
        },
        h(GearGlyph),
        tip.node,
      );
    }

    /**
     * The desktop preload exposes update state only to the product page. Keep
     * the lookup optional so the same bundle stays inert in a plain browser.
     */
    function desktopUpdateBridge() {
      try {
        const bridge = globalThis.dshDesktop;
        return bridge?.protocolVersion === 1 ? bridge.updates : undefined;
      } catch {
        return undefined;
      }
    }

    function formatCopy(template, values) {
      return String(template).replace(/\{(\w+)\}/g, (match, key) =>
        values[key] === undefined ? match : String(values[key]),
      );
    }

    const UPDATE_FAILURE_KEYS = {
      check: 'updateFailedCheck',
      'check-network': 'updateFailedCheckNetwork',
      download: 'updateFailedDownload',
      'download-network': 'updateFailedDownloadNetwork',
      install: 'updateFailedInstall',
      'install-network': 'updateFailedInstallNetwork',
      'stop-failed': 'updateFailedStop',
      'tasks-changed': 'updateFailedTasksChanged',
      'tasks-unavailable': 'updateFailedTasksUnavailable',
      'fullscreen-timeout': 'updateFailedFullscreen',
    };

    function updateFailureCopy(state, copy) {
      const key = UPDATE_FAILURE_KEYS[state?.failure] ?? 'updateFailedGeneric';
      return copy[key] ?? copy.updateFailedGeneric;
    }

    const UPDATE_CONFIGURATION_KEYS = {
      read: 'updateConfigRead',
      format: 'updateConfigFormat',
      channel: 'updateConfigChannel',
      cleanup: 'updateConfigCleanup',
    };

    /** DSH 0.2.2-rc.2 added channel configuration failures to the presentation. */
    function updateConfigurationCopy(state, copy) {
      const key = UPDATE_CONFIGURATION_KEYS[state?.configurationError] ?? 'updateConfigGeneric';
      return {
        label: copy.updateConfigUnavailable,
        detail: copy[key] ?? copy.updateConfigGeneric,
      };
    }

    function updatePresentationCopy(state, failed, copy) {
      if (failed) return { label: copy.updateRetry, detail: copy.updateRetry };
      if (typeof state?.configurationError === 'string') return updateConfigurationCopy(state, copy);
      const version = typeof state?.version === 'string' ? state.version : undefined;
      switch (state?.phase) {
        case 'available': {
          const label = version === undefined
            ? copy.updateAvailablePlain
            : formatCopy(copy.updateAvailable, { version });
          return { label, detail: label };
        }
        case 'downloading': {
          const percent = updatePercent(state);
          const label = percent === null
            ? copy.updateDownloadingPlain
            : formatCopy(copy.updateDownloading, { percent });
          return {
            label,
            detail: percent === null || version === undefined
              ? label
              : formatCopy(copy.updateDownloadingDetail, { percent, version }),
          };
        }
        case 'verifying':
          return { label: copy.updateVerifying, detail: copy.updateVerifying };
        case 'installing':
          return { label: copy.updateInstalling, detail: copy.updateInstalling };
        case 'ready':
          return {
            label: copy.updateReady,
            detail: version === undefined
              ? copy.updateReady
              : formatCopy(copy.updateReadyDetail, { version }),
          };
        case 'error':
          return { label: copy.updateRetry, detail: updateFailureCopy(state, copy) };
        default:
          return { label: '', detail: '' };
      }
    }

    /** One subscription shared by the rail button; null until the bridge answers. */
    function useDesktopUpdate() {
      const updates = React.useMemo(() => desktopUpdateBridge(), []);
      const [view, setView] = React.useState({ state: undefined, failed: false });

      React.useEffect(() => {
        if (updates === undefined) return undefined;
        let live = true;
        let received = false;
        const apply = (state) => {
          if (!live) return;
          received = true;
          setView({ state, failed: false });
        };
        let unsubscribe;
        try {
          unsubscribe = updates.subscribe?.(apply);
        } catch {
          /* a bridge without a subscriber still gets the status probe */
        }
        Promise.resolve()
          .then(() => updates.status())
          .then(
            (state) => {
              if (live && !received) apply(state);
            },
            () => {
              if (live && !received) setView({ state: undefined, failed: true });
            },
          );
        return () => {
          live = false;
          try {
            unsubscribe?.();
          } catch {
            /* already detached by the shell */
          }
        };
      }, [updates]);

      return { updates, ...view };
    }

    /**
     * Desktop update entry above the settings gear. Available and ready are
     * actionable; busy phases are a 3x3 dot-matrix animation; failures keep
     * the same footprint with a danger tint and a retry glyph.
     */
    function IslandsUpdateButton() {
      const { updates, state, failed } = useDesktopUpdate();
      const [pending, setPending] = React.useState(false);
      const enabled = useEnabled();
      const lang = useLocale() ?? 'en';
      const copy = String(lang).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      const configurationError = typeof state?.configurationError === 'string';
      const phase = failed || configurationError ? 'error' : state?.phase;
      if (!enabled || updates === undefined || phase === undefined || phase === 'idle') return null;
      if (!['available', 'downloading', 'verifying', 'installing', 'ready', 'error'].includes(phase)) return null;

      const clickable = phase === 'available' || phase === 'ready' || phase === 'error';
      const ringed = phase === 'downloading' || phase === 'verifying' || phase === 'installing';
      const busy = pending || ringed;
      const percent = updatePercent(state);
      const { label, detail } = updatePresentationCopy(state, failed, copy);
      const open = () => {
        if (!clickable || pending) return;
        setPending(true);
        Promise.resolve()
          .then(() => updates.open())
          .catch(() => {})
          .finally(() => setPending(false));
      };

      return h(
        'button',
        {
          type: 'button',
          className: `isl-updateButton is-${phase}${clickable ? ' is-clickable' : ''}${pending ? ' is-pending' : ''}`,
          // Not `data-phase`: that is a host contract, and the conversation
          // sheet's `[data-phase] { background: transparent }` rule has the same
          // specificity as this button's own surface — it landed later in the
          // sheet and erased the entry's fill.
          'data-update-phase': phase,
          'data-clickable': clickable ? 'true' : 'false',
          title: detail,
          'aria-label': label,
          'aria-disabled': clickable ? undefined : 'true',
          'aria-busy': busy ? 'true' : undefined,
          onClick: open,
        },
        ringed ? h(UpdateRing, { phase, percent }) : null,
        h(UpdateGlyph, { phase, size: ringed ? 14 : 16 }),
        phase === 'error' ? h('span', { className: 'isl-updateErrorDot', 'aria-hidden': true }) : null,
      );
    }

    const EMPTY_MENU_STATE = Object.freeze({ current: null, groups: [], status: 'idle', retainedEffort: undefined, error: null });

    function modelIn(groups, selection) {
      for (const group of groups) {
        if (group.id !== selection.provider) continue;
        const model = group.models.find((entry) => entry.id === selection.model);
        if (model !== undefined) return model;
      }
      return undefined;
    }

    /**
     * Composer model + reasoning picker. Replaces the shipped two-level menu:
     * the trigger is a chip, the menu opens straight onto the model list, and
     * reasoning effort lives on a stepped slider.
     */
    function ModelPicker({ sessionId, locked }) {
      const active = useLocale() ?? 'en';
      const copy = String(active).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      const directory = React.useMemo(() => {
        try {
          return modelDirectories !== undefined && sessionId !== undefined
            ? modelDirectories.directoryFor(sessionId)
            : null;
        } catch {
          return null;
        }
      }, [sessionId]);
      const subscribe = React.useCallback(
        (listener) => (directory === null ? () => {} : directory.store.subscribe(listener)),
        [directory],
      );
      const getSnapshot = React.useCallback(
        () => (directory === null ? EMPTY_MENU_STATE : directory.store.getSnapshot()),
        [directory],
      );
      const state = React.useSyncExternalStore(subscribe, getSnapshot);
      const [open, setOpen] = React.useState(false);
      const [position, setPosition] = React.useState(null);
      const [pane, setPane] = React.useState('effort');
      const [draft, setDraft] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState('');
      const rootRef = React.useRef(null);
      const triggerRef = React.useRef(null);
      const panelRef = React.useRef(null);

      React.useEffect(() => {
        if (directory !== null) directory.load().catch(() => {});
      }, [directory]);

      const current = state.current ?? null;
      const groups = Array.isArray(state.groups) ? state.groups : [];
      const reasoning = current !== null && directory !== null ? directory.catalog.reasoningFor(current) : undefined;
      const efforts = Array.isArray(reasoning?.efforts) ? reasoning.efforts : [];
      const effective = current?.reasoningEffort ?? reasoning?.defaultEffort;
      const effortName = efforts.find((level) => level.id === effective)?.name ?? state.retainedEffort;
      const modelName = current === null
        ? state.status === 'loading' ? copy.loading : copy.pick
        : modelIn(groups, current)?.name ?? current.model;

      const close = () => {
        setOpen(false);
        setError('');
        setDraft(null);
      };

      const openMenu = () => {
        if (locked || directory === null) return;
        const rect = triggerRef.current?.getBoundingClientRect();
        if (rect === undefined) return;
        setPosition({
          bottom: Math.max(8, window.innerHeight - rect.top + 8),
          right: Math.max(8, window.innerWidth - rect.right),
          width: Math.min(300, window.innerWidth - 24),
        });
        setPane('effort');
        setDraft(null);
        setError('');
        setOpen(true);
        directory.load().catch(() => {});
      };

      React.useEffect(() => {
        const onOpen = () => openMenu();
        window.addEventListener('islands:model-open', onOpen);
        return () => window.removeEventListener('islands:model-open', onOpen);
      }, [openMenu]);

      React.useEffect(() => {
        if (!open) return;
        const onDown = (event) => {
          if (rootRef.current?.contains(event.target) === true) return;
          if (panelRef.current?.contains(event.target) === true) return;
          close();
        };
        const onKey = (event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          close();
        };
        document.addEventListener('mousedown', onDown, true);
        document.addEventListener('keydown', onKey, true);
        return () => {
          document.removeEventListener('mousedown', onDown, true);
          document.removeEventListener('keydown', onKey, true);
        };
      }, [open]);

      const choose = (selection, stayOpen = false) => {
        if (directory === null || busy) return;
        setBusy(true);
        setError('');
        directory
          .select(selection)
          .then((result) => {
            setBusy(false);
            if (result.ok) {
              if (stayOpen) {
                setPane('effort');
                setDraft(null);
              } else {
                close();
              }
            } else {
              setError(result.error?.message ?? copy.failed);
            }
          })
          .catch((problem) => {
            setBusy(false);
            setError(String(problem?.message ?? problem));
          });
      };

      const chooseEffort = (effortId) => {
        if (directory === null || current === null || busy) return;
        setDraft(effortId);
        setBusy(true);
        setError('');
        directory
          .select({ provider: current.provider, model: current.model, reasoningEffort: effortId })
          .then((result) => {
            setBusy(false);
            if (!result.ok) setError(result.error?.message ?? copy.failed);
          })
          .catch((problem) => {
            setBusy(false);
            setError(String(problem?.message ?? problem));
          });
      };

      const sliderId = draft ?? effective;
      const sliderIndex = Math.max(0, efforts.findIndex((level) => level.id === sliderId));
      const percent = efforts.length > 1 ? Math.round((sliderIndex / (efforts.length - 1)) * 100) : 0;

      const trigger = h(
        'button',
        {
          ref: triggerRef,
          type: 'button',
          className: 'isl-modelTrigger',
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-label': modelName,
          title: withShortcut(
            effortName === undefined ? modelName : `${modelName} · ${effortName}`,
            'islands.model.open',
            /Mac/i.test(navigator.platform ?? '') ? '⌘⇧M' : 'Ctrl+Shift+M',
          ),
          disabled: locked || directory === null,
          onClick: () => (open ? close() : openMenu()),
        },
        h('span', { className: 'isl-modelIcon' }, h(ModelGlyph)),
        h('span', { className: 'isl-modelName' }, modelName),
        effortName === undefined ? null : h('span', { className: 'isl-modelEffort' }, effortName),
        h('span', { className: 'isl-modelChevron' + (open ? ' is-open' : '') }, h(ChevronGlyph)),
      );

      const modelPane = h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'isl-modelPaneHead' },
          h(
            'button',
            {
              type: 'button',
              className: 'isl-modelBack',
              title: copy.back,
              'aria-label': copy.back,
              onClick: () => setPane('effort'),
            },
            h('span', { className: 'isl-modelBackIcon' }, h(ChevronGlyph)),
          ),
          h('span', { className: 'isl-modelMenuTitle' }, copy.models),
        ),
        h(
          'div',
          { className: 'isl-modelGroups' },
          groups.length === 0
            ? h('div', { className: 'isl-modelEmpty' }, state.status === 'loading' ? copy.loading : copy.empty)
            : groups.map((group) =>
                h(
                  'div',
                  { className: 'isl-modelGroup', key: group.id },
                  h('div', { className: 'isl-modelGroupName' }, group.name),
                  group.models.map((model) => {
                    const selected = current !== null && current.provider === group.id && current.model === model.id;
                    return h(
                      'button',
                      {
                        type: 'button',
                        role: 'menuitemradio',
                        'aria-checked': selected,
                        className: 'isl-modelOption' + (selected ? ' is-selected' : ''),
                        key: model.id,
                        onClick: () => choose({ provider: group.id, model: model.id }, true),
                      },
                      h('span', { className: 'isl-modelOptionName' }, model.name),
                      selected ? h('span', { className: 'isl-modelCheck' }, h(CheckGlyph)) : null,
                    );
                  }),
                ),
              ),
        ),
      );

      const ratio = efforts.length > 1 ? sliderIndex / (efforts.length - 1) : 0;

      const effortPane = h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'isl-effortPopup' },
          h(
            'button',
            {
              type: 'button',
              className: 'isl-effortReset',
              title: copy.reset,
              'aria-label': copy.reset,
              disabled: reasoning?.defaultEffort === undefined,
              onClick: () => chooseEffort(reasoning?.defaultEffort),
            },
            h(ResetGlyph),
          ),
          h('div', { className: 'isl-effortName' }, effortName ?? ''),
          h(
            'button',
            { type: 'button', className: 'isl-effortModel', onClick: () => setPane('model'), title: copy.models },
            h('span', { className: 'isl-effortModelName' }, modelName),
            h('span', { className: 'isl-effortModelChevron' }, h(ChevronGlyph)),
          ),
          efforts.length > 1
            ? h(
                'div',
                { className: 'isl-effortSliderWrap' },
                h('input', {
                  type: 'range',
                  className: 'isl-effortSlider',
                  min: 0,
                  max: Math.max(0, efforts.length - 1),
                  step: 1,
                  value: sliderIndex,
                  'aria-label': copy.effort,
                  style: { '--isl-ratio': String(ratio) },
                  onChange: (event) => setDraft(efforts[Number(event.target.value)]?.id),
                  onPointerUp: () => {
                    if (draft !== null && draft !== effective) chooseEffort(draft);
                  },
                  onKeyUp: () => {
                    if (draft !== null && draft !== effective) chooseEffort(draft);
                  },
                }),
                h(
                  'div',
                  { className: 'isl-effortDots', 'aria-hidden': true },
                  efforts.map((level, index) =>
                    h('span', {
                      key: level.id,
                      className: 'isl-effortDot' + (index <= sliderIndex ? ' is-filled' : ''),
                    }),
                  ),
                ),
              )
            : h('div', { className: 'isl-modelEmpty' }, copy.noEffort),
        ),
      );

      const panel = open && position !== null
        ? ReactDOM.createPortal(
            h(
              'div',
              {
                ref: panelRef,
                className: 'isl-modelMenu',
                role: 'menu',
                style: { right: position.right, bottom: position.bottom, width: position.width },
              },
              pane === 'model' ? modelPane : effortPane,
              error === '' ? null : h('div', { className: 'isl-modelError' }, error),
            ),
            document.body,
          )
        : null;

      return h('div', { className: 'isl-model', ref: rootRef }, trigger, panel);
    }

    /** Live open/closed state of the native right sidebar, read from its attribute. */
    function useRightPanelOpen() {
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => {
        const read = () => setOpen(document.querySelector(HOST.RIGHT_PANEL_OPEN) !== null);
        read();
        const observer = new MutationObserver(read);
        // The pane can mount already open (restored layout), in which case no
        // attribute mutation for its open state is ever observed. Watch for
        // insertion too, not only later attribute flips.
        observer.observe(document.getElementById('root') ?? document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['data-sidebar-right-open'],
        });
        return () => observer.disconnect();
      }, []);
      return open;
    }

    function rightPanelOpenNow() {
      return document.querySelector(HOST.RIGHT_PANEL_OPEN) !== null;
    }

    /**
     * The shipped control is a button that the skin hides and DSH can disable
     * (it is `disabled` whenever the layout already counts the pane as open),
     * so clicking it is not a dependable contract. Ask the layout service
     * first and only fall back to the control when the service ignored us.
     */
    function toggleRightPanel() {
      const wantOpen = !rightPanelOpenNow();
      try {
        if (wantOpen) layoutService?.openRightbar?.(true, false);
        else layoutService?.closeRightbar?.();
      } catch {
        /* fall through to the shipped control */
      }
      window.setTimeout(() => {
        if (rightPanelOpenNow() === wantOpen) {
          // The pane can be mounted with its width preference already set;
          // republish so a collapsed workspace gets the right grid track.
          if (wantOpen) publishRightbarWidth?.();
          return;
        }
        const selector = wantOpen ? '[data-sidebar-right-expand]' : '[data-sidebar-right-toggle]';
        const target = document.querySelector(selector);
        if (target instanceof HTMLElement) target.click();
      }, 120);
    }

    /**
     * Always-visible right sidebar toggle; drives the native open/collapse actions.
     *
     * Rendered into `document.body`, not into the top bar: the frame's overlay
     * layer is z-index 20, while the workbench panel host (dsh-better-sidebar)
     * is a full-viewport fixed layer at z-index 25 and re-enables pointer
     * events on its dock strip — the same top-right band the native expand
     * button used to occupy. Anything painted inside the frame therefore sits
     * UNDER that strip: the toggle still renders (the strip is transparent
     * there) but never sees hover or clicks. A body-level portal escapes both
     * stacking contexts; the stylesheet keeps it above the workbench
     * (25/40/60/90) and below the app's menus and dialogs (1000+).
     */
    function RightPanelToggle() {
      const open = useRightPanelOpen();
      const active = useLocale() ?? 'en';
      const copy = String(active).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      const label = open ? copy.closeRight : copy.openRight;
      return ReactDOM.createPortal(
        h(
          'button',
          {
            type: 'button',
            className: 'isl-rightToggle',
            'aria-label': withShortcut(label, 'sidebar.right.toggle'),
            title: withShortcut(label, 'sidebar.right.toggle'),
            'aria-pressed': open,
            onClick: toggleRightPanel,
          },
          h(RightPanelGlyph),
        ),
        document.body,
      );
    }

    /** Animation length shared with the host's own sidebar transition. */
    const WORKSPACE_ANIMATION_MS = 360;

    /** The focus target used when the hidden workspace owned the focus. */
    function workspaceFocusTarget() {
      const toggle = document.querySelector('[data-islands-topbar-toggle]');
      if (toggle instanceof HTMLElement && toggle.getClientRects().length > 0) return toggle;
      const home = document.querySelector('[data-rail-id="workspace"]');
      return home instanceof HTMLElement ? home : null;
    }

    /**
     * Publish the skin's collapse state. This is the single write point: the
     * host's `data-sidebar-collapsed` is only a transient mirror (the
     * conversion restores it), and the top bar listens to this event so the
     * toggle carries `aria-expanded` and an accurate label.
     */
    function setWorkspaceCollapsed(collapsed) {
      const next = collapsed === true;
      const root = document.querySelector(partSelector('sidebar-root'));
      const seat = document.querySelector('[data-islands-part~="settings-area"]');
      const active = document.activeElement;
      const wasCollapsed = document.body.hasAttribute(WORKSPACE_ATTR);
      if (next) document.body.setAttribute(WORKSPACE_ATTR, '');
      else document.body.removeAttribute(WORKSPACE_ATTR);
      window.dispatchEvent(new CustomEvent('islands:workspace-collapsed', { detail: next }));
      if (!next || wasCollapsed) return;
      // Hiding the workspace removes the focused row from the layout; the host
      // only restores focus for its own collapse, so the skin does it here.
      if (!(active instanceof HTMLElement)) return;
      if (!(root instanceof HTMLElement) || !root.contains(active)) return;
      if (active.closest('[data-islands-rail], [data-islands-topbar]') !== null) return;
      if (seat instanceof HTMLElement && seat.contains(active)) return;
      window.requestAnimationFrame(() => workspaceFocusTarget()?.focus({ preventScroll: true }));
    }

    /**
     * Collapse the workspace island without asking DSH to swap the sidebar for
     * its rail-only render tree. The expanded rail stays mounted, the workspace
     * column is hidden, and the frame track shrinks to the rail width.
     */
    function toggleWorkspace() {
      const frame = document.querySelector(FRAME);
      if (frame !== null && frame.hasAttribute('data-sidebar-drawer')) {
        // Narrow layout: the workspace is a drawer, owned by DSH's native
        // narrow expansion state. The rail's home button and the shortcut both
        // open/close it here.
        layoutService?.toggleSidebar();
        return;
      }
      if (frame !== null && frame.hasAttribute('data-sidebar-collapsed')) {
        // A host collapse is in flight (the conversion will mirror it into the
        // skin state); expand the host and show the workspace.
        layoutService?.toggleSidebar();
        setWorkspaceCollapsed(false);
        return;
      }
      setWorkspaceCollapsed(!document.body.hasAttribute(WORKSPACE_ATTR));
      if (frame !== null) {
        frame.setAttribute('data-islands-animating', '');
        window.clearTimeout(animateTimer);
        animateTimer = window.setTimeout(() => {
          frame.removeAttribute('data-islands-animating');
        }, WORKSPACE_ANIMATION_MS);
      }
    }

    /** Window chrome strip above the islands; owns the workspace toggle. */
    function IslandsTopBar() {
      const active = useLocale() ?? 'en';
      const copy = String(active).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      const [collapsed, setCollapsed] = React.useState(
        () => document.body.hasAttribute(WORKSPACE_ATTR),
      );
      React.useEffect(() => {
        const onState = (event) => setCollapsed(Boolean(event.detail));
        window.addEventListener('islands:workspace-collapsed', onState);
        return () => window.removeEventListener('islands:workspace-collapsed', onState);
      }, []);
      const label = collapsed ? copy.topbarExpand : copy.topbarCollapse;
      return h(
        'header',
        { className: 'isl-topbar', 'data-islands-topbar': '' },
        h('div', { className: 'isl-topbarLead', 'aria-hidden': true }),
        h(
          'button',
          {
            type: 'button',
            className: 'isl-topbarToggle',
            'data-islands-topbar-toggle': '',
            'aria-label': withShortcut(label, 'sidebar.left.toggle'),
            'aria-expanded': !collapsed,
            title: withShortcut(label, 'sidebar.left.toggle'),
            onClick: () => toggleWorkspace(),
          },
          h(PanelGlyph),
        ),
        h('div', { className: 'isl-topbarDrag', 'aria-hidden': true }),
        h(RightPanelToggle),
      );
    }

    function IslandsLogo({ size = 30 }) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': true },
        h('rect', { width: 64, height: 64, rx: 16, fill: '#0f1115' }),
        h('rect', { x: 10, y: 10, width: 44, height: 44, rx: 11, fill: '#22252b' }),
        h('rect', { x: 16, y: 16, width: 14, height: 32, rx: 6, fill: '#4176e6' }),
        h('rect', { x: 34, y: 16, width: 14, height: 14, rx: 6, fill: '#f5f7fa' }),
        h('rect', { x: 34, y: 34, width: 14, height: 14, rx: 6, fill: '#7aaaff' }),
      );
    }

    /** One pinned row: hover reveals unpin + locate, and a clipped title marquees. */
    function PinnedRow({ session, workspaceId, copy, pinIcon }) {
      const titleRef = React.useRef(null);
      const frameRef = React.useRef(0);
      const revealingRef = React.useRef(false);
      const id = session.id ?? session.sessionId;
      const title = String(session.title ?? '').trim() || copy.untitled;

      React.useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

      const place = (left, range) => {
        const element = titleRef.current;
        if (element === null) return;
        if (typeof element.scrollTo === 'function') element.scrollTo({ left, behavior: 'instant' });
        else element.scrollLeft = left;
        if (left > 0) element.dataset.scrolled = '';
        else delete element.dataset.scrolled;
        if (left < range) element.dataset.clipped = '';
        else delete element.dataset.clipped;
      };

      const enter = (event) => {
        if (event?.pointerType === 'touch') return;
        if (titleRef.current === null || revealingRef.current) return;
        revealingRef.current = true;
        cancelAnimationFrame(frameRef.current);
        // Measure after hover has laid out the two action buttons; otherwise
        // the title still has its resting width and the marquee never starts.
        frameRef.current = requestAnimationFrame(() => {
          const element = titleRef.current;
          if (element === null) return;
          const range = element.scrollWidth - element.clientWidth;
          if (range <= 8) return;
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            place(range, range);
            return;
          }
          let previous;
          let position = 0;
          const step = (now) => {
            position += previous === undefined ? 0 : (now - previous) * 0.03;
            previous = now;
            place(Math.min(position, range), range);
            if (position < range) frameRef.current = requestAnimationFrame(step);
          };
          frameRef.current = requestAnimationFrame(step);
        });
      };

      const leave = () => {
        revealingRef.current = false;
        cancelAnimationFrame(frameRef.current);
        place(0, 0);
      };

      return h(
        'div',
        { className: 'isl-pinnedItem' },
        h(
          'div',
          {
            className: 'isl-pinnedRow',
            role: 'button',
            tabIndex: 0,
            title,
            onClick: () => uiWorkspaceService?.openSession(id),
            onKeyDown: (event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              uiWorkspaceService?.openSession(id);
            },
            onPointerEnter: enter,
            onPointerLeave: leave,
          },
          // The shipped row's leading slot: a fixed 16px that the title's 6px
          // margin follows, so the label lands on the session list's offset.
          h('span', { className: 'isl-pinnedSlot', 'aria-hidden': true }),
          h('span', { className: 'isl-pinnedName', ref: titleRef }, title),
          h(
            'div',
            { className: 'isl-pinnedActions' },
            h(
              'button',
              {
                type: 'button',
                className: 'isl-pinnedPinBtn',
                title: copy.unpin,
                'aria-label': copy.unpin,
                onClick: (event) => {
                  event.stopPropagation();
                  workspacesService?.unpinSession?.(id).catch?.(() => {});
                },
              },
              pinIcon,
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'isl-pinnedLocate',
                title: copy.locate,
                'aria-label': copy.locate,
                onClick: (event) => {
                  event.stopPropagation();
                  // Locating also makes the session current. Open first so the
                  // switch still happens when the list cannot show the row.
                  uiWorkspaceService?.openSession(id);
                  revealPinnedSession(id, workspaceId);
                },
              },
              h(LocateGlyph),
            ),
          ),
        ),
      );
    }

    /**
     * One Lucide glyph from the skin's palette. The SVG body is static,
     * build-time path data, so `dangerouslySetInnerHTML` carries no user input.
     */
    function LucideGlyph({ name, size = 16 }) {
      const icon = LUCIDE_BY_NAME.get(name);
      if (icon === undefined) return null;
      // Lucide's icon nodes carry only geometry: the stroke lives on the
      // wrapper, so the glyph follows the row color like the product set does.
      return h('svg', {
        width: size,
        height: size,
        viewBox: icon.viewBox,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
        'data-icon': `lucide-${name}`,
        dangerouslySetInnerHTML: { __html: icon.body },
      });
    }

    /** The shared context menu's row glyph for "Change icon". */
    function WorkspaceIconMenuGlyph({ size = 14 }) {
      return h(LucideGlyph, { name: 'palette', size });
    }

    /**
     * Pick a workspace icon. The dialog owns a draft selection; Save writes it
     * (empty means "restore the native folder") and Cancel discards it.
     */
    function WorkspaceIconDialog({ state, copy }) {
      const [query, setQuery] = React.useState('');
      // "Restore default" always means the native folder: a Workspace without
      // a stored choice shows the host's own glyph.
      const defaultIcon = '';
      const [selected, setSelected] = React.useState(
        () => storedWorkspaceIcon(state.workspaceId) ?? defaultIcon,
      );
      const inputRef = React.useRef(null);
      const dialogRef = React.useRef(null);

      React.useEffect(() => {
        inputRef.current?.focus();
      }, []);

      React.useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopImmediatePropagation();
          closeWorkspaceIconDialog();
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
      }, []);

      const needle = query.trim().toLowerCase();
      const icons = needle === ''
        ? LUCIDE_ICONS
        : LUCIDE_ICONS.filter((icon) => icon.name.includes(needle));
      const dismiss = () => closeWorkspaceIconDialog();
      // Keep Tab inside the dialog: search, the grid and the footer buttons.
      const cycleFocus = (event) => {
        if (event.key !== 'Tab' || dialogRef.current === null) return;
        const targets = [...dialogRef.current.querySelectorAll('button:not(:disabled), input')];
        if (targets.length === 0) return;
        const first = targets[0];
        const last = targets[targets.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };
      const save = () => {
        applyWorkspaceIcon(state.workspaceId, selected === '' ? null : selected);
        closeWorkspaceIconDialog();
      };

      return ReactDOM.createPortal(
        h(
          'div',
          {
            className: 'isl-wsIconMask',
            role: 'presentation',
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) dismiss();
            },
          },
          h(
            'div',
            {
              ref: dialogRef,
              className: 'isl-wsIconDialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'isl-wsIconTitle',
              onKeyDown: cycleFocus,
            },
            h(
              'div',
              { className: 'isl-wsIconHead' },
              h(
                'span',
                { className: 'isl-wsIconPreview', 'aria-hidden': true },
                selected === ''
                  ? h('span', { className: 'isl-wsIconPreviewDefault' }, copy.iconDefault)
                  : h(LucideGlyph, { name: selected, size: 22 }),
              ),
              h(
                'div',
                { className: 'isl-wsIconHeading' },
                h(
                  'div',
                  { className: 'isl-wsIconTitleRow' },
                  h('div', { className: 'isl-wsIconTitle', id: 'isl-wsIconTitle' }, copy.iconDialogTitle),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'isl-wsIconBrand',
                      'aria-label': copy.iconBrandAria,
                      onClick: () => {
                        closeWorkspaceIconDialog();
                        openSettings({ section: 'Islands UI' });
                      },
                    },
                    'dsh-islands-ui',
                  ),
                ),
                h('div', { className: 'isl-wsIconHint' }, copy.iconDialogHint),
              ),
            ),
            h('input', {
              ref: inputRef,
              className: 'isl-wsIconSearch',
              type: 'search',
              value: query,
              placeholder: copy.iconSearch,
              'aria-label': copy.iconSearch,
              autoComplete: 'off',
              spellCheck: false,
              onChange: (event) => setQuery(event.target.value),
            }),
            icons.length === 0
              ? h('div', { className: 'isl-wsIconEmpty' }, copy.iconNoResults)
              : h(
                  'div',
                  { className: 'isl-wsIconGrid', role: 'group', 'aria-label': copy.iconDialogTitle },
                  icons.map((icon) =>
                    h(
                      'button',
                      {
                        key: icon.name,
                        type: 'button',
                        className: 'isl-wsIconCell' + (selected === icon.name ? ' is-selected' : ''),
                        title: icon.name,
                        'aria-label': icon.name,
                        'aria-pressed': selected === icon.name,
                        onClick: () => setSelected(icon.name),
                      },
                      h(LucideGlyph, { name: icon.name, size: 18 }),
                    ),
                  ),
                ),
            h(
              'div',
              { className: 'isl-wsIconFoot' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'isl-wsIconBtn',
                  disabled: selected === defaultIcon,
                  onClick: () => setSelected(defaultIcon),
                },
                copy.iconReset,
              ),
              h(
                'div',
                { className: 'isl-wsIconActions' },
                h('button', { type: 'button', className: 'isl-wsIconBtn', onClick: dismiss }, copy.iconCancel),
                h('button', { type: 'button', className: 'isl-wsIconBtn is-primary', onClick: save }, copy.iconSave),
              ),
            ),
          ),
        ),
        document.body,
      );
    }

    /**
     * Overlay entry for the picker. Mounted with the skin chrome; it renders
     * nothing until a workspace-menu action opens it, and follows the locale.
     */
    function IslandsWorkspaceIconDialog() {
      const state = React.useSyncExternalStore(
        subscribeWorkspaceIconDialog,
        getWorkspaceIconDialogSnapshot,
      );
      const lang = useLocale() ?? 'en';
      const enabled = useEnabled();
      if (!enabled || state === null) return null;
      const copy = String(lang).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      return h(WorkspaceIconDialog, { key: state.seq, state, copy });
    }

    /**
     * Aggregate pinned sessions above the workspace groups. The block lives
     * in a host div inserted before the DSH workspace list, so it participates
     * in the sidebar flow while rendering as React through a portal.
     */
    function IslandsPinnedSection({ useWorkspaces, useSessions }) {
      const pinnedIds = useWorkspaces((state) => state.pinnedSessionIds ?? []);
      const sessions = useSessions((state) => state.byId ?? {});
      const workspaceItems = useWorkspaces((state) => state.items ?? []);
      const [host, setHost] = React.useState(null);
      const [collapsed, setCollapsed] = React.useState(() => {
        try {
          return window.localStorage.getItem('dsh-islands-ui:pinned-collapsed') === '1';
        } catch {
          return false;
        }
      });
      const lang = useLocale() ?? 'en';
      const copy = String(lang).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;

      React.useEffect(() => {
        let current = null;
        const attach = () => {
          const header = document.querySelector(partSelector('section-header'));
          const tree = document.querySelector(partSelector('tree-body')) ?? document.querySelector(partSelector('list'));
          const target = header?.parentElement ?? tree?.parentElement;
          if (target === null || target === undefined) return;
          let anchor = target.querySelector(':scope > .isl-pinnedHost');
          if (anchor === null || !anchor.isConnected) {
            anchor = document.createElement('div');
            anchor.className = 'isl-pinnedHost';
          }
          // Sit between the New Session row and the Workspace section header.
          if (header !== null && header !== undefined) {
            if (anchor.nextElementSibling !== header) target.insertBefore(anchor, header);
          } else if (tree !== null && tree !== undefined) {
            if (anchor.nextElementSibling !== tree) target.insertBefore(anchor, tree);
          } else {
            target.appendChild(anchor);
          }
          if (current !== anchor) {
            current = anchor;
            setHost(anchor);
          }
        };
        attach();
        const timer = window.setInterval(attach, 800);
        return () => {
          window.clearInterval(timer);
          current?.remove();
        };
      }, []);

      const rows = pinnedIds.map((id) => sessions[id]).filter((session) => session !== undefined);
      const pinIcon = defaultPinIcon();
      if (host === null || rows.length === 0) return null;

      const toggle = () => {
        const next = !collapsed;
        setCollapsed(next);
        try {
          window.localStorage.setItem('dsh-islands-ui:pinned-collapsed', next ? '1' : '0');
        } catch {
          /* ignore */
        }
      };

      return ReactDOM.createPortal(
        h(
          'div',
          { className: 'isl-pinned', 'data-open': collapsed ? undefined : '' },
          h(
            'button',
            {
              type: 'button',
              className: 'isl-pinnedHead',
              'aria-expanded': !collapsed,
              title: copy.pinned,
              onClick: toggle,
            },
            h('span', { className: 'isl-pinnedTitle' }, copy.pinned),
            h('span', { className: 'isl-pinnedChevron' }, h(ChevronGlyph)),
            h('span', { className: 'isl-pinnedCount' }, String(rows.length)),
          ),
          collapsed
            ? null
            : h(
                'div',
                { className: 'isl-pinnedList' },
                rows.map((session) => {
                  const id = session.id ?? session.sessionId;
                  const owner = workspaceItems.find(
                    (item) => Array.isArray(item?.sessionIds) && item.sessionIds.includes(id),
                  );
                  return h(PinnedRow, {
                    key: id,
                    session,
                    workspaceId: owner?.workspaceId,
                    copy,
                    pinIcon,
                  });
                }),
              ),
        ),
        host,
      );
    }

    function WarningGlyph() {
      return h(IconWarningTriangleOutlineRegular, { size: 16 });
    }

    /** Amber bar at the top of the Islands page explaining the auto-disable. */
    function CompatibilityBanner({ copy, compat, onForce }) {
      if (compat.status !== 'missing') return null;
      return h(
        'div',
        { className: 'isl-compatBanner', role: 'alert' },
        h('span', { className: 'isl-compatBannerIcon' }, h(WarningGlyph)),
        h(
          'div',
          { className: 'isl-compatBannerText' },
          h('div', { className: 'isl-compatBannerTitle' }, copy.compatBannerTitle),
          h('div', { className: 'isl-compatBannerBody' }, copy.compatBannerBody),
          h(
            'div',
            { className: 'isl-compatBannerList' },
            h('span', null, `${copy.compatMissing}:`),
            compat.missing.map((selector) => h('code', { key: selector, className: 'isl-compatAnchor' }, selector)),
          ),
          h('div', { className: 'isl-compatBannerHint' }, copy.compatFix),
        ),
        h('button', { type: 'button', className: 'isl-compatBannerAction', onClick: onForce }, copy.compatForce),
      );
    }

    function activate() {
      if (activated || skinRegistrar === null) return;
      activated = true;
      syncAttribute();
      applyAccent(readAccent());
      try {
        skinRegistrar();
      } catch (error) {
        console.warn('[islands-ui] failed to mount the skin', error);
        document.body?.removeAttribute(ATTRIBUTE);
      }
    }

    function forceEnable() {
      try {
        window.sessionStorage.setItem(FORCE_KEY, '1');
      } catch {
        /* private mode: the choice still applies for this page. */
      }
      shellStructure = detectStructure();
      setCompat({ status: 'ok', missing: [], forced: true, version: shellVersion, structure: shellStructure });
      activate();
    }

    /**
     * Plain-DOM toast: it must work while the shell is in an unknown state, so
     * it is appended to `body`, styled by the always-injected stylesheet and
     * removed without React.
     */
    function showCompatibilityToast() {
      if (document.body === null) return;
      const copy = currentCopy();
      const host = document.createElement('div');
      host.className = 'isl-compatToast';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      host.tabIndex = 0;
      host.title = copy.compatView;

      const body = document.createElement('div');
      body.className = 'isl-compatToastBody';
      const title = document.createElement('div');
      title.className = 'isl-compatToastTitle';
      title.textContent = copy.compatTitle;
      const text = document.createElement('div');
      text.className = 'isl-compatToastText';
      text.textContent = copy.compatBody;
      const action = document.createElement('div');
      action.className = 'isl-compatToastAction';
      action.textContent = copy.compatView;
      body.append(title, text, action);

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'isl-compatToastClose';
      close.setAttribute('aria-label', copy.compatDismiss);
      close.textContent = '\u00d7';

      let timer = null;
      let closed = false;
      const dismiss = () => {
        if (closed) return;
        closed = true;
        if (timer !== null) window.clearTimeout(timer);
        document.removeEventListener('visibilitychange', onVisibility);
        if (compatToastDismiss === dismiss) compatToastDismiss = null;
        host.classList.remove('is-visible');
        window.setTimeout(() => host.remove(), 200);
      };
      // The five-second life runs on visible time: a hidden window throttles
      // timers, and the notice used to expire before anyone could see it.
      const armDismiss = () => {
        if (closed) return;
        if (timer !== null) window.clearTimeout(timer);
        timer = window.setTimeout(dismiss, 5000);
      };
      function onVisibility() {
        if (document.visibilityState === 'visible') armDismiss();
      }
      compatToastDismiss = dismiss;

      const openSection = () => {
        dismiss();
        openSettings({ section: 'Islands UI' });
      };

      document.addEventListener('visibilitychange', onVisibility);
      if (document.visibilityState === 'visible') armDismiss();
      close.addEventListener('click', (event) => {
        event.stopPropagation();
        dismiss();
      });
      host.addEventListener('click', openSection);
      host.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        openSection();
      });

      host.append(body, close);
      document.body.append(host);
      // Force the first layout so the entrance transition runs without waiting
      // for an animation frame: a hidden window never delivers one, and the
      // toast used to be created, never shown, then removed five seconds later.
      void host.offsetWidth;
      host.classList.add('is-visible');
    }

    /**
     * The yield prompt: three failed attempts mean the other side is not going
     * to give way on its own, so the user picks a side. Plain DOM like the
     * compatibility toast — the skin is off while this shows, so none of its
     * React chrome is mounted.
     */
    function showYieldToast() {
      if (document.body === null || yieldToastDismiss !== null) return;
      const copy = currentCopy();
      const host = document.createElement('div');
      host.className = 'isl-yieldToast';
      host.setAttribute('role', 'alertdialog');
      host.setAttribute('aria-live', 'assertive');

      const body = document.createElement('div');
      body.className = 'isl-yieldToastBody';
      const title = document.createElement('div');
      title.className = 'isl-yieldToastTitle';
      title.textContent = copy.yieldToastTitle;
      const text = document.createElement('div');
      text.className = 'isl-yieldToastText';
      text.textContent = copy.yieldToastBody;

      const actions = document.createElement('div');
      actions.className = 'isl-yieldToastActions';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'isl-yieldToastPrimary';
      retry.textContent = copy.yieldRetry;
      const disable = document.createElement('button');
      disable.type = 'button';
      disable.className = 'isl-yieldToastAction';
      disable.textContent = copy.yieldDisable;

      // Session-only: the flag lives in memory, so closing or reloading DSH
      // brings the prompt back. Ticking it takes effect immediately.
      const mute = document.createElement('label');
      mute.className = 'isl-yieldToastMute';
      const muteBox = document.createElement('input');
      muteBox.type = 'checkbox';
      muteBox.checked = yieldPromptMuted;
      muteBox.addEventListener('change', () => { yieldPromptMuted = muteBox.checked; });
      const muteText = document.createElement('span');
      muteText.textContent = copy.yieldMute;
      mute.append(muteBox, muteText);

      actions.append(retry, disable, mute);

      body.append(title, text, actions);

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'isl-compatToastClose';
      close.setAttribute('aria-label', copy.yieldDismiss);
      close.textContent = '\u00d7';

      // Auto-close after eight seconds, drawn as a bar draining along the top
      // edge of the prompt — no number, and nothing round competing with the
      // buttons for attention. Closing this way is the same as cancelling:
      // nothing was chosen, so nothing changes.
      const COUNTDOWN_MS = 8000;
      const timebar = document.createElement('span');
      timebar.className = 'isl-yieldToastTimebar';
      timebar.setAttribute('aria-hidden', 'true');

      // The bar is drained by a CSS animation, not by JavaScript: a transform
      // animation runs on the compositor at display refresh rate, while a timer
      // loop can only manage a handful of visible steps per second and stalls
      // whenever the main thread is busy. JavaScript keeps only the deadline, so
      // the prompt still closes on time if the animation is throttled.
      let deadline = performance.now() + COUNTDOWN_MS;
      let expiry = null;
      let hiddenAt = null;

      function clearExpiry() {
        if (expiry !== null) window.clearTimeout(expiry);
        expiry = null;
      }

      function armExpiry() {
        clearExpiry();
        expiry = window.setTimeout(() => dismiss(), Math.max(0, deadline - performance.now()));
      }

      function startCountdown() {
        // A hidden window pauses compositing and throttles timers; freeze both
        // clocks and shift the deadline by the time spent away, so the bar
        // resumes exactly where it stopped.
        if (document.visibilityState === 'hidden') {
          if (hiddenAt === null) hiddenAt = performance.now();
          return;
        }
        if (hiddenAt !== null) {
          deadline += performance.now() - hiddenAt;
          hiddenAt = null;
        }
        host.classList.add('is-counting');
        host.classList.remove('is-paused');
        armExpiry();
      }

      function onVisibility() {
        if (document.visibilityState === 'hidden') {
          clearExpiry();
          if (hiddenAt === null) hiddenAt = performance.now();
          host.classList.add('is-paused');
          return;
        }
        startCountdown();
      }

      const dismiss = () => {
        if (yieldToastDismiss !== dismiss) return;
        yieldToastDismiss = null;
        clearExpiry();
        document.removeEventListener('visibilitychange', onVisibility);
        host.classList.remove('is-visible');
        window.setTimeout(() => host.remove(), 200);
      };
      yieldToastDismiss = dismiss;
      document.addEventListener('visibilitychange', onVisibility);

      // A retry that the guard refuses (the sidebar is still collapsed) keeps
      // the prompt: silently swallowing the click would look like a dead button.
      retry.addEventListener('click', () => {
        if (yieldRetry?.()) dismiss();
      });
      disable.addEventListener('click', () => {
        setEnabled(false);
        dismiss();
      });
      close.addEventListener('click', dismiss);

      host.append(timebar, body, close);
      document.body.append(host);
      void host.offsetWidth;
      host.classList.add('is-visible');
      startCountdown();
    }

    /**
     * Every registered Workspace as `{ workspaceId, path }`, preferring the
     * service snapshot. The DOM fallback (id only) keeps the bulk action
     * usable while the workspace service is still settling.
     */
    function allWorkspaces() {
      const byId = new Map();
      try {
        const snapshot = workspacesService?.list?.getSnapshot?.();
        for (const item of snapshot?.items ?? []) {
          if (typeof item?.workspaceId === 'string' && item.workspaceId !== '') {
            byId.set(item.workspaceId, { workspaceId: item.workspaceId, path: item.path });
          }
        }
      } catch {
        /* fall through to the mounted rows */
      }
      if (typeof document !== 'undefined') {
        // Merge the mounted rows as well: a partial or still-loading service
        // snapshot must not leave a visible workspace out of "all".
        for (const row of document.querySelectorAll('[data-row-key^="workspace:"]')) {
          const workspaceId = workspaceIdOfRowKey(row.getAttribute('data-row-key'));
          if (workspaceId !== null && !byId.has(workspaceId)) {
            byId.set(workspaceId, { workspaceId, path: null });
          }
        }
      }
      return [...byId.values()];
    }

    /**
     * Reset every current Workspace to the one default glyph (`folder`).
     * @returns {number} how many rows were written.
     */
    function applyDefaultIconsToAllWorkspaces() {
      let count = 0;
      for (const item of allWorkspaces()) {
        if (applyWorkspaceIcon(item.workspaceId, DEFAULT_WORKSPACE_ICON)) count += 1;
      }
      return count;
    }

    /**
     * "All workspace icons → folder" action. The confirmation is a small
     * anchored popover rather than a native dialog, so the settings page keeps
     * its context. The popover lives inside the settings panel DOM (fixed, so
     * the panel's overflow does not clip it), which also keeps the host's
     * outside-click handling from treating it as a dismissal.
     */
    function BulkWorkspaceIconsAction({ copy, onDone }) {
      const [open, setOpen] = React.useState(false);
      const [position, setPosition] = React.useState(null);
      const buttonRef = React.useRef(null);
      const popoverRef = React.useRef(null);
      const cancelRef = React.useRef(null);

      React.useEffect(() => {
        // The safe action holds the primary corner and the initial focus, so a
        // quick Enter after opening the popover cancels instead of confirming.
        if (open) cancelRef.current?.focus();
      }, [open]);

      React.useEffect(() => {
        if (!open) return;
        const close = () => setOpen(false);
        const onPointerDown = (event) => {
          if (popoverRef.current?.contains(event.target)) return;
          if (buttonRef.current?.contains(event.target)) return;
          close();
        };
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopImmediatePropagation();
          close();
          buttonRef.current?.focus();
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', close);
        document.addEventListener('scroll', close, true);
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true);
          window.removeEventListener('keydown', onKeyDown, true);
          window.removeEventListener('resize', close);
          document.removeEventListener('scroll', close, true);
        };
      }, [open]);

      const show = () => {
        const rect = buttonRef.current?.getBoundingClientRect();
        if (!rect) return;
        const width = 300;
        const height = 150;
        const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
        const top = rect.bottom + 8 + height > window.innerHeight - 12
          ? Math.max(12, rect.top - height - 8)
          : rect.bottom + 8;
        setPosition({ left: Math.round(left), top: Math.round(top) });
        setOpen(true);
      };
      const dismiss = () => {
        setOpen(false);
        buttonRef.current?.focus();
      };
      const confirm = () => {
        const count = applyDefaultIconsToAllWorkspaces();
        setOpen(false);
        buttonRef.current?.focus();
        onDone?.(count);
      };
      const trapFocus = (event) => {
        if (event.key !== 'Tab' || popoverRef.current === null) return;
        const buttons = [...popoverRef.current.querySelectorAll('button')];
        if (buttons.length === 0) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };

      return [
        h(
          'button',
          {
            key: 'trigger',
            ref: buttonRef,
            type: 'button',
            className: 'isl-bulkIconsBtn',
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
            onClick: () => (open ? setOpen(false) : show()),
          },
          copy.workspaceIconsBulkButton,
        ),
        open && position !== null
          ? h(
              'div',
              {
                key: 'popover',
                ref: popoverRef,
                className: 'isl-bulkIconsPop',
                role: 'dialog',
                'aria-modal': 'false',
                'aria-labelledby': 'isl-bulkIconsTitle',
                'aria-describedby': 'isl-bulkIconsDesc',
                style: { left: position.left, top: position.top },
                onKeyDown: trapFocus,
              },
              h('div', { className: 'isl-bulkIconsPopTitle', id: 'isl-bulkIconsTitle' }, copy.workspaceIconsBulkConfirmTitle),
              h('div', { className: 'isl-bulkIconsPopDesc', id: 'isl-bulkIconsDesc' }, copy.workspaceIconsBulkConfirmDesc),
              h(
                'div',
                { className: 'isl-bulkIconsPopActions' },
                h(
                  'button',
                  { type: 'button', className: 'isl-bulkIconsPopConfirm', onClick: confirm },
                  copy.workspaceIconsBulkConfirm,
                ),
                h(
                  'button',
                  { ref: cancelRef, type: 'button', className: 'isl-bulkIconsPopCancel', onClick: dismiss },
                  copy.workspaceIconsBulkCancel,
                ),
              ),
            )
          : null,
      ];
    }

    /** Islands settings page: skin switch + accent color. */
    function IslandsSettingsPage() {
      const on = useEnabled();
      const compat = useCompat();
      const yielded = useYield();
      const caretCompat = useCaretCompat();
      const lang = useLocale() ?? 'en';
      const copy = String(lang).toLowerCase().startsWith('zh') ? COPY.zh : COPY.en;
      const blocked = compat.status === 'missing';
      const caretYielded = caretCompat.status === 'yielded';
      const caretBlocked = caretCompat.status === 'missing' || caretYielded;
      const [accent, setAccent] = React.useState(readAccent);
      const modelOverrideOn = useModelOverride();
      const [smooth, setSmooth] = React.useState(readSmoothCaretSetting);
      const [bulkStatus, setBulkStatus] = React.useState('');
      const smoothActive = smooth && !caretBlocked;
      // Opening the page re-probes: the composer may have mounted since the
      // controller's last look, and the row must not keep a stale verdict.
      React.useEffect(() => {
        probeCaretCompatibility();
      }, []);
      const chooseAccent = (color) => {
        setAccent(color);
        applyAccent(color);
        storeAccent(color);
      };
      const chooseSmoothCaret = (next) => {
        setSmooth(next);
        setSmoothCaret(next);
      };
      const bulkDone = (count) => {
        setBulkStatus(
          count > 0
            ? formatCopy(copy.workspaceIconsBulkDone, { count })
            : copy.workspaceIconsBulkEmpty,
        );
      };
      return h(
        'div',
        { className: 'isl-settingsPage' },
        h(
          'div',
          { className: 'isl-settingsPageHead' },
          h('span', { className: 'isl-settingsPageLogo' }, h(IslandsLogo, { size: 30 })),
          h(
            'div',
            { className: 'isl-settingsPageHeadText' },
            h('div', { className: 'isl-settingsPageTitle' }, copy.title),
            h('div', { className: 'isl-settingsPageDesc' }, copy.description),
          ),
        ),
        h(
          'div',
          { className: 'isl-settingsMeta' },
          h('span', null, copy.compatDetected),
          h('code', { className: 'isl-settingsMetaValue' }, shellVersion ?? 'unknown'),
          h('span', { className: 'isl-settingsMetaSeparator', 'aria-hidden': true }, '·'),
          h('span', null, copy.compatStructure),
          h(
            'code',
            { className: 'isl-settingsMetaValue' },
            shellStructure === 'scroll' ? copy.compatStructureScroll : copy.compatStructureFlat,
          ),
          h('span', { className: 'isl-settingsMetaSeparator', 'aria-hidden': true }, '·'),
          h('span', null, copy.pluginVersion),
          h('code', { className: 'isl-settingsMetaValue' }, PLUGIN_VERSION),
        ),
        h(CompatibilityBanner, { copy, compat, onForce: forceEnable }),
        compat.forced ? h('div', { className: 'isl-compatForced' }, copy.compatForced) : null,
        h(
          'div',
          { className: 'isl-settingsMaster' },
          h(
            'div',
            { className: 'isl-prefText' },
            h('div', { className: 'isl-settingsMasterTitle' }, copy.enable),
            h('div', { className: 'isl-settingsMasterDesc' }, copy.enableDesc),
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              className: 'isl-switch',
              'aria-checked': on,
              'aria-label': copy.enable,
              title: blocked ? copy.compatBannerTitle : copy.enable,
              disabled: blocked,
              onClick: () => setEnabled(!on),
            },
            h('span', { className: 'isl-switchThumb' }),
          ),
        ),
        // Only worth explaining while the skin is still wanted: a user who
        // turned it off themselves should not be told it stepped aside.
        on && yielded.status === 'yielded'
          ? h(
              'div',
              { className: 'isl-prefRow isl-yieldRow' },
              h(
                'div',
                { className: 'isl-prefText' },
                h('div', { className: 'isl-prefTitle' }, copy.yieldTitle),
                h('div', { className: 'isl-prefDesc' }, copy.yieldBody),
                h(
                  'div',
                  { className: 'isl-prefWarn' },
                  copy.yieldHint,
                  typeof yielded.since === 'number'
                    ? ` · ${copy.yieldSince} ${new Date(yielded.since).toLocaleTimeString()}`
                    : '',
                ),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'isl-yieldAction',
                  onClick: () => yieldRetry?.(),
                },
                copy.yieldRetry,
              ),
            )
          : null,
        h(
          'h3',
          { className: 'isl-settingsGroupHead' },
          h('div', { className: 'isl-settingsGroupTitle' }, copy.settingsGroupBasic),
        ),
        h(
          'div',
          { className: 'isl-prefRow' },
          h(
            'div',
            { className: 'isl-prefText' },
            h('div', { className: 'isl-prefTitle' }, copy.accent),
            h('div', { className: 'isl-prefDesc' }, copy.accentDesc),
          ),
          h(
            'div',
            { className: 'isl-accentPicker' },
            h('button', {
              type: 'button',
              className: 'isl-accentSwatch is-default' + (accent === null ? ' is-selected' : ''),
              title: copy.accentDefault,
              'aria-label': copy.accentDefault,
              'aria-pressed': accent === null,
              onClick: () => chooseAccent(null),
            }),
            ACCENT_PRESETS.map((color) =>
              h('button', {
                type: 'button',
                key: color,
                className:
                  'isl-accentSwatch' + (accent !== null && accent.toLowerCase() === color.toLowerCase() ? ' is-selected' : ''),
                style: { background: color },
                title: color,
                'aria-label': color,
                'aria-pressed': accent !== null && accent.toLowerCase() === color.toLowerCase(),
                onClick: () => chooseAccent(color),
              }),
            ),
            h(
              'label',
              { className: 'isl-accentCustom', title: copy.accentCustom },
              h('input', {
                type: 'color',
                value: accent ?? DEFAULT_ACCENT,
                'aria-label': copy.accentCustom,
                onChange: (event) => chooseAccent(event.target.value),
              }),
            ),
          ),
        ),
        h(
          'div',
          { className: 'isl-prefRow' },
          h(
            'div',
            { className: 'isl-prefText' },
            h('div', { className: 'isl-prefTitle' }, copy.modelOverride),
            h('div', { className: 'isl-prefDesc' }, copy.modelOverrideDesc),
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              className: 'isl-switch',
              'aria-checked': modelOverrideOn,
              'aria-label': copy.modelOverride,
              title: copy.modelOverride,
              onClick: () => setModelOverride(!modelOverrideOn),
            },
            h('span', { className: 'isl-switchThumb' }),
          ),
        ),
        h(
          'h3',
          { className: 'isl-settingsGroupHead' },
          h('div', { className: 'isl-settingsGroupTitle' }, copy.settingsGroupInput),
        ),
        h(
          'div',
          { className: 'isl-prefRow' },
          h(
            'div',
            { className: 'isl-prefText' },
            h('div', { className: 'isl-prefTitle' }, copy.smoothCaret),
            h('div', { className: 'isl-prefDesc' }, copy.smoothCaretDesc),
            caretBlocked
              ? h(
                  'div',
                  {
                    className: 'isl-prefWarn',
                    title: caretCompat.missing.length > 0 ? caretCompat.missing.join(' · ') : undefined,
                  },
                  caretYielded ? copy.smoothCaretYielded : copy.smoothCaretCompat,
                )
              : null,
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              className: 'isl-switch',
              'aria-checked': smoothActive,
              'aria-label': copy.smoothCaret,
              title: caretBlocked
                ? caretYielded
                  ? copy.smoothCaretYielded
                  : copy.smoothCaretCompat
                : copy.smoothCaret,
              disabled: caretBlocked,
              onClick: () => chooseSmoothCaret(!smooth),
            },
            h('span', { className: 'isl-switchThumb' }),
          ),
        ),
        h(
          'h3',
          { className: 'isl-settingsGroupHead' },
          h('div', { className: 'isl-settingsGroupTitle' }, copy.settingsGroupIcons),
        ),
        h(
          'div',
          { className: 'isl-prefRow' },
          h(
            'div',
            { className: 'isl-prefText' },
            h('div', { className: 'isl-prefTitle' }, copy.workspaceIconsBulkTitle),
            h('div', { className: 'isl-prefDesc' }, copy.workspaceIconsBulkDesc),
            bulkStatus === '' ? null : h('div', { className: 'isl-bulkStatus' }, bulkStatus),
          ),
          h(BulkWorkspaceIconsAction, { copy, onDone: bulkDone }),
        ),
      );
    }

    /**
     * Settings navigation glyph for the Islands section. The host's own rows
     * draw the medium weight at 16px (`navIcon()` in ui-settings-general); the
     * stacked `layers` glyph reads as the floating islands the section styles.
     */
    function IslandsSectionIcon({ size = 16 }) {
      return h(IconLayersOutlineMedium, { size });
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.inject(['uiWorkspace', 'workspaces'], (scope) => {
          uiWorkspaceService = scope.uiWorkspace;
          workspacesService = scope.workspaces;
        });

        pluginCtx = ctx;
        localeService = ctx.locale;
        layoutService = ctx.layout;
        slotsService = ctx.slots;
        applyAccent(readAccent());

        // The stylesheet is one sheet for every build. Structure differences
        // are expressed by the parts the walker writes, not by a release map.
        shellVersion = readDshVersion();

        ctx.effect(() => {
          const tag = document.createElement('style');
          tag.dataset.plugin = 'dsh-islands-ui';
          tag.dataset.pluginCss = 'dsh-islands-ui/islands.css';
          tag.textContent = CSS;
          styleTag = tag;
          document.head.appendChild(tag);
          return () => {
            styleTag = null;
            tag.remove();
            document.body?.removeAttribute(ATTRIBUTE);
          };
        }, 'dsh-islands-ui: stylesheet');

        // Mark host nodes before the gate reads them. The walker is the only
        // place that turns a host local class name into a skin part.
        ctx.effect(() => installParts(), 'dsh-islands-ui: host parts');

        // Everything below turns the chrome on, so it runs only after the gate
        // has confirmed this build still matches the stylesheet.
        const registerSkinChrome = (ctx) => {
          // The rail's fixed anchors read the measured foot stack. Install
          // before the chrome that uses it so the first paint already has the
          // value; the stylesheet's 36px fallback covers a missing seat.
          ctx.effect(() => installFootMeasure(), 'dsh-islands-ui: rail foot measure');

          // The workspace footer panel owns collapse, the remembered height
          // and the drag handle. It only runs while the chrome is on, because
          // it writes the skin's body attributes.
          ctx.effect(() => installFooterPanel(), 'dsh-islands-ui: workspace footer panel');

          // Automatic icon defaults: every Workspace (the first-use one
          // included) starts as `folder`; an explicit choice always wins and
          // "restore default" is never re-seeded.
          ctx.inject(['workspaces'], (scope) => {
            scope.effect(
              () => installWorkspaceIconDefaults(scope.workspaces.list),
              'dsh-islands-ui: workspace icon defaults',
            );
          });

          // Per-workspace Lucide icons: the row has no icon slot, so a
          // reconciler appends one glyph to the host folder cell and marks the
          // row for the stylesheet that hides the native folder.
          ctx.effect(() => installWorkspaceIconMarks(), 'dsh-islands-ui: workspace icons');

          // The caret controller only runs with the chrome on: it paints into
          // the composer and reads the skin's body attribute on every frame.
          ctx.effect(() => {
            installCaretController();
            return () => uninstallCaretController();
          }, 'dsh-islands-ui: smooth composer caret');

          ctx.effect(() => {
            const root = document.documentElement;
            let panel = null;
            let styleObserver = null;
            let mountObserver = null;
            let locateFrame = null;
            let retryTimer = null;

            // Publish the right pane's PREFERRED width, not the width the column
            // currently has. The column is 0 while the pane is closed (and while
            // the independent workspace collapse pins the right track), so a
            // measurement-based value can never recover after the pane opens:
            // the track would stay 0 and the panel clamp would keep it hidden.
            // The panel itself always carries its resolved width in
            // `--dsh-sidebar-width` (and its inline width), even while closed.
            const publish = () => {
              if (panel === null) return;
              const value = (panel.style.getPropertyValue('--dsh-sidebar-width') || panel.style.width || '').trim();
              if (value !== '') root.style.setProperty('--isl-rightbar-w', value);
            };

            const watch = (next) => {
              if (next === panel) return;
              styleObserver?.disconnect();
              styleObserver = null;
              panel = next;
              if (panel === null) return;
              styleObserver = new MutationObserver(publish);
              styleObserver.observe(panel, { attributes: true, attributeFilter: ['style'] });
              publish();
            };

            const locate = () => {
              locateFrame = null;
              const next = document.querySelector(HOST.RIGHT_PANEL);
              watch(next);
              if (next === null) return;
              mountObserver?.disconnect();
              mountObserver = null;
              if (retryTimer !== null) {
                clearTimeout(retryTimer);
                retryTimer = null;
              }
            };

            const scheduleLocate = () => {
              if (locateFrame !== null) return;
              locateFrame = requestAnimationFrame(locate);
            };

            locate();
            publishRightbarWidth = locate;
            // The client applies before the shell mounts, so the first query can
            // miss the right pane. Watch until it appears (bounded: a profile
            // without the right pane must not keep a document-wide observer).
            if (panel === null && document.body !== null) {
              mountObserver = new MutationObserver(scheduleLocate);
              mountObserver.observe(document.body, { childList: true, subtree: true });
              retryTimer = setTimeout(() => {
                mountObserver?.disconnect();
                mountObserver = null;
                retryTimer = null;
              }, 10_000);
            }

            return () => {
              if (locateFrame !== null) cancelAnimationFrame(locateFrame);
              if (retryTimer !== null) clearTimeout(retryTimer);
              mountObserver?.disconnect();
              styleObserver?.disconnect();
              if (publishRightbarWidth === locate) publishRightbarWidth = null;
              root.style.removeProperty('--isl-rightbar-w');
            };
          }, 'dsh-islands-ui: rightbar width');

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'islands-topbar', order: -100 }, IslandsTopBar),
          );

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'islands-rail', order: -90 }, IslandsRail),
          );

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'islands-rail-settings', order: -89 }, IslandsRailSettings),
          );

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'islands-update', order: -87 }, IslandsUpdateButton),
          );

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register({ name: 'shell.overlay', id: 'islands-pinned', order: -88 }, IslandsPinnedSection),
          );

          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register(
              { name: 'shell.overlay', id: 'islands-workspace-icon', order: -86 },
              IslandsWorkspaceIconDialog,
            ),
          );

          // The workspace row's context menu is a structured contribution, so
          // the action sits beside the host's rename / reveal / delete entries
          // instead of being injected into the menu DOM. The glyph is a
          // keyed occupant of the shared contextMenu.icon seat.
          ctx.slots.inject('contextMenu.icon', () =>
            ctx.slots.register(
              { name: 'contextMenu.icon', id: 'islands-workspace-icon', key: 'islands.workspaceIcon' },
              WorkspaceIconMenuGlyph,
            ),
          );

          ctx.inject(['contextMenus'], (scope) => {
            scope.effect(
              () =>
                scope.contextMenus.register({
                  id: 'islands.workspaceIcon',
                  target: 'workspace',
                  order: 150,
                  resolve: ({ workspaceId, displayTitle }) => {
                    if (!enabled || skinSuspended) return [];
                    if (document.body?.hasAttribute(ATTRIBUTE) !== true) return [];
                    const copy = currentCopy();
                    return [
                      {
                        id: 'changeIcon',
                        label: copy.changeWorkspaceIcon,
                        icon: { key: 'islands.workspaceIcon' },
                        run: () => openWorkspaceIconDialog(workspaceId, displayTitle),
                      },
                    ];
                  },
                }),
              'dsh-islands-ui: workspace icon menu action',
            );
          });

          // The model picker override is opt-in. The shipped selector renders
          // the native `.options` rows (agent team collaboration, session
          // options) that this menu does not replace, so shadowing it by default
          // would hide those controls. Registering the occupant only while the
          // switch is on keeps the native selector reachable; handing the slot
          // back when the skin steps aside means the composer never loses its
          // selector either.
          ctx.inject(['slots', 'modelDirectories', 'shortcuts'], (scope) => {
            modelDirectories = scope.modelDirectories;
            shortcutsService = scope.shortcuts;

            let slotOff = null;
            let shortcutOff = null;

            const sync = () => {
              const active = modelOverride && document.body?.hasAttribute(ATTRIBUTE) === true;
              if (active) {
                if (slotOff === null) {
                  // Single slots render the lowest priority; a negative priority
                  // shadows the shipped selector without colliding with it.
                  try {
                    slotOff = scope.slots.inject('conversation.input.model', () =>
                      scope.slots.register({ name: 'conversation.input.model', priority: -1 }, ModelPicker),
                    );
                  } catch (error) {
                    console.warn('[islands-ui] model picker override unavailable', error);
                    slotOff = null;
                  }
                }
                if (shortcutOff === null) {
                  try {
                    shortcutOff = scope.shortcuts.register({
                      id: 'islands.model.open',
                      label: () => 'Model picker',
                      aliases: [],
                      defaults: {
                        'desktop:macos': { code: 'KeyM', modifiers: ['primary', 'shift'] },
                        'desktop:windows': { code: 'KeyM', modifiers: ['primary', 'shift'] },
                        'desktop:linux': { code: 'KeyM', modifiers: ['primary', 'shift'] },
                      },
                      regions: ['page', 'editable'],
                      modals: [],
                      resolve: () => ({
                        status: 'handled',
                        run: () => window.dispatchEvent(new CustomEvent('islands:model-open')),
                      }),
                    });
                  } catch (error) {
                    console.warn('[islands-ui] model picker shortcut unavailable', error);
                    shortcutOff = null;
                  }
                }
              } else {
                if (slotOff !== null) {
                  const off = slotOff;
                  slotOff = null;
                  off();
                }
                if (shortcutOff !== null) {
                  const off = shortcutOff;
                  shortcutOff = null;
                  off();
                }
              }
            };

            ctx.effect(() => {
              sync();
              syncModelPickerOverride = sync;
              const offSetting = subscribeModelOverride(sync);
              const offEnabled = subscribe(sync);
              return () => {
                if (syncModelPickerOverride === sync) syncModelPickerOverride = null;
                offSetting();
                offEnabled();
                if (slotOff !== null) {
                  const off = slotOff;
                  slotOff = null;
                  off();
                }
                if (shortcutOff !== null) {
                  const off = shortcutOff;
                  shortcutOff = null;
                  off();
                }
              };
            }, 'dsh-islands-ui: model picker override');
          });

          // Take the workspace shortcut over at the shortcut service layer: fixed
          // input listeners run before the catalog dispatch, so the DSH
          // sidebar.left.toggle never swaps in its rail-only render tree.
          ctx.inject(['shortcuts'], (scope) => {
            shortcutsService = scope.shortcuts;

            if (typeof scope.shortcuts.observeFixedInput !== 'function') return;
            const off = scope.shortcuts.observeFixedInput((input) => {
              if (input.type !== 'keydown') return;
              if (!document.body.hasAttribute(ATTRIBUTE)) return;
              const gesture = input.gesture;
              if (gesture.code !== 'KeyB' || gesture.repeat || gesture.composing) return;
              if (!(gesture.meta || gesture.control) || gesture.alt || gesture.shift) return;
              const modal = input.context?.modal;
              if (modal !== null && modal !== undefined && modal !== 'sidebar') return;
              // Desktop delivers the platform's primary chord through the native
              // keyboard bridge, bypassing fixed input. Let that path collapse the
              // DSH and let the frame observer below convert it; intercepting both
              // would toggle twice. The secondary chord is handled here.
              const runtime = scope.shortcuts.runtime;
              const platform = scope.shortcuts.platform;
              const nativeOwned =
                runtime === 'desktop' &&
                ((platform === 'macos' && gesture.meta && !gesture.control) ||
                  (platform !== 'macos' && gesture.control && !gesture.meta));
              if (nativeOwned) return;
              input.consume();
              toggleWorkspace();
            });
            scope.effect(() => off, 'dsh-islands-ui: workspace collapse shortcut');
          });

          // The native primary chord reaches DSH's own sidebar collapse before
          // any fixed listener. Convert that collapse into the skin's workspace
          // state and restore the expanded sidebar render tree so the host rail
          // never stays on screen. Not every host collapse is a user gesture:
          // below 1024px, across a breakpoint resize, or when a narrow right
          // panel opens, the host collapses on its own. Those automatic
          // collapses always HIDE the workspace (never toggle it), so a user
          // who collapsed the workspace does not get it flipped back open by a
          // resize. `hostCollapseAction` owns that decision and is unit tested.
          //
          // Another participant can own the shell as well: a plugin that wants
          // the sidebar collapsed asks the host for it and answers every restore
          // with another collapse. Converting those turns two plugins into one
          // loop — measured at about one round a second against ds-bot's Bot
          // mode on 0.2.2-rc.5 — so the counter that decides when to stand down
          // sits on this same synchronous path. A timer would never run if the
          // loop closed inside a single task. `createYieldGuard` owns that call.
          ctx.effect(() => {
            let observer;
            let timer;
            let resizedAt = 0;

            const guard = createYieldGuard({
              schedule: (run, ms) => window.setTimeout(run, ms),
              cancel: (id) => window.clearTimeout(id),
              apply: (active) => {
                // Standing down hands the host back untouched; returning
                // re-applies the attribute the components and styles read.
                skinSuspended = !active;
                if (!active) closeWorkspaceIconDialog();
                syncAttribute();
              },
              read: () => document.querySelector(FRAME)?.hasAttribute('data-sidebar-collapsed') === true,
              isHidden: () => document.visibilityState === 'hidden',
              onChange: (state) => setYieldState(state),
              onPrompt: () => {
                if (!yieldPromptMuted) showYieldToast();
              },
            });
            yieldRetry = () => guard.retry(Date.now());

            const onResize = () => { resizedAt = Date.now(); };
            const onVisibility = () => {
              resizedAt = Date.now();
              guard.wake(Date.now());
            };
            window.addEventListener('resize', onResize);
            document.addEventListener('visibilitychange', onVisibility);

            const fix = () => {
              const frame = document.querySelector(FRAME);
              if (frame === null) return;
              const collapsed = frame.hasAttribute('data-sidebar-collapsed');
              // The guard sees every observation, including the ones it answers
              // with `skip`: while stood down it is the only thing watching for
              // the moment the sidebar stays expanded again.
              if (guard.observe(collapsed, Date.now()) !== 'convert') return;
              const action = hostCollapseAction({
                skinEnabled: document.body.hasAttribute(ATTRIBUTE),
                drawer: frame.hasAttribute('data-sidebar-drawer'),
                width: window.innerWidth,
                recentResize: resizedAt !== 0 && Date.now() - resizedAt < RESIZE_GRACE_MS,
                skinCollapsed: document.body.hasAttribute(WORKSPACE_ATTR),
              });
              if (action === 'ignore') return;
              if (action === 'clear') {
                // Drawer mode owns the workspace; the independent skin
                // collapse must never hide the drawer's workspace.
                setWorkspaceCollapsed(false);
                return;
              }
              setWorkspaceCollapsed(action === 'collapse');
              layoutService?.toggleSidebar();
            };
            const attach = () => {
              const frame = document.querySelector(FRAME);
              if (frame === null) {
                timer = window.setTimeout(attach, 200);
                return;
              }
              fix();
              observer = new MutationObserver(fix);
              observer.observe(frame, {
                attributes: true,
                attributeFilter: ['data-sidebar-collapsed', 'data-sidebar-drawer'],
              });
            };
            attach();
            return () => {
              window.clearTimeout(timer);
              guard.stop();
              yieldRetry = null;
              observer?.disconnect();
              window.removeEventListener('resize', onResize);
              document.removeEventListener('visibilitychange', onVisibility);
            };
          }, 'dsh-islands-ui: native collapse conversion');

          // Windows keeps DSH's native toggle in the caption row. The native
          // layout action closes the sidebar by setting its width to 0 and
          // reopens it at the contract default, forgetting the user's drag
          // width. Run the skin's width-preserving workspace collapse from
          // that same control instead; the native button stays where it is.
          ctx.effect(() => {
            const onClick = (event) => {
              if (!(event.target instanceof Element)) return;
              if (!document.body.hasAttribute(ATTRIBUTE)) return;
              if (!document.documentElement.hasAttribute('data-windows-titlebar')) return;
              if (!(event.target.closest(HOST.SIDEBAR_TOGGLE) instanceof HTMLElement)) return;
              // React delegates its onClick at the root; stop the click before
              // it reaches that listener so DSH's toggleSidebar never runs.
              event.preventDefault();
              event.stopImmediatePropagation();
              toggleWorkspace();
            };
            document.addEventListener('click', onClick, true);
            return () => document.removeEventListener('click', onClick, true);
          }, 'dsh-islands-ui: windows workspace toggle');
        };
        skinRegistrar = () => registerSkinChrome(ctx);

        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            { name: 'settings.section', id: 'islands-ui', order: 30, label: 'Islands UI' },
            IslandsSettingsPage,
          ),
        );

        ctx.slots.inject('settings.section.icon', () =>
          ctx.slots.register({ name: 'settings.section.icon', id: 'islands-ui' }, IslandsSectionIcon),
        );

        if (isForced()) {
          shellStructure = detectStructure();
          setCompat({ status: 'ok', missing: [], forced: true, version: shellVersion, structure: shellStructure });
          activate();
          return;
        }
        ctx.effect(() => {
          const gate = createCompatGate({
            doc: document,
            win: window,
            missingAnchors,
            rootSlot: HOST.ROOT_SLOT,
            publish: ({ status, missing }) => {
              shellStructure = detectStructure();
              setCompat({ status, missing, forced: isForced(), version: shellVersion, structure: shellStructure });
            },
            readStored,
            showToast: showCompatibilityToast,
            dismissToast: () => {
              if (compatToastDismiss !== null) compatToastDismiss();
            },
            activate,
            warn: (message, detail) =>
              console.warn(message, { version: shellVersion, structure: shellStructure, ...detail }),
            info: (message) => console.info(message),
          });
          gate.start();
          return () => gate.stop();
        }, 'dsh-islands-ui: compatibility gate');      },
    };
  },
});
