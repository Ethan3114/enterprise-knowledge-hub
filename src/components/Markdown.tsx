import type { ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { isSafeUrl, transformUrl } from '../markdownSafety';

/** 外链一律新窗口打开，并且不带来源页面信息；不安全的网址只显示文字，不做成链接。 */
const components: Components = {
  a({ href, children }) {
    if (!isSafeUrl(href)) {
      return <span>{children}</span>;
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    );
  },
  // 不加载远程图片，只留说明文字。
  img({ alt }) {
    return <span className="md-image-alt">{alt ? `[图片：${alt}]` : '[图片]'}</span>;
  },
  // 宽表格在气泡里横向滚动，不撑破布局。
  table({ children }: { children?: ReactNode }) {
    return (
      <div className="md-table-wrap">
        <table>{children}</table>
      </div>
    );
  },
};

/** 把 Markdown 文字渲染成页面元素。安全规则见 markdownSafety.ts。 */
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={transformUrl} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
