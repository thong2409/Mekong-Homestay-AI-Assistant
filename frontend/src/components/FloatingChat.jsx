import { useState, useRef, useEffect } from 'react';
import ChatWindow from './ChatWindow';

export default function FloatingChat({
  isOpen,
  onToggle,
  messages,
  onSend,
  isLoading,
  floatChatId,
  onCreateChat,
  onActionConfirm,
  onActionCancel,
  isTTSSupported,
  onSpeak,
  error,
  onDismissError,
}) {
  const [inputText, setInputText] = useState('');
  const inputRef = useRef(null);

  // Focus input when popup opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text || isLoading) return;
    setInputText('');
    onSend(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Float Button */}
      <button
        onClick={onToggle}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-green-500 text-white
                    shadow-lg hover:bg-green-600 transition-all duration-200
                    flex items-center justify-center text-2xl
                    ${isOpen ? 'rotate-45 scale-90' : 'scale-100'}`}
        aria-label={isOpen ? 'Đóng trợ lý AI' : 'Mở trợ lý AI'}
      >
        {isOpen ? '✕' : '💬'}
      </button>

      {/* Chat Popup */}
      {isOpen && (
        <div
          className="fixed bottom-20 right-6 z-50 w-96 h-[32rem] bg-white rounded-xl
                     shadow-2xl border border-gray-200 flex flex-col overflow-hidden
                     animate-[slideUp_0.2s_ease-out]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-green-50 border-b border-gray-200">
            <h2 className="text-lg font-bold text-green-800">🤖 Trợ lý AI</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={onCreateChat}
                disabled={isLoading}
                className="px-2 py-1 text-sm text-green-700 hover:bg-green-200 rounded-lg
                           transition-colors min-h-[36px] min-w-[36px]"
                aria-label="Tạo chat mới"
                title="Tạo chat mới"
              >
                + Mới
              </button>
              <button
                onClick={onToggle}
                className="px-2 py-1 text-sm text-gray-500 hover:bg-gray-200 rounded-lg
                           transition-colors min-h-[36px] min-w-[36px]"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mx-3 mt-2 p-2 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between">
              <span className="text-sm text-red-700 truncate mr-2">{error}</span>
              <button
                onClick={onDismissError}
                className="text-red-500 hover:text-red-700 text-sm flex-shrink-0"
              >
                ✕
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-hidden">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-gray-400 p-6 text-center">
                <div>
                  <p className="text-4xl mb-3">🤖</p>
                  <p className="text-base">Chào bạn! Tôi là trợ lý AI.</p>
                  <p className="text-sm mt-1">Hãy hỏi tôi bất cứ điều gì.</p>
                </div>
              </div>
            ) : (
              <ChatWindow
                messages={messages}
                onSpeak={onSpeak}
                isTTSSupported={isTTSSupported}
                onActionConfirm={onActionConfirm}
                onActionCancel={onActionCancel}
              />
            )}
          </div>

          {/* Input Area */}
          <div className="p-3 border-t border-gray-200 bg-gray-50">
            {/* Loading indicator */}
            {isLoading && (
              <div className="mb-2 text-center text-blue-600 text-sm">⏳ Đang xử lý...</div>
            )}
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isLoading ? 'Đang xử lý...' : 'Nhập tin nhắn...'}
                disabled={isLoading}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-base
                           focus:outline-none focus:ring-2 focus:ring-green-400
                           disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSend}
                disabled={!inputText.trim() || isLoading}
                className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold
                           hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed
                           transition-colors min-h-[40px]"
              >
                Gửi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-up animation */}
      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
