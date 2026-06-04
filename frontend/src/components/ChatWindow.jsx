import { useEffect, useRef } from 'react';
import ChatBubble from './ChatBubble';

export default function ChatWindow({ messages, onSpeak, isTTSSupported, onActionConfirm, onActionCancel }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
        <ChatBubble
          key={msg.id}
          message={msg}
          onSpeak={onSpeak}
          isTTSSupported={isTTSSupported}
          onActionConfirm={onActionConfirm}
          onActionCancel={onActionCancel}
        />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
