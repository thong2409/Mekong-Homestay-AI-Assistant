import { v4 as uuidv4 } from 'uuid';
import { createTourSession, updateTourSession, createTourNote, getTourSession } from '../store/dbStore.js';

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

export async function executeTourAction(toolName, args, sessionId) {
  const now = new Date().toISOString();

  switch (toolName) {
    case 'start_tour_session': {
      const id = `tour_session_${Date.now()}`;
      const session = await createTourSession({
        id,
        tourTemplateId: args.tour_template_id || '',
        tourName: args.tour_name,
        currentStop: 'welcome',
        numGuests: args.num_guests || undefined,
        language: args.language || 'en',
        status: 'active',
        startedAt: now,
      });
      return { success: true, savedItem: session, message: `Đã bắt đầu tour ${args.tour_name}` };
    }

    case 'log_tour_note': {
      const note = await createTourNote({
        id: uuidv4(),
        tourSessionId: sessionId,
        type: args.note_type,
        content: args.content,
        guestId: args.guest_id || undefined,
        createdAt: now,
      });
      // Also append note to session
      if (sessionId) {
        const session = await getTourSession(sessionId);
        if (session) {
          const notes = [...(session.notes || []), note.id];
          await updateTourSession(sessionId, { notes });
        }
      }
      return { success: true, savedItem: note, message: 'Đã lưu ghi chú tour' };
    }

    case 'end_tour_session': {
      const session = await getTourSession(args.tour_id);
      if (!session) {
        return { success: false, error: `Không tìm thấy tour với mã ${args.tour_id}` };
      }
      await updateTourSession(args.tour_id, { status: 'completed', endedAt: now });
      return { success: true, savedItem: { ...session, status: 'completed', ended_at: now }, message: `Đã kết thúc tour ${session.tour_name}` };
    }

    default:
      return { success: false, error: `Không nhận diện được hành động: ${toolName}` };
  }
}
