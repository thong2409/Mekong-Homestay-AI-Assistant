import { describe, it, expect, vi } from 'vitest';

let capturedUserMessage = '';

vi.mock('../llm.js', () => ({
  getModel: () => 'test-model',
  getLLMClient: () => ({
    chat: {
      completions: {
        create: vi.fn(async ({ messages }) => {
          capturedUserMessage = messages[1].content;
          const sawRoomTypeQuestion =
            capturedUserMessage.includes('[assistant]:') &&
            capturedUserMessage.includes('phong don hay phong doi');

          return {
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    original_text: 'phòng đơn',
                    normalized_text: 'phòng đơn',
                    correction_type: ['none'],
                    confidence: 'high',
                    needs_confirmation: false,
                    needs_clarification: !sawRoomTypeQuestion,
                    clarification_question: sawRoomTypeQuestion
                      ? null
                      : 'Anh/chị muốn đặt phòng cho ai và ngày nào?',
                    detected_entities: { room_type: 'phòng đơn' },
                    corrections: [],
                    notes: sawRoomTypeQuestion
                      ? 'Short answer to previous assistant clarification.'
                      : 'Missing context.',
                  }),
                },
              },
            ],
          };
        }),
      },
    },
  }),
}));

describe('correctTranscript context handling', () => {
  it('passes recent conversation context so short room-type answers do not get blocked', async () => {
    const { correctTranscript } = await import('./corrector.js');

    const result = await correctTranscript('phòng đơn', {
      speaker: 'host',
      recentContext: [
        {
          role: 'assistant',
          text: 'Chi oi, chi muon dat loai phong nao cho co Lan a? phong don hay phong doi?',
        },
      ],
      knownServices: ['room_booking'],
    });

    expect(capturedUserMessage).toContain('[assistant]:');
    expect(capturedUserMessage).toContain('phong don hay phong doi');
    expect(result.confidence).toBe('high');
    expect(result.needs_clarification).toBe(false);
  });

  it('does not block action-like transcripts just because booking details are missing', async () => {
    const { correctTranscript } = await import('./corrector.js');

    const result = await correctTranscript('Đặt ghe cho khách mai nha', {
      speaker: 'host',
      knownServices: ['boat_tour'],
    });

    expect(result.confidence).toBe('high');
    expect(result.needs_clarification).toBe(false);
    expect(result.clarification_question).toBeNull();
  });
});
