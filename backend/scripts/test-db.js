// Quick integration test for PostgreSQL migration
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env') });

import {
  listConversations, getConversation, createConversation,
  updateConversation, deleteConversation, touchConversation,
  listMessages, appendMessages,
  countMessagesWithoutEmbedding,
  createTour, listTours,
} from '../store/dbStore.js';

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`  ✅ ${name}`);
    passed++;
  } else {
    console.log(`  ❌ ${name} ${detail}`);
    failed++;
  }
}

async function testCase1() {
  console.log('\n========================================');
  console.log('TEST CASE 1: CRUD Conversations + New Fields');
  console.log('========================================\n');

  // 1. List existing
  const before = await listConversations();
  console.log(`[1] Existing conversations: ${before.length}`);
  check('Has existing conversations', before.length > 0);

  // 2. Create
  const chat = await createConversation({ type: 'translation' });
  console.log(`[2] Created chat: ${chat.id}`);
  check('Has id', !!chat.id);
  check('Name is New Chat', chat.name === 'New Chat');
  check('Type is translation', chat.type === 'translation');
  check('Status defaults to active', chat.status === 'active');
  check('Has createdAt', !!chat.createdAt);

  // 3. Update with new fields
  const updated = await updateConversation(chat.id, {
    name: 'Test - Khach John Smith',
    language: 'en',
    status: 'active',
    guestName: 'John Smith',
    checkinDate: '2026-06-05',
    checkoutDate: '2026-06-07',
  });
  console.log('[3] Updated conversation');
  check('name updated', updated.name === 'Test - Khach John Smith');
  check('language set', updated.language === 'en', `got: ${updated.language}`);
  check('status set', updated.status === 'active');
  check('guestName set', updated.guestName === 'John Smith', `got: ${updated.guestName}`);
  check('checkinDate set', updated.checkinDate === '2026-06-05');
  check('checkoutDate set', updated.checkoutDate === '2026-06-07');

  // 4. Verify persistence
  const verify = await getConversation(chat.id);
  console.log('[4] Verified persisted');
  check('name persisted', verify.name === 'Test - Khach John Smith');
  check('language persisted', verify.language === 'en');
  check('status persisted', verify.status === 'active');

  // 5. Append messages
  await appendMessages(chat.id, [
    { id: 'test-msg-1', speaker: 'host', displayText: 'Xin chao', language: 'vi', timestamp: new Date() },
    { id: 'test-msg-2', speaker: 'assistant', displayText: 'Hello! How can I help?', language: 'en', timestamp: new Date(), toolName: 'translate', metadata: { model: 'deepseek-chat' } },
  ]);
  const msgs = await listMessages(chat.id);
  console.log('[5] Messages');
  check('2 messages appended', msgs.length === 2, `got: ${msgs.length}`);
  check('msg[0] speaker is host', msgs[0].speaker === 'host');
  check('msg[0] sequence_index is 0', msgs[0].sequenceIndex === 0);
  check('msg[0] conversation_id set', msgs[0].conversationId === chat.id);
  check('msg[1] speaker is assistant', msgs[1].speaker === 'assistant');
  check('msg[1] toolName set', msgs[1].toolName === 'translate');
  check('msg[1] metadata set', msgs[1].metadata?.model === 'deepseek-chat');

  // 6. Embed count
  const embedCount = await countMessagesWithoutEmbedding();
  console.log(`[6] Messages without embedding: ${embedCount}`);
  check('embed count >= 2', embedCount >= 2);

  // 7. Delete (cascade)
  await deleteConversation(chat.id);
  const deleted = await getConversation(chat.id);
  console.log('[7] Delete');
  check('deleted', deleted === null);

  const msgsAfter = await listMessages(chat.id);
  check('cascade: messages also deleted', msgsAfter.length === 0);

  return { passed, failed };
}

async function testCase2() {
  console.log('\n========================================');
  console.log('TEST CASE 2: Operations CRUD');
  console.log('========================================\n');

  // 1. Create tour
  const tour = await createTour({
    tourName: 'Cho noi Cai Rang',
    date: '2026-06-06',
    time: '08:00',
    numGuests: 4,
    status: 'pending',
  });
  console.log(`[1] Created tour: ${tour.id}`);
  check('tour has id', !!tour.id);
  check('tour name correct', tour.tourName === 'Cho noi Cai Rang');
  check('tour status pending', tour.status === 'pending');

  // 2. List tours
  const tours = await listTours();
  console.log(`[2] Total tours: ${tours.length}`);
  check('tours list includes new', tours.some(t => t.id === tour.id));

  return { passed, failed };
}

// Run all tests
async function main() {
  console.log('🏠 Mekong Homestay - PostgreSQL Migration Tests');

  const r1 = await testCase1();
  const r2 = await testCase2();

  console.log('\n========================================');
  console.log(`RESULTS: ${r1.passed + r2.passed} passed, ${r1.failed + r2.failed} failed`);
  console.log('========================================');

  if (r1.failed + r2.failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('TEST ERROR:', err.message);
  console.error(err.stack);
  process.exit(1);
});
