import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const BOOK_ID = 'doc2007489';
const SECTION_COUNT = 15;
const BASE_CDN = 'https://reader.readmoo.com/d/7ed8/1886/a6c959e69f63f37f631ad7ecab/full/OEBPS';
const EPUB_DIR = path.resolve(__dirname, '../output/epub');
const SECTIONS_DIR = path.resolve(__dirname, '../tests/sections');

async function main() {
  // 準備目錄
  const dirs = ['META-INF', 'OEBPS/Text', 'OEBPS/Styles', 'OEBPS/Images'];
  for (const d of dirs) {
    fs.mkdirSync(path.join(EPUB_DIR, d), { recursive: true });
  }

  // 1. 複製 xhtml
  console.log('=== 複製 xhtml ===');
  for (let i = 1; i <= SECTION_COUNT; i++) {
    const name = `Section${String(i).padStart(4, '0')}.xhtml`;
    const src = path.join(SECTIONS_DIR, name);
    const dest = path.join(EPUB_DIR, 'OEBPS/Text', name);
    if (fs.existsSync(src)) {
      // 清除 data-cfi 屬性（epub reader 不需要）
      let content = fs.readFileSync(src, 'utf-8');
      content = content.replace(/\s*data-cfi="[^"]*"/g, '');
      fs.writeFileSync(dest, content);
      console.log(`  ✓ ${name}`);
    }
  }

  // 2. 掃描需要的 CSS 和圖片
  console.log('\n=== 掃描資源 ===');
  const cssSet = new Set<string>();
  const imgSet = new Set<string>();

  for (let i = 1; i <= SECTION_COUNT; i++) {
    const name = `Section${String(i).padStart(4, '0')}.xhtml`;
    const file = path.join(EPUB_DIR, 'OEBPS/Text', name);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf-8');

    // CSS
    const cssMatches = html.matchAll(/href="\.\.\/Styles\/([^"]+)"/g);
    for (const m of cssMatches) cssSet.add(m[1]);

    // Images (img src and xlink:href)
    const imgMatches = html.matchAll(/(?:src|xlink:href)="\.\.\/Images\/([^"]+)"/g);
    for (const m of imgMatches) imgSet.add(m[1]);
  }

  console.log(`  CSS: ${[...cssSet].join(', ')}`);
  console.log(`  Images: ${[...imgSet].join(', ')}`);

  // 3. 用 Playwright 下載資源
  console.log('\n=== 下載資源 ===');
  const browser = await chromium.launch();
  const context = await browser.newContext({
    storageState: './auth.json',
  });
  const page = await context.newPage();

  // 先載入閱讀器取得 CloudFront cookies
  await page.goto(`https://new-read.readmoo.com/mooreader/${BOOK_ID}`);
  await page.waitForLoadState('networkidle');

  // 下載 CSS
  for (const css of cssSet) {
    const url = `${BASE_CDN}/Styles/${css}`;
    const dlPage = await context.newPage();
    const res = await dlPage.goto(url);
    if (res?.ok()) {
      const body = await dlPage.content();
      // 從 <pre> tag 中取出純 CSS（瀏覽器會包一層 HTML）
      const cssContent = body.replace(/<[^>]+>/g, '').trim();
      fs.writeFileSync(path.join(EPUB_DIR, 'OEBPS/Styles', css), cssContent);
      console.log(`  ✓ Styles/${css}`);
    } else {
      console.log(`  ✗ Styles/${css} (${res?.status()})`);
    }
    await dlPage.close();
  }

  // 下載圖片（用 fetch 拿 binary）
  for (const img of imgSet) {
    const url = `${BASE_CDN}/Images/${img}`;
    try {
      const buffer = await page.evaluate(async (url) => {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) return null;
        const ab = await res.arrayBuffer();
        return Array.from(new Uint8Array(ab));
      }, url);

      if (buffer) {
        fs.writeFileSync(
          path.join(EPUB_DIR, 'OEBPS/Images', img),
          Buffer.from(buffer)
        );
        console.log(`  ✓ Images/${img}`);
      } else {
        console.log(`  ✗ Images/${img}`);
      }
    } catch {
      // fallback: 用新頁面下載
      const dlPage = await context.newPage();
      const res = await dlPage.goto(url);
      if (res?.ok()) {
        const body = await res.body();
        if (body) {
          fs.writeFileSync(path.join(EPUB_DIR, 'OEBPS/Images', img), body);
          console.log(`  ✓ Images/${img} (fallback)`);
        }
      } else {
        console.log(`  ✗ Images/${img}`);
      }
      await dlPage.close();
    }
  }

  await browser.close();

  // 4. 生成 epub 結構檔
  console.log('\n=== 生成 epub 結構 ===');

  // mimetype
  fs.writeFileSync(path.join(EPUB_DIR, 'mimetype'), 'application/epub+zip');

  // container.xml
  fs.writeFileSync(path.join(EPUB_DIR, 'META-INF/container.xml'),
`<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);

  // content.opf
  const sections: string[] = [];
  for (let i = 1; i <= SECTION_COUNT; i++) {
    sections.push(`Section${String(i).padStart(4, '0')}`);
  }

  const manifestItems: string[] = [];
  const spineItems: string[] = [];

  for (const s of sections) {
    manifestItems.push(`    <item id="${s}" href="Text/${s}.xhtml" media-type="application/xhtml+xml"/>`);
    spineItems.push(`    <itemref idref="${s}"/>`);
  }

  for (const css of cssSet) {
    const id = css.replace('.', '_');
    manifestItems.push(`    <item id="${id}" href="Styles/${css}" media-type="text/css"/>`);
  }

  for (const img of imgSet) {
    const id = img.replace(/[^a-zA-Z0-9]/g, '_');
    const ext = path.extname(img).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
    manifestItems.push(`    <item id="${id}" href="Images/${img}" media-type="${mime}"/>`);
  }

  // toc.ncx
  manifestItems.push(`    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`);

  fs.writeFileSync(path.join(EPUB_DIR, 'OEBPS/content.opf'),
`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>誘因設計</dc:title>
    <dc:creator>尤里．葛尼奇</dc:creator>
    <dc:language>zh-TW</dc:language>
    <dc:identifier id="BookId">urn:uuid:ab5dee7e-45f5-4465-969d-8771e5f0073c</dc:identifier>
    <meta property="dcterms:modified">2023-10-24T00:00:00Z</meta>
  </metadata>
  <manifest>
${manifestItems.join('\n')}
  </manifest>
  <spine toc="ncx">
${spineItems.join('\n')}
  </spine>
</package>`);

  // toc.ncx
  const navPoints: string[] = [];
  // 從 Section0004 (目錄) 解析章節標題
  const tocFile = path.join(EPUB_DIR, 'OEBPS/Text/Section0004.xhtml');
  const tocTitles: Record<string, string> = {};
  if (fs.existsSync(tocFile)) {
    const tocHtml = fs.readFileSync(tocFile, 'utf-8');
    const linkRe = /<a[^>]*href="[^"]*?(Section\d+\.xhtml)"[^>]*>(.*?)<\/a>/gs;
    let m;
    while ((m = linkRe.exec(tocHtml)) !== null) {
      const sec = m[1].replace('.xhtml', '');
      const title = m[2].replace(/<[^>]+>/g, '').trim();
      tocTitles[sec] = title;
    }
  }

  for (let idx = 0; idx < sections.length; idx++) {
    const s = sections[idx];
    const title = tocTitles[s] || `Section ${idx + 1}`;
    navPoints.push(`    <navPoint id="nav_${s}" playOrder="${idx + 1}">
      <navLabel><text>${title}</text></navLabel>
      <content src="Text/${s}.xhtml"/>
    </navPoint>`);
  }

  fs.writeFileSync(path.join(EPUB_DIR, 'OEBPS/toc.ncx'),
`<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:ab5dee7e-45f5-4465-969d-8771e5f0073c"/>
  </head>
  <docTitle><text>誘因設計</text></docTitle>
  <navMap>
${navPoints.join('\n')}
  </navMap>
</ncx>`);

  console.log('  ✓ mimetype');
  console.log('  ✓ META-INF/container.xml');
  console.log('  ✓ OEBPS/content.opf');
  console.log('  ✓ OEBPS/toc.ncx');

  // 5. 打包 epub (zip)
  console.log('\n=== 打包 epub ===');
  const epubFile = path.resolve(__dirname, '../output/誘因設計-preview.epub');
  try {
    // mimetype 必須是 zip 的第一個檔案，且不壓縮
    execSync(`cd "${EPUB_DIR}" && zip -X0 "${epubFile}" mimetype && zip -rX9 "${epubFile}" META-INF OEBPS`);
    const size = (fs.statSync(epubFile).size / 1024 / 1024).toFixed(2);
    console.log(`\n✓ 完成: ${epubFile} (${size} MB)`);
  } catch (e) {
    console.error('打包失敗:', e);
  }
}

main();
