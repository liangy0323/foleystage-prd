import DOMPurify from 'dompurify';
import { config } from 'md-editor-v3';

config({
  editorConfig: { renderDelay: 120 },
  markdownItConfig(md) {
    md.set({ html: false, linkify: false });
    // 本地档案不加载外部图片，只呈现作者填写的替代文本。
    md.renderer.rules.image = (tokens, index) => md.utils.escapeHtml(tokens[index].content || '图片');
  },
});

/**
 * 限定预览的标签与属性，不允许档案内容发起请求、跳转或注入样式。
 */
export const sanitizePreview = (html: string): string =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'br',
      'hr',
      'ul',
      'ol',
      'li',
      'blockquote',
      'strong',
      'em',
      's',
      'del',
      'sub',
      'sup',
      'pre',
      'code',
      'span',
      'div',
      'a',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'figure',
      'figcaption',
    ],
    ALLOWED_ATTR: ['class', 'title', 'start', 'data-line'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
