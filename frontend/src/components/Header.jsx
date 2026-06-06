export default function Header({ onOpenDiary }) {
  return (
    <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🏡</span>
        <h1 className="text-xl font-bold text-green-800">Mekong Homestay</h1>
      </div>
      <div className="flex items-center gap-2">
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
