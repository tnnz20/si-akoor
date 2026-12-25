import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_COMMENT_LENGTH,
  extractSurveyFieldErrors,
  parseSurveyListQuery,
  surveySchema,
} from './survey';

test('surveySchema validates rating, deduplicates aspects, and normalizes blank comment to null', () => {
  const valid = surveySchema.safeParse({
    rating: '5',
    aspects: ['apel_punctuality', 'directive_clarity', 'apel_punctuality'],
    comment: '   Apel tepat waktu.   ',
  });
  assert.equal(valid.success, true);
  assert.deepEqual(valid.data, {
    rating: '5',
    aspects: ['apel_punctuality', 'directive_clarity'],
    comment: 'Apel tepat waktu.',
  });

  const blankComment = surveySchema.safeParse({
    rating: '3',
    aspects: [],
    comment: '   ',
  });
  assert.equal(blankComment.success, true);
  assert.equal(blankComment.data.comment, null);
});

test('surveySchema rejects missing rating, unknown aspects, and overlong comments', () => {
  const invalid = surveySchema.safeParse({
    rating: '',
    aspects: ['unknown_aspect'],
    comment: 'a'.repeat(MAX_COMMENT_LENGTH + 1),
  });
  assert.equal(invalid.success, false);
  const errors = extractSurveyFieldErrors(invalid.error);
  assert.ok(errors.rating);
  assert.ok(errors.aspects);
  assert.ok(errors.comment);
});

test('parseSurveyListQuery clamps page, validates enums, and ignores invalid filters', () => {
  assert.deepEqual(parseSurveyListQuery(new URLSearchParams()), {
    q: '',
    department: null,
    rating: null,
    period: 'all',
    page: 1,
    limit: 10,
  });

  assert.deepEqual(
    parseSurveyListQuery(
      new URLSearchParams({
        q: '  Siti  ',
        department: 'parliamentary_legal',
        rating: '5',
        period: '7d',
        page: '3',
        limit: '25',
      })
    ),
    {
      q: 'Siti',
      department: 'parliamentary_legal',
      rating: 5,
      period: '7d',
      page: 3,
      limit: 25,
    }
  );

  assert.deepEqual(
    parseSurveyListQuery(
      new URLSearchParams({
        department: 'invalid_dept',
        rating: '9',
        period: '90d',
        page: '-2',
        limit: '999',
      })
    ),
    {
      q: '',
      department: null,
      rating: null,
      period: 'all',
      page: 1,
      limit: 10,
    }
  );
});
