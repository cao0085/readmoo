import { test, expect } from '@playwright/test';

test('開啟 Readmoo 電子書', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');

  // 等頁面載入
  await page.waitForLoadState('networkidle');

  // 印出頁面標題
  const title = await page.title();
  console.log('頁面標題:', title);

  // 截圖看看有沒有成功進入
  await page.screenshot({ path: 'tests/readmoo-screenshot.png', fullPage: false });
  console.log('截圖已存到 tests/readmoo-screenshot.png');

  expect(title).toBeTruthy();

  await context.close();
});
