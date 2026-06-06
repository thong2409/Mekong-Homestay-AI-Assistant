import { describe, expect, it } from 'vitest';
import { maskText, hashText, redactResponse, assertSafeText, containsSensitiveText } from './privacy.js';

describe('maskText', () => {
  it('returns empty string unchanged', () => {
    expect(maskText('')).toBe('');
  });

  it('returns null/undefined unchanged', () => {
    expect(maskText(null)).toBe(null);
    expect(maskText(undefined)).toBe(undefined);
  });

  it('strips Vietnamese mobile phone numbers', () => {
    expect(maskText('Gọi tôi 0903123456 nhé')).toBe('Gọi tôi [PHONE] nhé');
    expect(maskText('SĐT: 0912-345-678')).toBe('SĐT: [PHONE]');
    expect(maskText('+84912345678 liên hệ')).toBe('[PHONE] liên hệ');
  });

  it('strips international phone numbers', () => {
    expect(maskText('Call +1-555-123-4567 now')).toBe('Call [PHONE] now');
  });

  it('strips email addresses', () => {
    expect(maskText('Email minh@gmail.com để nhận')).toBe('Email [EMAIL] để nhận');
    expect(maskText('liên hệ abc@domain.com.vn nhé')).toBe('liên hệ [EMAIL] nhé');
  });

  it('strips CCCD/ID numbers (9-12 digits)', () => {
    expect(maskText('CCCD 079201234567 của tôi')).toBe('CCCD [ID_NUMBER] của tôi');
    expect(maskText('Số hộ chiếu: 987654321')).toBe('Số hộ chiếu: [ID_NUMBER]');
  });

  it('strips credit card-like digit sequences', () => {
    expect(maskText('Thanh toán 4111 1111 1111 1111 nhé')).toBe('Thanh toán [CARD] nhé');
    expect(maskText('Visa 4111-1111-1111-1111')).toBe('Visa [CARD]');
  });

  it('does not mask safe text', () => {
    const safe = 'Tôi muốn đặt phòng đơn ngày mai';
    expect(maskText(safe)).toBe(safe);
  });

  it('does not mask short numbers (room numbers, dates)', () => {
    const safe = 'Phòng 101 tầng 2 ngày 15/06';
    expect(maskText(safe)).toBe(safe);
  });
});

describe('hashText', () => {
  it('returns deterministic SHA-256 hex', () => {
    expect(hashText('hello')).toBe(hashText('hello'));
  });

  it('produces different hashes for different inputs', () => {
    expect(hashText('hello')).not.toBe(hashText('world'));
  });

  it('returns 64-char hex string', () => {
    expect(hashText('test')).toHaveLength(64);
  });
});

describe('redactResponse', () => {
  it('strips PII from answer text', () => {
    const response = 'Khách tên Minh, SĐT 0903123456, email minh@gmail.com';
    const redacted = redactResponse(response);
    expect(redacted).not.toContain('0903123456');
    expect(redacted).not.toContain('minh@gmail.com');
  });

  it('strips PII from evidence array', () => {
    const evidence = ['Khách 0912-345-678 đặt phòng', 'Email abc@test.com'];
    const redacted = redactResponse(evidence);
    expect(redacted[0]).not.toContain('0912-345-678');
    expect(redacted[1]).not.toContain('abc@test.com');
  });

  it('returns non-string values unchanged', () => {
    expect(redactResponse(42)).toBe(42);
    expect(redactResponse(null)).toBe(null);
  });
});

describe('assertSafeText', () => {
  it('does not throw for safe text', () => {
    expect(() => assertSafeText('Phòng đơn ngày mai')).not.toThrow();
  });

  it('throws for text containing phone numbers', () => {
    expect(() => assertSafeText('Gọi 0903123456')).toThrow(/unsafe/i);
  });

  it('throws for text containing emails', () => {
    expect(() => assertSafeText('Email test@test.com')).toThrow(/unsafe/i);
  });
});

describe('containsSensitiveText', () => {
  it('returns false for safe text', () => {
    expect(containsSensitiveText('Đặt phòng đơn')).toBe(false);
  });

  it('returns true for text with phone numbers', () => {
    expect(containsSensitiveText('Gọi 0903123456')).toBe(true);
  });

  it('returns true for text with emails', () => {
    expect(containsSensitiveText('test@test.com')).toBe(true);
  });
});
