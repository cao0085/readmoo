import { test } from '@playwright/test';
import fs from 'fs';

test('抓取所有章節 xhtml', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  // 先載入閱讀器，讓 CloudFront cookies 生效
  await page.goto('https://new-read.readmoo.com/mooreader/doc2007489');
  await page.waitForLoadState('networkidle');

  const baseUrl = 'https://reader.readmoo.com/d/7ed8/1886/a6c959e69f63f37f631ad7ecab/full/OEBPS/Text/';
  const outputDir = 'tests/sections';
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  let found = 0;
  let notFound = 0;

  for (let i = 1; i <= 50; i++) {
    const section = `Section${String(i).padStart(4, '0')}.xhtml`;
    const url = baseUrl + section;

    const newPage = await context.newPage();
    const res = await newPage.goto(url);

    if (res && res.ok()) {
      const body = await newPage.content();
      fs.writeFileSync(`${outputDir}/${section}`, body, 'utf-8');
      console.log(`✓ ${section} (${(body.length / 1024).toFixed(1)} KB)`);
      found++;
      notFound = 0;
    } else {
      console.log(`✗ ${section} (${res?.status()})`);
      notFound++;
      if (notFound >= 3) {
        console.log('連續 3 個不存在，停止');
        await newPage.close();
        break;
      }
    }
    await newPage.close();
  }

  console.log(`\n共抓到 ${found} 個章節，存在 ${outputDir}/`);
  await context.close();
});
