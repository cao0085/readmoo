import { test } from '@playwright/test';
import fs from 'fs';
import { AUTH_STATE, books } from '../config';

const book = books[0];

test('抓取 210391490000101 章節 xhtml', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: AUTH_STATE,
  });
  const page = await context.newPage();

  // 先載入閱讀器，讓 CloudFront cookies 生效
  await page.goto(book.url);
  await page.waitForLoadState('networkidle');

  if (!fs.existsSync(book.outDir)) fs.mkdirSync(book.outDir, { recursive: true });

  let found = 0;
  let notFound = 0;

  for (let i = 1; i <= 5; i++) {
    const filename = book.filenamePattern(i);
    const url = book.cdnBase + filename;

    const newPage = await context.newPage();
    const res = await newPage.goto(url);

    if (res && res.ok()) {
      const body = await newPage.content();
      fs.writeFileSync(`${book.outDir}/${filename}`, body, 'utf-8');
      console.log(`✓ ${filename} (${(body.length / 1024).toFixed(1)} KB)`);
      found++;
      notFound = 0;
    } else {
      console.log(`✗ ${filename} (${res?.status()})`);
      notFound++;
      if (notFound >= 3) {
        console.log('連續 3 個不存在，停止');
        await newPage.close();
        break;
      }
    }
    await newPage.close();
  }

  console.log(`\n共抓到 ${found} 個章節，存在 ${book.outDir}/`);
  await context.close();
});
