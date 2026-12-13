import { readable } from "svelte/store";
const labels: Record<string, string> = {
  "mermaid.zoom": "다이어그램 확대",
  "mermaid.diagram": "다이어그램",
  "common.close": "닫기",
  "mermaid.zoom_out": "축소",
  "mermaid.zoom_in": "확대",
  "mermaid.fit": "창에 맞춤",
  "mermaid.actual_size": "실제 크기",
};
export const t = readable((key: string) => labels[key] ?? key);
