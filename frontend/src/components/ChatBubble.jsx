import { useState } from 'react';

const BUBBLE_STYLES = {
  host: 'ml-auto bg-green-500 text-white rounded-br-sm',
  guest: 'mr-auto bg-gray-200 text-gray-900 rounded-bl-sm',
  system: 'mx-auto bg-yellow-100 text-gray-800 italic text-center max-w-[80%] rounded-b-sm',
  assistant: 'mx-auto bg-blue-100 text-gray-800 max-w-[80%]',
  action: 'mx-auto bg-amber-50 border-2 border-amber-400 rounded-2xl max-w-[80%]',
};

const LABELS = {
  host: 'Chủ nhà',
  guest: 'Guest',
  system: 'Hệ thống',
  assistant: 'Trợ lý',
  action: 'Hành động',
};

export default function ChatBubble({ message, onSpeak, isTTSSupported, onActionConfirm, onActionCancel, onNavigateToConversation }) {
  const style = BUBBLE_STYLES[message.speaker] || BUBBLE_STYLES.assistant;
  const label = LABELS[message.speaker] || LABELS.assistant;

  const handleSpeak = () => {
    if (onSpeak) {
      onSpeak(message.displayText, message.language, message.speech);
    }
  };

  const [evidenceOpen, setEvidenceOpen] = useState(false);

  // Action card rendering — returns early for action messages
  if (message.speaker === 'action') {
    const { status } = message;
    const handleSpeak = () => {
      if (!onSpeak) return;
      const text = status === 'resolved' ? message.result?.message : message.displayText;
      onSpeak(text, message.language, message.speech);
    };
    return (
      <div className="flex flex-col items-center mb-3">
        <span className="text-xs text-gray-500 font-medium mb-1 px-1">{label}</span>
        <div className={`px-4 py-3 rounded-2xl text-lg leading-relaxed shadow-sm ${BUBBLE_STYLES.action}`}>
          {status === 'resolved' ? (
            <p className="text-gray-700">{message.result?.message}</p>
          ) : (
            <>
              <p className="text-gray-800 mb-4">{message.displayText}</p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => onActionCancel && onActionCancel(message.id)}
                  disabled={status === 'loading'}
                  className="px-5 py-2 bg-red-100 text-red-700 rounded-xl text-base font-semibold hover:bg-red-200 disabled:opacity-50 min-h-[44px]"
                >
                  ❌ Hủy
                </button>
                <button
                  onClick={() => onActionConfirm && onActionConfirm(message.id, message.toolName, message.arguments)}
                  disabled={status === 'loading'}
                  className="px-5 py-2 bg-green-500 text-white rounded-xl text-base font-semibold hover:bg-green-600 disabled:opacity-50 min-h-[44px]"
                >
                  {status === 'loading' ? '⏳ Đang xử lý...' : '✅ Đồng ý'}
                </button>
              </div>
            </>
          )}
        </div>
        {isTTSSupported && (
          <button
            onClick={handleSpeak}
            className="mt-1 text-sm text-blue-600 hover:text-blue-700 px-2 py-1"
            aria-label="Đọc to"
          >
            🔊 Đọc
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-col mb-3 ${message.speaker === 'host' ? 'items-end' : message.speaker === 'guest' ? 'items-start' : 'items-center'}`}>
      <span className="text-xs text-gray-500 font-medium mb-1 px-1">{label}</span>
      <div
        className={`max-w-[75%] px-4 py-3 rounded-2xl text-lg leading-relaxed shadow-sm ${style}`}
      >
        {message.displayText}
      </div>
      {/* RAG Evidence Section */}
      {message.rag && message.rag.evidence && message.rag.evidence.length > 0 && (
        <div className="mt-1 w-full max-w-[75%]">
          <button
            onClick={() => setEvidenceOpen((prev) => !prev)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 px-1 py-0.5 rounded"
          >
            <span>{evidenceOpen ? '▼' : '▶'}</span>
            <span>🔍 Nguồn ({message.rag.evidence.length})</span>
          </button>
          {evidenceOpen && (
            <div className="mt-1 bg-blue-50 border border-blue-200 rounded-lg overflow-hidden">
              {message.rag.evidence.map((item, i) => {
                // Support both old flat strings and new structured objects
                const isObject = typeof item === 'object' && item !== null;
                const convId = isObject ? item.conversation_id : null;
                const msgId = isObject ? item.source_message_ids?.[0] || null : null;
                const content = isObject ? item.content : String(item);
                const isClickable = !!convId;

                return isClickable ? (
                  <button
                    key={i}
                    onClick={() => onNavigateToConversation?.(convId, msgId)}
                    className={`w-full text-left px-3 py-2 text-xs text-blue-700 hover:bg-blue-100
                                 hover:underline cursor-pointer transition-colors
                                 ${i > 0 ? 'border-t border-blue-100' : ''}`}
                    title="Mở cuộc hội thoại gốc"
                  >
                    {content}
                  </button>
                ) : (
                  <div
                    key={i}
                    className={`px-3 py-2 text-xs text-gray-700 ${
                      i > 0 ? 'border-t border-blue-100' : ''
                    }`}
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {(message.speaker === 'assistant' || message.speaker === 'guest') && isTTSSupported && (
        <button
          onClick={handleSpeak}
          className="mt-1 text-sm text-blue-600 hover:text-blue-700 px-2 py-1"
          aria-label="Đọc to"
        >
          🔊 Đọc
        </button>
      )}
    </div>
  );
}
