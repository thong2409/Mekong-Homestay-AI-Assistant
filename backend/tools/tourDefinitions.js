export const TOUR_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'start_tour_session',
      description: 'Start a river tour session for a group of guests. Called automatically when the first message arrives with no active session.',
      parameters: {
        type: 'object',
        properties: {
          tour_name: {
            type: 'string',
            description: 'Name of the tour, such as Chợ nổi Cái Răng or Cồn Sơn',
          },
          num_guests: {
            type: 'integer',
            description: 'Number of guests (optional)',
          },
          language: {
            type: 'string',
            enum: ['en', 'vi', 'mixed'],
            description: 'Main language used during the tour. Default: en',
          },
        },
        required: ['tour_name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'log_tour_note',
      description: 'Record important notes during a tour, such as guest requests, questions, incidents, or preferences. Requires confirmation before saving.',
      parameters: {
        type: 'object',
        properties: {
          note_type: {
            type: 'string',
            enum: ['guest_request', 'guest_question', 'incident', 'preference', 'other'],
            description: 'Type of note',
          },
          content: {
            type: 'string',
            description: 'Note content in Vietnamese or English',
          },
          guest_id: {
            type: 'string',
            description: 'Guest name or identifier (optional)',
          },
        },
        required: ['note_type', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'end_tour_session',
      description: 'End the current tour session and prepare data for tour summary. Requires confirmation before executing.',
      parameters: {
        type: 'object',
        properties: {
          tour_id: {
            type: 'string',
            description: 'The tour session ID to end',
          },
          summary_required: {
            type: 'boolean',
            description: 'Whether to generate a summary. Default: true',
          },
        },
        required: ['tour_id'],
      },
    },
  },
];
