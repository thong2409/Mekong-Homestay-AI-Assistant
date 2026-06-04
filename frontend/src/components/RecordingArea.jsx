import { useState, useEffect } from 'react';
import RecordingWave from './RecordingWave';

export default function RecordingArea({
  isRecording,
  transcript,
  onStartHost,
  onStartGuest,
  onSend,
  onRetry,
  isSTTSupported,
  isLoading,
  onOpenSummary,
  correctionPreview,
  onSendCorrected,
  onDismissPreview,
  onManualEdit,
  hostLabel = 'Chủ nói',
  guestLabel = 'Guest speaks',
  showSummaryButton = true,
}) {
  const [autoSendTimer, setAutoSendTimer] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');

  // Auto-send after 1.5s of silence if transcript exists and not recording
  useEffect(() => {
    if (transcript && !isRecording && onSend) {
      const timer = setTimeout(() => {
        onSend(transcript);
      }, 1500);
      setAutoSendTimer(timer);
      return () => clearTimeout(timer);
    }
  }, [transcript, isRecording]);

  const handleCancelAutoSend = () => {
    if (autoSendTimer) {
      clearTimeout(autoSendTimer);
      setAutoSendTimer(null);
    }
  };

  if (!isSTTSupported) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-center text-red-700 text-lg">
        ⚠️ Trình duyệt không hỗ trợ nhận diện giọng nói. Vui lòng dùng Chrome hoặc Edge.
      </div>
    );
  }

  return (
    <div className="p-4 bg-gray-50 border-t border-gray-200">
      {/* Correction Preview — shown when backend gates on correction result */}
      {correctionPreview && (
        <div className="mb-3 p-4 bg-white border-2 border-blue-300 rounded-xl">
          {/* Mode 3: Low confidence */}
          {correctionPreview.confidence === 'low' ? (
            <>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">⚠️</span>
                <p className="text-lg font-semibold text-red-700">
                  Tôi chưa nghe rõ câu này. Bạn có thể nói lại hoặc sửa text bên dưới.
                </p>
              </div>
              {isEditing ? (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      onManualEdit(editText || correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-gray-500 italic text-base">
                    "{correctionPreview.original_text}"
                  </p>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => {
                        setEditText(correctionPreview.original_text);
                        setIsEditing(true);
                      }}
                      className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-base font-medium hover:bg-blue-200"
                    >
                      ✏️ Sửa thủ công
                    </button>
                    <button
                      onClick={() => {
                        onDismissPreview();
                        onRetry();
                      }}
                      className="px-3 py-2 bg-red-100 text-red-700 rounded-lg text-base font-medium hover:bg-red-200"
                    >
                      🔄 Thử lại
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : correctionPreview.needs_clarification ? (
            /* Mode 2: Clarification needed */
            <>
              <p className="text-base text-gray-500 mb-1">Hệ thống nghe được:</p>
              <p className="text-lg text-gray-800 mb-3 italic">
                "{correctionPreview.original_text}"
              </p>
              <div className="flex items-start gap-2 mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <span className="text-xl">⚠️</span>
                <p className="text-lg text-amber-800 font-medium">
                  {correctionPreview.clarification_question}
                </p>
              </div>
              {isEditing ? (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      onManualEdit(editText || correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditText(correctionPreview.normalized_text);
                      setIsEditing(true);
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-base font-medium hover:bg-blue-200"
                  >
                    ✏️ Sửa thủ công
                  </button>
                  <button
                    onClick={() => {
                      onDismissPreview();
                      onRetry();
                    }}
                    className="px-3 py-2 bg-red-100 text-red-700 rounded-lg text-base font-medium hover:bg-red-200"
                  >
                    🔄 Thử lại
                  </button>
                </div>
              )}
            </>
          ) : (
            /* Mode 1: Standard correction (confidence high/medium, needs_confirmation) */
            <>
              <p className="text-base text-gray-500 mb-1">Hệ thống nghe được:</p>
              <p className="text-lg text-gray-800 mb-3 italic">
                "{correctionPreview.original_text}"
              </p>
              <p className="text-base text-gray-500 mb-1">Hệ thống hiểu là:</p>
              <p className="text-lg text-gray-900 font-medium mb-3">
                "{correctionPreview.normalized_text}"
              </p>
              {correctionPreview.corrections && correctionPreview.corrections.length > 0 && (
                <div className="mb-3 p-2 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-700 font-medium mb-1">📝 Đã sửa:</p>
                  {correctionPreview.corrections.map((c, i) => (
                    <p key={i} className="text-sm text-blue-600">
                      "{c.from}" → "{c.to}"
                      {c.reason ? <span className="text-gray-500"> ({c.reason})</span> : null}
                    </p>
                  ))}
                </div>
              )}
              {isEditing ? (
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-lg"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      onManualEdit(editText || correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditText(correctionPreview.normalized_text);
                      setIsEditing(true);
                    }}
                    className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-base font-medium hover:bg-blue-200"
                  >
                    ✏️ Sửa thủ công
                  </button>
                  <button
                    onClick={() => {
                      onDismissPreview();
                      onRetry();
                    }}
                    className="px-3 py-2 bg-red-100 text-red-700 rounded-lg text-base font-medium hover:bg-red-200"
                  >
                    🔄 Thử lại
                  </button>
                  <button
                    onClick={() => {
                      onDismissPreview();
                      onSendCorrected(correctionPreview.normalized_text);
                    }}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg text-base font-semibold hover:bg-green-600"
                  >
                    Gửi →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Transcript preview */}
      {transcript && !isRecording && (
        <div className="mb-3 p-3 bg-white border border-gray-300 rounded-xl flex items-center justify-between">
          <p className="text-lg text-gray-800 flex-1 mr-3">{transcript}</p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                handleCancelAutoSend();
                onRetry();
              }}
              className="px-3 py-2 bg-red-100 text-red-700 rounded-xl text-base font-medium hover:bg-red-200 min-h-[44px] min-w-[44px]"
            >
              🔄 Thử lại
            </button>
            <button
              onClick={() => {
                handleCancelAutoSend();
                onSend(transcript);
              }}
              className="px-4 py-2 bg-green-500 text-white rounded-xl text-base font-semibold hover:bg-green-600 min-h-[44px] min-w-[44px]"
            >
              Gửi →
            </button>
          </div>
        </div>
      )}

      {/* Recording indicator */}
      {isRecording && (
        <div className="mb-3 flex items-center justify-center gap-2">
          <RecordingWave />
          <span className="text-green-600 font-medium text-lg">Đang nghe...</span>
        </div>
      )}

      {/* Loading indicator */}
      {isLoading && (
        <div className="mb-3 text-center text-blue-600 text-lg">⏳ Đang xử lý...</div>
      )}

      {/* Buttons */}
      <div className="flex gap-4 justify-center">
        <button
          onClick={onStartHost}
          disabled={isRecording || isLoading}
          className="flex flex-col items-center justify-center w-40 h-24 bg-green-500 text-white rounded-2xl text-xl font-bold hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md min-h-[64px] min-w-[64px]"
        >
          🎤 {hostLabel}
        </button>
        <button
          onClick={onStartGuest}
          disabled={isRecording || isLoading}
          className="flex flex-col items-center justify-center w-40 h-24 bg-gray-600 text-white rounded-2xl text-xl font-bold hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md min-h-[64px] min-w-[64px]"
        >
          🎤 {guestLabel}
        </button>
      </div>

      {/* Summary button — hidden in tour mode */}
      {showSummaryButton && (
        <div className="mt-3 flex justify-center">
          <button
            onClick={onOpenSummary}
            className="px-6 py-3 bg-amber-500 text-white rounded-xl text-lg font-semibold hover:bg-amber-600 shadow-md min-h-[48px]"
          >
            📋 Tổng kết hôm nay
          </button>
        </div>
      )}
    </div>
  );
}
