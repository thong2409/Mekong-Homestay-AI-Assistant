import { describe, it, expect } from 'vitest';
import { containsVietnameseChars, correctTranscript } from './corrector.js';

// Skip integration tests if no API key is configured
const itLLM = process.env.DEEPSEEK_API_KEY ? it : it.skip;

describe('containsVietnameseChars', () => {
  it('returns true for Vietnamese text', () => {
    expect(containsVietnameseChars('Đặt ghế đi chợ nổi sáng mai cho 4 khách')).toBe(true);
  });

  it('returns true for text with any Vietnamese diacritic', () => {
    expect(containsVietnameseChars('phòng')).toBe(true);
    expect(containsVietnameseChars('đặt')).toBe(true);
    expect(containsVietnameseChars('ăn')).toBe(true);
  });

  it('returns false for plain ASCII English text', () => {
    expect(containsVietnameseChars('Hello world')).toBe(false);
    expect(containsVietnameseChars('Book a tour for 4 guests tomorrow')).toBe(false);
  });

  it('returns false for numbers and symbols only', () => {
    expect(containsVietnameseChars('12345')).toBe(false);
    expect(containsVietnameseChars('!!!@#$')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(containsVietnameseChars('')).toBe(false);
  });
});

// NOTE: correctTranscript() requires a live DeepSeek API connection.
// These integration tests exercise the full correction pipeline.
// Run with: npx vitest run --reporter=verbose corrector.test.js
// Skip if DEEPSEEK_API_KEY is not configured.

describe('correctTranscript — guest passthrough', () => {
  it('returns passthrough for guest speaker without calling LLM', async () => {
    const result = await correctTranscript('Hello, can I book a tour?', {
      speaker: 'guest',
    });
    expect(result.original_text).toBe('Hello, can I book a tour?');
    expect(result.normalized_text).toBe('Hello, can I book a tour?');
    expect(result.correction_type).toEqual(['none']);
    expect(result.confidence).toBe('high');
    expect(result.needs_confirmation).toBe(false);
    expect(result.needs_clarification).toBe(false);
    expect(result.notes).toContain('Guest speaker');
  });
});

describe('correctTranscript — non-Vietnamese passthrough', () => {
  it('returns passthrough for ASCII text with host speaker', async () => {
    const result = await correctTranscript('Hello', { speaker: 'host' });
    expect(result.confidence).toBe('high');
    expect(result.needs_confirmation).toBe(false);
    expect(result.notes).toContain('Non-Vietnamese');
  });
});

describe('correctTranscript — integration tests (requires DeepSeek API)', () => {
  // Increase timeout — LLM calls can take several seconds
  const TIMEOUT = 30000;

  itLLM('corrects "ghế" to "ghe" in floating market context', { timeout: TIMEOUT }, async () => {
    const result = await correctTranscript('Đặt ghế đi chợ nổi sáng mai cho 4 khách', {
      speaker: 'host',
      knownLocations: ['Chợ nổi Cái Răng', 'Chợ nổi Phong Điền'],
      knownServices: ['boat_tour', 'market_tour'],
    });

    // Must correct "ghế" → "ghe"
    expect(result.normalized_text.toLowerCase()).toContain('ghe');
    expect(result.normalized_text.toLowerCase()).not.toContain('ghế');

    // Should have high or medium confidence
    expect(['high', 'medium']).toContain(result.confidence);

    // Should mark needs_confirmation since it changed a meaningful word
    expect(result.needs_confirmation).toBe(true);

    // Should have at least one correction entry for "ghế" → "ghe"
    const gheCorrection = result.corrections.find(
      (c) => c.from.includes('ghế') && c.to.includes('ghe')
    );
    expect(gheCorrection).toBeDefined();

    // Should detect entities
    expect(result.detected_entities).toBeDefined();
  });

  itLLM('normalizes Mekong dialect to standard Vietnamese', { timeout: TIMEOUT }, async () => {
    const result = await correctTranscript('Khách phòng hai hổng ăn được tôm đâu nha', {
      speaker: 'host',
      knownServices: ['guest_note', 'room_booking'],
    });

    // Should normalize "hổng" → "không" and "phòng hai" → "phòng 2"
    const normalized = result.normalized_text.toLowerCase();
    expect(normalized).toContain('không');
    expect(normalized).toContain('phòng 2');
    expect(normalized).not.toContain('hổng');
    expect(normalized).not.toContain('phòng hai');

    // Should have high confidence
    expect(result.confidence).toBe('high');

    // Needs confirmation since allergy info was involved
    expect(result.needs_confirmation).toBe(true);

    // Should detect room and allergy entities
    expect(result.detected_entities).toBeDefined();
  });

  itLLM('does not mark missing booking information in the corrector', { timeout: TIMEOUT }, async () => {
    const result = await correctTranscript('Đặt ghe cho khách mai nha', {
      speaker: 'host',
      knownServices: ['boat_tour', 'market_tour'],
    });

    // Corrector only fixes transcript issues. Main Agent asks follow-ups later.
    expect(result.needs_clarification).toBe(false);
    expect(result.correction_type).not.toContain('missing_information');
    expect(result.clarification_question).toBeNull();

    // Must NOT fabricate destination, time, or guest count
    expect(result.normalized_text).not.toContain('Cái Răng');
    expect(result.normalized_text).not.toContain('Phong Điền');

    // Should normalize "mai" → "ngày mai"
    expect(result.normalized_text).toContain('ngày mai');
  });

  itLLM('does not turn conversation into action', { timeout: TIMEOUT }, async () => {
    const result = await correctTranscript('Khách muốn đi chợ nổi', {
      speaker: 'host',
      knownServices: ['market_tour'],
    });

    // The normalized text should reflect the statement, not a booking command.
    // Corrector should not decide whether this is an action or ask follow-ups.
    expect(result.needs_clarification).toBe(false);
    expect(result.clarification_question).toBeNull();

    // Should NOT be a clear action command in normalized form
    const lower = result.normalized_text.toLowerCase();
    expect(lower).toContain('muốn');
  });

  itLLM('passes through clean standard Vietnamese with high confidence', { timeout: TIMEOUT }, async () => {
    const result = await correctTranscript('Chào buổi sáng, hôm nay thời tiết đẹp quá', {
      speaker: 'host',
    });

    // Clean sentence should pass through without major changes
    expect(result.confidence).toBe('high');
    expect(result.needs_clarification).toBe(false);
    expect(result.correction_type).not.toContain('missing_information');
  });

  itLLM('handles empty or garbled text gracefully', { timeout: TIMEOUT }, async () => {
    const result = await correctTranscript('asdfgh qwerty zxcvbn', {
      speaker: 'host',
    });

    // Should not crash — confidence should be low
    expect(result).toBeDefined();
    expect(result.original_text).toBe('asdfgh qwerty zxcvbn');
    // Low confidence for garbled text — might be medium depending on LLM
    expect(['low', 'medium']).toContain(result.confidence);
  });
});
