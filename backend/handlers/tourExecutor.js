import { v4 as uuidv4 } from 'uuid';
import { readJSON, writeJSON } from '../store/jsonStore.js';

export function generateTourConfirmationText(toolName, args) {
  switch (toolName) {
    case 'log_tour_note':
      return `Hệ thống sẽ lưu ghi chú tour: "${args.content}". Xác nhận?`;
    case 'end_tour_session':
      return `Kết thúc tour${args.summary_required !== false ? ' và tạo tổng kết' : ''}. Xác nhận?`;
    default:
      return `Xác nhận thực hiện hành động ${toolName}?`;
  }
}

export function executeTourAction(toolName, args, sessionId) {
  const now = new Date().toISOString();

  switch (toolName) {
    case 'start_tour_session': {
      const id = `tour_session_${Date.now()}`;
      const session = {
        id,
        tour_template_id: args.tour_template_id || '',
        tour_name: args.tour_name,
        current_stop: 'welcome',
        num_guests: args.num_guests || undefined,
        language: args.language || 'en',
        status: 'active',
        started_at: now,
        ended_at: null,
        messages: [],
        notes: [],
      };
      const sessions = readJSON('tour_sessions.json');
      sessions.push(session);
      writeJSON('tour_sessions.json', sessions);
      return { success: true, savedItem: session, message: `Đã bắt đầu tour ${args.tour_name}` };
    }

    case 'log_tour_note': {
      const id = uuidv4();
      const note = {
        id,
        tour_session_id: sessionId,
        type: args.note_type,
        content: args.content,
        guest_id: args.guest_id || undefined,
        created_at: now,
      };
      const notes = readJSON('tour_notes.json');
      notes.push(note);
      writeJSON('tour_notes.json', notes);

      // Also add note ref to session
      if (sessionId) {
        const sessions = readJSON('tour_sessions.json');
        const session = sessions.find((s) => s.id === sessionId);
        if (session) {
          session.notes.push(note.id);
          writeJSON('tour_sessions.json', sessions);
        }
      }

      return { success: true, savedItem: note, message: 'Đã lưu ghi chú tour' };
    }

    case 'end_tour_session': {
      const sessions = readJSON('tour_sessions.json');
      const idx = sessions.findIndex((s) => s.id === args.tour_id);
      if (idx === -1) {
        return { success: false, error: `Không tìm thấy tour với mã ${args.tour_id}` };
      }
      sessions[idx].status = 'completed';
      sessions[idx].ended_at = now;
      writeJSON('tour_sessions.json', sessions);
      return {
        success: true,
        savedItem: sessions[idx],
        message: `Đã kết thúc tour ${sessions[idx].tour_name}`,
      };
    }

    default:
      return { success: false, error: `Không nhận diện được hành động: ${toolName}` };
  }
}
