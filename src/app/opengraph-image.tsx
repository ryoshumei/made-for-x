import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const revalidate = 86400;

export const alt = 'Made for X - 日本の生活とビジネスを支える無料ツール集';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const TOOLS = ['AIメール作成', '韓国ビザ申請書入力', 'メルカリ配送料計算', '名刺作成'];

const GRID = [
  '#60a5fa',
  '#34d399',
  '#f87171',
  '#fb923c',
  '#a78bfa',
  '#22d3ee',
  '#fbbf24',
  '#e5e7eb',
  '#10b981',
];

// The site's sign: yellow panel, black pictogram square, black type.
export default async function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FFCC00',
          padding: '64px 72px',
          color: '#0B0B0B',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 10,
              backgroundColor: '#0B0B0B',
              display: 'flex',
              flexWrap: 'wrap',
              alignContent: 'center',
              justifyContent: 'center',
              gap: 7,
              padding: 18,
            }}
          >
            {GRID.map((color) => (
              <div
                key={color}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  backgroundColor: color,
                  display: 'flex',
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1, display: 'flex' }}>
              Made for X
            </div>
            <div style={{ fontSize: 36, marginTop: 14, color: '#4A3F00', display: 'flex' }}>
              日本の生活とビジネスを支える無料ツール集
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, width: 860 }}>
          {TOOLS.map((tool) => (
            <div
              key={tool}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                backgroundColor: '#0B0B0B',
                color: '#FFFFFF',
                borderRadius: 8,
                padding: '10px 28px 10px 10px',
                width: 420,
                fontSize: 32,
                fontWeight: 700,
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 5,
                  backgroundColor: '#FFCC00',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 12h14M13 6l6 6-6 6"
                    stroke="#0B0B0B"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              {tool}
            </div>
          ))}
        </div>

        <div style={{ fontSize: 26, color: '#4A3F00', display: 'flex' }}>
          madeforx.com ・ 無料・登録不要
        </div>
      </div>
    ),
    { ...size }
  );
}
