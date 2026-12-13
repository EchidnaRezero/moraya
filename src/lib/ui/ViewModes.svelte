<script lang="ts">
  // Adapted from shadcn-svelte's Toggle Group. See licenses/shadcn-svelte.txt.
  import { ToggleGroup } from "bits-ui";
  import PenLine from "@lucide/svelte/icons/pen-line";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Columns from "@lucide/svelte/icons/columns-2";
  import Code from "@lucide/svelte/icons/code-xml";

  const options = [
    ["직접 편집", PenLine, "Ctrl+4"],
    ["보기", BookOpen, "Ctrl+1"],
    ["분할", Columns, "Ctrl+2"],
    ["편집", Code, "Ctrl+3"],
  ] as const;
  type Mode = (typeof options)[number][0];
  let { mode = $bindable(), markdown }: { mode: Mode; markdown: boolean } =
    $props();
  function select(value: string) {
    const option = options.find(([label]) => label === value);
    if (option) mode = option[0];
  }
</script>

<ToggleGroup.Root
  data-slot="toggle-group"
  class="modes"
  type="single"
  value={mode}
  onValueChange={select}
  aria-label="문서 모드"
>
  {#each options as [label, Icon, shortcut]}
    {#if label !== "직접 편집" || markdown}
      {@const name = label === "편집" ? "원문" : label}
      <ToggleGroup.Item
        data-slot="toggle-group-item"
        value={label}
        aria-label={name}
        title={name + " · " + shortcut}
        class={mode === label ? "mode active" : "mode"}
      >
        <Icon size={16} /><span>{name}</span>
      </ToggleGroup.Item>
    {/if}
  {/each}
</ToggleGroup.Root>
