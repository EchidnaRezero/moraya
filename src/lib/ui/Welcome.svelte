<script lang="ts">
  import Folder from "@lucide/svelte/icons/folder-open";
  import FileText from "@lucide/svelte/icons/file-text";
  import FileCode from "@lucide/svelte/icons/file-code";
  import Arrow from "@lucide/svelte/icons/arrow-up-right";
  let {
    open,
    create,
    busy,
  }: { open: () => void; create: (typst: boolean) => void; busy: boolean } =
    $props();
</script>

<section class="welcome">
  <svg
    class="mark"
    viewBox="0 0 112 92"
    width="112"
    height="92"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sheet" x2=".8" y2="1">
        <stop stop-color="#f0eaff" /><stop offset="1" stop-color="#ad91ed" />
      </linearGradient>
    </defs>
    <path
      d="M13 24 51 10l23 57-38 14Q30 83 28 78Z"
      fill="#493867"
      stroke="#78599a"
    />
    <path d="M24 10 72 5l9 65-49 6Z" fill="#826ab0" stroke="#ac8cdb" />
    <g transform="rotate(10 66 45)">
      <path
        d="M44 10H79L94 25V75Q94 80 89 80H44Q39 80 39 75V15Q39 10 44 10Z"
        fill="url(#sheet)"
      />
      <path d="M79 10V21Q79 25 83 25H94" fill="#77619d" />
      <path
        fill="#2e2248"
        d="M51 33H82V41H79L77 37H69V59L74 60V63H59V60L64 59V37H56L54 41H51Z"
      />
    </g>
  </svg>
  <h1>Typst Viewer</h1>
  <p>Markdown과 Typst 문서를 열고 편집하세요.</p>
  <div class="launch">
    <button disabled={busy} onclick={open}
      ><Folder size={20} />파일 열기<kbd>Ctrl + O</kbd><Arrow
        size={15}
      /></button
    >
    <button disabled={busy} onclick={() => create(false)}
      ><FileText size={20} />새 Markdown 문서<kbd>Ctrl + N</kbd><Arrow
        size={15}
      /></button
    >
    <button disabled={busy} onclick={() => create(true)}
      ><FileCode size={20} />새 Typst 문서<kbd>Ctrl + Shift + N</kbd><Arrow
        size={15}
      /></button
    >
  </div>
</section>

<style>
  .welcome {
    margin: auto;
    text-align: center;
    position: relative;
    width: min(372px, 90%);
    padding: 28px 0 7vh;
  }
  .mark {
    filter: drop-shadow(0 8px 32px #a27ef32b);
  }
  h1 {
    font-size: 34px;
    font-weight: 680;
    letter-spacing: -1.1px;
    color: #fafafa;
    margin: 16px 0 8px;
  }
  p {
    color: #a1a1aa;
    margin: 0 0 32px;
    font-size: 15px;
  }
  .launch {
    display: grid;
    gap: 8px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 13px;
    padding: 0 16px;
    height: 53px;
    border-radius: 10px;
    background: #1e1e22;
    border: 1px solid #303035;
    color: #e4e4e7;
    font-size: 15px;
    font-weight: 520;
    text-align: left;
  }
  button :global(svg:first-child) {
    color: #b8b8c3;
  }
  button:first-child {
    background: #2c243b;
    border-color: #503e6d;
    color: #e8dcff;
  }
  button:first-child :global(svg:first-child) {
    color: #cfb5ff;
  }
  button:hover {
    background: #30283e;
    border-color: #8163af;
  }
  kbd {
    margin-left: auto;
    font: 11px var(--font-mono);
    color: #aaaab6;
  }
  button :global(svg:last-child) {
    opacity: 0.5;
  }
  @media (max-height: 480px) {
    .mark {
      display: none;
    }
    h1 {
      font-size: 26px;
      margin: 0 0 6px;
    }
    p {
      margin-bottom: 16px;
    }
    .welcome {
      padding: 16px 0;
    }
    button {
      height: 44px;
    }
  }
</style>
