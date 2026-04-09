import { test, expect } from '@playwright/test';

test('抓取 iT邦幫忙文章標題與內容', async ({ page }) => {
  await page.goto('https://ithelp.ithome.com.tw/articles/10350634');

  // 1. 頁面標題
  const pageTitle = await page.title();
  console.log('頁面標題:', pageTitle);

  // 2. 文章標題
  const articleTitle = await page.locator('.qa-header__title').textContent();
  console.log('文章標題:', articleTitle?.trim());

  // 3. 作者
  const author = await page.locator('.ir-article-info__name').textContent();
  console.log('作者:', author?.trim());

  // 4. 文章內容前 300 字
  const content = await page.locator('.markdown__style').textContent();
  console.log('內容前 300 字:', content?.trim().slice(0, 300));

  // 5. 截圖
  await page.screenshot({ path: 'tests/ithelp-screenshot.png', fullPage: true });

  // 驗證
  expect(articleTitle).toContain('Playwright');
});
