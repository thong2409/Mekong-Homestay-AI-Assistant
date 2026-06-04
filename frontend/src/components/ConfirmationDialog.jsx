export default function ConfirmationDialog({ action, onConfirm, onCancel, isLoading }) {
  if (!action) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full mx-4 p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Xác nhận hành động</h2>

        <p className="text-lg text-gray-700 mb-6 leading-relaxed">
          {action.confirmationText}
        </p>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="px-6 py-3 bg-red-100 text-red-700 rounded-xl text-lg font-semibold hover:bg-red-200 disabled:opacity-50 min-h-[48px]"
          >
            ❌ Hủy
          </button>
          <button
            onClick={() => onConfirm(action.toolName, action.arguments)}
            disabled={isLoading}
            className="px-6 py-3 bg-green-500 text-white rounded-xl text-lg font-semibold hover:bg-green-600 disabled:opacity-50 min-h-[48px]"
          >
            {isLoading ? '⏳ Đang xử lý...' : '✅ Đồng ý'}
          </button>
        </div>
      </div>
    </div>
  );
}
