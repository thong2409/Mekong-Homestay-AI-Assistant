function StatusBadge({ status }) {
  const colors = {
    confirmed: 'bg-green-100 text-green-800',
    pending: 'bg-yellow-100 text-yellow-800',
    cancelled: 'bg-red-100 text-red-800',
  };
  const labels = {
    confirmed: '✅ Đã xác nhận',
    pending: '⏳ Đang chờ',
    cancelled: '❌ Đã hủy',
  };

  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] || 'bg-gray-100 text-gray-600'}`}>
      {labels[status] || status}
    </span>
  );
}

export default function OperationsTable({ columns, data, onEdit, onDelete }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-gray-500">
        <div className="text-center">
          <p className="text-4xl mb-2">📋</p>
          <p className="text-sm">Chưa có dữ liệu</p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-gray-300 bg-gray-100">
            {columns.map((col) => (
              <th
                key={col.key}
                className="px-4 py-3 text-left font-semibold text-gray-800 whitespace-nowrap"
              >
                {col.label}
              </th>
            ))}
            <th className="px-4 py-3 text-left font-semibold text-gray-800 whitespace-nowrap w-[120px]">
              Thao tác
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr
              key={item.id}
              className="border-b border-gray-200 hover:bg-blue-100 transition-colors"
            >
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-2.5 text-gray-700 whitespace-nowrap">
                  {col.key === 'status' ? (
                    <StatusBadge status={item[col.key]} />
                  ) : col.key === 'num_guests' || col.key === 'num_people' ? (
                    item[col.key] ?? '—'
                  ) : (
                    item[col.key] || '—'
                  )}
                </td>
              ))}
              <td className="px-4 py-2.5 whitespace-nowrap">
                <div className="flex gap-2">
                  <button
                    onClick={() => onEdit(item)}
                    className="text-blue-600 hover:text-blue-800 hover:underline text-xs font-medium min-h-[28px] min-w-[36px]"
                    aria-label="Sửa"
                  >
                    ✏️ Sửa
                  </button>
                  <button
                    onClick={() => onDelete(item)}
                    className="text-red-500 hover:text-red-700 hover:underline text-xs font-medium min-h-[28px] min-w-[36px]"
                    aria-label="Xóa"
                  >
                    🗑️ Xóa
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
