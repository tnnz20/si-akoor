import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const HONORIFIC_PREFIX_PATTERN = /^(drs|dra|dr|h|hj|ir|prof|kh)\.?\s+/i;

/**
 * Strips trailing comma-separated academic degrees and leading Indonesian honorifics.
 */
export function stripIndonesianNameAffixes(fullName: string): string {
  let cleaned = fullName.split(',')[0]?.trim() ?? '';

  while (HONORIFIC_PREFIX_PATTERN.test(cleaned)) {
    cleaned = cleaned.replace(HONORIFIC_PREFIX_PATTERN, '').trim();
  }

  return cleaned;
}

/**
 * Extracts up to 2 uppercase initials from an Indonesian full name,
 * stripping leading honorifics and trailing academic degrees.
 */
export function getInitials(fullName: string): string {
  const cleaned = stripIndonesianNameAffixes(fullName);

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return fullName.trim().slice(0, 2).toUpperCase() || '??';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
