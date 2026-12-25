import { createElement } from 'react';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { SurveyForm } from './survey-form';

const markup = renderToStaticMarkup(
  createElement(SurveyForm, {
    recentResponses: [
      {
        id: 'resp-1',
        rating: 5,
        aspects: ['apel_punctuality'],
        comment: 'Pelaksanaan apel sangat tertib.',
        createdAt: Date.parse('2026-12-22T00:00:00.000Z'),
      },
    ],
    onSubmit: () => {},
  })
);

test('each star is a labeled native radio in the required 1–5 rating group', () => {
  const options = Array.from(
    markup.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g),
    ([, option]) => option
  ).filter((option) => option.includes('type="radio"'));

  assert.deepEqual(
    options.map(
      (option) =>
        option.match(
          /<input(?=[^>]*\bname="rating")(?=[^>]*\brequired\b)[^>]*\bvalue="([1-5])"/
        )?.[1]
    ),
    ['1', '2', '3', '4', '5']
  );
  for (const option of options) {
    assert.match(option, /<span aria-hidden="true"[^>]*>☆<\/span>/);
    assert.match(option, /[1-5] bintang — [^<]+/);
  }
  assert.doesNotMatch(markup, /<input[^>]*\bchecked/);
});

test('employee survey offers an optional comment, no demo disclaimer, and personal history', () => {
  assert.match(
    markup,
    /<label for="survey-comment"[^>]*>Komentar atau saran \(opsional\)<\/label>/
  );
  assert.match(markup, /<textarea(?![^>]*\brequired\b)[^>]*id="survey-comment"/);
  assert.doesNotMatch(markup, /Data Demo|simulasi/i);
  assert.match(markup, /Riwayat Survei Anda/);
  assert.match(markup, /Pelaksanaan apel sangat tertib\./);
});

test('interactive survey renders selectable aspect chips and live summary preview', () => {
  assert.match(markup, /aria-labelledby="survey-aspects-label"/);
  assert.match(markup, /aria-pressed="false"/);
  assert.match(markup, /Ketepatan Waktu Apel/);
  assert.match(markup, /Pratinjau Jawaban/);
});

test('submitted confirmation card shows saved response and repeat submission button', () => {
  const confirmationMarkup = renderToStaticMarkup(
    createElement(SurveyForm, {
      recentResponses: [],
      submittedResponse: {
        id: 'resp-2',
        rating: 4,
        aspects: ['directive_clarity'],
        comment: 'Arahan cukup jelas.',
        createdAt: Date.parse('2026-12-22T01:00:00.000Z'),
      },
      onSubmit: () => {},
    })
  );

  assert.match(confirmationMarkup, /Terima kasih atas masukan Anda!/);
  assert.match(confirmationMarkup, /Kejelasan Arahan/);
  assert.match(confirmationMarkup, /Arahan cukup jelas\./);
  assert.match(confirmationMarkup, /Isi Survei Lagi/);
});
