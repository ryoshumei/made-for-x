import type { Reading } from '../signature';
import { fold } from '../text';

/** Words that say what follows. They are known, and not worth a line of their own. */
const LABELS = new Set(
  (
    'tel fax mail e-mail e m t f w url web 携帯 電話 電話番号 电话 手机 手機 邮箱 代表 会社 会社名 部署 役職 ' +
    '名前 氏名 フリガナ 住所 メールアドレス ホームページ 本社 担当 github フリーダイヤル ' +
    '所属 屋号 携 帯 メール 本社工場 phone mobile mob ph p hp did ddi direct telefon tél site mailto whatsapp đt at'
  ).split(' ')
);

/** Words of the text that are neither read, nor listed as unread, nor a label. */
export function dropped(text: string, { at, rest }: Reading): string[] {
  const seen = new Uint8Array(text.length);
  for (const [from, to] of [...Object.values(at).flat(), ...rest.map((piece) => piece.at)])
    seen.fill(1, from, to);
  const unseen = [...text].length && text.replace(/[^\n]/g, (c, i: number) => (seen[i] ? '\n' : c));
  return (fold(unseen || '').match(/[\p{L}\p{N}]+(?:-[\p{L}]+)?/gu) ?? []).filter(
    (word) => !LABELS.has(word.toLowerCase())
  );
}
