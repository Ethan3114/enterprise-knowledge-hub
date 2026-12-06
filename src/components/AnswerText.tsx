import { useTypewriter } from '../useTypewriter';
import Markdown from './Markdown';

interface Props {
  text: string;
  /** 回答还在生成：文字会逐字显示 */
  live: boolean;
  /** 应用配置的输出格式：markdown 渲染成排版；plain / json 原样显示，不做任何解析 */
  format?: 'markdown' | 'plain' | 'json';
}

/** AI 回答的正文：逐字显示 + Markdown 渲染（安全规则见 markdownSafety.ts）。 */
export default function AnswerText({ text, live, format = 'markdown' }: Props) {
  const shown = useTypewriter(text, live);
  return format === 'markdown' ? <Markdown text={shown} /> : <div className="answer-plain">{shown}</div>;
}
