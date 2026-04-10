import type { BookConfig } from './types';

export const AUTH_STATE = './auth.json';

export const books: BookConfig[] = [
  {
    url: 'https://new-read.readmoo.com/mooreader/210391490000101',
    bookname: '精準訂價',
    outDir: 'tests/sections-210391490000101',
    fetchType: 'EPUB',
    cdnBase: 'https://reader.readmoo.com/e/96c6/0d21/8ea21512011cec8129f5568b4c1d1a15f884e84556a8312e6594300ada1ce8fd2b030de1f9127bcaeca2f95bf038ff5bf26684cd1951a06b5009d4bc/full/OEBPS/',
    filenamePattern: (i) => `story-${i}.xhtml`,
  },
];
