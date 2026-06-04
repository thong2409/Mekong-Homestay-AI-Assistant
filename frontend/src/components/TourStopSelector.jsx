export default function TourStopSelector({ stops, selectedStopId, onSelect, disabled }) {
  return (
    <div className="flex-1">
      <label className="block text-xs text-gray-500 font-medium mb-1">Điểm hiện tại</label>
      <select
        value={selectedStopId || ''}
        onChange={(e) => {
          const stop = stops.find((s) => s.id === e.target.value);
          if (stop) onSelect(stop);
        }}
        disabled={disabled || stops.length === 0}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white disabled:opacity-50"
      >
        <option value="">-- Chọn điểm --</option>
        {stops.map((s) => (
          <option key={s.id} value={s.id}>{s.name_vi}</option>
        ))}
      </select>
    </div>
  );
}
