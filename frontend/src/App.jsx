import { useState, useCallback, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatWindow from './components/ChatWindow';
import RecordingArea from './components/RecordingArea';
import DiaryPanel from './components/DiaryPanel';
import SummaryModal from './components/SummaryModal';
import ErrorBanner from './components/ErrorBanner';
import DebugInput from './components/DebugInput';
import OperationsView from './components/OperationsView';
import BigCalendar from './components/BigCalendar';
import TourModeView from './components/TourModeView';
import SettingsView from './components/SettingsView';
import FloatingChat from './components/FloatingChat';
import ChatConfigPanel from './components/ChatConfigPanel';
import { useSpeech } from './hooks/useSpeech';
import { apiUrl, sendChatMessage, sendChatMessageWithSkipCorrection, sendAssistantMessage, sendAssistantMessageWithSkipCorrection, confirmAction, getDailySummary, fetchChats, createChat, fetchChatMessages, deleteChat, updateChat, fetchRooms, fetchMarketTours, fetchLunchOrders, fetchCustomers, resetSampleData, backfillRag } from './services/apiClient';

let messageIdCounter = 0;
function nextId() {
  return `msg-${Date.now()}-${++messageIdCounter}`;
}

function fallbackSpeechForLanguage(language) {
  return language === 'en'
    ? { lang: 'en-US', voiceProfile: 'en_default' }
    : { lang: 'vi-VN', voiceProfile: 'vi_default' };
}

function speechForResponse(response) {
  return response.speech || fallbackSpeechForLanguage(response.language);
}

function speechForAction(action) {
  return action?.speech || { lang: 'vi-VN', voiceProfile: 'vi_confirm' };
}

const CONTEXT_SPEAKERS = new Set(['host', 'guest', 'assistant', 'system']);
const RAG_SETTINGS_STORAGE_KEY = 'mekong-homestay-rag-settings';
const DEFAULT_RAG_SETTINGS = {
  mode: 'hybrid',
  vector_top_k: 20,
  text_top_k: 10,
  evidence_limit: 8,
};

function normalizeRagSettings(value) {
  const raw = value && typeof value === 'object' ? value : {};
  const clamp = (number, min, max, fallback) => {
    const parsed = Number(number);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };

  return {
    mode: raw.mode === 'vector_only' ? 'vector_only' : 'hybrid',
    vector_top_k: clamp(raw.vector_top_k, 1, 50, DEFAULT_RAG_SETTINGS.vector_top_k),
    text_top_k: clamp(raw.text_top_k, 1, 50, DEFAULT_RAG_SETTINGS.text_top_k),
    evidence_limit: clamp(raw.evidence_limit, 1, 20, DEFAULT_RAG_SETTINGS.evidence_limit),
  };
}

function loadRagSettings() {
  try {
    return normalizeRagSettings(JSON.parse(localStorage.getItem(RAG_SETTINGS_STORAGE_KEY)));
  } catch {
    return DEFAULT_RAG_SETTINGS;
  }
}

function buildConversationContext(messages) {
  return messages
    .filter((m) => CONTEXT_SPEAKERS.has(m.speaker))
    .slice(-10)
    .map((m) => ({
      role: m.speaker,
      text: m.displayText,
      timestamp: m.timestamp,
    }));
}

export default function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [tours, setTours] = useState([]);
  const [notes, setNotes] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [marketTours, setMarketTours] = useState([]);
  const [lunchOrders, setLunchOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState('host');

  // Multi-chat state
  const [activeTab, setActiveTab] = useState('chats');
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messagesByChat, setMessagesByChat] = useState({});
  const [correctionPreview, setCorrectionPreview] = useState(null);
  const [configPanelOpen, setConfigPanelOpen] = useState(false);
  const [scrollToMessageId, setScrollToMessageId] = useState(null);
  const [ragSettings, setRagSettings] = useState(loadRagSettings);

  const handleRagSettingsChange = useCallback((nextSettings) => {
    const normalized = normalizeRagSettings(nextSettings);
    setRagSettings(normalized);
    localStorage.setItem(RAG_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  }, []);

  // Close config panel when switching chats or tabs
  useEffect(() => {
    setConfigPanelOpen(false);
  }, [activeChatId, activeTab]);

  // Float AI Chat state
  const [floatChatId, setFloatChatId] = useState(null);
  const [floatMessages, setFloatMessages] = useState([]);
  const [floatOpen, setFloatOpen] = useState(false);
  const [floatLoading, setFloatLoading] = useState(false);
  const [floatError, setFloatError] = useState(null);
  const floatPendingDirectRag = useRef(false);
  const [floatCorrectionPreview, setFloatCorrectionPreview] = useState(null);

  // Float AI Chat history
  const [floatHistoryView, setFloatHistoryView] = useState(false);
  const [assistantChats, setAssistantChats] = useState([]);

  // Derive current messages
  const messages = activeChatId ? messagesByChat[activeChatId] || [] : [];

  const {
    isRecording,
    transcript,
    isSTTSupported,
    isTTSSupported,
    startRecording,
    clearTranscript,
    speak,
  } = useSpeech();

  // Load persisted data and chats on mount
  useEffect(() => {
    async function loadData() {
      try {
        const [toursRes, notesRes, remindersRes, chatsRes] = await Promise.all([
          fetch(apiUrl('/tours')),
          fetch(apiUrl('/notes')),
          fetch(apiUrl('/reminders')),
          fetchChats('translation', { hasMessages: true }),
        ]);

        // Also load new operation data in parallel
        fetchRooms().then(setRooms).catch(() => {});
        fetchMarketTours().then(setMarketTours).catch(() => {});
        fetchLunchOrders().then(setLunchOrders).catch(() => {});
        fetchCustomers().then(setCustomers).catch(() => {});

        if (toursRes.ok) setTours(await toursRes.json());
        if (notesRes.ok) setNotes(await notesRes.json());
        if (remindersRes.ok) setReminders(await remindersRes.json());

        if (chatsRes && chatsRes.length > 0) {
          setChats(chatsRes);
          const mostRecent = chatsRes[0];
          setActiveChatId(mostRecent.id);
          const msgs = await fetchChatMessages(mostRecent.id);
          setMessagesByChat((prev) => ({ ...prev, [mostRecent.id]: msgs }));
        }
      } catch {
        // Silently ignore — data will be empty
      }
    }
    loadData();
  }, []);

  const handleStartHost = useCallback(() => {
    setCurrentSpeaker('host');
    startRecording('vi-VN');
  }, [startRecording]);

  const handleStartGuest = useCallback(() => {
    setCurrentSpeaker('guest');
    startRecording('en-US');
  }, [startRecording]);

  // Chat management callbacks
  const handleCreateChat = useCallback(async () => {
    try {
      const newChat = await createChat();
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.id);
      setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
    } catch (err) {
      setError(`Lỗi tạo chat mới: ${err.message}`);
    }
  }, []);

  const handleSelectChat = useCallback(async (chatId) => {
    setActiveChatId(chatId);
    if (!messagesByChat[chatId]) {
      try {
        const msgs = await fetchChatMessages(chatId);
        setMessagesByChat((prev) => ({ ...prev, [chatId]: msgs }));
      } catch (err) {
        setError(`Lỗi tải chat: ${err.message}`);
      }
    }
  }, [messagesByChat]);

  const handleDeleteChat = useCallback(async (chatId) => {
    try {
      const wasActive = chatId === activeChatId;
      await deleteChat(chatId);

      setChats((prev) => prev.filter((c) => c.id !== chatId));
      setMessagesByChat((prev) => {
        const copy = { ...prev };
        delete copy[chatId];
        return copy;
      });

      if (wasActive) {
        setChats((remaining) => {
          if (remaining.length > 0) {
            setActiveChatId(remaining[0].id);
          } else {
            setActiveChatId(null);
          }
          return remaining;
        });
      }
    } catch (err) {
      setError(`Lỗi xóa chat: ${err.message}`);
    }
  }, [activeChatId]);

  const handleUpdateChat = useCallback(async (chatId, data) => {
    try {
      const updated = await updateChat(chatId, data);
      if (!updated) return;
      setChats((prev) => prev.map((c) => (c.id === chatId ? updated : c)));
    } catch (err) {
      setError(`Lỗi cập nhật chat: ${err.message}`);
    }
  }, []);

  // Float chat management
  const handleFloatCreateChat = useCallback(async () => {
    try {
      const newChat = await createChat('assistant');
      setFloatChatId(newChat.id);
      setFloatMessages([]);
      setFloatError(null);
    } catch (err) {
      setFloatError(`Lỗi tạo chat: ${err.message}`);
    }
  }, []);

  const handleFloatToggle = useCallback(() => {
    setFloatOpen((prev) => {
      if (!prev) setFloatError(null);
      return !prev;
    });
  }, []);

  const handleFloatDismissError = useCallback(() => {
    setFloatError(null);
  }, []);

  const handleFloatSend = useCallback(async (text, options = {}) => {
    const { directRag = false } = options;
    if (!text.trim()) return;
    floatPendingDirectRag.current = directRag;
    setFloatLoading(true);
    setFloatError(null);
    setFloatCorrectionPreview(null);

    // Auto-create chat if none exists
    let chatId = floatChatId;
    if (!chatId) {
      try {
        const newChat = await createChat('assistant');
        chatId = newChat.id;
        setFloatChatId(newChat.id);
      } catch (err) {
        setFloatError(`Lỗi tạo chat: ${err.message}`);
        setFloatLoading(false);
        return;
      }
    }

    // Add user message immediately
    const userMsg = {
      id: nextId(),
      speaker: 'host',
      displayText: text,
      language: 'vi',
      timestamp: new Date().toISOString(),
    };

    setFloatMessages((prev) => [...prev, userMsg]);

    try {
      const context = buildConversationContext(floatMessages);

      const response = await sendAssistantMessage('host', text, context, chatId, ragSettings, directRag);

      if (response.type === 'correction_preview') {
        setFloatMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
        setFloatCorrectionPreview(response.correction);
        setFloatLoading(false);
        return;
      }

      if (response.type === 'message') {
        const speech = speechForResponse(response);
        setFloatMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: response.speaker || 'assistant',
            displayText: response.text,
            language: response.language || 'vi',
            speech,
            rag: response.rag || null,
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.text) {
          speak(response.text, speech);
        }
      } else if (response.type === 'pending_action') {
        const speech = speechForAction(response.action);
        setFloatMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'action',
            displayText: response.action.confirmationText,
            toolName: response.action.toolName,
            arguments: response.action.arguments,
            status: 'pending',
            result: null,
            language: 'vi',
            speech,
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.action.confirmationText) {
          speak(response.action.confirmationText, speech);
        }
      } else if (response.type === 'clarification') {
        const speech = speechForResponse({ ...response, language: 'vi' });
        setFloatMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'system',
            displayText: response.text,
            language: 'vi',
            speech,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      setFloatError(`Lỗi: ${err.message}`);
    } finally {
      setFloatLoading(false);
    }
  }, [floatChatId, floatMessages, ragSettings, speak, isTTSSupported]);

  const handleFloatSendCorrected = useCallback(async (normalizedText, options = {}) => {
    const directRag = options.directRag ?? floatPendingDirectRag.current;
    floatPendingDirectRag.current = false;
    setFloatCorrectionPreview(null);

    let chatId = floatChatId;
    if (!chatId) {
      try {
        const newChat = await createChat('assistant');
        chatId = newChat.id;
        setFloatChatId(newChat.id);
      } catch (err) {
        setFloatError(`Lỗi tạo chat: ${err.message}`);
        return;
      }
    }

    setFloatLoading(true);
    setFloatError(null);

    const userMsg = {
      id: nextId(),
      speaker: 'host',
      displayText: normalizedText,
      language: 'vi',
      timestamp: new Date().toISOString(),
    };

    setFloatMessages((prev) => [...prev, userMsg]);

    try {
      const context = buildConversationContext(floatMessages);

      const response = await sendAssistantMessageWithSkipCorrection('host', normalizedText, context, chatId, ragSettings, directRag);

      if (response.type === 'message') {
        const speech = speechForResponse(response);
        setFloatMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: response.speaker || 'assistant',
            displayText: response.text,
            language: response.language || 'vi',
            speech,
            rag: response.rag || null,
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.text) {
          speak(response.text, speech);
        }
      } else if (response.type === 'pending_action') {
        const speech = speechForAction(response.action);
        setFloatMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'action',
            displayText: response.action.confirmationText,
            toolName: response.action.toolName,
            arguments: response.action.arguments,
            status: 'pending',
            result: null,
            language: 'vi',
            speech,
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.action.confirmationText) {
          speak(response.action.confirmationText, speech);
        }
      } else if (response.type === 'clarification') {
        const speech = speechForResponse({ ...response, language: 'vi' });
        setFloatMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'system',
            displayText: response.text,
            language: 'vi',
            speech,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      setFloatError(`Lỗi: ${err.message}`);
    } finally {
      setFloatLoading(false);
    }
  }, [floatChatId, floatMessages, ragSettings, speak, isTTSSupported]);

  // Float STT
  const [floatIsRecording, setFloatIsRecording] = useState(false);
  const [floatTranscript, setFloatTranscript] = useState('');
  const floatRecognitionRef = useRef(null);

  const handleFloatStartRecording = useCallback((lang = 'vi-VN') => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join('');
      if (text.includes('�')) {
        setFloatError('Lỗi mã hóa giọng nói. Vui lòng thử lại hoặc nhập văn bản.');
        setFloatIsRecording(false);
        recognition.stop();
        return;
      }
      setFloatTranscript(text);
    };

    recognition.onerror = (event) => {
      setFloatError(`Lỗi thu âm: ${event.error}`);
      setFloatIsRecording(false);
    };

    recognition.onend = () => {
      setFloatIsRecording(false);
    };

    floatRecognitionRef.current = recognition;
    recognition.start();
    setFloatIsRecording(true);
  }, []);

  const handleFloatStopRecording = useCallback(() => {
    if (floatRecognitionRef.current) {
      floatRecognitionRef.current.stop();
      setFloatIsRecording(false);
    }
  }, []);

  const handleFloatDismissCorrection = useCallback(() => {
    setFloatCorrectionPreview(null);
  }, []);

  const loadAssistantChats = useCallback(async () => {
    try {
      const data = await fetchChats('assistant', { hasMessages: true });
      setAssistantChats(data);
    } catch (err) {
      setFloatError(`Lỗi tải lịch sử: ${err.message}`);
    }
  }, []);

  const handleFloatOpenHistory = useCallback(async () => {
    setFloatHistoryView(true);
    setFloatError(null);
    await loadAssistantChats();
  }, [loadAssistantChats]);

  const handleFloatCloseHistory = useCallback(() => {
    setFloatHistoryView(false);
    setAssistantChats([]);
  }, []);

  const handleFloatSelectHistoryChat = useCallback(async (chatId) => {
    try {
      const msgs = await fetchChatMessages(chatId);
      setFloatChatId(chatId);
      setFloatMessages(msgs);
      setFloatHistoryView(false);
      setAssistantChats([]);
    } catch (err) {
      setFloatError(`Lỗi tải chat: ${err.message}`);
    }
  }, []);

  const handleFloatDeleteHistoryChat = useCallback(async (chatId) => {
    try {
      await deleteChat(chatId);
      // If deleting the currently active float chat, reset it
      if (chatId === floatChatId) {
        setFloatChatId(null);
        setFloatMessages([]);
      }
      setAssistantChats((prev) => prev.filter((c) => c.id !== chatId));
    } catch (err) {
      setFloatError(`Lỗi xóa chat: ${err.message}`);
    }
  }, [floatChatId]);

  const handleNavigateToConversation = useCallback(async (conversationId, messageId) => {
    // 0. Close float chat so user can see the main chat area
    setFloatOpen(false);

    // 1. Ensure conversation is in the sidebar list
    setChats((prev) => {
      if (prev.some((c) => c.id === conversationId)) return prev;
      return [{ id: conversationId, name: 'Cuộc hội thoại', type: 'translation' }, ...prev];
    });

    // 2. Load messages if not already loaded
    if (!messagesByChat[conversationId]) {
      try {
        const msgs = await fetchChatMessages(conversationId);
        setMessagesByChat((prev) => ({ ...prev, [conversationId]: msgs }));
      } catch (err) {
        setError(`Lỗi tải chat: ${err.message}`);
        return;
      }
    }

    // 3. Switch to chats tab + set active chat
    setActiveTab('chats');
    setActiveChatId(conversationId);

    // 4. Trigger scroll to message in ChatWindow
    setScrollToMessageId(messageId);
  }, [messagesByChat]);

  const handleFloatActionConfirm = useCallback(async (msgId, toolName, args) => {
    setFloatError(null);

    setFloatMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, status: 'loading' } : m
      )
    );

    try {
      const result = await confirmAction(toolName, args, floatChatId);
      const speech = result.speech || speechForAction();

      if (result.success) {
        // Update app-level data based on tool
        if (toolName === 'book_boat_tour') {
          setTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'add_guest_note') {
          setNotes((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'set_reminder') {
          setReminders((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'book_room') {
          setRooms((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'book_market_tour') {
          setMarketTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'order_lunch') {
          setLunchOrders((prev) => [...prev, result.savedItem]);
        }

        setFloatMessages((prev) =>
          prev
            .map((m) =>
              m.id === msgId
                ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
                : m
            )
            .concat(
              result.chatMessage ? [result.chatMessage] : []
            )
        );
        if (isTTSSupported && result.message) {
          speak(`✅ ${result.message}`, speech);
        }
      } else {
        setFloatMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: false, message: `❌ ${result.error || 'Hành động thất bại'}` } }
              : m
          )
        );
        if (isTTSSupported) {
          speak(result.error || 'Hành động thất bại', speech);
        }
      }
    } catch (err) {
      setFloatMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, status: 'resolved', result: { success: false, message: `❌ Lỗi xác nhận: ${err.message}` } }
            : m
        )
      );
      if (isTTSSupported) {
        speak(`Lỗi xác nhận: ${err.message}`, speechForAction());
      }
    }
  }, [floatChatId, speak, isTTSSupported]);

  const handleFloatActionCancel = useCallback((msgId) => {
    setFloatMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, status: 'resolved', result: { success: false, message: 'Đã hủy hành động.' } }
          : m
      )
    );
  }, []);

  const handleSendTranscript = useCallback(async (text) => {
    if (!text.trim()) return;
    clearTranscript();
    setIsLoading(true);
    setError(null);

    const speaker = currentSpeaker;

    // Auto-create chat if none exists
    let chatId = activeChatId;
    if (!chatId) {
      try {
        const newChat = await createChat();
        setChats((prev) => [newChat, ...prev]);
        chatId = newChat.id;
        setActiveChatId(newChat.id);
        setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
      } catch (err) {
        setError(`Lỗi tạo chat: ${err.message}`);
        setIsLoading(false);
        return;
      }
    }

    // Add user message immediately for responsiveness
    const userMsg = {
      id: nextId(),
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: new Date().toISOString(),
    };

    setMessagesByChat((prev) => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), userMsg],
    }));

    try {
      const context = buildConversationContext(messagesByChat[chatId] || []);

      const response = await sendChatMessage(speaker, text, context, chatId);

      if (response.type === 'correction_preview') {
        setCorrectionPreview(response.correction);
        setIsLoading(false);
        return;
      }

      if (response.type === 'message') {
        const speech = speechForResponse(response);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: response.speaker || 'assistant',
              displayText: response.text,
              language: response.language || 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        // Auto-speak translation for accessibility
        if (isTTSSupported && response.text) {
          speak(response.text, speech);
        }
      } else if (response.type === 'pending_action') {
        const speech = speechForAction(response.action);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'action',
              displayText: response.action.confirmationText,
              toolName: response.action.toolName,
              arguments: response.action.arguments,
              status: 'pending',
              result: null,
              language: 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        // Auto-speak confirmation prompt for accessibility
        if (isTTSSupported && response.action.confirmationText) {
          speak(response.action.confirmationText, speech);
        }
      } else if (response.type === 'clarification') {
        const speech = speechForResponse({ ...response, language: 'vi' });
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'system',
              displayText: response.text,
              language: 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      }
    } catch (err) {
      setError(`Loi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [currentSpeaker, activeChatId, messagesByChat, clearTranscript, speak, isTTSSupported]);

  const handleSendCorrected = useCallback(async (normalizedText) => {
    setCorrectionPreview(null);

    let chatId = activeChatId;
    if (!chatId) {
      try {
        const newChat = await createChat();
        setChats((prev) => [newChat, ...prev]);
        chatId = newChat.id;
        setActiveChatId(newChat.id);
        setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
      } catch (err) {
        setError(`Lỗi tạo chat: ${err.message}`);
        return;
      }
    }

    setIsLoading(true);
    setError(null);

    const userMsg = {
      id: nextId(),
      speaker: 'host',
      displayText: normalizedText,
      language: 'vi',
      timestamp: new Date().toISOString(),
    };

    setMessagesByChat((prev) => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), userMsg],
    }));

    try {
      const context = buildConversationContext(messagesByChat[chatId] || []);

      const response = await sendChatMessageWithSkipCorrection('host', normalizedText, context, chatId);

      if (response.type === 'message') {
        const speech = speechForResponse(response);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: response.speaker || 'assistant',
              displayText: response.text,
              language: response.language || 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        if (isTTSSupported && response.text) {
          speak(response.text, speech);
        }
      } else if (response.type === 'pending_action') {
        const speech = speechForAction(response.action);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'action',
              displayText: response.action.confirmationText,
              toolName: response.action.toolName,
              arguments: response.action.arguments,
              status: 'pending',
              result: null,
              language: 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        if (isTTSSupported && response.action.confirmationText) {
          speak(response.action.confirmationText, speech);
        }
      } else if (response.type === 'clarification') {
        const speech = speechForResponse({ ...response, language: 'vi' });
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'system',
              displayText: response.text,
              language: 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      }
    } catch (err) {
      setError(`Loi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [activeChatId, messagesByChat, speak, isTTSSupported]);

  const handleDismissPreview = useCallback(() => {
    setCorrectionPreview(null);
  }, []);

  const handleManualEdit = useCallback((editedText) => {
    setCorrectionPreview(null);
    handleSendCorrected(editedText);
  }, [handleSendCorrected]);

  const handleDebugSend = useCallback(async (text, speaker) => {
    if (!text.trim()) return;
    setIsLoading(true);
    setError(null);

    let chatId = activeChatId;
    if (!chatId) {
      try {
        const newChat = await createChat();
        setChats((prev) => [newChat, ...prev]);
        chatId = newChat.id;
        setActiveChatId(newChat.id);
        setMessagesByChat((prev) => ({ ...prev, [newChat.id]: [] }));
      } catch (err) {
        setError(`Lỗi tạo chat: ${err.message}`);
        setIsLoading(false);
        return;
      }
    }

    const userMsg = {
      id: nextId(),
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: new Date().toISOString(),
    };

    setMessagesByChat((prev) => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), userMsg],
    }));

    try {
      const context = buildConversationContext(messagesByChat[chatId] || []);

      const response = await sendChatMessage(speaker, text, context, chatId);

      if (response.type === 'correction_preview') {
        // Stop — show correction preview. Remove the premature user message.
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: (prev[chatId] || []).filter((m) => m.id !== userMsg.id),
        }));
        setCorrectionPreview(response.correction);
        setIsLoading(false);
        return;
      }

      if (response.type === 'message') {
        const speech = speechForResponse(response);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: response.speaker || 'assistant',
              displayText: response.text,
              language: response.language || 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        if (isTTSSupported && response.text) {
          speak(response.text, speech);
        }
      } else if (response.type === 'pending_action') {
        const speech = speechForAction(response.action);
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'action',
              displayText: response.action.confirmationText,
              toolName: response.action.toolName,
              arguments: response.action.arguments,
              status: 'pending',
              result: null,
              language: 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
        if (isTTSSupported && response.action.confirmationText) {
          speak(response.action.confirmationText, speech);
        }
      } else if (response.type === 'clarification') {
        const speech = speechForResponse({ ...response, language: 'vi' });
        setMessagesByChat((prev) => ({
          ...prev,
          [chatId]: [
            ...(prev[chatId] || []),
            {
              id: nextId(),
              speaker: 'system',
              displayText: response.text,
              language: 'vi',
              speech,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      }
    } catch (err) {
      setError(`Loi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [activeChatId, messagesByChat, speak, isTTSSupported]);

  const handleActionConfirm = useCallback(async (msgId, toolName, args) => {
    setError(null);

    setMessagesByChat((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).map((m) =>
        m.id === msgId ? { ...m, status: 'loading' } : m
      ),
    }));

    try {
      const result = await confirmAction(toolName, args, activeChatId);
      const speech = result.speech || speechForAction();

      if (result.success) {
        if (toolName === 'book_boat_tour') {
          setTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'add_guest_note') {
          setNotes((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'set_reminder') {
          setReminders((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'book_room') {
          setRooms((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'book_market_tour') {
          setMarketTours((prev) => [...prev, result.savedItem]);
        } else if (toolName === 'order_lunch') {
          setLunchOrders((prev) => [...prev, result.savedItem]);
        }

        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: true, message: `✅ ${result.message}` } }
              : m
          ).concat(
            result.chatMessage ? [result.chatMessage] : []
          ),
        }));
        // Auto-speak confirmation result
        if (isTTSSupported && result.message) {
          speak(`✅ ${result.message}`, speech);
        }
      } else {
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChatId]: (prev[activeChatId] || []).map((m) =>
            m.id === msgId
              ? { ...m, status: 'resolved', result: { success: false, message: `❌ ${result.error || 'Hành động thất bại'}` } }
              : m
          ),
        }));
        if (isTTSSupported) {
          speak(result.error || 'Hành động thất bại', speech);
        }
      }
    } catch (err) {
      setMessagesByChat((prev) => ({
        ...prev,
        [activeChatId]: (prev[activeChatId] || []).map((m) =>
          m.id === msgId
            ? { ...m, status: 'resolved', result: { success: false, message: `❌ Lỗi xác nhận: ${err.message}` } }
            : m
        ),
      }));
      if (isTTSSupported) {
        speak(`Lỗi xác nhận: ${err.message}`, speechForAction());
      }
    }
  }, [activeChatId, speak, isTTSSupported]);

  const handleActionCancel = useCallback((msgId) => {
    setMessagesByChat((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).map((m) =>
        m.id === msgId
          ? { ...m, status: 'resolved', result: { success: false, message: 'Đã hủy hành động.' } }
          : m
      ),
    }));
  }, [activeChatId]);

  const handleOperationsDataChange = useCallback((tab, action, payload) => {
    switch (tab) {
      case 'rooms':
        if (action === 'create') setRooms((prev) => [...prev, payload]);
        else if (action === 'update') setRooms((prev) => prev.map((r) => (r.id === payload.id ? payload : r)));
        else if (action === 'delete') setRooms((prev) => prev.filter((r) => r.id !== payload));
        break;
      case 'market_tours':
        if (action === 'create') setMarketTours((prev) => [...prev, payload]);
        else if (action === 'update') setMarketTours((prev) => prev.map((m) => (m.id === payload.id ? payload : m)));
        else if (action === 'delete') setMarketTours((prev) => prev.filter((m) => m.id !== payload));
        break;
      case 'lunch_orders':
        if (action === 'create') setLunchOrders((prev) => [...prev, payload]);
        else if (action === 'update') setLunchOrders((prev) => prev.map((l) => (l.id === payload.id ? payload : l)));
        else if (action === 'delete') setLunchOrders((prev) => prev.filter((l) => l.id !== payload));
        break;
      case 'customers':
        if (action === 'create') setCustomers((prev) => [...prev, payload]);
        else if (action === 'update') setCustomers((prev) => prev.map((c) => (c.id === payload.id ? payload : c)));
        else if (action === 'delete') setCustomers((prev) => prev.filter((c) => c.id !== payload));
        break;
    }
  }, []);

  const handleOpenSummary = useCallback(async () => {
    setSummaryLoading(true);
    setError(null);

    try {
      const pricingRes = await fetch(apiUrl('/data/config/pricing.json'));
      const pricingConfig = await pricingRes.json();

      const result = await getDailySummary(tours, notes, reminders, pricingConfig);
      setSummary(result.summary);
    } catch (err) {
      setError(`Loi tao bao cao: ${err.message}`);
    } finally {
      setSummaryLoading(false);
    }
  }, [tours, notes, reminders]);

  const handleSpeak = useCallback((text, language, speechConfig) => {
    speak(text, speechConfig || fallbackSpeechForLanguage(language));
  }, [speak]);

  const handleRetry = useCallback(() => {
    clearTranscript();
    if (currentSpeaker === 'host') {
      startRecording('vi-VN');
    } else {
      startRecording('en-US');
    }
  }, [currentSpeaker, startRecording, clearTranscript]);

  const handleResetSampleData = useCallback(async () => {
    setError(null);
    try {
      const result = await resetSampleData();
      // Reload all data
      const [toursRes, notesRes, remindersRes, chatsRes] = await Promise.all([
        fetch(apiUrl('/tours')),
        fetch(apiUrl('/notes')),
        fetch(apiUrl('/reminders')),
        fetchChats('translation', { hasMessages: true }),
      ]);
      fetchRooms().then(setRooms).catch(() => {});
      fetchMarketTours().then(setMarketTours).catch(() => {});
      fetchLunchOrders().then(setLunchOrders).catch(() => {});
      fetchCustomers().then(setCustomers).catch(() => {});

      if (toursRes.ok) setTours(await toursRes.json());
      if (notesRes.ok) setNotes(await notesRes.json());
      if (remindersRes.ok) setReminders(await remindersRes.json());

      if (chatsRes && chatsRes.length > 0) {
        setChats(chatsRes);
        setActiveChatId(chatsRes[0].id);
        const msgs = await fetchChatMessages(chatsRes[0].id);
        setMessagesByChat((prev) => ({ ...prev, [chatsRes[0].id]: msgs }));
      }

      // Also reset float chat
      setFloatChatId(null);
      setFloatMessages([]);
    } catch (err) {
      setError(`Lỗi reset dữ liệu: ${err.message}`);
    }
  }, []);

  return (
    <div className="flex h-screen max-w-5xl mx-auto bg-gray-50">
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onCreateChat={handleCreateChat}
        onDeleteChat={handleDeleteChat}
      />

      <div className="flex flex-col flex-1 min-w-0">
        <Header onOpenDiary={() => setDiaryOpen(true)} />

        {activeTab === 'chats' ? (
          <>
            {/* Chat title bar */}
            {activeChatId && (
              <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200">
                <h2 className="text-sm font-semibold text-gray-700 truncate">
                  💬 {chats.find(c => c.id === activeChatId)?.name || 'Chat'}
                </h2>
                <button
                  onClick={() => setConfigPanelOpen(prev => !prev)}
                  className={`px-2 py-1 text-sm rounded-lg transition-colors min-h-[32px] min-w-[32px]
                    ${configPanelOpen
                      ? 'bg-green-100 text-green-700'
                      : 'text-gray-500 hover:bg-gray-100'
                    }`}
                  aria-label="Cấu hình chat"
                  title="Cấu hình chat"
                >
                  ⚙️
                </button>
              </div>
            )}
            <div className="flex flex-1 min-h-0 relative">
              <ChatWindow
                messages={messages}
                onSpeak={handleSpeak}
                isTTSSupported={isTTSSupported}
                onActionConfirm={handleActionConfirm}
                onActionCancel={handleActionCancel}
                scrollToMessageId={scrollToMessageId}
              />
              {/* Config popup overlay */}
              {configPanelOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setConfigPanelOpen(false)}
                  />
                  <div className="absolute right-0 top-0 bottom-0 z-50 shadow-2xl rounded-l-xl overflow-hidden" style={{ width: 260 }}>
                    <ChatConfigPanel
                      chat={activeChatId ? chats.find(c => c.id === activeChatId) || null : null}
                      customers={customers}
                      onUpdateChat={handleUpdateChat}
                    />
                  </div>
                </>
              )}
            </div>

            <DebugInput
              onSend={handleDebugSend}
              disabled={isLoading || isRecording}
            />

            <RecordingArea
              isRecording={isRecording}
              transcript={transcript}
              onStartHost={handleStartHost}
              onStartGuest={handleStartGuest}
              onSend={handleSendTranscript}
              onRetry={handleRetry}
              isSTTSupported={isSTTSupported}
              isLoading={isLoading}
              onOpenSummary={handleOpenSummary}
              correctionPreview={correctionPreview}
              onSendCorrected={handleSendCorrected}
              onDismissPreview={handleDismissPreview}
              onManualEdit={handleManualEdit}
            />
          </>
        ) : activeTab === 'tour' ? (
          <TourModeView />
        ) : activeTab === 'operations' ? (
          <OperationsView
            rooms={rooms}
            marketTours={marketTours}
            lunchOrders={lunchOrders}
            customers={customers}
            onDataChange={handleOperationsDataChange}
            onError={setError}
          />
        ) : activeTab === 'settings' ? (
          <SettingsView
            onResetSampleData={handleResetSampleData}
            onBackfillRag={backfillRag}
            ragSettings={ragSettings}
            onRagSettingsChange={handleRagSettingsChange}
          />
        ) : (
          <BigCalendar
            rooms={rooms}
            marketTours={marketTours}
            lunchOrders={lunchOrders}
            tours={tours}
            reminders={reminders}
          />
        )}

        <DiaryPanel
          isOpen={diaryOpen}
          onClose={() => setDiaryOpen(false)}
          tours={tours}
          notes={notes}
          reminders={reminders}
          onOpenSummary={() => {
            setDiaryOpen(false);
            handleOpenSummary();
          }}
        />

        <SummaryModal
          summary={summary}
          isLoading={summaryLoading}
          onClose={() => setSummary(null)}
        />

        <ErrorBanner error={error} onDismiss={() => setError(null)} />
      </div>
      <FloatingChat
        isOpen={floatOpen}
        onToggle={handleFloatToggle}
        messages={floatMessages}
        onSend={handleFloatSend}
        onSendCorrected={handleFloatSendCorrected}
        isLoading={floatLoading}
        onCreateChat={handleFloatCreateChat}
        onActionConfirm={handleFloatActionConfirm}
        onActionCancel={handleFloatActionCancel}
        isTTSSupported={isTTSSupported}
        onSpeak={handleSpeak}
        isSTTSupported={isSTTSupported}
        isRecording={floatIsRecording}
        transcript={floatTranscript}
        onStartRecording={handleFloatStartRecording}
        onStopRecording={handleFloatStopRecording}
        correctionPreview={floatCorrectionPreview}
        onDismissPreview={handleFloatDismissCorrection}
        error={floatError}
        onDismissError={handleFloatDismissError}
        historyView={floatHistoryView}
        assistantChats={assistantChats}
        onOpenHistory={handleFloatOpenHistory}
        onCloseHistory={handleFloatCloseHistory}
        onSelectHistoryChat={handleFloatSelectHistoryChat}
        onDeleteHistoryChat={handleFloatDeleteHistoryChat}
        onNavigateToConversation={handleNavigateToConversation}
      />
    </div>
  );
}
