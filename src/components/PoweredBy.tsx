'use client';

import { usePathname } from 'next/navigation';
import { UI_CONSTANTS } from '@/config/models';

/**
 * The end of the footer's line. The page for business cards promises to send
 * nothing, so it doesn't name a company there that would have to get something.
 */
export default function PoweredBy() {
  if (usePathname() === '/business-card') return null;
  return <> Powered by {UI_CONSTANTS.MODEL_DISPLAY_NAME}</>;
}
