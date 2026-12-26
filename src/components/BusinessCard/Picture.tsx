import { memo, useMemo } from 'react';
import { cardSvg, type Card, type SvgOptions } from '@/lib/business-card';
import css from './BusinessCard.module.css';

interface PictureProps extends SvgOptions {
  card: Card;
  /** How far the picture reaches past its frame, as CSS insets. */
  inset?: string;
}

/**
 * The card as a picture. React writes the drawing into the page again whenever
 * it gets a new object, and an animation on it would be lost: as long as the
 * card is the same, so is the object.
 */
export default memo(function Picture({ card, bleed, grid, inset }: PictureProps) {
  const drawing = useMemo(() => ({ __html: cardSvg(card, { bleed, grid }) }), [card, bleed, grid]);
  return (
    <span
      className={css.picture}
      style={inset ? { position: 'absolute', inset } : undefined}
      aria-hidden="true"
      dangerouslySetInnerHTML={drawing}
    />
  );
});
