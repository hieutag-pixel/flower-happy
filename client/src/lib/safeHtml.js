// Lọc HTML của bài viết trước khi hiển thị: chỉ giữ thẻ định dạng đơn giản (<p>, <b>, <ul>, <a>, <img>...),
// bỏ <script>, <iframe>, thuộc tính onclick/onerror... và link "javascript:". Admin vẫn nhập được HTML đơn giản
// nhưng không chạy được mã lạ trên máy khách.
const TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'small', 'mark', 'sub', 'sup', 'span', 'div',
  'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'hr', 'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'pre',
]);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'form', 'svg', 'math']);
const ATTRS = { a: ['href', 'title'], img: ['src', 'alt', 'title', 'width', 'height'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] };
const safeUrl = (u) => {
  const v = String(u || '').trim();
  // Đường dẫn trong web (/images/..., #muc) hoặc http(s), mailto, tel
  return /^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(v) ? v : '';
};

function clean(node, doc) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === 3) return; // chữ thường: giữ
    if (child.nodeType !== 1) { child.remove(); return; } // bỏ comment...
    const tag = child.tagName.toLowerCase();
    if (DROP_WITH_CONTENT.has(tag)) { child.remove(); return; }
    if (!TAGS.has(tag)) {
      // Thẻ lạ: bỏ thẻ, giữ phần chữ bên trong
      clean(child, doc);
      child.replaceWith(...child.childNodes);
      return;
    }
    [...child.attributes].forEach((a) => {
      const name = a.name.toLowerCase();
      if (!(ATTRS[tag] || []).includes(name)) child.removeAttribute(a.name);
      else if ((name === 'href' || name === 'src') && !safeUrl(a.value)) child.removeAttribute(a.name);
    });
    if (tag === 'a' && child.getAttribute('href')) {
      child.setAttribute('rel', 'noopener noreferrer');
      if (/^https?:/i.test(child.getAttribute('href'))) child.setAttribute('target', '_blank');
    }
    if (tag === 'img') child.setAttribute('loading', 'lazy');
    clean(child, doc);
  });
}

export function safeHtml(html) {
  if (!html) return '';
  // DOMParser không chạy script và không tải ảnh khi phân tích
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  clean(doc.body, doc);
  return doc.body.innerHTML;
}
