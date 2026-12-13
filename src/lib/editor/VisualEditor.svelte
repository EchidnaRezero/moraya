<script lang="ts">
  import Undo from "@lucide/svelte/icons/undo-2";
  import Redo from "@lucide/svelte/icons/redo-2";
  import Paragraph from "@lucide/svelte/icons/pilcrow";
  import H1 from "@lucide/svelte/icons/heading-1";
  import H2 from "@lucide/svelte/icons/heading-2";
  import H3 from "@lucide/svelte/icons/heading-3";
  import Bold from "@lucide/svelte/icons/letter-b";
  import Italic from "@lucide/svelte/icons/italic";
  import Code from "@lucide/svelte/icons/code";
  import { onMount } from "svelte";
  import { setBlockType, toggleMark } from "prosemirror-commands";
  import { undo, redo } from "prosemirror-history";
  import type { EditorView } from "prosemirror-view";
  import type { Command } from "prosemirror-state";
  import { createEditor } from "./setup";
  import { schema } from "./schema";

  let {
    initial,
    ready,
    change,
    busy,
    zoom,
  }: {
    initial: string;
    ready: (host: HTMLElement) => void;
    change: (s: string) => void;
    busy: boolean;
    zoom: (svg: SVGSVGElement) => void;
  } = $props();
  let host: HTMLDivElement;
  let view = $state.raw<EditorView>();
  let failure = $state("");
  const tools: [typeof Undo, string, Command][] = [
    [Undo, "실행 취소", undo],
    [Redo, "다시 실행", redo],
    [Paragraph, "본문", setBlockType(schema.nodes.paragraph)],
    [H1, "제목 1", setBlockType(schema.nodes.heading, { level: 1 })],
    [H2, "제목 2", setBlockType(schema.nodes.heading, { level: 2 })],
    [H3, "제목 3", setBlockType(schema.nodes.heading, { level: 3 })],
    [Bold, "굵게", toggleMark(schema.marks.strong)],
    [Italic, "기울임", toggleMark(schema.marks.em)],
    [Code, "인라인 코드", toggleMark(schema.marks.code)],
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
        else if (editor) {
          view = editor;
          ready(host);
        }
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
    {#each tools as [Icon, title, action], i}
      {#if i === 2 || i === 6}<span class="rule"></span>{/if}
      <button
        {title}
        aria-label={title}
        disabled={!view}
        onmousedown={(e) => e.preventDefault()}
        onclick={() => run(action)}><Icon size={17} /></button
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
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .tools {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 44px;
    flex: none;
    border-bottom: 1px solid var(--border-light);
  }
  .tools button {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    color: #bcbcc5;
  }
  .rule {
    height: 15px;
    margin: 0 6px;
    width: 1px;
    background: #38383f;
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
