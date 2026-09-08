// 轻量 Markdown → HTML 转换（报告排版专用）
function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function inline(s: string): string {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" style="color:#1d4ed8;text-decoration:underline">$1</a>');
}

export function mdToHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) { i++; continue; }
    // 表格块
    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().split("|").slice(1, -1).map((c) => c.trim());
        if (!(cells.length > 1 && cells.every((c) => /^:?-{3,}:?$/.test(c)))) rows.push(cells);
        i++;
      }
      if (rows.length) {
        const [head, ...body] = rows;
        out.push(
          "<table><thead><tr>" + head.map((c) => `<th>${inline(c)}</th>`).join("") + "</tr></thead><tbody>" +
          body.map((r) => "<tr>" + r.map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") +
          "</tbody></table>",
        );
      }
      continue;
    }
    // 标题
    const h = line.match(/^(#{1,4})\s+(.*)/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    // 引用块
    if (line.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { buf.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      out.push(`<blockquote>${buf.map(inline).join("<br/>")}</blockquote>`);
      continue;
    }
    // 分隔线
    if (/^---+$/.test(line)) { out.push("<hr/>"); i++; continue; }
    // 无序列表（- 或 — 开头）
    if (/^[-—]\s+/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^[-—]\s+/.test(lines[i].trim())) { buf.push(lines[i].trim().replace(/^[-—]\s+/, "")); i++; }
      out.push("<ul>" + buf.map((x) => `<li>${inline(x)}</li>`).join("") + "</ul>");
      continue;
    }
    // 段落（聚合到下一空行/块标记）
    const buf: string[] = [raw];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\||>|---+[-\s]*$|[-—]\s+)/.test(lines[i].trim())) {
      buf.push(lines[i]); i++;
    }
    out.push(`<p>${inline(buf.join(" ").trim())}</p>`);
  }
  return out.join("\n");
}
