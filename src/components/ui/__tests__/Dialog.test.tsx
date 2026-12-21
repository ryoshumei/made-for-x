import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Dialog from '../Dialog';

function setup(onClose = jest.fn()) {
  render(
    <>
      <button type="button">outside</button>
      <Dialog open onClose={onClose} labelledBy="dialog-title">
        <h2 id="dialog-title">Title</h2>
        <button type="button">first</button>
        <input aria-label="middle" />
        <button type="button">last</button>
      </Dialog>
    </>
  );
  return { onClose };
}

describe('Dialog', () => {
  it('moves focus into the dialog when it opens', () => {
    setup();
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('wraps Tab from the last control to the first', () => {
    setup();
    screen.getByRole('button', { name: 'last' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus();
  });

  it('wraps Shift+Tab from the first control to the last', () => {
    setup();
    screen.getByRole('button', { name: 'first' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'last' })).toHaveFocus();
  });

  it('pulls focus back inside when it is outside the dialog', () => {
    setup();
    screen.getByRole('button', { name: 'outside' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus();
  });

  it('leaves Tab alone between controls inside the dialog', () => {
    setup();
    screen.getByRole('button', { name: 'first' }).focus();
    const event = fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    // not prevented: the browser moves focus to the next control itself
    expect(event).toBe(true);
  });

  it('closes on Escape', () => {
    const { onClose } = setup();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
