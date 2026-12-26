/**
 * Names of people, and what speaks for one: a family name somebody knows, a
 * reading or a spelling that fits, a mail address that agrees.
 */
import { nameInEnglish } from '../english';
import { DEGREE, FACULTY, HONORIFIC, SUFFIX } from '../lines/titles';
import { remembered } from '../remember';
import { isJapanese } from '../text';
import { isBusiness, plainWord } from './kinds';
import {
  FAMILY_NAMES,
  GIVEN_NAME_LETTERS,
  GIVEN_NAMES,
  KANJI_READINGS,
  NAMES_AND_WORDS,
} from './lists';

/** Unpacked when the first name is looked up, and kept. */
const once = <T>(make: () => T): (() => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
const families = once(() => {
  const names = FAMILY_NAMES.split(' ').flatMap((group) => {
    const [first, ...rest] = [...group];
    return rest
      .join('')
      .split(',')
      .map((end) => first + end);
  });
  // 曲渕 is on the list, and 曲淵 is the same family name
  return new Set([...names, ...names.map(usual)]);
});
const [first, last] = [1, 2].map((only) =>
  once(() => new Set(GIVEN_NAME_LETTERS[0] + GIVEN_NAME_LETTERS[only]))
);
const givenNames = once(() => {
  const names = new Set<string>();
  let before = '';
  for (const [, shared, rest] of GIVEN_NAMES.matchAll(/(\d)(\D+)/g))
    names.add((before = before.slice(0, Number(shared)) + rest));
  return names;
});

const wordNames = once(() => new Set(NAMES_AND_WORDS.split(' ')));

/** Other forms of a letter, as families write them: 髙橋, 濵田, 𠮷田. */
const VARIANTS: Record<string, string> = Object.fromEntries(
  [
    ...'髙高﨑崎濵浜濱浜邊辺邉辺齋斎齊斉德徳𠮷吉𡈽土栁柳槗橋桒桑澤沢嶋島嶌島冨富眞真廣広國国櫻桜壽寿瀨瀬賴頼萬万惠恵嚴厳圓円寶宝豐豊關関驒騨靜静鐵鉄鷗鴎曾曽龍竜瀧滝條条榮栄實実學学應応藏蔵龜亀隆隆淸清祐祐神神福福淺浅薮藪蘆芦舩船埜野嶽岳塲場桧檜峯峰篭籠舘館簑蓑渕淵',
  ].reduce<[string, string][]>(
    (pairs, letter, i, all) => (i % 2 ? [...pairs, [all[i - 1], letter]] : pairs),
    []
  )
);
const usual = (name: string): string =>
  [...name.replace(/[\u{E0100}-\u{E01EF}]/gu, '')].map((c) => VARIANTS[c] ?? c).join('');

/** 田ノ上, 田之上 and 田上 are one family name, and so are 保土ヶ谷 and 保土谷. */
const LINKS = ['ノ之乃', 'ヶケヵ', 'ツッ'];
const spellingsOf = (name: string): string[] => {
  const letters = [...name];
  const at = letters.findIndex(
    (c, i) => i > 0 && i < letters.length - 1 && LINKS.some((link) => link.includes(c))
  );
  // 桜ヶ丘 is a place, and 桜丘 a family
  if (at < 0 || /丘$/u.test(name)) return [];
  const link = LINKS.find((one) => one.includes(letters[at])) ?? '';
  return ['', ...link].map((c) => [...letters.slice(0, at), c, ...letters.slice(at + 1)].join(''));
};
export const isFamily = remembered((word: string): boolean => {
  const plain = word.replace(/[\u{E0100}-\u{E01EF}]/gu, '');
  return [plain, usual(plain), ...spellingsOf(usual(plain))].some((one) => families().has(one));
});
/** 竹の内 健一, 井の上 健一: 竹の内 alone is more often a shop. */
export const isFamilyWithNo = (word: string): boolean =>
  /^\p{Script=Han}{1,2}の\p{Script=Han}{1,2}$/u.test(word) && isFamily(word.replace('の', 'ノ'));
/** 千代美, 富士男: two letters of them are a family name, and still nobody is called 美 or 男 alone. */
export const isOnlyGiven = (word: string): boolean =>
  /^\p{Script=Han}{2}[子美郎男夫之介助彦代江枝]$/u.test(word);

const KANA = /^[ぁ-ゖァ-ヺーゝゞヽヾ]+$/;
const HAN = /^[\p{Script=Han}々〆ヶヵ\u{E0100}-\u{E01EF}]+$/u;

/** 不二男, 橘三郎, 末美: whatever they begin with. 電子, 仲介 and 援助 are words. */
const GIVEN_END =
  /(?:[郎朗男夫雄彦之輔美]|[^仲紹媒]介|[^補援互]助|[^電硝菓帽椅格障団餃獅王種原銚茄冊調扇黒面骨様梯拍弟分粒因量性伝胞精利親母父双迷踊売振鳴益逗孫砂杓辛柚厨瓶]子)$/u;

/** Given names of one letter that no longer name on the list begins and ends with. */
const ALONE = new Set(
  '茜郁巌巖弦遊蓉漣汀蕾雫瞳眸稔衛強威静寧勤励壮梢柾渓渉潮嶺麟蛍駆馳響紡綸繭絆紫篤淑悌慈愼斐旺晏晨朔杜榛欣湖爽琥瑞瑶玖甫皐睦磨笙笛粋素絃育臣芭茉莞菖萩蓬詠詢諄輔透錦鏡雛韻駒鮎鳳麒黛鼓璃毬'
);

/** 青葉 工房, 松原 林業: each of these letters is in names, and both of them say what a firm does. */
const NO_GIVEN = /^(?:工房|[工実林農漁鉱]業|茶房|温泉|法律)$/;

/** Whether this can be a Japanese given name: 健一, さくら, 真理子, 絵里ガ is none. */
export function isGiven(word: string): boolean {
  // マリン is somebody, グループ and システム are not
  if (KANA.test(word)) return word.length < 7 && !(word.length > 3 && isBusiness(word));
  if (ALONE.has(word)) return true;
  if (NO_GIVEN.test(word)) return false;
  const letters = [...usual(word)];
  // 北 + 陸テック is nobody
  if (letters.length > 4 || !/^[\p{Script=Han}々ぁ-ゖノ]+$/u.test(word)) return false;
  // 北 + の国から, 林 + の中: the rest of a phrase
  if (/^[のがをへ]\p{Script=Han}|(?:から|まで|なら|より)$/u.test(word)) return false;
  const [begin, end] = [letters[0], letters[letters.length - 1]];
  const isLong = letters.length > 1 && letters.length < 4;
  return (
    (isLong && GIVEN_END.test(usual(word))) ||
    ((KANA.test(begin) || first().has(begin)) && (KANA.test(end) || last().has(end)))
  );
}

/** Family names of one letter that are common. Rare ones begin too many other words: 金融, 工学, 司法. */
const ONE_LETTER = new Set(
  '林森原東南北西関關星堀辻谷岡島嶋浜濱滝瀧沢澤畑泉旭巽柳桂榊楠槙槇椿菅菊橘松梅竹杉榎栗柴萩藤前中上下土石岩城宮堤堺境塙坪峯峰平乾角門錦綾轟鎌鏡鶴嵐梶伴今仲佃俵倉奥岸脇芝荒荻葛蔵虎谷豊赤轟迫野鈴長門間阿部青黒桑桜橋武水江池浅清湯湊源溝潮灘片牧玉盛秦稲窪笠米細船若茂茅菱薄藪表袋花陶隅雪鞍香高鬼鳥鴨鷲鹿麓'
);
/** 恵, 司, 要: a few families are called so, and far more people beside their family's name. */
export const isRatherGiven = (word: string): boolean =>
  [...word].length === 1 && isGiven(word) && !ONE_LETTER.has(word);
/** Where the family name can end in a name without a space: 佐藤健一 after two letters. */
export const splitsOf = remembered((name: string): readonly number[] => {
  const letters = [...name];
  const ends = letters.map((_, i) => i + 1).slice(0, -1);
  return ends
    .filter(
      (end) => (end > 1 || ONE_LETTER.has(letters[0])) && isFamily(letters.slice(0, end).join(''))
    )
    .filter((end) => {
      const rest = letters.slice(end).join('');
      // 黒潮 is a shop as often as somebody
      if (end === 1 && ALONE.has(rest)) return false;
      // 大和システム is nobody
      return isGiven(rest) && !(/^[ァ-ヶー]/.test(rest) && isBusiness(rest));
    });
});

/**
 * The family name in a name without a space, when a list knows where it ends:
 * all of 佐藤, 佐藤 in 佐藤健一, 周 in 周子墨. Nothing when it may end somewhere else.
 */
export function familyIn(name: string, isChinese: boolean): string | undefined {
  if (/[ ・]/.test(name)) return undefined;
  if (isFamily(name) || isFamilyInKana(name)) return name;
  const letters = [...name];
  const ends = splitsOf(name);
  const end = ends[ends.length - 1];
  if (end) {
    // 平原 + かおる and not 平 + 原かおる, but 林田恵 can be 林 + 田恵 as well
    const isOnly = ends.length === 1 || letters.length - end > 1;
    // 北 + 原白秋, only because no list has 白秋
    const isLongest = !letters.some((_, i) => i > end && isFamily(letters.slice(0, i).join('')));
    return isOnly && isLongest ? letters.slice(0, end).join('') : undefined;
  }
  if (!(isChinese ? isChineseName(name) : isKoreanName(name))) return undefined;
  return TWO_LETTERS.exec(name)?.[0] ?? letters[0];
}

/** 健一 is how 佐藤 健一 is called: signed above the block that has all of the name. */
export const isGivenOf = (word: string, name: string): boolean =>
  !/[ ・]/.test(word) &&
  (/^[^ ・]+[ ・]([^ ・]+)$/.exec(name)?.[1] === word ||
    splitsOf(name).some((end) => [...name].slice(end).join('') === word));

/** 健一, 佐藤, Marcus and M. Ellery are what the whole name says already. */
export function isPartOf(short: string, name: string): boolean {
  if (isJapanese(short))
    return (
      isJapanese(name) && (isGivenOf(short, name) || (isFamily(short) && name.startsWith(short)))
    );
  const plain = (text: string) => nameWords(text).map((word) => plainWord(word));
  const [words, all] = [plain(short), plain(name)];
  return (
    words.length > 0 &&
    words.every((word) =>
      all.some((other) => other === word || (/^\p{L}\.?$/u.test(word) && other[0] === word[0]))
    )
  );
}

/** 蛯名夢柳: a family name of two letters somebody knows, and behind it only letters of given names. */
export const isLikeAName = remembered((name: string): boolean => {
  const letters = [...usual(name)];
  if (letters.length < 3 || letters.length > 5 || !HAN.test(name)) return false;
  return [2, 3].some((end) => {
    const rest = letters.slice(end);
    const isFit =
      rest.length > 0 && rest.length < 4 && rest.every((c) => first().has(c) || last().has(c));
    return isFit && isFamily(letters.slice(0, end).join(''));
  });
});

/** Family names from abroad as they are written here. A shop is seldom called like one of these. */
const FAMILY_IN_KANA = new Set(
  (
    'スミス ジョンソン ウィリアムズ ウイリアムズ ウィリアムス ジョーンズ ミラー デイビス デービス デイヴィス ガルシア ロドリゲス ウィルソン マルティネス アンダーソン テイラー テーラー トーマス ヘルナンデス マーティン ' +
    'ジャクソン トンプソン トンプスン ロペス ゴンザレス ゴンサレス ハリス クラーク ルイス ロビンソン ウォーカー ペレス サンチェス スコット アダムス ネルソン ラミレス キャンベル ミッチェル ロバーツ フィリップス エバンス エヴァンス ' +
    'ターナー トーレス コリンズ エドワーズ スチュワート フローレス モリス グエン マーフィー リベラ ロジャース モーガン ピーターソン ベイリー ケリー ハワード ラモス コックス リチャードソン ワトソン ブルックス ジェームズ ベネット ' +
    'メンドーサ ヒューズ アルバレス サンダース パテル マイヤーズ フォスター シルバ サントス オリベイラ ソウザ ペレイラ フェルナンデス フェレイラ ミュラー シュミット シュナイダー フィッシャー ウェーバー マイヤー ワーグナー ベッカー ' +
    'シュルツ ホフマン デュボワ ルフェーブル ベルナール ロッシ ルッソ エスポジト ビアンキ イワノフ ペトロフ コワルスキー ノヴァク クルス レイエス バウティスタ カストロ ディアス モラレス グティエレス オルティス チャン ファム ホアン'
  ).split(' ')
);
export const isFamilyInKana = (word: string): boolean => FAMILY_IN_KANA.has(word);
/** First names from abroad as they are written here, and hardly any shop is called like one of them. */
const FIRST_IN_KANA = new Set(
  (
    'マイケル ジェームズ ロバート デイビッド デビッド デイヴィッド デヴィッド ウィリアム リチャード ジョセフ トーマス チャールズ クリストファー ダニエル マシュー アンソニー アンドリュー ドナルド スティーブン スティーヴン スティーブ ケネス ' +
    'ケビン ケヴィン ブライアン ジョージ エドワード ロナルド ティモシー ジェイソン ジェフリー ライアン ジェイコブ ニコラス エリック ジョナサン ジャスティン ブランドン サミュエル グレゴリー アレクサンダー アレックス レイモンド パトリック デニス ' +
    'ジェリー タイラー アーロン ヘンリー ダグラス ピーター ネイサン アーサー ローレンス ショーン アルバート ガブリエル ヴィンセント フィリップ ジョニー トム トニー マイク クリス ニック ティム カルロス ミゲル パウロ ペドロ マルコ ' +
    'ジェニファー エリザベス スーザン ジェシカ ナンシー マーガレット アシュリー キンバリー エミリー ミシェル メリッサ ステファニー シンシア キャサリン アンジェラ パメラ ニコール サマンサ クリスティーン クリスティーナ レイチェル キャロライン ジャネット アネット メーガン'
  ).split(' ')
);
export const isFirstInKana = (word: string): boolean => FIRST_IN_KANA.has(word);
/** The families most people of this country belong to, as they sound: さとう, スズキ. */
const USUAL_IN_KANA = new Set(
  (
    'さとう すずき たかはし たなか いとう わたなべ やまもと なかむら こばやし かとう よしだ やまだ ささき やまぐち まつもと いのうえ きむら はやし さいとう しみず やまざき やまさき もり いけだ はしもと あべ いしかわ やました ' +
    'なかじま いしい おがわ まえだ おかだ はせがわ ふじた ごとう こんどう むらかみ えんどう あおき さかもと ふくだ おおた にしむら ふじい かねこ おかもと ふじわら なかの みうら はらだ まつだ なかがわ たけうち おの たむら ' +
    'なかやま わだ いしだ もりた うえだ はら しばた さかい くどう よこやま みやざき みやもと うちだ たかぎ あんどう たにぐち おおの まるやま いまい こうの ふじもと むらた たけだ うえの すぎやま ますだ おおつか ひらの ちば ' +
    'まつお すがわら きくち くぼ のむら こじま さくらい いわさき さの きのした まつい のぐち まつおか こまつ まつうら ほんだ くぼた はっとり かわぐち やぎ くまがい はまだ あらい おおしま ますだ ばば しまだ ひぐち ほり'
  ).split(' ')
);
/** さとう, スズキ, スミス: a family in kana. */
export const isFamilyAsSaid = (word: string): boolean =>
  USUAL_IN_KANA.has(hiragana(word)) || isFamilyInKana(word);
/** The same, and ひなた and みどり: what somebody is called, and a shop just as well. */
export function isNameInKana(word: string): boolean {
  if (!/^(?:[ぁ-ゖー]{2,5}|[ァ-ヶー]{2,8})$/.test(word) || isBusiness(word)) return false;
  const said = inLatin(word);
  return isFamilyAsSaid(word) || isGivenInLatin(said) || isAlsoAWord(said);
}

/** Given names that are a rank or a job as well. */
export const isAlsoTitle = (word: string): boolean => /^(?:博士|主税|武士|監物)$/.test(word);
/** さとう → Sato, as well as somebody can say. */
export const inLatin = (kana: string): string => nameInEnglish(kana, kana) ?? '';

export const isGivenInLatin = (word: string): boolean => {
  const plain = plainWord(word);
  return (
    givenNames().has(plain) ||
    (plain.includes('-') && plain.split('-').every((w) => givenNames().has(w)))
  );
};

/** Rose, Hunter, Luna: a given name, and just as often the name of a shop. */
export const isAlsoAWord = (word: string): boolean => wordNames().has(plainWord(word));

// ---- names in Chinese, Korean and Vietnamese

const CHINESE = new Set(
  '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤' +
    '張劉陳楊黃趙吳孫馬羅鄭謝許韓馮鄧蕭葉蘇呂盧鍾譚陸賈韋鄒閻龍賀顧龔萬錢嚴湯莊詹施柯洪翁連簡塗游賴'
);
const TWO_LETTERS =
  /^(?:欧阳|歐陽|司马|司馬|上官|诸葛|諸葛|东方|東方|皇甫|慕容|令狐|司徒|남궁|황보|제갈|선우|독고|사공|서문)/;
/** 王小明, 陈 伟, 歐陽 娜: a Chinese name, if the text is Chinese. */
export function isChineseName(name: string): boolean {
  const word = name.replace(/ /g, '');
  if (!HAN.test(word)) return false;
  const length = [...word].length;
  return TWO_LETTERS.test(word) ? length < 5 : CHINESE.has(word[0]) && length > 1 && length < 4;
}
/** 김민준, 남궁 민수 */
export const isKoreanName = (name: string): boolean =>
  /^(?:[김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민나진지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용] ?[가-힣]{1,2}|(?:남궁|황보|제갈|선우|독고|사공|서문) ?[가-힣]{1,2})$/u.test(
    name
  );
const FAMILY_IN_LATIN = new Set(
  (
    'nguyen tran le pham hoang huynh phan vu vo dang bui do ho ngo duong ly dinh trinh ' +
    'kim lee park choi jung jeong kang cho yoon yun jang lim han oh seo shin kwon hwang ahn song yoo hong jeon ko moon yang son bae baek heo nam ' +
    'wang li zhang liu chen huang zhao wu zhou xu sun ma zhu hu guo he lin gao luo zheng liang xie tang deng cao peng zeng xiao tian dong yuan pan jiang cai yu ye cheng su lu ding ren shen yao cui zhong tan fan jin shi liao xia fu fang zou xiong meng qin bai qiu ' +
    'tsai hsu hsieh chang tseng hsiao chiang chou chien kuo hsueh tsao chiu hsiung lai yeh chuang ' +
    'chan wong cheung lau leung ng lam chow tsang kwok tam poon tse yip fung tsui mak yeung yuen siu hui ' +
    'goh koh teo yeo chua toh seah ang wee quek soh chong foo chin gan heng loh ooi khoo cheah chew teoh yap liew neo tay chia phua ong lim ' +
    'patel singh kumar sharma gupta khan shah das rao reddy nair iyer mehta joshi verma chaudhary ali ahmed hossain rahman islam begum'
  ).split(' ')
);

// ---- names in Latin letters

const LETTER = "[\\p{L}\\p{M}.'’‘`-]";
const LATIN = RegExp(`^\\p{Lu}${LETTER}*(?: ${LETTER}+){0,6}$`, 'u');
/** Little words inside a name: Ludwig van der Berg, María de la Cruz. */
const PARTICLE =
  /^(?:van|von|der|den|de|del|della|di|da|do|dos|das|du|la|le|las|los|ten|ter|zu|zur|af|av|bin|ibn|binti|bint|al|el|y|e|i|und|san|st\.?|mac|mc|o)$/i;

/** La Rosa, The Alma: a shop's name begins with one, and hardly ever somebody's. */
export const ARTICLE =
  /^(?:the|a|an|la|le|les|el|los|las|il|lo|i|gli|der|die|das|het|de|den|det|o|os|as|l['’].+)$/i;

/** Its words without Dr. and PhD. */
export const nameWords = (name: string): string[] =>
  name
    .split(/[ ,]+/)
    .filter(
      (word) => word && ![HONORIFIC, FACULTY, DEGREE, SUFFIX].some((known) => known.test(word))
    );

/** Two to five capitalised words, no digits: this can be somebody's name. */
export function isLatinName(name: string): boolean {
  const plain = nameWords(name.replace(/,(?= )/g, '')).join(' ');
  if (!LATIN.test(plain)) return false;
  const words = plain.split(' ');
  // María del Carmen de la Fuente Robledo
  if (words.filter((word) => !PARTICLE.test(word)).length > 5) return false;
  return words.every(
    (word) =>
      /^\p{Lu}/u.test(word) || PARTICLE.test(word) || /^(?:al|el|d|l)['’-]\p{Lu}/iu.test(word)
  );
}

const SYLLABLES =
  /^(?:(?:[kgnhbpmr]y|[kgszdnhbpmrjf]|sh|ch|ts|t|y|w|kk|ss|ssh|tt|cch|tch|pp|tts)?[aiueo](?:h(?![aiueoy]))?|n(?![aiueoy])|m(?=[bpm]))+$/;
const NO_SYLLABLE =
  /(?:^|[^sct])h?(?:si|tu|zi|hu)|t[iu]|(?<!s|c)hu|d[iu]|w[iueo]|y[ie]|f[aieo]|j[e]|l|q|v|x|c(?!h|ch)/;
/** Kenichi, Ohno, Shinnosuke: written the way Japanese is in Latin letters. */
export const isRomaji = (word: string): boolean => {
  const plain = plainWord(word).replace(/['-]/g, '');
  return (
    plain.length > 1 &&
    SYLLABLES.test(plain) &&
    !NO_SYLLABLE.test(plain.replace(/tsu|chi|shi/g, ''))
  );
};
const PINYIN =
  /^(?:(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ang|eng|ing|ong|ian|iao|uan|uai|an|en|in|un|ai|ei|ao|ou|ia|ie|iu|ua|ui|uo|ue|er|a|e|i|o|u|v))+$/;
export const isPinyin = (word: string): boolean =>
  PINYIN.test(plainWord(word).replace(/['-]/g, ''));

/** One spelling for all of them: Satoh, Satou and Satō are sato; Mitsu is mitu. */
const sound = (word: string): string =>
  plainWord(word)
    .replace(/[^a-z]/g, '')
    .replace(/oh(?![aiueoy])|ou|oo/g, 'o')
    .replace(/uu/g, 'u')
    .replace(/ts?u/g, 'tu')
    .replace(/sh?i/g, 'si')
    .replace(/sh/g, 'sy')
    .replace(/chi/g, 'ti')
    .replace(/ch/g, 'ty')
    .replace(/f/g, 'h')
    .replace(/ji|zi|di/g, 'zi')
    .replace(/jy?/g, 'zy')
    .replace(/m(?=[bmp])/g, 'n')
    .replace(/l/g, 'r')
    .replace(/([bcdghkmprstz])\1/g, '$1');

/** What a reading in kana sounds like, word by word: さとう けんいち → sato, keniti. */
const soundsOf = (reading: string): string[] | undefined => {
  const parts = reading.split(/[ ・]+/).filter(Boolean);
  const said = parts.map((part) => nameInEnglish(part, part));
  return said.every((word) => word !== undefined) ? said.map((word) => sound(word!)) : undefined;
};

/** Whether a name in Latin letters is this reading: さとう けんいち, Kenichi SATO. Undefined when nobody can tell. */
export function isSaid(reading: string, latin: string): boolean | undefined {
  const sounds = soundsOf(reading);
  const words = nameWords(latin).map(sound);
  // ジェームズ・ウィルソン is James Wilson, and Nagare is where he works. Kanji say nothing here.
  if (!sounds)
    return /[^ぁ-ゖァ-ヺー・=＝ ]/.test(reading) || isNearTo(firstOf(reading), words)
      ? undefined
      : false;
  const isExact =
    sounds.length === 1
      ? words.join('') === sounds[0] || [...words].reverse().join('') === sounds[0]
      : sounds.every((one) => words.includes(one));
  // ハンナ・ヨハンソン and Hanna Johansson, which could be Japanese as well
  const isForeign = /^[ァ-ヺー]+[・=＝]/.test(reading) && sounds.some((one) => words.includes(one));
  const isJapan = !/[ァ-ヺ]/.test(reading) || nameWords(latin).every(isRomaji);
  if (isExact || (isJapan && !isForeign)) return isExact;
  // ジョン・スミス for John Smith: kana only come near, but not to other first letters
  return isNearTo(sounds, words) ? undefined : false;
}
const isNearTo = (sounds: readonly string[], words: readonly string[]): boolean => {
  const [said, written] = [sounds, words].map((list) => list.map(([c]) => FIRST[c] ?? c));
  return said.some((c) => written.includes(c));
};
/** How each word begins: ジェームズ・ウィルソン → zi, u. */
const firstOf = (reading: string): string[] =>
  reading
    .split(/[ ・=＝]+/)
    .filter(Boolean)
    .map(([first]) => sound(nameInEnglish(first, first) ?? (first === 'ヴ' ? 'v' : '')));
/** First letters that kana don't tell apart: Charles is チャールズ, George ジョージ, Victor ビクター. */
const FIRST: Record<string, string> = {
  ...{ c: 'k', q: 'k', g: 'z', j: 'z', s: 'z', x: 'z', t: 't', d: 't' },
  ...{ f: 'h', p: 'h', b: 'h', v: 'h', w: 'u', y: 'i' },
};

// ---- how kanji are read

const readings = once(() => {
  const said = new Map<string, string[]>();
  for (const group of KANJI_READINGS.split(' ')) {
    const at = group.search(/[ぁ-ゖ]/);
    const sounds = group.slice(at).split(',').map(soundOf);
    for (const letter of group.slice(0, at)) said.set(letter, sounds);
  }
  return said;
});
/** はっ, とう → ha, to: the same spelling as names in Latin letters get here. */
const soundOf = (kana: string): string => sound(nameInEnglish(kana, kana) ?? '');
/** Whole names that are read in a way none of their kanji is. */
const OWN_WAY = once(
  () =>
    new Map(
      (
        '服部はっとり 長谷川はせがわ 長谷部はせべ 長谷はせ 東海林しょうじ 和泉いずみ 桐生きりゅう 日向ひゅうが,ひなた 綾小路あやのこうじ 勅使河原てしがわら 西園寺さいおんじ 島袋しまぶくろ 喜屋武きゃん ' +
        '万代ばんだい,もず 早乙女さおとめ 五月女そうとめ,さおとめ 日下部くさかべ 日下くさか 小鳥遊たかなし 海老原えびはら 海老名えびな 海老沢えびさわ 春日かすが 飛鳥あすか 大和やまと 大和田おおわだ 武蔵むさし 河内かわち,こうち ' +
        '伊達だて 仁科にしな 三枝さえぐさ,みえだ 我妻わがつま,あがつま 妹尾せのお,せお 土方ひじかた 土師はじ 十河そごう 熊谷くまがい,くまがや 神戸かんべ,かんど 立花たちばな 橘たちばな 越智おち 行方なめかた 生田目なまため 渡会わたらい ' +
        '百々どど,もも,ももど,どうどう 宇都宮うつのみや 安孫子あびこ 五十嵐いがらし 五十川いそがわ,いかがわ 百目鬼どうめき 百瀬ももせ 一二三ひふみ 八重樫やえがし 八木やぎ,やつぎ 七夕たなばた 四月一日わたぬき 八月一日ほづみ 栗花落つゆり 設楽したら 財前ざいぜん 雑賀さいか,さいが 錦織にしこり,にしきおり 服巻はらまき ' +
        '大翔はると,ひろと,やまと 陽葵ひまり 陽菜ひな,はるな,ひなの 結愛ゆあ,ゆめ 心愛ここあ 明日香あすか 明日菜あすな 百合ゆり 小百合さゆり 百合子ゆりこ 五月さつき 弥生やよい 七海ななみ 向日葵ひまわり,ひまり 美桜みお 香里かおり 仁美ひとみ 陽向ひなた 陽翔はると 陸斗りくと 海斗かいと 小夜子さよこ 小夜さよ 乙女おとめ 初音はつね 皐月さつき 雪乃ゆきの 詩織しおり 沙織さおり 香織かおり 伊織いおり 飛鳥あすか 蒼空そら 希空のあ 月ゆえ,るな,つき'
      )
        .split(' ')
        .map((entry): [string, string[]] => {
          const at = entry.search(/[ぁ-ゖ]/);
          return [entry.slice(0, at), entry.slice(at).split(',').map(soundOf)];
        })
    )
);
/** 山 + 崎 is yamasaki and yamazaki. */
const VOICED: [RegExp, string][] = [
  [/^sy|^ty/, 'zy'],
  [/^tu/, 'zu'],
  [/^ti/, 'zi'],
  [/^k/, 'g'],
  [/^s/, 'z'],
  [/^t/, 'd'],
  [/^h/, 'b'],
  [/^h/, 'p'],
];

/** Whether this word can sound like that. Undefined when nobody knows one of its kanji. */
export function canSound(word: string, said: string): boolean | undefined {
  const target = sound(said);
  if (OWN_WAY().get(word)?.includes(target)) return true;
  // kana sound as they are, kanji in some of several ways
  const parts = [...usual(word).matchAll(/[ぁ-ゖァ-ヺー]+|./gu)].map(([part]) => part);
  const options = parts.map((part, i) =>
    KANA.test(part) && !/^[ヶケノ]$/.test(part)
      ? [soundOf(part)]
      : ({ ヶ: ['ga', 'ka'], ケ: ['ga', 'ka'], ノ: ['no'] }[part] ??
        readings().get(part === '々' ? parts[i - 1] : part))
  );
  if (!target || options.some((sounds) => !sounds?.length)) return undefined;
  const fits = (i: number, from: number): boolean => {
    if (i === options.length) return from === target.length;
    return options[i]!.some((one) => {
      const forms = [
        one,
        ...(i ? VOICED.filter(([sign]) => sign.test(one)) : []).map(([sign, voiced]) =>
          one.replace(sign, voiced)
        ),
      ];
      if (forms.some((form) => target.startsWith(form, from) && fits(i + 1, from + form.length)))
        return true;
      // hiro + umi is written hiroumi, and that is hiromi here; tomo + o is tomo, kawa + ai kawai
      const last = target[from - 1];
      const isOneSound = !!i && (one[0] === last || (last === 'o' && one[0] === 'u'));
      return (
        isOneSound && target.startsWith(one.slice(1), from) && fits(i + 1, from + one.length - 1)
      );
    });
  };
  return fits(0, 0);
}

/** The words of a name, or where it can be divided when nothing divides it. */
const partsOf = (name: string): string[][] => {
  const words = name.split(/[ ・]/).filter(Boolean);
  if (words.length > 1) return [words];
  const splits = splitsOf(name).map((end) => cutAt(name, end));
  return splits.length ? splits : [[name], ...halvesOf(name)];
};
const cutAt = (name: string, end: number): string[] => {
  const letters = [...name];
  return [letters.slice(0, end).join(''), letters.slice(end).join('')];
};
const KANJI = '[\\p{Script=Han}々〆ヶヵノ\\u{E0100}-\\u{E01EF}]';
const SHAPE = RegExp(
  `^(?:${KANJI}{2,7}|[ぁ-ん]{1,4}${KANJI}{1,3}|${KANJI}{1,4}(?:[ぁ-ん]{1,4}|[ァ-ヶー]{2,5})|(?:${KANJI}{1,4}|[ぁ-ん]{1,4})[ ・](?:${KANJI}|[ぁ-んァ-ヶー]){1,6})$`,
  'u'
);
/** It has the length and the letters of a Japanese name: 栗田谷芝喜松, さだ吟光. */
export const canBeAName = (text: string): boolean => SHAPE.test(text);
/** The two words of a name, or every way to make two of one. */
const halvesOf = (name: string): string[][] => {
  const words = name.split(/[ ・]/).filter(Boolean);
  if (words.length > 1) return words.length === 2 ? [words] : [];
  return [...name].slice(1).map((_, i) => cutAt(name, i + 1));
};

/**
 * How much a spelling or a reading in two words speaks for kanji that no list
 * has as a name: 2 when both halves can sound like that (久瀬信二郎, Shinjiro
 * Kuze), 1 when one of them can. `isTurned`: with the given name in front, as
 * nobody writes a company.
 */
export function heardIn(name: string, said: string): { points: 0 | 1 | 2; isTurned: boolean } {
  const words = isKana(said)
    ? said.split(/[ ・]+/).map((word) => nameInEnglish(word, word) ?? '')
    : nameWords(said);
  const best = { points: 0 as 0 | 1 | 2, isTurned: false };
  if (words.filter((word) => word.length > 1).length !== 2 || words.length !== 2) return best;
  const isOneWord = !/[ ・]/.test(name);
  // 大和システム, 霧谷原リオ: no part of these may sound like something else
  const isMixed = isOneWord && /[ァ-ヶー]$/.test(name);
  for (const halves of halvesOf(name))
    for (const isTurned of [true, false]) {
      const spoken = isTurned ? [words[1], words[0]] : words;
      const fits = halves.map((half, i) => canSound(half, spoken[i]));
      // of a name in one word a single letter may sound like anything, unless nobody can read the rest
      const isHeard = halves.some(
        (half, i) => fits[i] && (!isOneWord || [...half].length > 1 || fits[1 - i] === undefined)
      );
      const isOther = isMixed && fits.includes(false);
      const points = fits.every(Boolean) ? 2 : isHeard && !isOther ? 1 : 0;
      if (points > best.points) Object.assign(best, { points, isTurned });
    }
  return best;
}

/** 親王塚 愛雄, Yoshio Shinnozuka: read in a way of their own, but both begin or end alike. */
export function isAlike(name: string, latin: string): boolean {
  const words = nameWords(latin).map(sound);
  if (words.length !== 2) return false;
  const soundsLike = (half: string, said: string): boolean => {
    const letters = [...usual(half)];
    const of = (letter: string) =>
      KANA.test(letter) ? [soundOf(letter)] : (readings().get(letter) ?? []);
    return (
      of(letters[0]).some((one) => one.length > 1 && said.startsWith(one)) ||
      of(letters[letters.length - 1]).some((one) => said.endsWith(one))
    );
  };
  return halvesOf(name).some(
    ([family, given]) => soundsLike(family, words[1]) && soundsLike(given, words[0])
  );
}

/**
 * Whether one of these words is how a part of the name sounds: Sato for 佐藤 健一.
 * False when no part of it can sound like any of them, undefined when nobody knows.
 */
function agrees(name: string, words: readonly string[]): boolean | undefined {
  const answers = partsOf(name).flatMap((parts) =>
    parts.flatMap((part) => words.map((word) => canSound(part, word)))
  );
  if (answers.includes(true)) return true;
  return answers.includes(undefined) ? undefined : false;
}

/** The families of Korea, as they are spelled and as they sound: 朴 志勲, PARK Jihoon, パク・ジフン. */
const KOREAN = new Map(
  (
    '金 kim gim キム,李 lee yi rhee イ リ,朴 park pak bak パク,崔 choi choe チェ,鄭 jung jeong chung チョン,姜 kang gang カン,趙 cho jo チョ,尹 yoon yun ユン,張 jang chang チャン,林 lim im イム リム,韓 han ハン,呉 oh オ,徐 seo suh ソ,申 shin sin シン,権 kwon gwon クォン,黄 hwang ファン,安 ahn an アン,' +
    '宋 song ソン,柳 yoo ryu yu ユ リュ,洪 hong ホン,全 jeon jun チョン,高 ko go koh コ,文 moon mun ムン,梁 yang ヤン,孫 son sohn ソン,裴 bae pae ペ,白 baek paik ペク,許 heo hur huh ホ,南 nam ナム,盧 noh roh ノ,河 ha ハ,郭 kwak クァク,成 sung seong ソン,車 cha チャ,朱 joo ju チュ,禹 woo ウ,具 koo gu ク,閔 min ミン,兪 yoo yu ユ,羅 na ra ナ'
  )
    .split(',')
    .map((line) => line.split(' '))
    .map(([letter, ...said]) => [letter, said])
);
/** 李 俊傑, LI Junjie: spelled the way of the family, however it is read in this country. */
export const isSpelledAbroad = (name: string, said: string): boolean => {
  const isKorean = (words: readonly string[]) => {
    const family = KOREAN.get([...name][0]) ?? [];
    return words.length < 4 && words.some((word) => family.includes(plainWord(word)));
  };
  if (isJapanese(said)) return said.includes('・') && isKorean(said.split('・'));
  const words = nameWords(said).filter((word) => word.length > 1);
  if (isKorean(words)) return true;
  return (
    isChineseName(name) &&
    words.length < 4 &&
    words.some((word) => FAMILY_IN_LATIN.has(plainWord(word))) &&
    words.every(
      (word) => isPinyin(word) || isGivenInLatin(word) || FAMILY_IN_LATIN.has(plainWord(word))
    )
  );
};
/** Whether a line in Latin letters can be how this name in Japanese or Chinese letters is spelled. */
export function isSpelling(name: string, latin: string, reading?: string): boolean {
  if (!isLatinName(latin)) return false;
  const said = reading ? isSaid(reading, latin) : undefined;
  if (said !== undefined) return said;
  const words = nameWords(latin).filter((word) => word.length > 1);
  if (!words.length) return false;
  const [parts, count] = [name.split(/[ ・]/).filter(Boolean), words.length];
  if (/\p{Script=Hangul}/u.test(name)) return count > 1 && count < 4;
  if (KANA.test(name.replace(/[ ・=＝]/g, ''))) return count >= parts.length;
  const isChinese = isChineseName(name) && !parts.some(isFamily);
  if (isChinese)
    return (
      count < 4 && words.some((word) => FAMILY_IN_LATIN.has(plainWord(word)) || isPinyin(word))
    );
  const known = agrees(name, words) || heardIn(name, latin).points > 0 || undefined;
  if (known) return true;
  if (agrees(name, words) === false) return false;
  // 佐藤 エミリー is Emily Sato: one of the two is Japanese in any case
  const romaji = words.filter(isRomaji).length;
  if (romaji === count) return count === 2 || count === parts.length;
  return romaji > 0 && words.some(isGivenInLatin) && /[ァ-ヺ]/.test(name);
}

/**
 * Whether kana can be how a name is read: 佐藤 健一, さとう けんいち. Right behind
 * the name in brackets the number of letters is enough, because some names are
 * read in a way of their own: 小鳥遊（たかなし）.
 */
export function isReading(name: string, kana: string, isBeside = false): boolean {
  if (!/^[ぁ-ゖァ-ヺーゝゞヽヾ・=＝ ]+$/.test(kana)) return false;
  const [written, read] = [name, kana].map((text) => text.split(/[ ・=＝]+/).filter(Boolean));
  // in Latin letters every word has a reading of its own
  if (!isJapanese(name)) return read.length > 1 || written.length === 1;
  const fits = (word: string, said: string) => {
    if (KANA.test(word)) return hiragana(word) === hiragana(said);
    const count = [...usual(word)].length;
    return said.length >= count && said.length <= 4 * count + 1;
  };
  const isLong =
    written.length === read.length
      ? written.every((word, i) => fits(word, read[i]))
      : (written.length === 1 || read.length === 1) && fits(written.join(''), read.join(''));
  if (!isLong) return false;
  if (isBeside) return true;
  const known =
    written.length === read.length
      ? written.map((word, i) => canSound(word, soundOf(read[i])))
      : [canSound(written.join(''), soundOf(read.join('')))];
  // 雲母坂栄司, きららざか えいじ: a family may be read in a way of its own
  if (read.length === 2 && heardIn(name, kana).points) return true;
  if (known.includes(false)) return false;
  if (known.includes(true)) return true;
  // nobody knows how these are read: as many words, and all in the same kana
  const isOneKind = /^[ぁ-ゖーゝゞ ・]+$/.test(kana) || /^[ァ-ヺーヽヾ ・]+$/.test(kana);
  return isOneKind && written.length === read.length && read.length > 1;
}
const hiragana = (kana: string): string =>
  kana.replace(/[ァ-ヶヽヾ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Whether a mail address is this person's: k.sato, hanako, suzuki-h. */
export function isMailOf(mail: string, latin: string): boolean {
  const box = plainWord(mail.split('@')[0]);
  const parts = box.split(/[^a-z]+/).filter(Boolean);
  const words = nameWords(latin).map((word) => plainWord(word).replace(/[^a-z]/g, ''));
  const long = words.filter((word) => word.length > 2);
  const all = parts.join('');
  if (long.some((word) => parts.includes(word) || sounds(parts, word))) return true;
  // ksato, satok, kenichis
  return long.some((word) =>
    words.some(
      (other) =>
        other !== word &&
        [other[0] + word, word + other[0], other + word, word + other].includes(all)
    )
  );
}
const sounds = (parts: readonly string[], word: string): boolean =>
  parts.some((part) => sound(part) === sound(word));

/** The same for a name in kanji: k.sato@…, satok@…, satokenichi@… for 佐藤 健一. */
export function isMailOfKanji(mail: string, name: string): boolean {
  // 大和システム, info-yamato@…
  if (!/[ ・]/.test(name) && /[ァ-ヶー]$/.test(name) && !splitsOf(name).length) return false;
  const parts = plainWord(mail.split('@')[0])
    .split(/[^a-z]+/)
    .filter((part) => part.length > 2);
  // of a name nobody can divide, two letters or more have to sound like the address
  const isCertain = /[ ・]/.test(name) || splitsOf(name).length > 0;
  return partsOf(name).some(([family, given = '']) => {
    const is = (word: string, said: string) =>
      !!word &&
      said.length > (isCertain ? 2 : 3) &&
      (isCertain || [...word].length > 1) &&
      !!canSound(word, said);
    const isBoth = (all: string) =>
      [...all].some((_, i) => {
        const [one, two] = [all.slice(0, i), all.slice(i)];
        return (is(family, one) && is(given, two)) || (is(given, one) && is(family, two));
      });
    return parts.some(
      (part) =>
        is(family, part) ||
        is(given, part) ||
        // ksato and satok, but not a mere two letters more
        (part.length > 4 && (is(family, part.slice(1)) || is(family, part.slice(0, -1)))) ||
        isBoth(part)
    );
  });
}

/** Whether a mail address agrees with a reading: さとう けんいち, k.sato@… */
export const isMailRead = (mail: string, reading: string): boolean => {
  const said = nameInEnglish(reading, reading);
  return !!said && isMailOf(mail, said);
};

export const isFamilyInLatin = (word: string): boolean => FAMILY_IN_LATIN.has(plainWord(word));
export const isKana = (text: string): boolean => /^[ぁ-ゖァ-ヺーゝゞヽヾ・=＝ ]+$/.test(text);
