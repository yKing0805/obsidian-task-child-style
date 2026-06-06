const { Plugin } = require("obsidian");
const { ViewPlugin, Decoration } = require("@codemirror/view");
const { RangeSetBuilder } = require("@codemirror/state");

const CHILD_CLASS = "cm-task-completed-child";

/* ────────────────────────────────────────────
   内联样式 — 替代外部 CSS snippet
   ──────────────────────────────────────────── */
const STYLES = `
/* ── 阅读模式 ── */
.markdown-reading-view ul > li.task-list-item[data-task="x"],
.markdown-reading-view ul > li.task-list-item[data-task="X"] {
  text-decoration: none !important;
  color: var(--text-faint) !important;
}
.markdown-reading-view ul > li.task-list-item[data-task="x"] li,
.markdown-reading-view ul > li.task-list-item[data-task="X"] li {
  color: var(--text-faint) !important;
}
/* 标签、链接：保留原色但降低不透明度，呈现“灰化”效果 */
.markdown-reading-view :is(
  ul > li.task-list-item[data-task="x"],
  ul > li.task-list-item[data-task="X"]
) :is(a, .tag) {
  opacity: 0.7;
}

/* ── 实时预览 ── */
.markdown-source-view.mod-cm6 .HyperMD-task-line[data-task="x"],
.markdown-source-view.mod-cm6 .HyperMD-task-line[data-task="X"] {
  text-decoration: none !important;
  color: var(--text-faint) !important;
}
.markdown-source-view.mod-cm6 .cm-task-completed-child {
  color: var(--text-faint) !important;
  text-decoration: none !important;
}
/* 标签、链接：保留原色但降低不透明度 */
.markdown-source-view.mod-cm6 :is(
  .HyperMD-task-line[data-task="x"],
  .HyperMD-task-line[data-task="X"],
  .cm-task-completed-child
) :is(
  .cm-hashtag, .cm-hashtag-end,
  .cm-link, .cm-url, .cm-string.cm-url,
  .cm-hmd-internal-link, .cm-underline,
  .cm-formatting-link, .cm-formatting-link-string
) {
  opacity: 0.7;
}
`;

/* ────────────────────────────────────────────
   缩进栈扫描 — 标记已完成任务的嵌套子项
   ──────────────────────────────────────────── */
function getIndent(text) {
  const m = text.match(/^([ \t]*)/);
  return m ? m[1].length : 0;
}

function buildDecorations(view) {
  const builder = new RangeSetBuilder();
  const doc = view.state.doc;
  const stack = []; // { indent, completed }

  for (let i = 1; i <= doc.lines; i++) {
    const line = doc.line(i);
    const text = line.text;
    const indent = getIndent(text);
    const task = text.match(/^\s*- \[(.)\]/);

    while (stack.length && stack.at(-1).indent >= indent) stack.pop();

    const parentDone =
      stack.length &&
      stack.at(-1).completed &&
      indent > stack.at(-1).indent;

    if (task) {
      stack.push({
        indent,
        completed: task[1].toLowerCase() === "x" || parentDone,
      });
    }

    if (parentDone) {
      builder.add(
        line.from,
        line.from,
        Decoration.line({ class: CHILD_CLASS })
      );
    }
  }
  return builder.finish();
}

const TaskChildViewPlugin = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.decorations = buildDecorations(view);
    }
    update(update) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildDecorations(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations }
);

/* ────────────────────────────────────────────
   主插件
   ──────────────────────────────────────────── */
class TaskChildStylePlugin extends Plugin {
  async onload() {
    // 注入样式
    this.styleEl = document.createElement("style");
    this.styleEl.id = "task-child-style-css";
    this.styleEl.textContent = STYLES;
    document.head.appendChild(this.styleEl);

    // 注册 CodeMirror 扩展
    this.registerEditorExtension(TaskChildViewPlugin);

    console.log("[TaskChildStyle] 已加载（含内联样式）");
  }

  onunload() {
    // 移除注入的样式
    if (this.styleEl) {
      this.styleEl.remove();
    }
    console.log("[TaskChildStyle] 已卸载");
  }
}

module.exports = TaskChildStylePlugin;
