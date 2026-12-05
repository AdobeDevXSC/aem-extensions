const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TAGS = {
  paragraph: 'p',
  'unordered-list': 'ul',
  'ordered-list': 'ol',
  'list-item': 'li',
  quote: 'blockquote',
};

// Renders the 'json' of a rich text field of a content fragment as HTML
export default function richTextToHtml(nodes = []) {
  return nodes.map((node) => {
    if (node.nodeType === 'text') {
      let text = escapeHtml(node.value);
      if (node.format?.variants?.includes('bold')) text = `<strong>${text}</strong>`;
      if (node.format?.variants?.includes('italic')) text = `<em>${text}</em>`;
      return text;
    }
    const inner = richTextToHtml(node.content);
    if (node.nodeType === 'link') return `<a href="${escapeHtml(node.data?.href || '')}">${inner}</a>`;
    if (node.nodeType === 'header') return `<h${node.style?.[1] || 2}>${inner}</h${node.style?.[1] || 2}>`;
    const tag = TAGS[node.nodeType];
    return tag ? `<${tag}>${inner}</${tag}>` : inner;
  }).join('');
}
