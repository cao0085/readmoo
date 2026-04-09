import fs from 'fs';
import path from 'path';

const sectionsDir = path.resolve(__dirname, '../tests/sections');
const outputFile = path.resolve(__dirname, '../output/book.md');

function parseXhtml(html: string): string {
  const lines: string[] = [];

  // 標題 h1/h2/h3
  const headingRe = /<(h[1-3])[^>]*>(.*?)<\/\1>/gs;
  // 段落
  const pRe = /<p[^>]*>(.*?)<\/p>/gs;
  // 圖片
  const imgRe = /<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*\/?>/g;
  // nav (目錄)
  const isNav = html.includes('epub:type="toc"');
  // 封面/圖片頁 (只有 svg/image)
  const isImageOnly = html.includes('<svg') && !/<p[^>]*>/.test(html);

  if (isImageOnly) {
    const imgMatch = imgRe.exec(html) || /<image[^>]*xlink:href="([^"]*)"/.exec(html);
    if (imgMatch) {
      const src = imgMatch[1] || imgMatch[2];
      lines.push(`![${path.basename(src)}](${src})`);
    }
    return lines.join('\n');
  }

  if (isNav) {
    lines.push('# 目錄\n');
    const liRe = /<a[^>]*>(.*?)<\/a>/gs;
    let m;
    while ((m = liRe.exec(html)) !== null) {
      const text = stripTags(m[1]).trim();
      if (text) lines.push(`- ${text}`);
    }
    return lines.join('\n');
  }

  // 逐行掃描，按出現順序處理 heading / img / p
  const tokenRe = /<(h[1-3])([^>]*)>(.*?)<\/\1>|<p([^>]*)>(.*?)<\/p>|<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*\/?>/gs;
  let match;
  while ((match = tokenRe.exec(html)) !== null) {
    if (match[1]) {
      // heading
      const level = match[1]; // h1, h2, h3
      const prefix = level === 'h1' ? '# ' : level === 'h2' ? '## ' : '### ';
      const text = stripTags(match[3]).trim();
      if (text) lines.push(`\n${prefix}${text}\n`);
    } else if (match[5] !== undefined) {
      // paragraph
      const raw = match[5];
      // 檢查是不是 footnote 區塊內的 p
      const beforeMatch = html.slice(0, match.index);
      const inFootnote = (beforeMatch.lastIndexOf('<div class="footnote') > beforeMatch.lastIndexOf('</div>'));

      const text = stripTags(raw).trim();
      if (!text) continue;

      if (inFootnote) {
        lines.push(`> ${text}`);
      } else {
        lines.push(`${text}\n`);
      }
    } else if (match[6] !== undefined) {
      // img
      lines.push(`\n![${match[6]}](${match[7]})\n`);
    }
  }

  return lines.join('\n');
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

// main
const outputDir = path.dirname(outputFile);
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

const results: string[] = [];

for (let i = 1; i <= 20; i++) {
  const filename = `Section${String(i).padStart(4, '0')}.xhtml`;
  const filepath = path.join(sectionsDir, filename);

  if (!fs.existsSync(filepath)) {
    console.log(`✗ ${filename} 不存在`);
    break;
  }

  const html = fs.readFileSync(filepath, 'utf-8');
  const md = parseXhtml(html);

  if (md.trim()) {
    results.push(`<!-- ${filename} -->\n${md}`);
    console.log(`✓ ${filename}`);
  } else {
    console.log(`- ${filename} (空內容，跳過)`);
  }
}

fs.writeFileSync(outputFile, results.join('\n\n---\n\n'), 'utf-8');
console.log(`\n輸出: ${outputFile} (${(fs.statSync(outputFile).size / 1024).toFixed(1)} KB)`);
