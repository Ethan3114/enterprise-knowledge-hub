import { expect, test } from '@playwright/test';
import { isSafeUrl, transformUrl } from '../src/markdownSafety';

/** Markdown 链接安全规则的单元测试（纯函数，不开浏览器）。 */

test('只放行 http / https / mailto 链接', () => {
  expect(isSafeUrl('https://example.com/a?b=1')).toBe(true);
  expect(isSafeUrl('http://example.com')).toBe(true);
  expect(isSafeUrl('mailto:someone@example.com')).toBe(true);
  expect(isSafeUrl('  https://example.com  ')).toBe(true);
});

test('危险协议、相对地址、空值、写法绕过都被拒绝', () => {
  for (const bad of [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\nscript:alert(1)',
    'java\tscript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.example/x',
    '/relative/path',
    '#anchor',
    'example.com',
    '',
  ]) {
    expect(isSafeUrl(bad), bad).toBe(false);
  }
  expect(isSafeUrl(undefined)).toBe(false);
  expect(isSafeUrl(null)).toBe(false);
});

test('transformUrl 把不安全的网址换成空串', () => {
  expect(transformUrl('https://example.com')).toBe('https://example.com');
  expect(transformUrl('javascript:alert(1)')).toBe('');
});
