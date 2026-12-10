import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_YEAR_LEVELS,
  buildProfileUpdateQuery,
  fullNameLettersSchema,
  middleInitialSchema,
  parseAdminPasswordReset,
  parsePasswordChange,
  parseProfileUpdate,
  parseStudentId,
  personNamePartSchema,
  suffixSchema,
} from '../src/services/profileService.js';

describe('profileService', () => {
  it('accepts valid student profile fields and trims strings', () => {
    const parsed = parseProfileUpdate({
      full_name: '  Juan Dela Cruz  ',
      course_program: '  BS Computer Science  ',
      year_level: '3rd Year',
      contact_number: ' +63 917 123 4567 ',
      emergency_contact: ' Maria Dela Cruz (09181234567) ',
    });

    assert.deepEqual(parsed, {
      full_name: 'Juan Dela Cruz',
      course_program: 'BS Computer Science',
      year_level: '3rd Year',
      contact_number: '+63 917 123 4567',
      emergency_contact: 'Maria Dela Cruz (09181234567)',
    });
  });

  it('normalizes blank optional fields to null', () => {
    const parsed = parseProfileUpdate({
      course_program: '   ',
      year_level: '',
      contact_number: '',
      emergency_contact: '  ',
    });

    assert.deepEqual(parsed, {
      course_program: null,
      year_level: null,
      contact_number: null,
      emergency_contact: null,
    });
  });

  it('allows only 1st Year through 4th Year', () => {
    assert.deepEqual(ALLOWED_YEAR_LEVELS, ['1st Year', '2nd Year', '3rd Year', '4th Year']);
    for (const year of ALLOWED_YEAR_LEVELS) {
      const parsed = parseProfileUpdate({ year_level: year });
      assert.equal(parsed.year_level, year);
    }

    assert.throws(() => parseProfileUpdate({ year_level: '5th Year' }));
    assert.throws(() => parseProfileUpdate({ year_level: 'Graduate' }));
  });

  it('validates phone format', () => {
    assert.throws(() => parseProfileUpdate({ contact_number: 'not-a-phone' }));
  });

  it('rejects locked identity fields and empty payloads', () => {
    assert.throws(() => parseProfileUpdate({}));
    assert.throws(() => parseProfileUpdate({ full_name: 'Juan', student_id: '2024-99999' }));
    assert.throws(() => parseProfileUpdate({ full_name: 'Juan', email: 'other@wmsu.edu.ph' }));
    assert.throws(() => parseProfileUpdate({ full_name: 'Juan', college_id: 2 }));
    assert.throws(() => parseProfileUpdate({ full_name: 'Juan', role: 'super_admin' }));
    assert.throws(() => parseProfileUpdate({ full_name: 'Juan', status: 'inactive' }));
    assert.throws(() => parseProfileUpdate({ full_name: 'Juan', avatar_url: 'https://example.com/a.png' }));
  });

  it('builds parameterized UPDATE SQL strictly from editable fields', () => {
    const parsed = parseProfileUpdate({
      full_name: 'Maria Santos',
      year_level: '2nd Year',
      contact_number: '',
    });
    const stmt = buildProfileUpdateQuery(parsed, 42);

    assert.equal(
      stmt.text,
      'UPDATE users SET full_name = $1, year_level = $2, contact_number = $3 WHERE id = $4 RETURNING id'
    );
    assert.deepEqual(stmt.values, ['Maria Santos', '2nd Year', null, 42]);

    assert.throws(() => buildProfileUpdateQuery({ student_id: '2024-00001', email: 'x@wmsu.edu.ph' }, 42));
  });

  it('validates password change rules (length, difference, confirmation match)', () => {
    const valid = parsePasswordChange({
      current_password: 'password123',
      new_password: 'newSecret456',
      confirm_password: 'newSecret456',
    });
    assert.equal(valid.new_password, 'newSecret456');

    const withoutConfirm = parsePasswordChange({
      current_password: 'password123',
      new_password: 'newSecret456',
    });
    assert.equal(withoutConfirm.new_password, 'newSecret456');

    assert.throws(() => parsePasswordChange({ current_password: '', new_password: 'newSecret456' }));
    assert.throws(() => parsePasswordChange({ current_password: 'password123', new_password: 'short' }));
    assert.throws(() => parsePasswordChange({ current_password: 'password123', new_password: 'password123' }));
    assert.throws(() =>
      parsePasswordChange({
        current_password: 'password123',
        new_password: 'newSecret456',
        confirm_password: 'differentValue',
      })
    );
  });

  it('validates admin password reset rules (length and confirmation match)', () => {
    const valid = parseAdminPasswordReset({
      new_password: 'TempPass123',
      confirm_password: 'TempPass123',
    });
    assert.equal(valid.new_password, 'TempPass123');

    const withoutConfirm = parseAdminPasswordReset({
      new_password: 'TempPass123',
    });
    assert.equal(withoutConfirm.new_password, 'TempPass123');

    assert.throws(() => parseAdminPasswordReset({ new_password: 'short' }));
    assert.throws(() =>
      parseAdminPasswordReset({ new_password: 'TempPass123', confirm_password: 'Mismatch456' })
    );
  });

  it('validates student ID format (numbers only in YYYY-NNNNN format)', () => {
    assert.equal(parseStudentId(' 2024-00457 '), '2024-00457');

    assert.throws(() => parseStudentId('2024-0045A'));
    assert.throws(() => parseStudentId('ABCD-00457'));
    assert.throws(() => parseStudentId('2024@00457'));
    assert.throws(() => parseStudentId('202400457'));
    assert.throws(() => parseStudentId('2024-0045'));
    assert.throws(() => parseStudentId('2024-004571'));
  });

  it('validates student name fields (alphabet only) and optional suffix', () => {
    const firstSchema = personNamePartSchema('First name');
    assert.equal(firstSchema.parse(' Juan Miguel '), 'Juan Miguel');
    assert.equal(personNamePartSchema('Last name').parse('Peña'), 'Peña');
    assert.throws(() => firstSchema.parse('Juan123'));
    assert.throws(() => firstSchema.parse('Juan@!'));

    assert.equal(middleInitialSchema.parse(' a. '), 'a');
    assert.equal(middleInitialSchema.parse(''), '');
    assert.throws(() => middleInitialSchema.parse('A1'));
    assert.throws(() => middleInitialSchema.parse('A-'));

    assert.equal(suffixSchema.parse('Jr.'), 'Jr.');
    assert.equal(suffixSchema.parse(''), '');
    assert.throws(() => suffixSchema.parse('Jr1'));

    assert.equal(fullNameLettersSchema.parse('Juan A. Dela Cruz Jr.'), 'Juan A. Dela Cruz Jr.');
    assert.throws(() => fullNameLettersSchema.parse('Juan 123'));
  });
});
