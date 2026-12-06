/** 实时校验：流程每次改动后稍等片刻，把当前流程发给后端检查，返回中文问题列表。 */

import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api';
import type { FlowGraph, FlowIssue } from './flowTypes';

interface Result {
  issues: FlowIssue[];
  checking: boolean;
  error: string | null;
}

export function useFlowValidation(appId: string, flow: FlowGraph, delay = 500): Result {
  const [state, setState] = useState<Result>({ issues: [], checking: true, error: null });
  const ticket = useRef(0);
  const signature = JSON.stringify(flow);

  useEffect(() => {
    const current = ++ticket.current;
    setState((previous) => ({ ...previous, checking: true }));
    const timer = window.setTimeout(() => {
      void api<{ issues: FlowIssue[] }>(`/apps/${appId}/flow/validate`, { method: 'POST', body: JSON.stringify({ flow: JSON.parse(signature) }) })
        .then((result) => current === ticket.current && setState({ issues: result.issues, checking: false, error: null }))
        .catch((reason) => {
          if (current === ticket.current) {
            setState({ issues: [], checking: false, error: reason instanceof ApiError ? reason.message : '检查失败' });
          }
        });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [appId, signature, delay]);

  return state;
}
