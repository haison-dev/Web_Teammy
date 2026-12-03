const EMAIL_PATTERN = /^[^\s@]+@(?:teammy|[^\s@]+\.[^\s@]+)$/i;

export const isValidEmail = (value) => EMAIL_PATTERN.test(value.trim());
