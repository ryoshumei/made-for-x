/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';
import * as route from '../route';

const mockCreate = jest.fn();
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(() => ({
    generalFeedback: { create: (...args: unknown[]) => mockCreate(...args) },
  })),
}));

const post = (body: object) =>
  route.POST(
    new NextRequest('http://localhost:3000/api/feedback', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  );

describe('/api/feedback', () => {
  it('takes feedback, and gives nobody what others have written', async () => {
    mockCreate.mockResolvedValue({ id: 7 });
    const response = await post({ feedbackTypes: { other: true }, customFeedback: ' もっと速く ' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      message: 'Feedback submitted successfully',
      id: 7,
    });
    expect(mockCreate.mock.calls[0][0].data.customFeedback).toBe('もっと速く');

    // Next.js answers every method that isn't here with 405
    expect(Object.keys(route)).toEqual(['POST']);
  });

  it('returns 400 when there is nothing in it', async () => {
    expect((await post({ feedbackTypes: { other: false } })).status).toBe(400);
  });
});
