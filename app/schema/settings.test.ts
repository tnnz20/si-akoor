import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  changePasswordSchema,
  extractSettingsFieldErrors,
  updateAdminProfileSchema,
  updateEmployeeProfileSchema,
} from './settings';

test('updateEmployeeProfileSchema validates personal fields and strips restricted HR/account fields', () => {
  const parsed = updateEmployeeProfileSchema.safeParse({
    fullName: '  Budi Santoso  ',
    email: '  ',
    gender: 'male',
    phone: '  081250000003  ',
    username: 'hacked.admin',
    nip: '199901012020011001',
    employeeType: 'pns',
    department: 'budget_oversight',
    position: 'Secretary',
  });

  assert.equal(parsed.success, true);
  assert.deepEqual(parsed.data, {
    fullName: 'Budi Santoso',
    email: null,
    gender: 'male',
    phone: '081250000003',
  });

  const blankPhone = updateEmployeeProfileSchema.safeParse({
    fullName: 'Siti Rahmah',
    email: 'Siti@TapinKab.go.id',
    gender: 'female',
    phone: '',
  });
  assert.equal(blankPhone.success, true);
  assert.equal(blankPhone.data.email, 'siti@tapinkab.go.id');
  assert.equal(blankPhone.data.phone, null);

  const invalid = updateEmployeeProfileSchema.safeParse({
    fullName: 'A',
    email: 'not-an-email',
    gender: 'invalid',
    phone: '9'.repeat(35),
  });
  assert.equal(invalid.success, false);
  const errors = extractSettingsFieldErrors(invalid.error);
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.ok(errors.gender);
  assert.ok(errors.phone);
});

test('updateAdminProfileSchema validates account and HR fields including nullable department and NIP', () => {
  const parsed = updateAdminProfileSchema.safeParse({
    fullName: 'Drs. H. Noor Ifansyah, M.AP',
    email: 'SETWAN@tapinkab.go.id',
    gender: 'male',
    phone: '081250000001',
    username: '  Noor.Ifansyah  ',
    nip: '197004121995031004',
    employeeType: 'pns',
    department: '__none__',
    position: '  Sekretaris DPRD  ',
  });

  assert.equal(parsed.success, true);
  assert.deepEqual(parsed.data, {
    fullName: 'Drs. H. Noor Ifansyah, M.AP',
    email: 'setwan@tapinkab.go.id',
    gender: 'male',
    phone: '081250000001',
    username: 'noor.ifansyah',
    nip: '197004121995031004',
    employeeType: 'pns',
    department: null,
    position: 'Sekretaris DPRD',
  });

  const invalid = updateAdminProfileSchema.safeParse({
    fullName: 'Admin',
    email: '',
    gender: 'male',
    phone: '',
    username: 'Bad Username!',
    nip: '12345',
    employeeType: 'honorer',
    department: 'unknown_dept',
    position: 'x'.repeat(130),
  });
  assert.equal(invalid.success, false);
  const errors = extractSettingsFieldErrors(invalid.error);
  assert.ok(errors.username);
  assert.ok(errors.nip);
  assert.ok(errors.employeeType);
  assert.ok(errors.department);
  assert.ok(errors.position);
});

test('changePasswordSchema enforces length, letter+number combo, difference from current, and confirmation match', () => {
  const valid = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1',
    newPassword: 'NewPassword2',
    confirmPassword: 'NewPassword2',
  });
  assert.equal(valid.success, true);

  const tooShort = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1',
    newPassword: 'Ab1',
    confirmPassword: 'Ab1',
  });
  assert.equal(tooShort.success, false);
  assert.ok(extractSettingsFieldErrors(tooShort.error).newPassword);

  const tooLong = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1',
    newPassword: `A1${'x'.repeat(75)}`,
    confirmPassword: `A1${'x'.repeat(75)}`,
  });
  assert.equal(tooLong.success, false);
  assert.ok(extractSettingsFieldErrors(tooLong.error).newPassword);

  const lettersOnly = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1',
    newPassword: 'PasswordOnly',
    confirmPassword: 'PasswordOnly',
  });
  assert.equal(lettersOnly.success, false);
  assert.ok(extractSettingsFieldErrors(lettersOnly.error).newPassword);

  const digitsOnly = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1',
    newPassword: '123456789',
    confirmPassword: '123456789',
  });
  assert.equal(digitsOnly.success, false);
  assert.ok(extractSettingsFieldErrors(digitsOnly.error).newPassword);

  const sameAsCurrent = changePasswordSchema.safeParse({
    currentPassword: 'SamePassword1',
    newPassword: 'SamePassword1',
    confirmPassword: 'SamePassword1',
  });
  assert.equal(sameAsCurrent.success, false);
  assert.match(extractSettingsFieldErrors(sameAsCurrent.error).newPassword ?? '', /sama/);

  const mismatch = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1',
    newPassword: 'NewPassword2',
    confirmPassword: 'DifferentPassword3',
  });
  assert.equal(mismatch.success, false);
  assert.match(extractSettingsFieldErrors(mismatch.error).confirmPassword ?? '', /tidak cocok/);
});
