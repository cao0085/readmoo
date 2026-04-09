import { test } from '@playwright/test';

test('監聽翻頁時的 network 請求', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');
  await page.waitForLoadState('networkidle');

  console.log('=== 頁面載入完成，開始監聽 ===\n');

  // 監聽所有請求
  page.on('request', req => {
    const url = req.url();
    // 過濾掉圖片、字型等靜態資源
    if (!url.match(/\.(png|jpg|woff|ttf|css)(\?|$)/)) {
      console.log(`[REQ] ${req.method()} ${url}`);
    }
  });

  page.on('response', async res => {
    const url = res.url();
    if (!url.match(/\.(png|jpg|woff|ttf|css)(\?|$)/)) {
      const contentType = res.headers()['content-type'] || '';
      console.log(`[RES] ${res.status()} ${contentType.slice(0, 40)} ${url}`);

      // 如果是 JSON 或 xhtml，印出部分內容
      if (contentType.includes('json') || contentType.includes('xhtml') || contentType.includes('xml')) {
        try {
          const body = await res.text();
          console.log(`     body(前200字): ${body.slice(0, 200)}\n`);
        } catch {}
      }
    }
  });

  // 翻一頁
  console.log('\n--- 翻第 1 頁 (ArrowRight) ---');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(3000);

  // 再翻一頁
  console.log('\n--- 翻第 2 頁 (ArrowRight) ---');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(3000);

  await context.close();
});
