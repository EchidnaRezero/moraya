export function parseLink(raw: string) {
  const [address, ...hash] = raw.split("#");
  const fragment = decodeURIComponent(hash.join("#"));
  const path = decodeURIComponent(address.split("?")[0]).replace(
    /^file:\/\/\/(?=[a-z]:[\\/])/i,
    "",
  );
  if (path && !/^(?:[a-z]:[\\/]|[^:/\\][^:]*$)/i.test(path))
    throw new Error("로컬 문서 링크만 열 수 있습니다.");
  return { path, fragment };
}

function slug(label: string) {
  return label
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/\s+/g, "-");
}

export function jumpToHeading(root: HTMLElement, heading: string) {
  const counts = new Map<string, number>();
  for (const element of root.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const copy = element.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".ProseMirror-widget").forEach((el) => el.remove());
    const base = slug(copy.textContent ?? "");
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    if (
      (count ? base + "-" + count : base) === slug(heading) ||
      element.id === heading
    ) {
      element.scrollIntoView({ block: "start" });
      return true;
    }
  }
  return false;
}
