import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  bulkAttendanceSchema,
  createApelSessionSchema,
  parseApelDetailQuery,
  parseApelListQuery,
  updateAttendanceSchema,
} from './apel';

const VALID_UUID_1 = '11111111-1111-4111-8111-111111111111';
const VALID_UUID_2 = '22222222-2222-4222-8222-222222222222';

test('createApelSessionSchema validates title and real calendar date', () => {
  const valid = createApelSessionSchema.safeParse({
    title: '  Apel Pagi Senin  ',
    apelDate: '2026-12-21',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.title, 'Apel Pagi Senin');
    assert.equal(valid.data.apelDate, '2026-12-21');
  }

  const badTitle = createApelSessionSchema.safeParse({ title: 'Hi', apelDate: '2026-12-21' });
  assert.equal(badTitle.success, false);

  const badDate = createApelSessionSchema.safeParse({
    title: 'Apel KORPRI',
    apelDate: '2026-02-30',
  });
  assert.equal(badDate.success, false);
});

test('updateAttendanceSchema enforces reason for excused/sick/duty and clears for present/unset', () => {
  for (const status of ['excused', 'sick', 'duty'] as const) {
    const missing = updateAttendanceSchema.safeParse({
      userId: VALID_UUID_1,
      status,
      reason: '   ',
    });
    assert.equal(missing.success, false);

    const valid = updateAttendanceSchema.safeParse({
      userId: VALID_UUID_1,
      status,
      reason: '  Surat tugas resmi  ',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.reason, 'Surat tugas resmi');
    }
  }

  for (const status of ['present', 'unset'] as const) {
    const valid = updateAttendanceSchema.safeParse({
      userId: VALID_UUID_1,
      status,
      reason: 'should be cleared',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.reason, null);
    }
  }
});

test('bulkAttendanceSchema deduplicates userIds and validates reason', () => {
  const valid = bulkAttendanceSchema.safeParse({
    userIds: [VALID_UUID_1, VALID_UUID_1, VALID_UUID_2],
    status: 'present',
    reason: '',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.deepEqual(valid.data.userIds, [VALID_UUID_1, VALID_UUID_2]);
    assert.equal(valid.data.reason, null);
  }

  const empty = bulkAttendanceSchema.safeParse({
    userIds: [],
    status: 'present',
    reason: '',
  });
  assert.equal(empty.success, false);
});

test('parseApelListQuery and parseApelDetailQuery clamp values and restrict draft filter', () => {
  assert.deepEqual(
    parseApelListQuery(
      new URLSearchParams('q=  KORPRI  &period=90d&status=draft&page=-2&limit=25'),
      false
    ),
    { q: 'KORPRI', period: '90d', status: null, page: 1, limit: 25 }
  );

  assert.deepEqual(parseApelListQuery(new URLSearchParams('status=draft&limit=999&page=3'), true), {
    q: '',
    period: 'all',
    status: 'draft',
    page: 3,
    limit: 10,
  });

  assert.deepEqual(
    parseApelDetailQuery(new URLSearchParams('q=Siti&department=general_affairs&status=unset')),
    { q: 'Siti', department: 'general_affairs', status: 'unset' }
  );

  assert.deepEqual(parseApelDetailQuery(new URLSearchParams('department=invalid&status=unknown')), {
    q: '',
    department: null,
    status: null,
  });
});
