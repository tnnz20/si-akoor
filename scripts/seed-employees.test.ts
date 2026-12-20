import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import {
  DEFAULT_EMPLOYEES_CSV_PATH,
  loadEmployeesFromCsv,
  parseEmployeesCsv,
  resolveEmployeesCsvPath,
} from './seed-employees';

const HEADER =
  'username,email,role,full_name,slug,gender,nip,employee_type,department,position,phone';

test('loadEmployeesFromCsv parses bundled sample employees CSV cleanly', () => {
  const employees = loadEmployeesFromCsv(DEFAULT_EMPLOYEES_CSV_PATH);

  assert.equal(employees.length, 7);
  assert.deepEqual(employees[0], {
    username: 'noor.ifansyah',
    email: 'setwan@tapinkab.go.id',
    role: 'admin',
    fullName: 'Drs. H. Noor Ifansyah, M.AP',
    slug: 'noor-ifansyah',
    gender: 'male',
    nip: '197004121995031004',
    employeeType: 'pns',
    department: null,
    position: 'Secretary of DPRD',
    phone: '081250000001',
  });
  assert.equal(employees[2].username, 'budi.santoso');
  assert.equal(employees[2].email, null);
  assert.equal(employees[2].nip, null);
  assert.equal(employees[2].employeeType, 'non_asn');
});

test('parseEmployeesCsv handles UTF-8 BOM, CRLF, escaped quotes, and reordered headers', () => {
  const csv = [
    '\uFEFFslug,username,email,role,full_name,gender,nip,employee_type,department,position,phone',
    'Test-User,Test.User,TEST@TAPINKAB.GO.ID,employee,"Dr. ""A"", M.Si",female,,pppk,budget_oversight,,',
    '',
  ].join('\r\n');

  const employees = parseEmployeesCsv(csv, 'test.csv');
  assert.equal(employees.length, 1);
  assert.deepEqual(employees[0], {
    username: 'test.user',
    email: 'test@tapinkab.go.id',
    role: 'employee',
    fullName: 'Dr. "A", M.Si',
    slug: 'test-user',
    gender: 'female',
    nip: null,
    employeeType: 'pppk',
    department: 'budget_oversight',
    position: null,
    phone: null,
  });
});

test('parseEmployeesCsv rejects invalid rows with CSV line numbers', () => {
  const csv = [
    HEADER,
    'valid.user,valid@tapinkab.go.id,employee,Valid User,valid-user,male,,pns,general_affairs,Staff,0812',
    'bad.user,not-an-email,superadmin,,bad-user,other,,invalid_type,unknown_dept,,',
    'short.row,only-two-cols',
  ].join('\n');

  assert.throws(
    () => parseEmployeesCsv(csv, 'bad.csv'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /line 3:/);
      assert.match(err.message, /email/);
      assert.match(err.message, /role/);
      assert.match(err.message, /full_name/);
      assert.match(err.message, /gender/);
      assert.match(err.message, /employee_type/);
      assert.match(err.message, /department/);
      assert.match(err.message, /line 4: expected 11 columns, found 2/);
      return true;
    }
  );
});

test('parseEmployeesCsv rejects empty, header-only, bad headers, and unclosed quotes', () => {
  assert.throws(() => parseEmployeesCsv(''), /empty/);
  assert.throws(() => parseEmployeesCsv(`${HEADER}\n`), /no employee rows/);
  assert.throws(() => parseEmployeesCsv('username,extra\na,b\n'), /invalid CSV headers/);
  assert.throws(() => parseEmployeesCsv(`${HEADER},${'username'}\n`), /duplicate column header/);
  assert.throws(
    () => parseEmployeesCsv(`${HEADER}\na,,employee,"Unclosed,a,male,,pns,general_affairs,,\n`),
    /unclosed quoted field/
  );
});

test('parseEmployeesCsv rejects duplicate unique keys and allows multiple null email/nip', () => {
  const duplicateCsv = [
    HEADER,
    'alpha.user,same@tapinkab.go.id,employee,Alpha User,alpha-slug,male,199001012020011001,pns,general_affairs,,',
    'ALPHA.USER,SAME@TAPINKAB.GO.ID,employee,Dup User,ALPHA-SLUG,female,199001012020011001,pppk,budget_oversight,,',
  ].join('\n');

  assert.throws(
    () => parseEmployeesCsv(duplicateCsv, 'dup.csv'),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(
        err.message,
        /line 3: duplicate username "alpha\.user" \(already seen on line 2\)/
      );
      assert.match(err.message, /line 3: duplicate slug "alpha-slug" \(already seen on line 2\)/);
      assert.match(
        err.message,
        /line 3: duplicate email "same@tapinkab\.go\.id" \(already seen on line 2\)/
      );
      assert.match(
        err.message,
        /line 3: duplicate nip "199001012020011001" \(already seen on line 2\)/
      );
      return true;
    }
  );

  const nullKeysCsv = [
    HEADER,
    'one.user,,employee,One User,one-slug,male,,non_asn,general_affairs,,',
    'two.user,,employee,Two User,two-slug,female,,non_asn,general_affairs,,',
  ].join('\n');
  const parsed = parseEmployeesCsv(nullKeysCsv, 'nulls.csv');
  assert.equal(parsed.length, 2);
});

test('parseEmployeesCsv rejects trailing characters after closing quotes', () => {
  assert.throws(
    () =>
      parseEmployeesCsv(`${HEADER}\na,,employee,"Dr. A" trailing,a,male,,pns,general_affairs,,\n`),
    /Malformed CSV at line 2: unexpected character after closing quote/
  );
  assert.throws(
    () => parseEmployeesCsv(`${HEADER}\na,,employee,"Dr. A" "foo",a,male,,pns,general_affairs,,\n`),
    /Malformed CSV at line 2: unexpected character after closing quote/
  );
});

test('resolveEmployeesCsvPath supports default, --file, --file=, and missing values', () => {
  const defaultResolved = resolveEmployeesCsvPath(['node', 'seed-employees.ts']);
  assert.equal(defaultResolved.filePath, DEFAULT_EMPLOYEES_CSV_PATH);
  assert.equal(defaultResolved.isBundledSample, true);

  const customSpace = resolveEmployeesCsvPath([
    'node',
    'seed-employees.ts',
    '--file',
    'custom/staff.csv',
  ]);
  assert.equal(customSpace.filePath, path.resolve('custom/staff.csv'));
  assert.equal(customSpace.isBundledSample, false);

  const customEquals = resolveEmployeesCsvPath([
    'node',
    'seed-employees.ts',
    `--file=${DEFAULT_EMPLOYEES_CSV_PATH}`,
  ]);
  assert.equal(customEquals.filePath, DEFAULT_EMPLOYEES_CSV_PATH);
  assert.equal(customEquals.isBundledSample, true);

  assert.throws(
    () => resolveEmployeesCsvPath(['node', 'seed-employees.ts', '--file']),
    /Missing file path/
  );
  assert.throws(
    () => resolveEmployeesCsvPath(['node', 'seed-employees.ts', '--file', '--ssh']),
    /Missing file path/
  );
  assert.throws(
    () => resolveEmployeesCsvPath(['node', 'seed-employees.ts', '--file=   ']),
    /Missing file path/
  );
});
