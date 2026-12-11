import { TIME_SLOT_OPTIONS, getTodayDateString } from './date';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_SLOTS = new Set(TIME_SLOT_OPTIONS.map((item) => item.value));

export function validateRegister({ name, email, password }) {
  const errors = {};
  const trimmedName = (name || '').trim();
  const trimmedEmail = (email || '').trim();

  if (trimmedName.length < 2) {
    errors.name = 'Name must be at least 2 characters';
  } else if (trimmedName.length > 100) {
    errors.name = 'Name must be at most 100 characters';
  }

  if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Please provide a valid email address';
  }

  if (!password || password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  } else if (password.length > 72) {
    errors.password = 'Password must be at most 72 characters';
  }

  return { errors, isValid: Object.keys(errors).length === 0 };
}

export function validateLogin({ email, password }) {
  const errors = {};
  const trimmedEmail = (email || '').trim();

  if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Please provide a valid email address';
  }

  if (!password) {
    errors.password = 'Password is required';
  }

  return { errors, isValid: Object.keys(errors).length === 0 };
}

export function validateReading({ date, timeSlot, value }) {
  const errors = {};

  if (!date) {
    errors.date = 'Date is required';
  } else if (date > getTodayDateString()) {
    errors.date = 'Future dates are not allowed';
  }

  if (!VALID_SLOTS.has(timeSlot)) {
    errors.timeSlot = 'Please select a valid time slot';
  }

  const numericValue = Number(value);
  if (value === '' || value === null || value === undefined) {
    errors.value = 'Glucose value is required';
  } else if (!Number.isInteger(numericValue)) {
    errors.value = 'Glucose value must be a whole number';
  } else if (numericValue < 40 || numericValue > 600) {
    errors.value = 'Glucose value must be between 40 and 600 mg/dL';
  }

  return { errors, isValid: Object.keys(errors).length === 0 };
}
