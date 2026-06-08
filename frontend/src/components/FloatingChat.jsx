import { useState, useRef, useEffect } from 'react';
import ChatWindow from './ChatWindow';

const MEMORY_COMMAND = '/ky_uc';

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
  historyView,
  assistantChats,
  onOpenHistory,
  onCloseHistory,
  onSelectHistoryChat,
  onDeleteHistoryChat,
  onNavigateToConversation,
}) {
  const [inputText, setInputText] = useState('');
  const inputRef = useRef(null);
  const commandDraft = inputText.trim();
  const showMemoryCommandSuggestion =
    !isLoading &&
    !isRecording &&
    commandDraft.startsWith('/') &&
    MEMORY_COMMAND.startsWith(commandDraft) &&
    commandDraft !== MEMORY_COMMAND &&
    !/\s/.test(commandDraft);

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

  const acceptMemoryCommand = () => {
    setInputText(`${MEMORY_COMMAND} `);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSend = () => {
    const text = inputText.trim();
    if (!text || isLoading) return;

    if (text === MEMORY_COMMAND) {
      acceptMemoryCommand();
      return;
    }

    setInputText('');

    if (text.startsWith(MEMORY_COMMAND)) {
      const afterPrefix = text.slice(MEMORY_COMMAND.length).trim();
      if (!afterPrefix) {
        acceptMemoryCommand();
        return;
      }
      onSend(text, { directRag: true });
      return;
    }

    onSend(text);
  };

  const handleKeyDown = (e) => {
    if (showMemoryCommandSuggestion && (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey))) {
      e.preventDefault();
      acceptMemoryCommand();
      return;
    }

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

  function formatRelativeTime(isoString) {
    if (!isoString) return '';
    const now = new Date();
    const date = new Date(isoString);
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Vừa xong';
    if (diffMins < 60) return `${diffMins} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays === 1) return 'Hôm qua';
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return date.toLocaleDateString('vi-VN');
  }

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
                onClick={onOpenHistory}
                disabled={isLoading}
                className="px-2 py-1 text-sm text-green-700 hover:bg-green-200 rounded-lg
                           transition-colors min-h-[36px] min-w-[36px]"
                aria-label="Lịch sử chat"
                title="Lịch sử chat"
              >
                🕐
              </button>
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

          {/* History View */}
          {historyView && (
            <>
              <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-700">🕐 Lịch sử chat</h3>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      onCloseHistory();
                      onCreateChat();
                    }}
                    className="px-2 py-1 text-sm text-green-700 hover:bg-green-200 rounded-lg
                               transition-colors"
                    title="Tạo chat mới"
                  >
                    + Mới
                  </button>
                  <button
                    onClick={onCloseHistory}
                    className="px-2 py-1 text-sm text-gray-500 hover:bg-gray-200 rounded-lg
                               transition-colors"
                    aria-label="Đóng lịch sử"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {assistantChats.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 px-4">
                    <p className="text-lg mb-2">🕐</p>
                    <p className="text-sm text-center">Chưa có chat nào</p>
                    <button
                      onClick={() => {
                        onCloseHistory();
                        onCreateChat();
                      }}
                      className="mt-3 px-4 py-2 bg-green-500 text-white text-sm rounded-lg
                                 hover:bg-green-600 transition-colors"
                    >
                      Tạo chat mới
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {assistantChats.map((chat) => (
                      <div
                        key={chat.id}
                        className="flex items-center justify-between px-4 py-3 hover:bg-gray-50
                                   transition-colors cursor-pointer group"
                      >
                        <div
                          className="flex-1 min-w-0 mr-2"
                          onClick={() => onSelectHistoryChat(chat.id)}
                        >
                          <p className="text-sm font-medium text-gray-800 truncate">
                            {chat.name || 'New Chat'}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {formatRelativeTime(chat.lastMessageAt)}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm('Xóa chat này?')) {
                              onDeleteHistoryChat(chat.id);
                            }
                          }}
                          className="opacity-0 group-hover:opacity-100 px-2 py-1 text-sm
                                     text-red-500 hover:bg-red-50 rounded transition-all"
                          aria-label="Xóa chat"
                          title="Xóa chat"
                        >
                          🗑
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-gray-200 bg-gray-50">
                <p className="text-center text-xs text-gray-400">
                  Chọn một chat để tiếp tục hoặc tạo chat mới
                </p>
              </div>
            </>
          )}

          {/* Chat View */}
          {!historyView && (
            <>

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
              onNavigateToConversation={onNavigateToConversation}
              emptyState="assistant"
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
              <div className="relative flex-1 min-w-0">
                {showMemoryCommandSuggestion && (
                  <button
                    type="button"
                    aria-label="Accept /ky_uc command"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={acceptMemoryCommand}
                    className="absolute bottom-full left-0 mb-2 w-full rounded-lg border border-green-200
                               bg-white px-3 py-2 text-left shadow-xl shadow-green-900/10
                               hover:border-green-300 hover:bg-green-50 transition-colors"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-mono text-sm font-semibold text-green-700">
                          {MEMORY_COMMAND}
                        </span>
                        <span className="block truncate text-xs text-gray-500">Ky uc</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[11px] text-gray-400">
                        <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono">Tab</kbd>
                        <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono">Enter</kbd>
                      </span>
                    </span>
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-base
                             focus:outline-none focus:ring-2 focus:ring-green-400
                             disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>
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
            </>
          )}
        </div>
      )}
    </>
  );
}
