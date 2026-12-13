<script lang="ts">
  import { onMount } from "svelte";
  import { setBlockType, toggleMark } from "prosemirror-commands";
  import { undo, redo } from "prosemirror-history";
  import type { EditorView } from "prosemirror-view";
  import type { Command } from "prosemirror-state";
  import { createEditor } from "./setup";
  import { schema } from "./schema";

  let {
    initial,
    change,
    busy,
    zoom,
  }: {
    initial: string;
    change: (s: string) => void;
    busy: boolean;
    zoom: (svg: SVGSVGElement) => void;
  } = $props();
  let host: HTMLDivElement;
  let view = $state.raw<EditorView>();
  let failure = $state("");
  const tools: [string, string, Command][] = [
    ["↶", "실행 취소", undo],
    ["↷", "다시 실행", redo],
    ["본문", "본문", setBlockType(schema.nodes.paragraph)],
    ["H1", "제목 1", setBlockType(schema.nodes.heading, { level: 1 })],
    ["H2", "제목 2", setBlockType(schema.nodes.heading, { level: 2 })],
    ["H3", "제목 3", setBlockType(schema.nodes.heading, { level: 3 })],
    ["B", "굵게", toggleMark(schema.marks.strong)],
    ["I", "기울임", toggleMark(schema.marks.em)],
    ["</>", "인라인 코드", toggleMark(schema.marks.code)],
  ];
  function run(command: Command) {
    if (!view || busy) return;
    command(view.state, view.dispatch, view);
    view.focus();
  }
  onMount(() => {
    const controller = new AbortController();
    createEditor(host, initial, change, controller.signal)
      .then((editor) => {
        if (controller.signal.aborted) editor?.destroy();
        else view = editor;
      })
      .catch((e) => (failure = String(e)));
    const onClick = (e: MouseEvent) => {
      const svg =
        e.target instanceof Element
          ? e.target.closest(".mermaid-preview svg, .mermaid-container svg")
          : null;
      if (svg) zoom(svg.cloneNode(true) as SVGSVGElement);
    };
    host.addEventListener("click", onClick);
    return () => {
      controller.abort();
      view?.destroy();
      host.removeEventListener("click", onClick);
    };
  });
</script>

<div class="visual" inert={busy}>
  <div class="tools" role="toolbar" aria-label="본문 서식">
    {#each tools as [label, title, action]}
      <button
        {title}
        aria-label={title}
        disabled={!view}
        onmousedown={(e) => e.preventDefault()}
        onclick={() => run(action)}>{label}</button
      >
    {/each}
  </div>
  {#if failure}<aside role="alert">
      {failure} · 편집 모드에서 원문을 확인하세요.
    </aside>{/if}
  <div class="canvas" bind:this={host}></div>
</div>

<style>
  .visual {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .tools {
    display: flex;
    justify-content: center;
    gap: 3px;
    padding: 5px;
    background: #191e26;
    border-bottom: 1px solid #30363f;
  }
  .tools button {
    padding: 5px 10px;
    font-size: 13px;
  }
  .tools button[title="굵게"] {
    font-weight: 800;
  }
  .tools button[title="기울임"] {
    font-style: italic;
  }
  .canvas {
    flex: 1;
    overflow: auto;
  }
  .canvas :global(.ProseMirror) {
    outline: none;
    cursor: text;
  }
  .canvas :global(.ProseMirror table) {
    display: table;
  }
</style>
