import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from './api.js';
export const RUPEE = '\u20B9';

export const CATEGORIES = [
  'Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other',
];

export function fmtNumber(n) {
  return Number(n || 0).toLocaleString('en-IN');
}

export function fmtMoney(n) {
  return `${RUPEE}${fmtNumber(n)}`;
}

export function fmtDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export function fmtDateTime(iso) {
      if (!iso) return '-';
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${fmtDate(iso)}, ${time}`;
}

export function relativeTime(iso) {
  if (!iso) return '';
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function fmtMinutes(min) {
  if (!min) return '-';
  if (min < 60) return `${min}m`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return min % 60 ? `${hours}h ${min % 60}m` : `${hours}h`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function initialsOf(name = '') {
  return name.split(' ').filter(Boolean).map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
}

// '2026-11-11' -> '11 Nov'
export function shortDay(label) {
  return new Date(`${label}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', timeZone: 'UTC',
  });
}

export function downloadCsv(filename, rows) {
  const escape = (cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`;
  const text = rows.map((row) => row.map(escape).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

// Keeps page filters (tab, search, page...) in the URL so links and refresh work
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const get = (key, fallback = '') => params.get(key) || fallback;
  const update = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([key, value]) => {
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, String(value));
      });
      return next;
    }, { replace: true });
  }, [setParams]);
  return { get, update };
}

// GET helper for admin pages. Keeps the previous data on screen while a new request loads.
export function useAdminData(path) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: '' });
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) {
      setState({ data: null, loading: false, error: '' });
      return;
    }
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await api.get(path);
      if (id === seq.current) setState({ data, loading: false, error: '' });
    } catch (error) {
      if (id === seq.current) {
        setState((s) => ({ ...s, loading: false, error: error.message || 'Something went wrong.' }));
      }
    }
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load };
}


