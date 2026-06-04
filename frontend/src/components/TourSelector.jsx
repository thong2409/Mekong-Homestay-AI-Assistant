export default function TourSelector({ tours, selectedTourId, onSelect, disabled }) {
  return (
    <div className="flex-1">
      <label className="block text-xs text-gray-500 font-medium mb-1">Tour</label>
      <select
        value={selectedTourId || ''}
        onChange={(e) => {
          const tour = tours.find((t) => t.id === e.target.value);
          if (tour) onSelect(tour);
        }}
        disabled={disabled}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white disabled:opacity-50"
      >
        <option value="">-- Chọn tour --</option>
        {tours.map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>
    </div>
  );
}
