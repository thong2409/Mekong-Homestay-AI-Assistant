import { useState, useRef, useEffect } from 'react';
import ChatWindow from './ChatWindow';

export default function FloatingChat({
  isOpen,
  onToggle,
  messages,
  onSend,
  onSendCorrected,
  isLoading,
  onCreateChat,
  onActionConfirm,
  onActionCancel,
  isTTSSupported,
  onSpeak,
  isSTTSupported,
  isRecording,
  transcript,
  onStartRecording,
  onStopRecording,
  correctionPreview,
  onDismissPreview,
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

  // When STT transcript arrives, auto-send
  useEffect(() => {
    if (transcript && !isRecording && !isLoading) {
      onSend(transcript);
    }
  }, [transcript, isRecording]);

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

  const handleMicToggle = () => {
    if (isRecording) {
      onStopRecording();
    } else {
      onStartRecording('vi-VN');
    }
  };

  const handleCorrectedSend = () => {
    if (correctionPreview?.normalized_text) {
      onSendCorrected(correctionPreview.normalized_text);
    }
  };

  const handleManualEdit = () => {
    if (correctionPreview?.normalized_text) {
      setInputText(correctionPreview.normalized_text);
      onDismissPreview();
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
                     animate-slideUp"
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

          {/* Correction Preview */}
          {correctionPreview && (
            <div className="mx-3 mt-2 p-3 bg-yellow-50 border border-yellow-300 rounded-lg">
              <div className="flex items-start justify-between mb-2">
                <span className="text-sm font-semibold text-yellow-800">
                  🎤 Kiểm tra lại nội dung
                </span>
                <button
                  onClick={onDismissPreview}
                  className="text-yellow-600 hover:text-yellow-800 text-sm"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-yellow-700 mb-1">
                Nguyên văn: "{correctionPreview.original_text}"
              </p>
              <p className="text-sm text-green-700 font-medium mb-2">
                Đã sửa: "{correctionPreview.normalized_text}"
              </p>
              {correctionPreview.corrections && correctionPreview.corrections.length > 0 && (
                <div className="mb-2">
                  {correctionPreview.corrections.map((c, i) => (
                    <span key={i} className="inline-block mr-1 mb-1 px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs rounded-full">
                      {c.from} → {c.to}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleCorrectedSend}
                  className="flex-1 px-3 py-1.5 bg-green-500 text-white text-sm rounded-lg
                             hover:bg-green-600 transition-colors"
                >
                  ✓ Đồng ý
                </button>
                <button
                  onClick={handleManualEdit}
                  className="flex-1 px-3 py-1.5 bg-gray-200 text-gray-700 text-sm rounded-lg
                             hover:bg-gray-300 transition-colors"
                >
                  ✎ Sửa lại
                </button>
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto flex flex-col">
            <ChatWindow
              messages={messages}
              onSpeak={onSpeak}
              isTTSSupported={isTTSSupported}
              onActionConfirm={onActionConfirm}
              onActionCancel={onActionCancel}
            />
          </div>

          {/* Input Area */}
          <div className="p-3 border-t border-gray-200 bg-gray-50">
            {/* Recording indicator */}
            {isRecording && (
              <div className="mb-2 text-center text-red-600 text-sm animate-pulse">
                🎤 Đang nghe...
              </div>
            )}
            {/* Loading indicator */}
            {isLoading && (
              <div className="mb-2 text-center text-blue-600 text-sm">⏳ Đang xử lý...</div>
            )}
            <div className="flex gap-2">
              {/* STT Mic Button */}
              {isSTTSupported && (
                <button
                  onClick={handleMicToggle}
                  disabled={isLoading}
                  className={`px-3 py-2 rounded-lg font-semibold transition-colors min-h-[40px]
                              ${isRecording
                                ? 'bg-red-500 text-white hover:bg-red-600 animate-pulse'
                                : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                  aria-label={isRecording ? 'Dừng thu âm' : 'Thu âm giọng nói'}
                  title={isRecording ? 'Dừng thu âm' : 'Thu âm giọng nói'}
                >
                  🎤
                </button>
              )}
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isLoading ? 'Đang xử lý...' : isRecording ? 'Đang nghe...' : 'Nhập tin nhắn...'}
                disabled={isLoading || isRecording}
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
    </>
  );
}
