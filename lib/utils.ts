import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes and strictly validates external URLs to https:// only,
 * blocking javascript:, data:, vbscript:, and malformed hosts.
 */
export function sanitizeHttpsUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:")
  ) {
    return null;
  }

  // If a scheme is already provided, require https:// strictly
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  if (hasScheme && !/^https:\/\//i.test(trimmed)) {
    return null;
  }

  const normalized = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const COLLEGE_DOMAIN_SUFFIXES = [
  ".edu",
  ".ac.in",
  ".edu.in",
  ".ac.uk",
  ".edu.au",
  ".edu.sg",
  ".ac.jp",
  ".edu.ca",
  ".edu.cn",
  ".ac.kr",
  ".edu.my",
];

/**
 * Checks whether an authenticated email belongs to an academic/college domain.
 */
export function isCollegeEmail(email: string | null | undefined): boolean {
  const trimmed = (email ?? "").trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1) return false;
  const domain = trimmed.slice(atIndex + 1);
  return COLLEGE_DOMAIN_SUFFIXES.some((suffix) => domain.endsWith(suffix));
}
