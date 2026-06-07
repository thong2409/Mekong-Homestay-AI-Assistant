const API_FIELD_MAP = {
  tourName: 'tour_name',
  numGuests: 'num_guests',
  guestId: 'guest_id',
  guestName: 'guest_name',
  roomType: 'room_type',
  checkIn: 'check_in',
  checkOut: 'check_out',
  customerId: 'customer_id',
  marketName: 'market_name',
  numPeople: 'num_people',
  birthYear: 'birth_year',
  idNumber: 'id_number',
  createdAt: 'created_at',
};

const DB_FIELD_MAP = Object.fromEntries(
  Object.entries(API_FIELD_MAP).map(([dbKey, apiKey]) => [apiKey, dbKey])
);

function remapObject(value, fieldMap) {
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((item) => remapObject(item, fieldMap));

  return Object.fromEntries(
    Object.entries(value).map(([key, fieldValue]) => [
      fieldMap[key] || key,
      fieldValue,
    ])
  );
}

export function toApiPayload(value) {
  return remapObject(value, API_FIELD_MAP);
}

export function fromApiPayload(value) {
  return remapObject(value, DB_FIELD_MAP);
}

export function serializeActionResult(result) {
  if (!result || typeof result !== 'object') return result;

  return {
    ...result,
    ...(result.savedItem !== undefined ? { savedItem: toApiPayload(result.savedItem) } : {}),
    ...(result.data !== undefined ? { data: toApiPayload(result.data) } : {}),
  };
}
