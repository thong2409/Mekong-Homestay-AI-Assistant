import { useState } from 'react';

export default function SummaryModal({ summary, isLoading, onClose }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = summary;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!summary && !isLoading) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full mx-4 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">📋 Tổng kết hôm nay</h2>
          <button
            onClick={onClose}
            className="text-2xl text-gray-500 hover:text-gray-700 min-h-[44px] min-w-[44px]"
          >
            ✕
          </button>
        </div>

        {/* Privacy note */}
        <div className="px-4 py-2 bg-blue-50 border-b border-blue-100">
          <p className="text-sm text-blue-700">
            ℹ️ Báo cáo chỉ dùng dữ liệu tour đã đặt, ghi chú khách và lời nhắc đã xác nhận. Không gửi toàn bộ hội thoại.
          </p>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="text-center text-blue-600 text-lg py-8">⏳ Đang tạo báo cáo...</div>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-lg leading-relaxed text-gray-800">
              {summary}
            </pre>
          )}
        </div>

        {/* Actions */}
        {summary && (
          <div className="p-4 border-t border-gray-200 flex gap-3 justify-end">
            <button
              onClick={handleCopy}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl text-lg font-semibold hover:bg-blue-600 min-h-[48px]"
            >
              {copied ? '✅ Đã sao chép' : '📋 Sao chép'}
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 bg-gray-300 text-gray-800 rounded-xl text-lg font-semibold hover:bg-gray-400 min-h-[48px]"
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
