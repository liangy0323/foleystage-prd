import MarkdownIt from 'markdown-it';

const parser = new MarkdownIt({ html: false, linkify: false, breaks: true });

/**
 * 摘要优先取正文，避免把文件标题、作者或检索元数据当成简介。
 * 没有正文时回退到第一条列表内容，标题独占的空档案返回空串。
 */
export const getMarkdownSummary = (source: string): string => {
  let fallback = '';
  try {
    const tokens = parser.parse(source, {});
    for (const [index, token] of tokens.entries()) {
      const parent = tokens[index - 1];
      if (token.type !== 'inline' || parent?.type !== 'paragraph_open') continue;
      const line = token.children
        ?.map((part) => (part.type.endsWith('break') ? ' ' : part.content))
        .join('')
        .trim();
      if (!line) continue;
      if (parent.level === 0) return line;
      if (!fallback) fallback = line;
    }
  } catch {
    return '';
  }
  return fallback;
};
