import { render } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import SiteFooter from '@/components/SiteFooter';
import { UI_CONSTANTS } from '@/config/models';

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }));

const lastLineOn = (path: string): string => {
  jest.mocked(usePathname).mockReturnValue(path);
  const { container, unmount } = render(<SiteFooter />);
  const line = [...container.querySelectorAll('p')].at(-1)!.textContent!;
  unmount();
  return line;
};

it('says who writes the texts, but not under the page that sends nothing', () => {
  const rights = '© 2025 madeforx.com All Rights Reserved.';
  for (const path of ['/', '/mail-generator', '/mail-generator/reply', '/korea-visa'])
    expect(lastLineOn(path)).toBe(`${rights} Powered by ${UI_CONSTANTS.MODEL_DISPLAY_NAME}`);
  expect(lastLineOn('/business-card')).toBe(rights);
});
