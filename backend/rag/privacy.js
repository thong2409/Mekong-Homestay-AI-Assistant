// backend/rag/privacy.js
import crypto from 'node:crypto';

// ---- Regex patterns ----

// Vietnamese mobile: +84/0 prefix + 9-10 digits with optional separators
const VN_PHONE_RE = /(?:\+84|0)(?:[\s.-]?\d){9,11}/g;

// International: +<country> + digits with optional separators
const INT_PHONE_RE = /\+\d{1,3}(?:[\s.-]?\d){5,14}/g;

// Email
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

// CCCD/CMND: detect ID numbers in context (keyword-prefixed, digits only — no trailing space capture)
const ID_CONTEXT_RE = /(?:CCCD|CMND|số\s*hộ\s*chiếu|passport\s*no|ID\s*card|id_number|idNumber)[:\s]*\d[\d-]{7,14}/gi;

// Credit card: 4 groups of 4 digits with optional separators
const CARD_RE = /\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}/g;

// URL with PII in query params
const URL_PII_RE = /https?:\/\/[^\s]*[?&][^\s]*(?:phone|email|token|key|password|secret|api_key)[^\s]*/gi;

// ---- Public API ----

export function maskText(text) {
  if (text == null) return text;
  if (typeof text !== 'string') return text;

  let masked = text;

  // Order matters: longer/more specific patterns first
  masked = masked.replace(URL_PII_RE, '[URL_REDACTED]');
  masked = masked.replace(EMAIL_RE, '[EMAIL]');
  // ID context before phone — CCCD numbers start with 0 and would be caught as VN phones
  masked = masked.replace(ID_CONTEXT_RE, (match) => {
    return match.replace(/\d[\d\s-]*$/g, '[ID_NUMBER]');
  });
  masked = masked.replace(VN_PHONE_RE, '[PHONE]');
  masked = masked.replace(INT_PHONE_RE, '[PHONE]');
  masked = masked.replace(CARD_RE, '[CARD]');

  return masked;
}

export function hashText(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

export function redactResponse(value) {
  if (typeof value === 'string') {
    return maskText(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactResponse(item));
  }
  if (value && typeof value === 'object') {
    const copy = {};
    for (const key of Object.keys(value)) {
      copy[key] = redactResponse(value[key]);
    }
    return copy;
  }
  return value;
}

export function containsSensitiveText(text) {
  if (!text || typeof text !== 'string') return false;
  const masked = maskText(text);
  return masked !== text;
}

export function assertSafeText(text) {
  if (containsSensitiveText(text)) {
    throw new Error('Unsafe text contains PII that must be masked before storage or embedding');
  }
}
