import { Fragment } from 'react';
import css from './BusinessCard.module.css';

/** Letters without a space or anything Japanese, so many that they may be longer than a line. */
const LONG = /([!-~\u00C0-\u024F]{18,})/;
/** A mail address, or a link: with the dot of a domain. */
const IS_ADDRESS = /@|:\/\/|[a-z\d]\.[a-z]{2}/i;
/** A postcode, a telephone number or the numbers of a house. */
const NUMBER = /(\d{1,5}(?:-\d{1,5}){1,3})/;

/**
 * A text of the list, and where a line of it may end: never at a hyphen in a
 * number, and in a long address only behind one of its signs. exa|mple.fr looks
 * like a mistake. What is too long all the same ends anywhere.
 */
export const wrap = (text: string) =>
  text.split(LONG).map((part, i) => (
    <Fragment key={i}>
      {i % 2 && IS_ADDRESS.test(part)
        ? part.match(/[^@./_-]*[@./_-]+|[^@./_-]+/g)!.map((piece, j) => (
            <Fragment key={j}>
              {j > 0 && <wbr />}
              {piece}
            </Fragment>
          ))
        : part.split(NUMBER).map((piece, j) =>
            j % 2 ? (
              <span key={j} className={css.number}>
                {piece}
              </span>
            ) : (
              piece
            )
          )}
    </Fragment>
  ));
