/**
 * Markdown 渲染的安全规则（纯函数，和 React 无关，方便单独测试）。
 *
 * AI 的回答来自模型，模型可能被提问者诱导输出恶意内容（提示词注入），所以一律当作「不可信文字」：
 *  1. 不解析原始 HTML（react-markdown 默认就不解析，我们也没有装 rehype-raw 之类的插件）；
 *  2. 链接只放行 http / https / mailto，javascript:、data:、vbscript: 等一律丢掉；
 *  3. 不加载远程图片（图片地址可以被用来悄悄把对话内容发给第三方），只显示图片的说明文字。
 */

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/** 能安全地当链接打开的网址才返回 true。没有协议的相对地址、空字符串都不放行。 */
export function isSafeUrl(url: string | undefined | null): boolean {
  if (!url) {
    return false;
  }
  try {
    // URL 解析会去掉里面的制表符 / 换行（"java\nscript:" 这类绕过写法），所以拿它的结果判断协议。
    return SAFE_PROTOCOLS.has(new URL(url.trim()).protocol);
  } catch {
    return false;
  }
}

/** 给 react-markdown 的 urlTransform：不安全的网址换成空串（链接会变成普通文字）。 */
export function transformUrl(url: string): string {
  return isSafeUrl(url) ? url : '';
}
