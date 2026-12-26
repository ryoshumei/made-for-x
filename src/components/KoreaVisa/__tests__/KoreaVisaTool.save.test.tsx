import { act, fireEvent, render, screen } from '@testing-library/react';
import { useKoreaVisaStore } from '@/lib/korea-visa/form/state';
import type { FormTemplate } from '@/lib/korea-visa/template/schema';
import { KoreaVisaTool } from '../KoreaVisaTool';

// Only the way the finished file leaves the page is under test here.
jest.mock('../FormView', () => ({ FormView: () => null }));
jest.mock('../PdfPreview', () => ({ PdfPreview: () => null }));
const mockBytes = new Uint8Array([37, 80, 68, 70]);
jest.mock('@/lib/korea-visa/fill/useFilledPdf', () => ({
  useFilledPdf: () => ({ filledBytes: mockBytes, filling: false, stale: false, fillError: null }),
}));

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

describe('saving the filled form', () => {
  const made: Blob[] = [];
  const revoked: string[] = [];
  let saved: { href: string; name: string }[] = [];

  beforeEach(() => {
    jest.useFakeTimers();
    made.length = revoked.length = 0;
    saved = [];
    globalThis.fetch = jest.fn(() => new Promise<Response>(() => {}));
    URL.createObjectURL = (blob) => `blob:${made.push(blob as Blob)}`;
    URL.revokeObjectURL = (url) => void revoked.push(url);
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      saved.push({ href: this.href, name: this.download });
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  // what was typed is gone once the file is on its way. An iPhone asks first, and × would
  // leave neither the file nor the text
  const TYPED = { family_name: 'MIHON' };
  const [KEPT, GONE] = [/このページを離れるまで残ります/, /入力内容は削除されました/];
  test.each([
    [
      ...(['an iPhone, where a PDF would open over the form', IPHONE] as const),
      ...(['application/octet-stream', TYPED, KEPT] as const),
    ],
    ['any other browser', WINDOWS, 'application/pdf', {}, GONE],
  ])('on %s', (_, agent, type, left, notice) => {
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
    render(<KoreaVisaTool />);
    act(() =>
      useKoreaVisaStore.setState({
        stage: 'form',
        template: { pdf: { pageCount: 5 } } as unknown as FormTemplate,
        values: TYPED,
      })
    );
    fireEvent.click(screen.getByTestId('download'));

    expect(saved).toEqual([{ href: 'blob:1', name: 'visa-application-filled.pdf' }]);
    expect([made[0].type, made[0].size]).toEqual([type, 4]);
    // Safari asks first and reads the file after that
    expect(revoked).toEqual([]);
    act(() => jest.advanceTimersByTime(60_000));
    expect(revoked).toEqual(['blob:1']);

    expect(useKoreaVisaStore.getState().values).toEqual(left);
    expect(screen.getByTestId('download-notice').textContent).toMatch(notice);
    // until they clear it themselves
    fireEvent.click(screen.getByTestId('clear-all'));
    fireEvent.click(screen.getByTestId('clear-all'));
    expect(useKoreaVisaStore.getState().values).toEqual({});
    expect(screen.queryByTestId('download-notice')).toBeNull();
  });
});
