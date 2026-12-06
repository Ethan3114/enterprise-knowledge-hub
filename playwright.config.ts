import { defineConfig, devices } from '@playwright/test';

// 项目没有安装 Node 的类型声明，这里只声明用到的 process.env，免得 `npm run build` 的类型检查报错。
declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    // 录演示视频时（E2E_CURSOR=1）才录屏，平时不录
    video: process.env.E2E_CURSOR ? { mode: 'on', size: { width: 1280, height: 720 } } : 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: [
    {
      // 假模型：Agent 的 e2e 用它代替真实 AI（e2e/mock_llm.py）
      command: 'backend/.venv/bin/uvicorn mock_llm:app --app-dir e2e --host 127.0.0.1 --port 9181',
      url: 'http://127.0.0.1:9181/docs',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // 每次都从干净的数据开始，这样「默认管理员首次登录必须改密码」的流程是确定的
      command: 'rm -rf .cache/e2e-data && bash scripts/dev.sh',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        KNOWLEDGE_HUB_DATA: '.cache/e2e-data',
        // 假模型（同时充当一个模拟的第三方接口）在本机，需要显式放行（正式环境默认禁止访问本机地址）
        HUB_TOOL_ALLOW_HOSTS: '127.0.0.1:9181',
      },
    },
  ],
});
