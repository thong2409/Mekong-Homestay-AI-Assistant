import { describe, expect, it } from 'vitest';
import { buildSpeechMetadata, speechForAssistantResponse } from './speech.js';

describe('speech metadata', () => {
  it('builds Vietnamese fallback metadata', () => {
    expect(buildSpeechMetadata('vi')).toEqual({
      lang: 'vi-VN',
      voiceProfile: 'vi_default',
    });
  });

  it('builds English guest metadata for translated host responses', () => {
    expect(speechForAssistantResponse({ language: 'en' })).toEqual({
      lang: 'en-US',
      voiceProfile: 'en_guest',
    });
  });

  it('uses Vietnamese confirmation profile for action prompts', () => {
    expect(speechForAssistantResponse({ language: 'vi', mode: 'confirmation' })).toEqual({
      lang: 'vi-VN',
      voiceProfile: 'vi_confirm',
    });
  });

  it('falls back when the preferred profile is unknown', () => {
    expect(buildSpeechMetadata('en', 'missing_profile')).toEqual({
      lang: 'en-US',
      voiceProfile: 'en_default',
    });
  });
});
