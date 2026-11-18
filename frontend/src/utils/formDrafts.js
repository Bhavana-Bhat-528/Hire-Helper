/**
 * Utility for persisting and managing unsaved form drafts in sessionStorage.
 *
 * Characteristics:
 * - Scoped by authenticated userId and formKey to guarantee complete account isolation.
 * - Stored in window.sessionStorage so separate browser tabs operate independently
 *   and drafts do not bleed across tabs or persist indefinitely across browser restarts.
 * - Does not store sensitive information (e.g. passwords or tokens).
 */

const DRAFT_PREFIX = 'hire_helper_draft';

function buildKey(userId, formKey) {
  const safeUser = userId || 'anonymous';
  return `${DRAFT_PREFIX}_${safeUser}_${formKey}`;
}

export function saveFormDraft(userId, formKey, data) {
  try {
    if (!formKey) return;
    const key = buildKey(userId, formKey);
    if (data === null || data === undefined) {
      window.sessionStorage.removeItem(key);
      return;
    }
    window.sessionStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error('Error saving form draft:', error);
  }
}

export function getFormDraft(userId, formKey) {
  try {
    if (!formKey) return null;
    const key = buildKey(userId, formKey);
    const item = window.sessionStorage.getItem(key);
    return item ? JSON.parse(item) : null;
  } catch (error) {
    console.error('Error reading form draft:', error);
    return null;
  }
}

export function clearFormDraft(userId, formKey) {
  try {
    if (!formKey) return;
    const key = buildKey(userId, formKey);
    window.sessionStorage.removeItem(key);
  } catch (error) {
    console.error('Error clearing form draft:', error);
  }
}

/**
 * Compares two objects or values for deep equality to determine if form is dirty.
 */
export function isFormDirty(current, saved) {
  if (current === saved) return false;
  if (!current || !saved) return true;
  try {
    return JSON.stringify(current) !== JSON.stringify(saved);
  } catch {
    return true;
  }
}

