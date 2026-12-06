import type { BrowserContext } from '@playwright/test';

/** 录屏演示用：在页面上画一个跟着鼠标走的红点（只有设置了环境变量 E2E_CURSOR=1 才会加，平时测试不受影响）。 */
export async function addDemoCursor(context: BrowserContext) {
  if (!process.env.E2E_CURSOR) {
    return;
  }
  await context.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', () => {
      const dot = document.createElement('div');
      dot.style.cssText =
        'position:fixed;z-index:999999;width:18px;height:18px;border-radius:50%;background:rgba(255,59,48,.75);pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px';
      document.body.appendChild(dot);
      document.addEventListener(
        'mousemove',
        (event) => {
          dot.style.left = `${event.clientX}px`;
          dot.style.top = `${event.clientY}px`;
        },
        true,
      );
    });
  });
}
