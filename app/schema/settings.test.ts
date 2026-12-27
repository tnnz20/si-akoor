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

test('changePasswordSchema enforces length, uppercase, symbol, difference from current, and confirmation match', () => {
  const valid = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: 'NewPass!2026',
    confirmPassword: 'NewPass!2026',
  });
  assert.equal(valid.success, true);

  const tooShort = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: 'Ab!1',
    confirmPassword: 'Ab!1',
  });
  assert.equal(tooShort.success, false);
  assert.match(extractSettingsFieldErrors(tooShort.error).newPassword ?? '', /minimal 8/);

  const tooLong = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: `A!${'x'.repeat(75)}`,
    confirmPassword: `A!${'x'.repeat(75)}`,
  });
  assert.equal(tooLong.success, false);
  assert.match(extractSettingsFieldErrors(tooLong.error).newPassword ?? '', /maksimal 72/);

  const noUppercase = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: 'newpass!2026',
    confirmPassword: 'newpass!2026',
  });
  assert.equal(noUppercase.success, false);
  assert.match(extractSettingsFieldErrors(noUppercase.error).newPassword ?? '', /huruf kapital/);

  const noSymbol = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: 'NewPass2026',
    confirmPassword: 'NewPass2026',
  });
  assert.equal(noSymbol.success, false);
  assert.match(extractSettingsFieldErrors(noSymbol.error).newPassword ?? '', /simbol/);

  const whitespaceOnlySymbol = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: 'NewPass 2026',
    confirmPassword: 'NewPass 2026',
  });
  assert.equal(whitespaceOnlySymbol.success, false);
  assert.match(extractSettingsFieldErrors(whitespaceOnlySymbol.error).newPassword ?? '', /simbol/);

  const sameAsCurrent = changePasswordSchema.safeParse({
    currentPassword: 'SamePass!1',
    newPassword: 'SamePass!1',
    confirmPassword: 'SamePass!1',
  });
  assert.equal(sameAsCurrent.success, false);
  assert.match(extractSettingsFieldErrors(sameAsCurrent.error).newPassword ?? '', /sama/);

  const mismatch = changePasswordSchema.safeParse({
    currentPassword: 'OldPassword1!',
    newPassword: 'NewPass!2026',
    confirmPassword: 'DifferentPass!3',
  });
  assert.equal(mismatch.success, false);
  assert.match(extractSettingsFieldErrors(mismatch.error).confirmPassword ?? '', /tidak cocok/);
});
