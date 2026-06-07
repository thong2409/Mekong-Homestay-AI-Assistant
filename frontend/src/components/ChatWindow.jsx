import { useEffect, useRef, useCallback } from 'react';
import ChatBubble from './ChatBubble';

export default function ChatWindow({ messages, onSpeak, isTTSSupported, onActionConfirm, onActionCancel, scrollToMessageId, onNavigateToConversation }) {
  const bottomRef = useRef(null);
  const messageRefs = useRef({});

  const setMessageRef = useCallback((id, el) => {
    if (el) {
      messageRefs.current[id] = el;
    }
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Scroll to and highlight a specific message
  useEffect(() => {
    if (!scrollToMessageId) return;
    const el = messageRefs.current[scrollToMessageId];
    if (!el) return;

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-2', 'ring-yellow-400', 'bg-yellow-50');
    const timer = setTimeout(() => {
      el.classList.remove('ring-2', 'ring-yellow-400', 'bg-yellow-50');
    }, 3000);

    return () => clearTimeout(timer);
  }, [scrollToMessageId]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500 text-lg p-6 text-center">
        <div>
          <p className="text-4xl mb-4">🏡</p>
          <p>Nhấn nút <strong>"Chủ nói"</strong> hoặc <strong>"Guest speaks"</strong></p>
          <p className="mt-1">để bắt đầu trò chuyện</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 bg-white rounded-xl shadow-inner">
      {messages.map((msg) => (
        <div
          key={msg.id}
          ref={(el) => setMessageRef(msg.id, el)}
        >
          <ChatBubble
            message={msg}
            onSpeak={onSpeak}
            isTTSSupported={isTTSSupported}
            onActionConfirm={onActionConfirm}
            onActionCancel={onActionCancel}
            onNavigateToConversation={onNavigateToConversation}
          />
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
