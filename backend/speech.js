const PROFILE_LANG = {
  vi_default: 'vi-VN',
  vi_confirm: 'vi-VN',
  vi_narration: 'vi-VN',
  en_default: 'en-US',
  en_guest: 'en-US',
  en_clear: 'en-US',
};

const DEFAULT_PROFILE_BY_LANGUAGE = {
  vi: 'vi_default',
  en: 'en_default',
};

function normalizeLanguage(language) {
  return language === 'en' ? 'en' : 'vi';
}

export function buildSpeechMetadata(language, preferredProfile) {
  const normalizedLanguage = normalizeLanguage(language);
  const fallbackProfile = DEFAULT_PROFILE_BY_LANGUAGE[normalizedLanguage];
  const voiceProfile = PROFILE_LANG[preferredProfile] ? preferredProfile : fallbackProfile;

  return {
    lang: PROFILE_LANG[voiceProfile],
    voiceProfile,
  };
}

export function speechForAssistantResponse({ language, mode = 'message' }) {
  if (mode === 'confirmation' || mode === 'action_result') {
    return buildSpeechMetadata('vi', 'vi_confirm');
  }

  if (mode === 'menu_explanation') {
    return buildSpeechMetadata('en', 'en_clear');
  }

  if (mode === 'query_result') {
    return buildSpeechMetadata('vi', 'vi_default');
  }

  if (language === 'en') {
    return buildSpeechMetadata('en', 'en_guest');
  }

  return buildSpeechMetadata('vi', 'vi_default');
}
