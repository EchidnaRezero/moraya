import MarkdownIt from "markdown-it";
import texmath from "markdown-it-texmath";
import katex from "katex";
import "katex/contrib/mhchem";
import "katex/dist/katex.min.css";
import hljs from "highlight.js/lib/common";
import "highlight.js/styles/github-dark.css";
import DOMPurify from "dompurify";
import { invoke } from "@tauri-apps/api/core";

const md = new MarkdownIt({
  html: false,
  highlight(code, lang) {
    return lang && hljs.getLanguage(lang)
      ? hljs.highlight(code, { language: lang }).value
      : "";
  },
}).use(texmath, {
  engine: katex,
  delimiters: "dollars",
  katexOptions: { trust: false, maxSize: 50 },
});
// Keep local paths as inert data until a user activates the link.
md.renderer.rules.link_open = (tokens, i) => {
  const href = md.utils.escapeHtml(tokens[i].attrGet("href") ?? "");
  return '<a href="#" data-document="' + href + '" title="' + href + '">';
};
const fence = md.renderer.rules.fence!;
md.renderer.rules.fence = (tokens, i, opts, env, self) => {
  const token = tokens[i];
  if (token.info.trim() === "mermaid") {
    return (
      '<pre class="diagram">' + md.utils.escapeHtml(token.content) + "</pre>"
    );
  }
  return fence(tokens, i, opts, env, self);
};
md.renderer.rules.image = (tokens, i) => {
  const t = tokens[i];
  return (
    '<img alt="' +
    md.utils.escapeHtml(t.content) +
    '" data-file="' +
    md.utils.escapeHtml(t.attrGet("src") ?? "") +
    '">'
  );
};
let nextId = 0;

export async function renderMarkdown(
  source: string,
  zoom: (svg: SVGSVGElement) => void,
) {
  const page = document.createElement("article");
  page.className = "moraya-editor";
  page.innerHTML = DOMPurify.sanitize(md.render(source), {
    FORBID_TAGS: ["style", "form", "iframe"],
    ADD_TAGS: ["eq", "eqn", "section"],
  });
  for (const image of page.querySelectorAll<HTMLImageElement>(
    "img[data-file]",
  )) {
    try {
      const src = decodeURIComponent(image.dataset.file!);
      if (!/^\w+:/.test(src))
        image.src = await invoke<string>("read_image", { src });
    } catch {
      image.title = "문서 폴더의 이미지가 아닙니다.";
    }
  }
  const blocks = page.querySelectorAll<HTMLElement>("pre.diagram");
  if (blocks.length) {
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize({
      theme: "dark",
      startOnLoad: false,
      securityLevel: "strict",
      htmlLabels: false,
      flowchart: { htmlLabels: false },
      suppressErrorRendering: true,
    });
    for (const block of blocks) {
      const code = block.textContent ?? "";
      try {
        const { svg } = await mermaid.render("flow" + ++nextId, code);
        const button = document.createElement("button");
        button.className = "enlarge";
        button.title = "다이어그램 확대";
        button.innerHTML = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true },
          FORBID_TAGS: ["a", "script", "foreignObject", "image"],
        });
        const drawing = button.querySelector("svg");
        if (!drawing) throw Error("SVG 생성 실패");
        button.onclick = () => zoom(drawing.cloneNode(true) as SVGSVGElement);
        block.replaceWith(button);
      } catch (error) {
        block.textContent = code + "\n" + String(error);
      }
    }
  }
  return page;
}
