import { test } from '@playwright/test';
import fs from 'fs';

test('探索 Readmoo 導航方式', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');
  await page.waitForLoadState('networkidle');

  // 找閱讀器的 iframe
  const readerFrame = page.frames().find(f => f.url().includes('reader.readmoo.com/reader/index.html'));
  if (readerFrame) {
    const html = await readerFrame.content();
    fs.writeFileSync('tests/readmoo-reader-frame.html', html, 'utf-8');
    console.log('reader frame HTML 已存');
  }

  // 嘗試 Home 鍵
  await page.keyboard.press('Home');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'tests/readmoo-home.png' });
  console.log('按 Home 後截圖完成');

  await context.close();
});
