import { useEffect, useRef, useState } from 'react';

/** 自动保存的状态：pending 等一会儿再存、saving 正在存、error 存失败（内容没变就不再重试）、blocked 有问题暂时不存。 */
export type AutosaveStatus = 'idle' | 'pending' | 'saving' | 'error' | 'blocked';

export type AutosaveResult = { ok: true } | { ok: false; reason: string; blocked?: boolean };

interface Options {
  /** 页面是否已经读取完成、允许自动保存 */
  enabled: boolean;
  /** 现在有没有没保存的修改 */
  dirty: boolean;
  /** 内容指纹：只要内容又改了它就变，用来重新计时（防抖）和判断「同样的内容已经失败过」 */
  changeKey: string;
  /** 停止修改多久后自动保存，默认 2 秒 */
  delayMs?: number;
  /** 真正去保存。返回失败原因时状态变成 error（blocked 表示是「名称为空」这类需要先改好的问题，不算故障） */
  run: () => Promise<AutosaveResult>;
}

/**
 * 自动保存（防抖）：内容停止修改 delayMs 毫秒后保存一次，保存期间又改了就再存一次。
 * 保存失败后，同样的内容不会反复重试（避免一直报错刷屏），用户改了内容才会重新尝试。
 */
export function useAutosave({ enabled, dirty, changeKey, delayMs = 2000, run }: Options): { status: AutosaveStatus; reason: string } {
  const [state, setState] = useState<{ status: AutosaveStatus; reason: string }>({ status: 'idle', reason: '' });
  const failedKey = useRef<string | null>(null);
  // 总是调用最新的 run，避免定时器里用到过期的数据。
  const latestRun = useRef(run);
  latestRun.current = run;

  useEffect(() => {
    if (!enabled || !dirty) {
      failedKey.current = null;
      setState((current) => (current.status === 'idle' ? current : { status: 'idle', reason: '' }));
      return undefined;
    }
    if (failedKey.current === changeKey) {
      return undefined;
    }
    setState({ status: 'pending', reason: '' });
    const timer = window.setTimeout(() => {
      setState({ status: 'saving', reason: '' });
      void latestRun.current().then((result) => {
        if (result.ok) {
          failedKey.current = null;
          return;
        }
        failedKey.current = changeKey;
        setState({ status: result.blocked ? 'blocked' : 'error', reason: result.reason });
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [enabled, dirty, changeKey, delayMs]);

  return state;
}
