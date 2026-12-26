/** Signatures of people who don't exist, with addresses and numbers that lead nowhere. */
export const EXAMPLES = [
  {
    name: '会社員',
    text: `株式会社みほん / Mihon Inc.
営業部 課長
佐藤 健一 (Kenichi Sato)
〒150-0041 東京都渋谷区神南0-0-0 3F
TEL 03-0000-0000 / 携帯 090-0000-0000
k.sato@example.co.jp
https://example.co.jp`,
  },
  {
    name: 'フリーランス',
    text: `林 さくら / Sakura Hayashi
イラストレーター
sakura@example.com
https://sakura.example.com`,
  },
  {
    name: '海外の名前',
    text: `陳 美玲（チェン・メイリン）
Chen Meiling
エンジニア
080-0000-0000
mei@example.com`,
  },
] as const;

export const isExample = (text: string): boolean => EXAMPLES.some((one) => one.text === text);
