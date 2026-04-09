import { test } from '@playwright/test';

test('跳到第一頁', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  // 先改 localStorage 的閱讀進度，再載入頁面
  // 需要先到 reader 域名設 localStorage
  await page.goto('https://reader.readmoo.com');
  await page.evaluate(() => {
    // 找到 reading progress key
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      if (key.includes('7ed8') && key.includes('full')) {
        console.log('找到 key:', key);
        const val = JSON.stringify({
          idref: "Section0001.xhtml",
          contentCFI: "/4/2/1:0",
          timestamp: Date.now()
        });
        localStorage.setItem(key, JSON.stringify(val));
        console.log('已設定:', val);
      }
    }
  });

  // 重新載入閱讀器
  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  await page.screenshot({ path: 'tests/readmoo-first.png' });
  console.log('截圖完成');

  const frames = page.frames();
  for (const f of frames) {
    if (f.url().includes('OEBPS')) {
      console.log('目前章節:', f.url().split('/').pop());
    }
  }

  await context.close();
});
