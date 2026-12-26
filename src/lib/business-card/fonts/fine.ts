import type { FaceId } from './faces';

/** Ink creeps into white lines on a colour. A stroke thinner than this fills in, in mm. */
export const FINEST = 0.17;

/**
 * The faces that are printed white, and the size, in points, from which the
 * strokes of nearly all their letters are thick enough.
 */
export const FROM: Partial<Record<FaceId, number>> = {
  ...{ 'zen-700': 8.75, 'sans-jp-700': 10.5, 'sans-sc-700': 10.5 },
  'udmincho-700': 12.75, // the smallest letters of a seal
};

/** The others, after the size they need. Made by scripts/measure-white-strokes.mts. */
const FINE: Partial<Record<FaceId, string>> = {
  'zen-700':
    '9 ♢優壟夐嬶寘寶懾攣攬曩灣疂疊癪簀纛臠薹蘆蘯讀鑾霙霤霪霸靍靏響馨驚髫髯髱髴鴛黻 9.25 『』寳憂攫獲癢窶簣霎霞露霽靈鴦麌鼻鼾﹃﹄ｯ 9.5 匱屬廈彎曇櫃瓊矍稾纜薑藁蠡邉霧霰霾靂鬚鬻鶯鷲鷽黼鼈ｨｭ 9.75 擾矚霻靄顰驀驫鵞鼇ｧｪｫ 10 導攪竈覽邊闃騫鷺 10.25 ‖纂聾膚贋饕＿ｬ 10.5 —齎︱︳｜￣ 10.75 襲饗鬟鬢鶩鷙黌龕 11 鬣 11.25 ⃝♡♧矗鷹鸞 11.5 ♤鬘麝 12 竃釁 12.25 竇 12.5 靨 13 魘 13.75 黶',
  'sans-jp-700':
    '10.75 䑺戄攫膏蘧蠼貜躩醿驀鶱鼉龏 11 ♤♧亶戇玃盦纂讏賡钁颻飄飆驎驫鬌鬛鬜鬝鬟鬠鬣鸑鸞鸞﹃﹄ 11.25 『』亹凟壓懕檿瀆窶竃膚讀麝 11.5 ‖゠㿜䯂矗聾藳蠆躉闐顰飌鬘鷕鷩鷰黻黼龑龒龔龗𧶠聾 11.75 曩盫礱襲鬐鬒鬖鬢鷖齎 12 ♩♫♬♭癴籑纛讋鷇 12.25 ♯藁贗 12.5 ♮籩衋釁鷹龞 13 ⃝⃞襺 13.5 ♪ 13.75 厴廩擪籰靨魘 14 竇藚 14.25 匵 16 饜𰻞 16.5 黶 17.75 𱁬 19 〖〗︗︘ 20 ℮',
  'sans-sc-700':
    '10.75 㶠䉹䖂䘙䚫䢲䤗䦆䨵䬇䬕䮯䮽䰅嚸戄瀆膏藁虌躩闟闣駳驀驐鬹鶭鶳鶿麤黦鼉龏 11 ♤♧㰍䀍䂄䉢䕗䜐䠥䦲䯁䯹䯾䰁䰆䰇䰏䳗䳮䳱䴎䵼亹凟彏戇欔玃盦矡籩纂藑讆貜賡躢钁颻飄驦驫鬉鬊鬌鬛鬜鬠鬣鶱鷿鸄鸑鸞麝鼞﹃﹄ 11.25 『』㐯㔶㯻㱘䄣䘍䭕䯢䰊䰋䰑䳲䳻儥壓嬻懕檿殰毊灁牘犢瓄皾竇繤續膚襩覿讀讏豄賔贕贖鑟靌韇韥鬒鷻鸁鸉麡黷鼍 11.5 ‖゠㿜䆴䖇䮛䮿䯂䰎䳷匵巚濅窶竃聾蠆躉雧顰飁馫驧鷇鷕鷰黲龑龒龔龗 11.75 㸑䕚䖀䢈䰀䰐匷斖曩爨矗礱蠪襲譥鬐鬘鬢鷖鷩麢齎 12 ♩♫♬♭䨊䨶䰒䰖癵盫籄籑讋邍鞷驡鬕鬖鬟 12.25 ♯纛藳贗闅龞 12.5 ♮䕊䢱䰓䰕襺鷹鸗龘 13 ⃝⃞䉡䉵䵵釁鬞鬤鿝 13.5 ♪ 13.75 䨻厴廩擪癛癝籰虋衋靐靨魘麠 14 䕲嬮廪 14.5 鬡齾𰻝𰻞 15 䨺 16 饜 16.5 黶 17.75 𱁬 19 〖〗︗︘ 20 ℮',
  'udmincho-700':
    '13 優匱憂擾瀀礱耰藁蘯蠹贔轟隳饗󠄀驫髢鬆鷙鷲麞龕𩛰 13.25 廩櫽欝󠄁藭髯髻鬂鬻鶿鷟 13.5 䦰䰗竃纛贛饕龔 13.75 纂讋鷖 14 ♮矍籑顰饗髫髱髴鬃鬈鬚 14.25 ♫♬釁鸞 14.5 麝 14.75 厴囂聾闐龗 15.25 匵籩齎 15.5 釁󠄁鬮 15.75 鬜鬝 16 矗鬠 16.25 竇 17 籰鬌 17.25 鬟鬣鬮󠄁鼺 17.75 鬐鬒鬖鬘 18.5 䯂靨饜鬢魘黶 19.25 ™',
};

/** Kana have few strokes, and thick ones: any size will do. */
const KANA = /^[ぁ-ゟァ-ヿ]$/;

/** The least size, in points, at which these letters can be printed white. */
export function leastSize(face: FaceId, letters: readonly string[]): number {
  const dense = letters.filter((letter) => !KANA.test(letter));
  if (!dense.length) return 0;
  let least = FROM[face] ?? 0;
  for (const [, size, fine] of (FINE[face] ?? '').matchAll(/([\d.]+) (\S+)/g))
    if (dense.some((letter) => fine.includes(letter))) least = Number(size);
  return least;
}
