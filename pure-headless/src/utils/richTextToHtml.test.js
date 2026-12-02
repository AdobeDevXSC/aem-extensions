import richTextToHtml from './richTextToHtml';

test('renders paragraphs and escapes their text', () => {
  const json = [
    { nodeType: 'paragraph', content: [{ nodeType: 'text', value: 'A <b> & B' }] },
    { nodeType: 'paragraph', content: [{ nodeType: 'text', value: 'Two', format: { variants: ['bold'] } }] },
  ];

  expect(richTextToHtml(json)).toBe('<p>A &lt;b&gt; &amp; B</p><p><strong>Two</strong></p>');
});

test('renders nothing without content', () => {
  expect(richTextToHtml(undefined)).toBe('');
});
