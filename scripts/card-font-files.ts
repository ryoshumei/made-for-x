/** Where each face's original font file sits inside node_modules. */
import type { FaceId } from '../src/lib/business-card/fonts/faces';

const file = (family: string, weight: string, name: string) =>
  `@expo-google-fonts/${family}/${weight}/${name}_${weight}.ttf`;

export const FONT_FILES: Record<FaceId, string> = {
  'albert-400': file('albert-sans', '400Regular', 'AlbertSans'),
  'albert-500': file('albert-sans', '500Medium', 'AlbertSans'),
  'albert-800': file('albert-sans', '800ExtraBold', 'AlbertSans'),
  'manrope-400': file('manrope', '400Regular', 'Manrope'),
  'manrope-500': file('manrope', '500Medium', 'Manrope'),
  'manrope-800': file('manrope', '800ExtraBold', 'Manrope'),
  'garamond-500': file('eb-garamond', '500Medium', 'EBGaramond'),
  'garamond-600': file('eb-garamond', '600SemiBold', 'EBGaramond'),
  'zen-400': file('zen-kaku-gothic-new', '400Regular', 'ZenKakuGothicNew'),
  'zen-500': file('zen-kaku-gothic-new', '500Medium', 'ZenKakuGothicNew'),
  'zen-700': file('zen-kaku-gothic-new', '700Bold', 'ZenKakuGothicNew'),
  'zen-900': file('zen-kaku-gothic-new', '900Black', 'ZenKakuGothicNew'),
  'sans-jp-400': file('noto-sans-jp', '400Regular', 'NotoSansJP'),
  'sans-jp-500': file('noto-sans-jp', '500Medium', 'NotoSansJP'),
  'sans-jp-700': file('noto-sans-jp', '700Bold', 'NotoSansJP'),
  'sans-jp-900': file('noto-sans-jp', '900Black', 'NotoSansJP'),
  'sans-sc-400': file('noto-sans-sc', '400Regular', 'NotoSansSC'),
  'sans-sc-500': file('noto-sans-sc', '500Medium', 'NotoSansSC'),
  'sans-sc-700': file('noto-sans-sc', '700Bold', 'NotoSansSC'),
  'sans-sc-900': file('noto-sans-sc', '900Black', 'NotoSansSC'),
  'shippori-600': file('shippori-mincho-b1', '600SemiBold', 'ShipporiMinchoB1'),
  'serif-jp-500': file('noto-serif-jp', '500Medium', 'NotoSerifJP'),
  'serif-sc-500': file('noto-serif-sc', '500Medium', 'NotoSerifSC'),
  'udmincho-700': file('biz-udmincho', '700Bold', 'BIZUDMincho'),
};
