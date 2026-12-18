import { createElement } from 'react';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import * as apel from '@/lib/apel';

import { AddApelWizardContent } from '@/components/apel/add-apel-dialog';

import { INITIAL_APEL_ACTIVITIES } from '@/constants/apel';

import AdminApel from './admin-apel';

test('initial route shows existing apel activities table with add button above it', () => {
  const initial = renderToStaticMarkup(createElement(AdminApel));

  assert.match(initial, /Tambahkan Kegiatan Apel/);
  assert.match(initial, /<table[^>]*aria-labelledby="apel-list-heading"/);

  const buttonIndex = initial.indexOf('Tambahkan Kegiatan Apel');
  const tableIndex = initial.indexOf('<table');
  assert.ok(buttonIndex > -1 && tableIndex > -1 && buttonIndex < tableIndex);

  const table = initial.match(/<table\b[\s\S]*?<\/table>/)?.[0] ?? '';
  assert.deepEqual(
    Array.from(table.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g), ([, label]) => label),
    ['Tanggal Apel', 'Rekaman Audio', 'Kehadiran Pegawai', 'Status', 'Aksi']
  );

  for (const activity of INITIAL_APEL_ACTIVITIES) {
    assert.match(table, new RegExp(activity.audioName));
  }

  assert.doesNotMatch(initial, /type="date"/);
  assert.doesNotMatch(initial, /id="apel-(audio|attendance)-heading"/);
});

test('wizard step 1 shows only date input before audio and employee steps', () => {
  const step1 = renderToStaticMarkup(
    createElement(AddApelWizardContent, {
      existingDates: new Set<string>(),
      onCancel: () => {},
      onSave: () => {},
      initialStep: 'date',
    })
  );

  assert.match(step1, /type="date"/);
  assert.match(step1, /Lanjut ke Upload Audio/);
  assert.doesNotMatch(step1, /id="apel-audio"/);
  assert.doesNotMatch(step1, /id="apel-attendance-heading"/);
});

test('wizard step 2 shows WAV/MP3 audio upload and transcript without employee list', () => {
  const step2 = renderToStaticMarkup(
    createElement(AddApelWizardContent, {
      existingDates: new Set<string>(),
      onCancel: () => {},
      onSave: () => {},
      initialStep: 'audio',
      initialDate: '2026-12-17',
    })
  );

  assert.match(step2, /id="apel-audio"/);
  assert.match(step2, /accept="\.wav,\.mp3"/);
  assert.match(step2, /id="apel-transcript"/);
  assert.match(step2, /Lanjut ke Daftar Pegawai/);
  assert.doesNotMatch(step2, /id="apel-date"/);
  assert.doesNotMatch(step2, /id="apel-attendance-heading"/);
});

test('wizard step 3 shows employee attendance table with editable status and bulk controls', () => {
  const step3 = renderToStaticMarkup(
    createElement(AddApelWizardContent, {
      existingDates: new Set<string>(),
      onCancel: () => {},
      onSave: () => {},
      initialStep: 'employees',
      initialDate: '2026-12-17',
    })
  );

  assert.match(
    step3,
    /<div[^>]*\boverflow-x-auto\b[^>]*>\s*<table[^>]*aria-labelledby="apel-attendance-heading"/
  );
  const table = step3.match(/<table\b[\s\S]*?<\/table>/)?.[0] ?? '';
  assert.deepEqual(
    Array.from(table.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g), ([, label]) => label),
    ['Pegawai', 'Status Kehadiran', 'Keterangan']
  );
  assert.match(table, /<th scope="row"/);
  assert.match(table, /role="checkbox"[^>]*aria-label="Pilih semua pegawai"/);
  for (const status of ['present', 'excused', 'sick', 'duty']) {
    assert.match(table, new RegExp(`<option value="${status}">`));
  }
  assert.match(table, /Belum diisi/);
  assert.match(step3, /Simpan Kegiatan Apel/);
  assert.doesNotMatch(step3, /id="apel-audio"/);
});

test('bulk status changes only selected rows and keeps their notes', () => {
  const rows = [
    { id: 'a', status: 'unset', reason: 'Surat dokter' },
    { id: 'b', status: 'present' },
  ] as const;
  assert.deepEqual(apel.applyBulkStatus(rows, new Set(['a']), 'sick'), [
    { id: 'a', status: 'sick', reason: 'Surat dokter' },
    { id: 'b', status: 'present' },
  ]);
});

test('audio selection requires a nonempty WAV or MP3, regardless of case', () => {
  assert.equal(typeof apel.audioError, 'function');
  for (const name of ['apel.wav', 'apel.MP3']) {
    assert.equal(apel.audioError(new File(['audio'], name)), '');
  }
  for (const file of [new File(['audio'], 'apel.txt'), new File([], 'apel.wav')]) {
    assert.ok(apel.audioError(file));
  }
});

test('unfinished attendance stays separate and blocks saving', () => {
  const rows = [
    { id: 'a', status: 'present' },
    { id: 'b', status: 'excused', reason: 'Keperluan keluarga' },
    { id: 'c', status: 'unset' },
  ] as const;
  assert.deepEqual(apel.attendanceSummary(rows), {
    present: 1,
    excused: 1,
    sick: 0,
    duty: 0,
    unset: 1,
  });
  assert.ok(apel.attendanceError(rows[2]));
  for (const status of ['excused', 'sick', 'duty'] as const) {
    assert.ok(apel.attendanceError({ id: 'b', status, reason: '  ' }));
    assert.equal(apel.attendanceError({ id: 'b', status, reason: 'Keterangan' }), '');
  }
  assert.equal(apel.attendanceError(rows[0]), '');
});

test('saving trims notes and omits blank optional notes', () => {
  assert.deepEqual(
    apel.apelSnapshot('  Koreksi  ', [
      { id: 'a', status: 'excused', reason: '  Keperluan keluarga  ' },
      { id: 'b', status: 'present', reason: '  ' },
      { id: 'c', status: 'present', reason: '  Datang terlambat  ' },
    ]),
    {
      transcript: 'Koreksi',
      attendance: [
        { id: 'a', status: 'excused', reason: 'Keperluan keluarga' },
        { id: 'b', status: 'present' },
        { id: 'c', status: 'present', reason: 'Datang terlambat' },
      ],
    }
  );
});

test('saving requires completed processing and a nonblank transcript', () => {
  assert.equal(typeof apel.transcriptError, 'function');
  assert.ok(apel.transcriptError('processing', 'Koreksi'));
  assert.ok(apel.transcriptError('done', '  '));
  assert.equal(apel.transcriptError('done', 'Koreksi'), '');
});
