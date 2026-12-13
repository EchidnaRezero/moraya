import { readFileSync, writeFileSync } from "node:fs";

const current = JSON.parse(readFileSync("package.json", "utf8")).version;
const next = process.argv[2] ?? current;
const format = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
if (![current, next].every(v => format.test(v) && v.split(".").every(n => +n <= 65535))) {
  throw Error("Expected X.Y.Z with Windows-compatible components");
}
const oldParts = current.split(".").map(Number);
const parts = next.split(".").map(Number);
const first = parts.findIndex((v, i) => v !== oldParts[i]);
if (first >= 0 && parts[first] < oldParts[first]) throw Error("Version decreased");
const files = [
  ["package.json", /^(  "version": ")([^"]+)"/m],
  ["src-tauri/tauri.conf.json", /^(  "version": ")([^"]+)"/m],
  ["src-tauri/Cargo.toml", /^(version = ")([^"]+)"/m],
  ["src-tauri/Cargo.lock", /^(name = "typst_viewer"\r?\nversion = ")([^"]+)"/m],
  ["README.md", /^(# Typst Viewer v)([^\r\n]+)/m],
];
const changes = files.map(([file, pattern]) => {
  const text = readFileSync(file, "utf8");
  if (text.match(pattern)?.[2] !== current) throw Error("Version mismatch in " + file);
  return [file, text.replace(pattern, (match, prefix) => prefix + next + match.slice(prefix.length + current.length))];
});
if (next !== current) for (const [file, text] of changes) writeFileSync(file, text);
console.log(next);
