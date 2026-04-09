import { test } from '@playwright/test';
import fs from 'fs';

test('抓取 Readmoo 整頁 HTML（含 iframe）', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');
  await page.waitForLoadState('networkidle');

  // 抓外層 HTML
  const mainHtml = await page.content();
  fs.writeFileSync('tests/readmoo-main.html', mainHtml, 'utf-8');
  console.log(`外層 HTML: ${(mainHtml.length / 1024).toFixed(1)} KB`);

  // 列出所有 iframe
  const frames = page.frames();
  console.log(`共有 ${frames.length} 個 frame:`);
  for (let i = 0; i < frames.length; i++) {
    console.log(`  frame[${i}]: ${frames[i].url()}`);
  }

  // 抓每個 iframe 的 HTML
  for (let i = 1; i < frames.length; i++) {
    const frameHtml = await frames[i].content();
    fs.writeFileSync(`tests/readmoo-frame-${i}.html`, frameHtml, 'utf-8');
    console.log(`frame[${i}] HTML: ${(frameHtml.length / 1024).toFixed(1)} KB`);
  }

  await context.close();
});
