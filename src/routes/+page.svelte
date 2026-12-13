<script lang="ts">
  import Folder from "@lucide/svelte/icons/folder-open";
  import FileText from "@lucide/svelte/icons/file-text";
  import FileCode from "@lucide/svelte/icons/file-code";
  import FilePlus from "@lucide/svelte/icons/file-plus";
  import Save from "@lucide/svelte/icons/save";
  import SaveAll from "@lucide/svelte/icons/save-all";
  import Moon from "@lucide/svelte/icons/moon";
  import Sun from "@lucide/svelte/icons/sun";
  import X from "@lucide/svelte/icons/x";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Welcome from "$lib/ui/Welcome.svelte";
  import ViewModes from "$lib/ui/ViewModes.svelte";
  import { parseLink, jumpToHeading } from "$lib/services/links";
  import "pretendard/dist/web/variable/pretendardvariable.css";
  import { onMount, tick } from "svelte";
  import { invoke, isTauri } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import MermaidZoomModal from "$lib/editor/MermaidZoomModal.svelte";
  import "$lib/styles/variables.css";
  import "$lib/styles/editor.css";
  import "$lib/styles/viewer.css";

  type Note = { path: string; text: string };
  const modes = ["보기", "분할", "편집"] as const;
  let mode = $state<(typeof modes)[number] | "직접 편집">("보기");
  let revision = $state(0);
  const visualEditor = () => import("$lib/editor/VisualEditor.svelte");
  let path = $state(""),
    source = $state(""),
    saved = $state("");
  let typst = $state(false),
    busy = $state(false),
    error = $state(""),
    previewError = $state("");
  let preview: HTMLDivElement;
  let diagram = $state.raw<SVGSVGElement | null>(null);
  let dirty = $derived(saved !== source);
  let name = $derived(
    path.split(/[\\/]/).pop() || (typst ? "Untitled.typ" : "Untitled.md"),
  );
  let title = $derived((dirty ? "● " : "") + name + " — Typst Viewer");
  let start = $state(true);
  let markdown = $derived(!start && !typst && !/\.txt$/i.test(path));
  let original = $state(false);
  const widthKey = "viewer.documentWidth";
  const zoomKey = "viewer.documentZoom";
  function readSetting(key: string, min: number, max: number) {
    try {
      const value = Number(localStorage.getItem(key));
      if (Number.isInteger(value) && value >= min && value <= max) return value;
    } catch { /* Storage can be unavailable in a restricted WebView. */ }
    return 100;
  }
  let width = $state(readSetting(widthKey, 45, 100));
  let zoom = $state(readSetting(zoomKey, 50, 300));
  async function magnify(next: number, pointer?: WheelEvent) {
    const previous = zoom;
    zoom = Math.min(300, Math.max(50, next));
    if (zoom === previous) return;
    const pane = mode === "직접 편집" ? document.querySelector<HTMLElement>(".canvas") : preview;
    const content = pane?.firstElementChild;
    if (!pane || !content || !pane.clientWidth) return;
    const box = pane.getBoundingClientRect();
    const x = pointer && pane.contains(pointer.target as Node) ? pointer.clientX : box.left + pane.clientWidth / 2;
    const y = pointer && pane.contains(pointer.target as Node) ? pointer.clientY : box.top + pane.clientHeight / 2;
    const before = content.getBoundingClientRect();
    await tick();
    const after = content.getBoundingClientRect();
    pane.scrollLeft += after.left - x + (x - before.left) * zoom / previous;
    pane.scrollTop += after.top - y + (y - before.top) * zoom / previous;
  }
  function wheel(e: WheelEvent) {
    if (!e.ctrlKey || start || diagram || !e.deltaY) return;
    e.preventDefault();
    void magnify(zoom - Math.sign(e.deltaY) * 10, e);
  }
  $effect(() => {
    const value = width;
    try {
      localStorage.setItem(zoomKey, String(zoom));
      localStorage.setItem(widthKey, String(value));
    } catch { /* The current window can still resize. */ }
  });
  let generation = 0;
  let pending = Promise.resolve();

  $effect(() => {
    if (isTauri()) void getCurrentWindow().setTitle(title);
  });
  $effect(() => {
    const id = ++generation,
      text = source,
      isTyp = typst,
      current = path;
    if (mode === "편집" || mode === "직접 편집" || start) return;
    const timer = setTimeout(
      () => {
        pending = pending.then(async () => {
          if (id !== generation) return;
          try {
            let page: HTMLElement;
            if (!text || /\.txt$/i.test(current)) {
              page = document.createElement("pre");
              page.className = "plain";
              page.textContent = text;
            } else if (isTyp) {
              const pages = await invoke<string[]>("typst_compile_source", {
                source: text,
              });
              page = document.createElement("div");
              page.className = "pages";
              for (const [i, svg] of pages.entries()) {
                const image = new Image();
                image.alt = String(i + 1) + "쪽";
                image.src =
                  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
                page.append(image);
              }
            } else {
              const { renderMarkdown } = await import("$lib/services/markdown");
              page = await renderMarkdown(text, (svg) => (diagram = svg));
            }
            if (id === generation && current === path) {
              previewError = "";
              preview.replaceChildren(page);
              ready(preview);
            }
          } catch (e) {
            if (id === generation) {
              previewError = String(e);
              preview.replaceChildren();
            }
          }
        });
      },
      dirty ? 320 : 0,
    );
    return () => {
      clearTimeout(timer);
    };
  });

  const history: string[] = $state([]);
  let pendingFragment = "";
  function ready(root: HTMLElement) {
    const heading = pendingFragment;
    pendingFragment = "";
    if (heading && !jumpToHeading(root, heading))
      error = "제목을 찾지 못했습니다. " + heading;
  }
  function back() {
    const previous = history.at(-1);
    if (previous) void open(false, previous, "", true);
  }
  function follow(event: MouseEvent) {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLAnchorElement>(".moraya-editor a");
    if (!anchor) return;
    event.preventDefault();
    if (event.type === "auxclick" || busy || diagram) return;
    const visual = anchor.closest(".ProseMirror");
    if (visual && !event.ctrlKey && !event.metaKey) return;
    const href = anchor.dataset.document ?? anchor.getAttribute("href");
    if (!href) return;
    try {
      const link = parseLink(href);
      if (link.path) void open(false, link.path, link.fragment);
      else if (link.fragment) {
        pendingFragment = link.fragment;
        error = "";
        ready(anchor.closest<HTMLElement>(".moraya-editor")!);
      }
    } catch (e) {
      error = String(e);
    }
  }
  function discard() {
    return !dirty || confirm("저장하지 않은 변경 내용을 버릴까요?");
  }
  function load(note: Note) {
    if (path !== note.path) original = false;
    path = note.path;
    typst = /\.typ$/i.test(path);
    source = saved = note.text;
    start = false;
    previewError = "";
  }
  function create(asTypst: boolean) {
    if (busy || !discard()) return;
    history.length = 0;
    pendingFragment = "";
    path = source = saved = error = previewError = "";
    original = false;
    typst = asTypst;
    revision++;
    mode = asTypst ? "분할" : "직접 편집";
    start = false;
  }
  async function open(
    startup = false,
    linkedPath?: string,
    fragment = "",
    returning = false,
  ) {
    if (busy || !discard()) return;
    busy = true;
    error = "";
    try {
      const note = await invoke<Note | null>("open_file", {
        startup,
        linkedPath: linkedPath ?? null,
      });
      if (note) {
        if (returning) history.pop();
        else if (linkedPath && path) history.push(path);
        else history.length = 0;
        pendingFragment = fragment;
        load(note);
        revision++;
        mode =
          markdown && !(linkedPath && mode === "보기") ? "직접 편집" : "보기";
        preview.scrollTop = 0;
      }
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
  async function save(saveAs = false) {
    if (busy || start) return;
    busy = true;
    error = "";
    try {
      const note = await invoke<Note | null>("save_file", {
        saveAs,
        text: source,
        typst,
      });
      if (note) {
        load(note);
        if (!markdown && mode === "직접 편집") mode = "편집";
      }
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
  function key(e: KeyboardEvent) {
    if (e.altKey && e.key === "ArrowLeft" && !diagram) {
      e.preventDefault();
      back();
      return;
    }
    if (!e.ctrlKey || e.altKey || diagram) return;
    const k = e.key.toLowerCase();
    if (!start && ["+", "=", "-", "0"].includes(k)) {
      e.preventDefault();
      void magnify(k === "0" ? 100 : zoom + (k === "-" ? -10 : 10));
      return;
    }
    if (k === "4" && markdown) {
      e.preventDefault();
      mode = "직접 편집";
      return;
    }
    if (!["o", "n", "s", "1", "2", "3"].includes(k)) return;
    e.preventDefault();
    if (k === "o") void open();
    else if (k === "n") create(e.shiftKey);
    else if (k === "s") void save(e.shiftKey);
    else if (!start) mode = modes[Number(k) - 1];
  }
  onMount(() => {
    window.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("click", follow, true);
    document.addEventListener("auxclick", follow, true);
    return () => {
      window.removeEventListener("wheel", wheel);
      document.removeEventListener("click", follow, true);
      document.removeEventListener("auxclick", follow, true);
    };
  });
  onMount(() => {
    if (!isTauri()) return;
    const close = getCurrentWindow().onCloseRequested((e) => {
      if (busy || !discard()) e.preventDefault();
    });
    void open(true);
    return () => {
      void close.then((fn) => fn());
    };
  });
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>{title}</title></svelte:head>

{#if !start}
  <header class="bar">
    <div class="file-actions">
      {#if history.length}<button
          aria-label="이전 문서"
          title="이전 문서 · Alt+←"
          disabled={busy}
          onclick={() => back()}><ArrowLeft size={18} /></button
        >{/if}
      <button
        aria-label="파일 열기"
        title="파일 열기 · Ctrl+O"
        onclick={() => open()}
        disabled={busy}><Folder size={18} /></button
      >
      <button
        aria-label="새 Markdown 문서"
        title="새 Markdown 문서 · Ctrl+N"
        onclick={() => create(false)}><FilePlus size={18} /></button
      >
      <button
        aria-label="새 Typst 문서"
        title="새 Typst 문서 · Ctrl+Shift+N"
        onclick={() => create(true)}><FileCode size={18} /></button
      >
      <i></i>
      <button
        aria-label="저장"
        title="저장 · Ctrl+S"
        onclick={() => save()}
        disabled={busy}
        class:unsaved={dirty}><Save size={18} /></button
      >
      <button
        aria-label="다른 이름으로 저장"
        title="다른 이름으로 저장 · Ctrl+Shift+S"
        onclick={() => save(true)}
        disabled={busy}><SaveAll size={18} /></button
      >
      {#if typst && mode !== "편집"}
        <button
          aria-pressed={original}
          onclick={() => (original = !original)}
          title={original ? "어두운 종이" : "원본 색상"}
          aria-label={original ? "어두운 종이" : "원본 색상"}
        >
          {#if original}<Moon size={18} />{:else}<Sun size={18} />{/if}
        </button>
      {/if}
    </div>
    <div class="filename" title={path}>
      <FileText size={15} /><span>{name}</span>{#if dirty}<i></i>{/if}
    </div>
    <ViewModes bind:mode {markdown} />
  </header>
{/if}
{#if error}<aside role="alert">
    {error}<button aria-label="닫기" onclick={() => (error = "")}
      ><X size={16} /></button
    >
  </aside>{/if}
<main class:home={start} style:--scale={zoom / 100} style:--document-width={width + "%"}>
  {#if start}<Welcome open={() => open()} {create} {busy} />{/if}
  {#if mode === "직접 편집"}
    {#key revision}
      {#await visualEditor()}
        <p>편집기 여는 중…</p>
      {:then component}
        <component.default
          initial={source}
          {ready}
          change={(s) => (source = s)}
          {busy}
          zoom={(svg) => (diagram = svg)}
        />
      {:catch issue}
        <aside role="alert">{String(issue)}</aside>
      {/await}
    {/key}
  {:else if !start && mode !== "보기"}
    <div class="source-pane">
      <textarea
        aria-label="원문"
        readonly={busy}
        spellcheck="false"
        bind:value={source}
      ></textarea>
    </div>
  {/if}
  <div class="paper" hidden={mode === "편집" || mode === "직접 편집" || start}>
    {#if previewError}<aside role="alert">{previewError}</aside>{/if}
    <div class="preview" class:original bind:this={preview}></div>
  </div>
</main>
{#if !start}
  <footer class="status">
    <span class="kind"
      >{typst ? "Typst" : /\.txt$/i.test(path) ? "TXT" : "Markdown"}</span
    >
    {#if dirty}<b>저장 안 됨</b>{/if}
    {#if markdown}<span class="tip"
        >{mode === "직접 편집"
          ? "Ctrl + 클릭으로 링크 열기"
          : mode === "보기"
            ? "읽기 전용"
            : ""}</span
      >{/if}
    <div class="width-control">
      <label for="document-width">본문 폭</label>
      <input id="document-width" type="range" min="45" max="100"
        aria-valuetext={width + "%"} bind:value={width} />
      <button title="창 너비에 맞추기" aria-label="창 너비에 맞추기"
        onclick={() => (width = 100)}>{width}%</button>
    </div>
    <div class="zoom-control" role="group" aria-label="문서 배율">
      <button title="축소 (Ctrl −)" aria-label="축소" disabled={zoom <= 50} onclick={() => magnify(zoom - 10)}>−</button>
      <button title="기본 배율 (Ctrl 0)" aria-label="기본 배율" onclick={() => magnify(100)}>{zoom}%</button>
      <button title="확대 (Ctrl +)" aria-label="확대" disabled={zoom >= 300} onclick={() => magnify(zoom + 10)}>+</button>
    </div>
    <span class="count">{source.length.toLocaleString()}자</span><span
      >UTF-8</span
    >
  </footer>
{/if}
{#if diagram}<MermaidZoomModal
    svg={diagram}
    onClose={() => (diagram = null)}
  />{/if}
