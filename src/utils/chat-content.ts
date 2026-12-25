/**
 * 聊天室消息内容渲染：spec.content 是原始 markdown，只把图片语法转成 <img>，
 * 其余内容一律走 DOM 文本节点（不使用 innerHTML / {@html}，杜绝 HTML 注入）。
 *
 * 图片 URL 仅允许 http(s):// 或站内路径（单个 / 开头，不含协议相对 //），
 * 非法协议（javascript: / data: / vbscript: 等）按原始文本展示。
 */
const IMAGE_SYNTAX = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
const SAFE_IMAGE_URL = /^(?:https?:\/\/|\/(?!\/))/i;

function appendText(node: HTMLElement, text: string): void {
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) node.appendChild(document.createElement("br"));
    if (lines[i]) node.appendChild(document.createTextNode(lines[i]));
  }
}

export function renderChatContent(node: HTMLElement, content: string): void {
  node.replaceChildren();
  const md = content || "";
  const re = new RegExp(IMAGE_SYNTAX.source, IMAGE_SYNTAX.flags);
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(md))) {
    if (match.index > last) appendText(node, md.slice(last, match.index));
    const alt = match[1] || "";
    const url = match[2] || "";
    if (SAFE_IMAGE_URL.test(url)) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = alt;
      img.loading = "lazy";
      img.className = "cw-img";
      node.appendChild(img);
    } else {
      appendText(node, match[0]);
    }
    last = re.lastIndex;
  }
  if (last < md.length) appendText(node, md.slice(last));
}
