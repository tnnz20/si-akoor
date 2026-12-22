import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createUserSchema,
  editUserSchema,
  extractUserFieldErrors,
  parseUserListQuery,
  toggleUserStatusSchema,
  userIdActionSchema,
} from './user-management';

const SAMPLE_UUID = '57bfa9be-882d-43e4-a272-7b89d7e8148b';

test('createUserSchema validates ASN fields, normalizes casing, and converts blanks to null', () => {
  const valid = createUserSchema.safeParse({
    fullName: '  Dr. Ahmad Fauzi, M.Si  ',
    username: '  Ahmad.Fauzi  ',
    gender: 'male',
    role: 'employee',
    employeeType: 'non_asn',
    nip: '   ',
    email: '  Ahmad.Fauzi@TapinKab.go.id ',
    department: '__none__',
    position: '   ',
    phone: ' 081250000099 ',
  });

  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.fullName, 'Dr. Ahmad Fauzi, M.Si');
    assert.equal(valid.data.username, 'ahmad.fauzi');
    assert.equal(valid.data.nip, null);
    assert.equal(valid.data.email, 'ahmad.fauzi@tapinkab.go.id');
    assert.equal(valid.data.department, null);
    assert.equal(valid.data.position, null);
    assert.equal(valid.data.phone, '081250000099');
  }

  const invalid = createUserSchema.safeParse({
    fullName: 'A',
    username: 'Invalid User!',
    gender: 'other',
    role: 'superadmin',
    employeeType: 'intern',
    nip: '123456',
    email: 'not-an-email',
    department: 'unknown_dept',
    position: '',
    phone: '',
  });

  assert.equal(invalid.success, false);
  if (!invalid.success) {
    const errors = extractUserFieldErrors(invalid.error);
    assert.ok(errors.fullName);
    assert.ok(errors.username);
    assert.ok(errors.gender);
    assert.ok(errors.role);
    assert.ok(errors.employeeType);
    assert.equal(errors.nip, 'NIP harus terdiri dari 18 digit angka.');
    assert.ok(errors.email);
    assert.ok(errors.department);
  }
});

test('editUserSchema permits only NIP, employeeType, department, and position and strips extras', () => {
  const result = editUserSchema.safeParse({
    userId: SAMPLE_UUID,
    nip: '199308152016091002',
    employeeType: 'pppk',
    department: 'budget_oversight',
    position: 'Analis Anggaran',
    // Disallowed fields should be stripped by Zod object parsing.
    fullName: 'Should Be Ignored',
    username: 'hacked',
    role: 'admin',
    email: 'evil@example.com',
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.deepEqual(result.data, {
      userId: SAMPLE_UUID,
      nip: '199308152016091002',
      employeeType: 'pppk',
      department: 'budget_oversight',
      position: 'Analis Anggaran',
    });
    assert.equal('role' in result.data, false);
    assert.equal('username' in result.data, false);
    assert.equal('fullName' in result.data, false);
    assert.equal('email' in result.data, false);
  }

  const badNip = editUserSchema.safeParse({
    userId: SAMPLE_UUID,
    nip: '19930815201609100A',
    employeeType: 'pns',
    department: '',
    position: '',
  });
  assert.equal(badNip.success, false);
  if (!badNip.success) {
    assert.equal(
      extractUserFieldErrors(badNip.error).nip,
      'NIP harus terdiri dari 18 digit angka.'
    );
  }
});

test('action schemas validate UUIDs and toggle boolean values', () => {
  assert.equal(userIdActionSchema.safeParse({ userId: SAMPLE_UUID }).success, true);
  assert.equal(userIdActionSchema.safeParse({ userId: 'not-a-uuid' }).success, false);

  const deactivate = toggleUserStatusSchema.safeParse({ userId: SAMPLE_UUID, isActive: 'false' });
  assert.equal(deactivate.success, true);
  if (deactivate.success) {
    assert.equal(deactivate.data.isActive, false);
  }

  const activate = toggleUserStatusSchema.safeParse({ userId: SAMPLE_UUID, isActive: 'true' });
  assert.equal(activate.success, true);
  if (activate.success) {
    assert.equal(activate.data.isActive, true);
  }
});

test('parseUserListQuery clamps page, restricts limit options, and ignores invalid filters', () => {
  assert.deepEqual(parseUserListQuery(new URLSearchParams()), {
    page: 1,
    limit: 10,
    q: '',
    department: null,
    employeeType: null,
  });

  assert.deepEqual(
    parseUserListQuery(
      new URLSearchParams(
        'page=3&limit=25&q=%20Rina%20&department=budget_oversight&employeeType=pppk'
      )
    ),
    {
      page: 3,
      limit: 25,
      q: 'Rina',
      department: 'budget_oversight',
      employeeType: 'pppk',
    }
  );

  assert.deepEqual(
    parseUserListQuery(
      new URLSearchParams('page=-2&limit=99&department=invalid&employeeType=__all__')
    ),
    {
      page: 1,
      limit: 10,
      q: '',
      department: null,
      employeeType: null,
    }
  );
});
