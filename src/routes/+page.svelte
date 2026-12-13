<script lang="ts">
  import { onMount } from "svelte";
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
    path = source = saved = error = previewError = "";
    original = false;
    typst = asTypst;
    revision++;
    mode = asTypst ? "분할" : "직접 편집";
    start = false;
  }
  async function open(startup = false) {
    if (busy || !discard()) return;
    busy = true;
    error = "";
    try {
      const note = await invoke<Note | null>("open_file", { startup });
      if (note) {
        load(note);
        revision++;
        mode = markdown ? "직접 편집" : "보기";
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
    if (!e.ctrlKey || e.altKey || diagram) return;
    const k = e.key.toLowerCase();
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

<header>
  <button class="primary" onclick={() => open()} disabled={busy} title="Ctrl+O"
    >열기</button
  >
  <button onclick={() => create(false)} title="Ctrl+N">+ MD</button>
  <button onclick={() => create(true)} title="Ctrl+Shift+N">+ Typst</button>
  <button onclick={() => save()} disabled={busy || start} title="Ctrl+S"
    >저장</button
  >
  <button
    onclick={() => save(true)}
    disabled={busy || start}
    title="Ctrl+Shift+S">다른 이름으로 저장</button
  >
  {#if typst && mode !== "편집"}
    <button
      aria-pressed={original}
      onclick={() => (original = !original)}
      title="미리보기 색상 전환"
      >{original ? "어두운 종이" : "원본 색상"}</button
    >
  {/if}
  <nav>
    {#if markdown}<button
        title="Ctrl+4"
        class:active={mode === "직접 편집"}
        onclick={() => (mode = "직접 편집")}>직접 편집</button
      >{/if}
    {#each modes as label, i}
      <button
        class:active={mode === label}
        disabled={start}
        title={"Ctrl+" + (i + 1)}
        onclick={() => (mode = label)}>{label}</button
      >
    {/each}
  </nav>
</header>
{#if error}<aside role="alert">{error}</aside>{/if}
<main>
  {#if start}
    <section>
      <small>TYPESET &nbsp; / &nbsp; MARKDOWN</small>
      <h1>Typst Viewer</h1>
      <p>문서를 열거나 새로 작성하세요.</p>
      <button class="primary" disabled={busy} onclick={() => open()}
        >파일 열기　Ctrl+O</button
      >
    </section>
  {/if}
  {#if mode === "직접 편집"}
    {#key revision}
      {#await visualEditor()}
        <p>편집기 여는 중…</p>
      {:then component}
        <component.default
          initial={source}
          change={(s) => (source = s)}
          {busy}
          zoom={(svg) => (diagram = svg)}
        />
      {:catch issue}
        <aside role="alert">{String(issue)}</aside>
      {/await}
    {/key}
  {:else if !start && mode !== "보기"}
    <textarea
      aria-label="원문"
      readonly={busy}
      spellcheck="false"
      bind:value={source}
    ></textarea>
  {/if}
  <div class="paper" hidden={mode === "편집" || mode === "직접 편집" || start}>
    {#if previewError}<aside role="alert">{previewError}</aside>{/if}
    <div class="preview" class:original bind:this={preview}></div>
  </div>
</main>
<footer>
  <span title={path}>{start ? "Typst Viewer" : name}</span>
  {#if dirty}<b>저장 안 됨</b>{/if}
  {#if !start}<span
      >{source.length.toLocaleString()}자　{typst
        ? "Typst"
        : /\.txt$/i.test(path)
          ? "TXT"
          : "Markdown"}　 UTF-8</span
    >{/if}
</footer>
{#if diagram}<MermaidZoomModal
    svg={diagram}
    onClose={() => (diagram = null)}
  />{/if}
