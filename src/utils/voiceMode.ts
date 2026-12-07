import { useSyncExternalStore } from 'react';

/**
 * The walk's "in their own words" switch: off by default (the usual text), remembered between visits,
 * shared by the header's button and every station.
 */
const KEY = 'titanic-walk-voice';
const listeners = new Set<() => void>();

const read = () => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export const setVoiceMode = (on: boolean) => {
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* storage may be blocked: the switch still works for this visit */
  }
  memory = on;
  listeners.forEach((l) => l());
};

let memory: boolean | null = null;
const get = () => (memory === null ? (memory = read()) : memory);

export const useVoiceMode = (): [boolean, (on: boolean) => void] => {
  const on = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    get,
    () => false,
  );
  return [on, setVoiceMode];
};
