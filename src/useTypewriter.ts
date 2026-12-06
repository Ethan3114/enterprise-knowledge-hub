import { useEffect, useRef, useState } from 'react';

/** 用户在系统里开了「减少动态效果」就不做逐字动画，直接显示全部。 */
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 每一帧多显示几个字：积压得越多走得越快，所以不管模型一次吐一个字还是一大段，延迟都不会超过半秒左右。 */
export function stepFor(backlog: number): number {
  return Math.max(1, Math.ceil(backlog / 12));
}

/** 截取前 length 个字；别把一个 emoji 之类的双字节字符从中间劈开。 */
export function sliceText(text: string, length: number): string {
  if (length >= text.length) {
    return text;
  }
  const code = text.charCodeAt(length - 1);
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? length - 1 : length);
}

/**
 * 逐字显示：回答正在生成（live）时，把到达的文字平滑地一个个显示出来；
 * 从没有 live 过的文字（历史消息）直接显示全部。live 结束后会把积压的字快速补完。
 */
export function useTypewriter(text: string, live: boolean): string {
  const animated = useRef(live);
  if (live) {
    animated.current = true;
  }
  const [length, setLength] = useState(0);
  const smooth = animated.current && !prefersReducedMotion();

  useEffect(() => {
    if (!smooth || length >= text.length) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => setLength((current) => Math.min(text.length, current + stepFor(text.length - current))));
    return () => cancelAnimationFrame(frame);
  }, [smooth, text, length]);

  return smooth ? sliceText(text, length) : text;
}
