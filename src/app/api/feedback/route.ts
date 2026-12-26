import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Submit only: there is no way to read feedback back out, because the texts are visitors' own
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { feedbackTypes, toolFeedback, customFeedback, userAgent } = body;

    // Basic validation
    if (!feedbackTypes || typeof feedbackTypes !== 'object') {
      return NextResponse.json({ error: 'Valid feedback types are required' }, { status: 400 });
    }

    // Check if at least one feedback type is selected or custom feedback is provided
    const hasValidFeedback =
      Object.values(feedbackTypes).some(Boolean) || (customFeedback && customFeedback.trim());

    if (!hasValidFeedback) {
      return NextResponse.json(
        { error: 'At least one feedback option must be selected or custom feedback provided' },
        { status: 400 }
      );
    }

    // Get IP address for analytics
    const ipAddress =
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';

    // Save feedback to database
    const feedback = await prisma.generalFeedback.create({
      data: {
        feedbackTypes,
        toolFeedback: toolFeedback || null,
        customFeedback: customFeedback?.trim() || null,
        userAgent,
        ipAddress,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Feedback submitted successfully',
      id: feedback.id,
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
