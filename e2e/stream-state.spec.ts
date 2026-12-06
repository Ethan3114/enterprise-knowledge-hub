import { expect, test } from '@playwright/test';
import { applyStreamEvent, carryPreview, startLocalExchange } from '../src/appStream';
import { sliceText, stepFor } from '../src/useTypewriter';

/** 流式显示的纯逻辑单元测试：事件怎么落到消息上、逐字动画的步长、草稿怎么保留（不开浏览器）。 */


test('preview 事件累加到草稿，reset 换掉上一份，done 清掉草稿', () => {
  let messages = startLocalExchange([], '问题');
  messages = applyStreamEvent(messages, { type: 'preview', text: '大', reset: true });
  messages = applyStreamEvent(messages, { type: 'preview', text: '纲' });
  expect(messages[messages.length - 1].preview).toBe('大纲');
  expect(messages[messages.length - 1].content).toBe('');
  messages = applyStreamEvent(messages, { type: 'preview', text: '新', reset: true });
  expect(messages[messages.length - 1].preview).toBe('新');
  messages = applyStreamEvent(messages, { type: 'done', messageId: 'm1' });
  expect(messages[messages.length - 1].preview).toBeUndefined();
});

test('carryPreview：等待中的那条消息保留本地草稿，别的情况原样返回', () => {
  const waiting = { ...startLocalExchange([], '问题')[1], id: 'm1', preview: '草稿' };
  const loadedWaiting = { ...waiting, preview: undefined, status: 'waiting', content: '' };
  expect(carryPreview([waiting], [loadedWaiting])[0].preview).toBe('草稿');
  const loadedDone = { ...loadedWaiting, status: 'success', content: '最终回答' };
  expect(carryPreview([waiting], [loadedDone])[0].preview).toBeUndefined();
  const other = { ...loadedWaiting, id: 'other' };
  expect(carryPreview([waiting], [other])[0].preview).toBeUndefined();
});

test('逐字动画：积压越多每帧走得越快，最少一个字', () => {
  expect(stepFor(0)).toBe(1);
  expect(stepFor(5)).toBe(1);
  expect(stepFor(120)).toBe(10);
  expect(stepFor(1200)).toBe(100);
});

test('截取文字时不劈开双字节字符', () => {
  expect(sliceText('abc', 2)).toBe('ab');
  expect(sliceText('abc', 10)).toBe('abc');
  expect(sliceText('a😀b', 2)).toBe('a');
  expect(sliceText('a😀b', 3)).toBe('a😀');
});
