import { z } from 'zod';

export const ALLOWED_YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

export const STUDENT_ID_REGEX = /^\d{4}-\d{5}$/;
export const NAME_LETTERS_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ]+(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ]+)*$/;
export const MIDDLE_INITIAL_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ]{1,3}$/;
export const FULL_NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ.\s]+$/;
export const ALLOWED_SUFFIXES = ['Jr.', 'Sr.', 'II', 'III', 'IV', 'V'];

export const studentIdSchema = z
  .string()
  .trim()
  .regex(STUDENT_ID_REGEX, 'Student ID must contain numbers only in YYYY-NNNNN format (e.g., 2024-00457)');

export function parseStudentId(value) {
  return studentIdSchema.parse(value);
}

export const personNamePartSchema = (label) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(60, `${label} must be at most 60 characters`)
    .regex(NAME_LETTERS_REGEX, `${label} must contain letters only (no numbers or special characters)`);

export const middleInitialSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().replace(/\.+$/, '') : v),
  z
    .union([
      z.literal(''),
      z.string().regex(MIDDLE_INITIAL_REGEX, 'Middle initial must contain letters only (up to 3 letters)'),
    ])
    .optional()
);

export const suffixSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z.union([z.literal(''), z.enum(ALLOWED_SUFFIXES)]).optional()
);

export const fullNameLettersSchema = z
  .string()
  .trim()
  .min(2, 'Full name must be at least 2 characters')
  .max(150, 'Full name must be at most 150 characters')
  .regex(FULL_NAME_REGEX, 'Full name must contain letters only (no numbers or special characters)');

export const EDITABLE_PROFILE_FIELDS = [
  'full_name',
  'course_program',
  'year_level',
  'contact_number',
  'emergency_contact',
];

function emptyStringToNull(val) {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  return trimmed === '' ? null : trimmed;
}

const optionalNullableString = (maxLength, label) =>
  z.preprocess(
    emptyStringToNull,
    z.string().max(maxLength, `${label} must be at most ${maxLength} characters`).nullable().optional()
  );

export const profileUpdateSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(150, 'Full name must be at most 150 characters')
      .optional(),
    course_program: optionalNullableString(150, 'Course / program'),
    year_level: z.preprocess(
      emptyStringToNull,
      z
        .enum(ALLOWED_YEAR_LEVELS, {
          errorMap: () => ({ message: 'Year level must be between 1st Year and 4th Year' }),
        })
        .nullable()
        .optional()
    ),
    contact_number: z.preprocess(
      emptyStringToNull,
      z
        .string()
        .max(30, 'Contact number must be at most 30 characters')
        .regex(/^[0-9+\-\s()]{7,25}$/, 'Contact number must contain 7-25 valid phone characters')
        .nullable()
        .optional()
    ),
    emergency_contact: optionalNullableString(150, 'Emergency contact'),
  })
  .strict()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Provide at least one editable profile field to update',
  });

/**
 * Parses and normalizes a student profile update payload.
 * Rejects locked identity fields (student_id, email, college_id, role, status).
 */
export function parseProfileUpdate(payload) {
  return profileUpdateSchema.parse(payload);
}

/**
 * Builds a parameterized SQL UPDATE query strictly from whitelisted editable profile fields.
 */
export function buildProfileUpdateQuery(updates, userId) {
  const setClauses = [];
  const values = [];

  for (const field of EDITABLE_PROFILE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(updates, field) && updates[field] !== undefined) {
      values.push(updates[field]);
      setClauses.push(`${field} = $${values.length}`);
    }
  }

  if (setClauses.length === 0) {
    const err = new Error('No editable profile fields provided');
    err.status = 400;
    throw err;
  }

  values.push(userId);
  return {
    text: `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING id`,
    values,
  };
}

export const passwordChangeSchema = z
  .object({
    current_password: z.string().min(1, 'Current password is required').max(100),
    new_password: z
      .string()
      .min(6, 'New password must be at least 6 characters')
      .max(100, 'New password must be at most 100 characters'),
    confirm_password: z.string().min(1).max(100).optional(),
  })
  .strict()
  .refine((data) => data.new_password !== data.current_password, {
    message: 'New password must be different from your current password',
    path: ['new_password'],
  })
  .refine((data) => data.confirm_password === undefined || data.confirm_password === data.new_password, {
    message: 'New password and confirmation do not match',
    path: ['confirm_password'],
  });

/**
 * Validates a student password change payload.
 */
export function parsePasswordChange(payload) {
  return passwordChangeSchema.parse(payload);
}

export const adminPasswordResetSchema = z
  .object({
    new_password: z
      .string()
      .min(6, 'New password must be at least 6 characters')
      .max(100, 'New password must be at most 100 characters'),
    confirm_password: z.string().min(1).max(100).optional(),
  })
  .strict()
  .refine((data) => data.confirm_password === undefined || data.confirm_password === data.new_password, {
    message: 'New password and confirmation do not match',
    path: ['confirm_password'],
  });

/**
 * Validates an admin password reset payload.
 */
export function parseAdminPasswordReset(payload) {
  return adminPasswordResetSchema.parse(payload);
}
