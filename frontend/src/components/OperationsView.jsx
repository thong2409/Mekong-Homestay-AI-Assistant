import { useState, useCallback } from 'react';
import OperationsTable from './OperationsTable';
import OperationFormModal from './OperationFormModal';
import {
  createRoom, updateRoom, deleteRoom,
  createMarketTour, updateMarketTour, deleteMarketTour,
  createLunchOrder, updateLunchOrder, deleteLunchOrder,
  createCustomer, updateCustomer, deleteCustomer,
} from '../services/apiClient';

const SUB_TABS = [
  { key: 'rooms', label: '🏠 Phòng' },
  { key: 'market_tours', label: '🚤 Chợ nổi' },
  { key: 'lunch_orders', label: '🍜 Bữa trưa' },
  { key: 'customers', label: '👤 Khách hàng' },
];

const COLUMNS = {
  rooms: [
    { key: 'guest_name', label: 'Khách' },
    { key: 'room_type', label: 'Loại phòng' },
    { key: 'check_in', label: 'Ngày nhận' },
    { key: 'check_out', label: 'Ngày trả' },
    { key: 'status', label: 'Trạng thái' },
  ],
  market_tours: [
    { key: 'market_name', label: 'Tên chợ' },
    { key: 'date', label: 'Ngày' },
    { key: 'time', label: 'Giờ' },
    { key: 'num_guests', label: 'Số khách' },
    { key: 'status', label: 'Trạng thái' },
  ],
  lunch_orders: [
    { key: 'guest_name', label: 'Khách' },
    { key: 'dish', label: 'Món' },
    { key: 'date', label: 'Ngày' },
    { key: 'num_people', label: 'Số người' },
    { key: 'status', label: 'Trạng thái' },
  ],
  customers: [
    { key: 'name', label: 'Tên' },
    { key: 'birth_year', label: 'Năm sinh' },
    { key: 'nationality', label: 'Quốc tịch' },
    { key: 'phone', label: 'SĐT' },
    { key: 'id_number', label: 'CCCD/Hộ chiếu' },
  ],
};

const FORM_FIELDS = {
  rooms: [
    { key: 'guest_name', label: 'Tên khách', required: true, placeholder: 'VD: Chị Thư' },
    { key: 'room_type', label: 'Loại phòng', required: true, placeholder: 'VD: phòng đôi' },
    { key: 'check_in', label: 'Ngày nhận', placeholder: 'VD: 2026-06-01' },
    { key: 'check_out', label: 'Ngày trả', placeholder: 'VD: 2026-06-03' },
  ],
  market_tours: [
    { key: 'market_name', label: 'Tên chợ', required: true, placeholder: 'VD: Chợ nổi Cái Răng' },
    { key: 'date', label: 'Ngày', placeholder: 'VD: 2026-06-20' },
    { key: 'time', label: 'Giờ', placeholder: 'VD: 05:00' },
    { key: 'num_guests', label: 'Số khách', type: 'number', placeholder: 'VD: 3' },
  ],
  lunch_orders: [
    { key: 'guest_name', label: 'Tên khách', required: true, placeholder: 'VD: Chị Lan' },
    { key: 'dish', label: 'Món', required: true, placeholder: 'VD: bánh xèo' },
    { key: 'date', label: 'Ngày', placeholder: 'VD: 2026-06-20' },
    { key: 'num_people', label: 'Số người', type: 'number', placeholder: 'VD: 2' },
  ],
  customers: [
    { key: 'name', label: 'Tên khách', required: true, placeholder: 'VD: Nguyễn Văn A' },
    { key: 'birth_year', label: 'Năm sinh', placeholder: 'VD: 1990' },
    { key: 'nationality', label: 'Quốc tịch', placeholder: 'VD: Việt Nam' },
    { key: 'phone', label: 'SĐT', placeholder: 'VD: 0912345678' },
    { key: 'id_number', label: 'CCCD/Hộ chiếu', placeholder: 'VD: 123456789' },
  ],
};

const API = {
  rooms: { create: createRoom, update: updateRoom, delete: deleteRoom },
  market_tours: { create: createMarketTour, update: updateMarketTour, delete: deleteMarketTour },
  lunch_orders: { create: createLunchOrder, update: updateLunchOrder, delete: deleteLunchOrder },
  customers: { create: createCustomer, update: updateCustomer, delete: deleteCustomer },
};

export default function OperationsView({ rooms, marketTours, lunchOrders, customers, onDataChange, onError }) {
  const [activeSubTab, setActiveSubTab] = useState('rooms');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const dataByTab = { rooms, market_tours: marketTours, lunch_orders: lunchOrders, customers };
  const currentData = dataByTab[activeSubTab];
  const currentColumns = COLUMNS[activeSubTab];
  const currentFields = FORM_FIELDS[activeSubTab];
  const currentApi = API[activeSubTab];

  const handleCreate = useCallback(() => {
    setEditingItem(null);
    setModalOpen(true);
  }, []);

  const handleEdit = useCallback((item) => {
    setEditingItem(item);
    setModalOpen(true);
  }, []);

  const handleDelete = useCallback(async (item) => {
    if (!window.confirm(`Xóa mục này? Hành động này không thể hoàn tác.`)) return;
    try {
      await currentApi.delete(item.id);
      onDataChange(activeSubTab, 'delete', item.id);
    } catch (err) {
      onError(`Lỗi xóa: ${err.message}`);
    }
  }, [currentApi, activeSubTab, onDataChange, onError]);

  const handleSave = useCallback(async (formData) => {
    try {
      if (editingItem) {
        const updated = await currentApi.update(editingItem.id, formData);
        onDataChange(activeSubTab, 'update', updated);
      } else {
        const created = await currentApi.create(formData);
        onDataChange(activeSubTab, 'create', created);
      }
      setModalOpen(false);
      setEditingItem(null);
    } catch (err) {
      onError(`Lỗi lưu: ${err.message}`);
    }
  }, [editingItem, currentApi, activeSubTab, onDataChange, onError]);

  const modalTitle = editingItem
    ? `✏️ Sửa ${SUB_TABS.find((t) => t.key === activeSubTab)?.label?.replace(/^[^\s]+\s/, '') || ''}`
    : `+ Tạo mới`;

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Sub-tab bar */}
      <div className="flex items-center justify-between px-4 border-b border-gray-200 bg-gray-50">
        <div className="flex gap-1">
          {SUB_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors min-h-[44px] ${
                activeSubTab === tab.key
                  ? 'text-blue-600 border-blue-600 bg-white'
                  : 'text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleCreate}
          className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors min-h-[40px]"
        >
          + Tạo mới
        </button>
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto">
        <OperationsTable
          columns={currentColumns}
          data={currentData}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      </div>

      {/* Form Modal */}
      <OperationFormModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingItem(null); }}
        onSave={handleSave}
        initialData={editingItem}
        title={modalTitle}
        fields={currentFields}
      />
    </div>
  );
}
