const CATEGORY_LABELS = {
  di_ung: '⚠️ Dị ứng',
  so_thich: '❤️ Sở thích',
  yeu_cau_dac_biet: '📌 Yêu cầu đặc biệt',
  khac: '📝 Khác',
};

const STATUS_LABELS = {
  pending: '⏳ Chờ xác nhận',
  confirmed: '✅ Đã xác nhận',
  cancelled: '❌ Đã hủy',
  active: '🔔 Đang hoạt động',
  done: '✅ Đã xong',
};

export default function DiaryPanel({ isOpen, onClose, tours, notes, reminders, onOpenSummary }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/30" onClick={onClose} />

      {/* Panel */}
      <div className="w-96 max-w-[85vw] bg-white h-full shadow-2xl overflow-y-auto">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-xl font-bold text-gray-800">📒 Sổ Nhật Ký</h2>
          <button
            onClick={onClose}
            className="text-2xl text-gray-400 hover:text-gray-600 min-h-[44px] min-w-[44px]"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* Tours */}
          <section>
            <h3 className="text-lg font-semibold text-green-700 mb-2">🚤 Tour đã đặt</h3>
            {tours.length === 0 ? (
              <p className="text-gray-400 italic">Chưa có tour nào</p>
            ) : (
              <ul className="space-y-2">
                {tours.map((t) => (
                  <li key={t.id} className="p-3 bg-green-50 rounded-xl">
                    <p className="font-medium">{t.tour_name}</p>
                    <p className="text-sm text-gray-600">
                      {t.date} {t.time && `lúc ${t.time}`}
                      {t.num_guests && ` — ${t.num_guests} khách`}
                    </p>
                    <p className="text-sm font-medium">
                      {STATUS_LABELS[t.status] || t.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Notes */}
          <section>
            <h3 className="text-lg font-semibold text-blue-700 mb-2">📝 Ghi chú khách</h3>
            {notes.length === 0 ? (
              <p className="text-gray-400 italic">Chưa có ghi chú nào</p>
            ) : (
              <ul className="space-y-2">
                {notes.map((n) => (
                  <li key={n.id} className="p-3 bg-blue-50 rounded-xl">
                    <p className="text-sm text-blue-600 font-medium mb-1">
                      {CATEGORY_LABELS[n.category] || n.category}
                    </p>
                    <p>{n.content}</p>
                    {n.guest_id && <p className="text-sm text-gray-500">Khách: {n.guest_id}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Reminders */}
          <section>
            <h3 className="text-lg font-semibold text-amber-700 mb-2">⏰ Lời nhắc</h3>
            {reminders.length === 0 ? (
              <p className="text-gray-400 italic">Chưa có lời nhắc nào</p>
            ) : (
              <ul className="space-y-2">
                {reminders.map((r) => (
                  <li key={r.id} className="p-3 bg-amber-50 rounded-xl">
                    <p className="font-medium">{r.task}</p>
                    <p className="text-sm text-gray-600">{r.time}</p>
                    <p className="text-sm">
                      {STATUS_LABELS[r.status] || r.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Summary button */}
          <button
            onClick={onOpenSummary}
            className="w-full py-3 bg-amber-500 text-white rounded-xl text-lg font-semibold hover:bg-amber-600 min-h-[48px]"
          >
            📋 Tổng kết hôm nay
          </button>
        </div>
      </div>
    </div>
  );
}
