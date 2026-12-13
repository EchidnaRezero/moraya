// Adapted from Moraya 0.45.23 for local Markdown documents.
import { createEditorPlugins, preloadEnhancementPlugins } from "@moraya/core";
import { EditorView, type NodeViewConstructor } from "prosemirror-view";
import { EditorState, TextSelection } from "prosemirror-state";
import { schema, mediaResolver, linkOpener } from "./schema";
import { parseMarkdown, serializeMarkdown } from "./markdown";
import { createMarkdownSourcePastePlugin } from "./plugins/markdown-source-paste";
import { extractFrontmatter } from "../utils/frontmatter";
import "prosemirror-view/style/prosemirror.css";
import "prosemirror-tables/style/tables.css";
import "katex/dist/katex.min.css";
import "@moraya/core/plugins/code-block.css";
import "@moraya/core/plugins/syntax.css";
import "@moraya/core/plugins/math-source.css";

export async function createEditor(
  root: HTMLElement,
  source: string,
  change: (value: string) => void,
  signal: AbortSignal,
) {
  const { frontmatter, body } = extractFrontmatter(source);
  const corePlugins = await createEditorPlugins(
    { mediaResolver, linkOpener },
    schema,
  );
  const plugins = [createMarkdownSourcePastePlugin(), ...corePlugins];
  const tier1 = await preloadEnhancementPlugins(schema);
  if (signal.aborted) return;
  const nodeViews: Record<string, NodeViewConstructor> = {};
  if (tier1.codeBlockView) {
    const coreFactory = tier1.codeBlockView as NodeViewConstructor;
    nodeViews.code_block = (...args: Parameters<NodeViewConstructor>) => {
      const nodeView = coreFactory(...args);
      const pre = (nodeView.dom as HTMLElement).querySelector<HTMLElement>(
        ".code-block-pre",
      );
      const originalStopEvent = nodeView.stopEvent?.bind(nodeView);
      // Core 0.19.5 stops clicks on <pre> padding and blank lines; those
      // clicks must reach ProseMirror to place the code block caret.
      nodeView.stopEvent = (event) => {
        if (event.target instanceof Node && pre?.contains(event.target))
          return false;
        return originalStopEvent?.(event) ?? false;
      };
      pre?.addEventListener("click", (event) => {
        const [, view, getPos] = args;
        if (!view.state.selection.empty) return;
        const pos = getPos();
        if (pos === undefined) return;
        const block = view.state.doc.nodeAt(pos);
        if (block?.type.name !== "code_block") return;

        const lines = block.textContent.split("\n");
        const style = getComputedStyle(pre);
        const lineHeight = Number.parseFloat(style.lineHeight);
        if (!Number.isFinite(lineHeight) || lineHeight <= 0) return;
        const y =
          event.clientY -
          pre.getBoundingClientRect().top -
          (Number.parseFloat(style.paddingTop) || 0) +
          pre.scrollTop;
        const line = Math.max(
          0,
          Math.min(lines.length - 1, Math.floor(y / lineHeight)),
        );
        if (lines[line] !== "") return;

        let offset = 0;
        for (let i = 0; i < line; i++) offset += lines[i].length + 1;
        event.stopPropagation();
        view.dispatch(
          view.state.tr
            .setSelection(
              TextSelection.create(view.state.doc, pos + 1 + offset),
            )
            .scrollIntoView(),
        );
        view.focus();
      });
      return nodeView;
    };
  }
  // Typora-style in-place math editing (core v0.6.0): click a formula → LaTeX
  // source opens in the document flow (block: source line above live preview;
  // inline: source replaces the rendered formula); blur commits, Escape
  // reverts. Factories come from core's preloadEnhancementPlugins (tier1).
  if (tier1.mathBlockView) {
    nodeViews.math_block = tier1.mathBlockView;
  }
  if (tier1.mathInlineView) {
    nodeViews.math_inline = tier1.mathInlineView;
  }

  const doc = parseMarkdown(body);
  const state = EditorState.create({ schema, doc, plugins });
  return new EditorView(root, {
    state,
    nodeViews,
    attributes: {
      class: "moraya-editor",
      spellcheck: "false",
      "aria-label": "본문 직접 편집",
      role: "textbox",
    },
    dispatchTransaction(this: EditorView, tr) {
      const previous = this.state.doc;
      const next = this.state.apply(tr);
      this.updateState(next);
      if (previous !== next.doc && !previous.eq(next.doc)) {
        // Preserve the exact original when undo returns to the initial document.
        change(
          next.doc.eq(doc) ? source : frontmatter + serializeMarkdown(next.doc),
        );
      }
    },
  });
}
