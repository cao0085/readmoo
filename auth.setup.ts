import { chromium } from '@playwright/test';

async function saveAuth() {
  const browser = await chromium.launch({ headless: false }); // 開瀏覽器給你操作
  const context = await browser.newContext();
  const page = await context.newPage();

  // 打開 Readmoo 登入頁
  await page.goto('https://member.readmoo.com/login');

  // 等你手動登入完成，按 console 裡的 Enter
  console.log('========================================');
  console.log('請在瀏覽器中手動登入');
  console.log('登入完成後，回到這裡按 Enter');
  console.log('========================================');

  await new Promise(resolve => process.stdin.once('data', resolve));

  // 存下登入狀態
  await context.storageState({ path: './auth.json' });
  console.log('登入狀態已存到 auth.json');

  await browser.close();
}

saveAuth();
