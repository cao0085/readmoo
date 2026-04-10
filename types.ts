export type FetchType = 'EPUB' | 'PDF';

export interface BookConfig {
  url: string;
  bookname: string;
  outDir: string;
  fetchType: FetchType;
  cdnBase: string;
  filenamePattern: (i: number) => string;
}
