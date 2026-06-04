import { useState, useRef, useCallback, useEffect } from 'react';

const VOICE_PROFILES = {
  vi_default: {
    lang: 'vi-VN',
    preferredNames: ['HoaiMy', 'Hoài My', 'Vietnamese', 'Google tiếng Việt', 'Google Vietnamese'],
    keywords: ['vietnam', 'viet', 'vi-vn', 'tiếng việt'],
  },
  vi_confirm: {
    lang: 'vi-VN',
    preferredNames: ['HoaiMy', 'Hoài My', 'Vietnamese', 'Google tiếng Việt', 'Google Vietnamese'],
    keywords: ['vietnam', 'viet', 'vi-vn', 'tiếng việt'],
  },
  vi_narration: {
    lang: 'vi-VN',
    preferredNames: ['HoaiMy', 'Hoài My', 'Vietnamese', 'Google tiếng Việt', 'Google Vietnamese'],
    keywords: ['vietnam', 'viet', 'vi-vn', 'tiếng việt'],
  },
  en_default: {
    lang: 'en-US',
    preferredNames: ['Jenny', 'Aria', 'Google US English', 'Microsoft David', 'Microsoft Zira'],
    keywords: ['english', 'en-us', 'united states'],
  },
  en_guest: {
    lang: 'en-US',
    preferredNames: ['Jenny', 'Aria', 'Google US English', 'Microsoft David', 'Microsoft Zira'],
    keywords: ['english', 'en-us', 'united states'],
  },
  en_clear: {
    lang: 'en-US',
    preferredNames: ['Jenny', 'Aria', 'Google US English', 'Microsoft David', 'Microsoft Zira'],
    keywords: ['english', 'en-us', 'united states'],
  },
};

function normalizeSpeechConfig(config) {
  if (!config || typeof config === 'string') {
    return {
      lang: config || 'vi-VN',
      voiceProfile: config === 'en-US' ? 'en_default' : 'vi_default',
    };
  }

  return {
    lang: config.lang || 'vi-VN',
    voiceProfile: config.voiceProfile || (config.lang === 'en-US' ? 'en_default' : 'vi_default'),
  };
}

function scoreVoice(voice, profile, lang) {
  const name = voice.name.toLowerCase();
  const voiceLang = voice.lang.toLowerCase();
  const targetLang = lang.toLowerCase();
  let score = 0;

  if (voiceLang === targetLang) score += 100;
  else if (voiceLang.startsWith(targetLang.split('-')[0])) score += 60;

  if (voice.default) score += 4;
  if (voice.localService) score += 2;

  for (const preferredName of profile.preferredNames || []) {
    if (name.includes(preferredName.toLowerCase())) score += 40;
  }

  for (const keyword of profile.keywords || []) {
    if (name.includes(keyword.toLowerCase()) || voiceLang.includes(keyword.toLowerCase())) score += 10;
  }

  return score;
}

export function useSpeech() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  useEffect(() => {
    if (!synthRef.current) return undefined;

    const loadVoices = () => {
      const nextVoices = synthRef.current.getVoices();
      setVoices(nextVoices);
    };

    loadVoices();
    synthRef.current.addEventListener?.('voiceschanged', loadVoices);
    synthRef.current.onvoiceschanged = loadVoices;

    return () => {
      synthRef.current?.removeEventListener?.('voiceschanged', loadVoices);
      if (synthRef.current) {
        synthRef.current.onvoiceschanged = null;
      }
    };
  }, []);

  const startRecording = useCallback((lang = 'vi-VN') => {
    setError(null);
    setTranscript('');

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Trình duyệt không hỗ trợ nhận diện giọng nói.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join('');

      // Detect encoding corruption from STT (e.g. Chrome on Windows
      // sometimes returns garbled Vietnamese with U+FFFD replacement chars).
      if (text.includes('�')) {
        setError('Lỗi mã hóa giọng nói. Vui lòng thử lại hoặc nhập văn bản.');
        setIsRecording(false);
        recognition.stop();
        return;
      }

      setTranscript(text);
    };

    recognition.onerror = (event) => {
      setError(`Lỗi thu âm: ${event.error}`);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  }, []);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript('');
  }, []);

  const speak = useCallback((text, speechConfig = 'vi-VN') => {
    if (!synthRef.current) return;

    synthRef.current.cancel();

    const config = normalizeSpeechConfig(speechConfig);
    const profile = VOICE_PROFILES[config.voiceProfile] || VOICE_PROFILES.vi_default;
    const lang = config.lang || profile.lang;
    const selectedVoice = voices
      .map((voice) => ({ voice, score: scoreVoice(voice, profile, lang) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)[0]?.voice;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.rate = 0.9;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthRef.current.speak(utterance);
  }, [voices]);

  const isSTTSupported = typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  const isTTSSupported = typeof window !== 'undefined' && window.speechSynthesis;

  return {
    isRecording,
    transcript,
    error,
    isSpeaking,
    isSTTSupported,
    isTTSSupported,
    startRecording,
    stopRecording,
    clearTranscript,
    speak,
    voices,
  };
}
