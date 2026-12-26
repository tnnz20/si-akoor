import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getSettingsUniqueFieldError } from './settings.server';

test('getSettingsUniqueFieldError maps direct and wrapped PostgreSQL 23505 constraint errors', () => {
  assert.deepEqual(
    getSettingsUniqueFieldError({ code: '23505', constraint_name: 'users_username_active_idx' }),
    { field: 'username', message: 'Username sudah digunakan oleh pengguna lain.' }
  );

  assert.deepEqual(
    getSettingsUniqueFieldError({
      cause: { code: '23505', constraint: 'users_email_active_idx' },
    }),
    { field: 'email', message: 'Email dinas sudah digunakan oleh pengguna lain.' }
  );

  assert.deepEqual(
    getSettingsUniqueFieldError({
      cause: { code: '23505', constraint_name: 'user_profiles_nip_active_idx' },
    }),
    { field: 'nip', message: 'NIP sudah terdaftar pada pegawai lain.' }
  );

  assert.equal(
    getSettingsUniqueFieldError({ code: '23505', constraint_name: 'other_unique_idx' }),
    null
  );
  assert.equal(getSettingsUniqueFieldError({ code: '22P02' }), null);
  assert.equal(getSettingsUniqueFieldError(new Error('network error')), null);
  assert.equal(getSettingsUniqueFieldError(null), null);
});
