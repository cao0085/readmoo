import { test, expect } from '@playwright/test';

test('Readmoo 翻頁測試', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');
  await page.waitForLoadState('networkidle');

  // 截圖：翻頁前
  await page.screenshot({ path: 'tests/readmoo-before.png' });
  console.log('翻頁前截圖完成');

  // 嘗試幾種翻頁方式
  // 方式1: 按右方向鍵
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2000);

  // 截圖：翻頁後
  await page.screenshot({ path: 'tests/readmoo-after.png' });
  console.log('翻頁後截圖完成');

  await context.close();
});
