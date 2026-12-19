import { createElement } from 'react';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import Survey from './survey';

const markup = renderToStaticMarkup(createElement(Survey));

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

test('demo survey offers an optional comment or suggestion', () => {
  assert.match(
    markup,
    /<label for="survey-comment"[^>]*>Komentar atau saran \(opsional\)<\/label>/
  );
  assert.match(markup, /<textarea(?![^>]*\brequired\b)[^>]*id="survey-comment"/);
  assert.match(markup, /Jawaban tidak dikirim atau disimpan/);
});

test('interactive survey renders selectable aspect chips and live summary preview', () => {
  assert.match(markup, /aria-labelledby="survey-aspects-label"/);
  assert.match(markup, /aria-pressed="false"/);
  assert.match(markup, /Ketepatan Waktu Apel/);
  assert.match(markup, /Pratinjau Jawaban/);
});
