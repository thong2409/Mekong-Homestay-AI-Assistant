import { useState } from 'react';

export default function Header({ onOpenDiary, onResetSampleData }) {
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    if (!resetConfirm) {
      setResetConfirm(true);
      setTimeout(() => setResetConfirm(false), 4000);
      return;
    }
    setResetting(true);
    setResetConfirm(false);
    try {
      await onResetSampleData();
    } finally {
      setResetting(false);
    }
  }

  return (
    <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🏡</span>
        <h1 className="text-xl font-bold text-green-800">Mekong Homestay</h1>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={handleReset}
          disabled={resetting}
          className={`flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] min-w-[48px] ${
            resetConfirm
              ? 'bg-red-500 text-white hover:bg-red-600 animate-pulse'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
          aria-label="Reset dữ liệu mẫu"
          title="Khôi phục toàn bộ dữ liệu mẫu (chat + đặt phòng/tour/món)"
        >
          {resetting ? '⏳' : resetConfirm ? '⚠️ Xác nhận reset?' : '🔄 Mẫu'}
        </button>
        <button
          onClick={onOpenDiary}
          className="flex items-center gap-2 px-4 py-2 bg-amber-200 text-amber-900 rounded-xl text-lg font-semibold hover:bg-amber-300 transition-colors min-h-[48px] min-w-[48px]"
          aria-label="Sổ Nhật Ký"
        >
          📒 Sổ Nhật Ký
        </button>
      </div>
    </header>
  );
}
