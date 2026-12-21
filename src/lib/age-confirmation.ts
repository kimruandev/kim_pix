"use client";

import { useSyncExternalStore } from "react";

// MOCK-KIMPIX: the backend has no endpoint that stores the age confirmation (see MOCKS.md)
/**
 * TEMPORARY (dev feature): the API has no endpoint to confirm a person's age yet.
 * Until it does, the confirmation is kept in this browser's localStorage, per account,
 * so the dashboard can show it as a pending step. Replace with the backend once it exists.
 */
const keyFor = (userId: string) => `kimpix:age-confirmed:${userId}`;

const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab confirming (or undoing) should update this one too.
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith("kimpix:age-confirmed:")) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function read(userId: string | undefined): string | null {
  if (!userId) return null;
  try {
    return window.localStorage.getItem(keyFor(userId));
  } catch {
    return null;
  }
}

export function confirmAge(userId: string, at: Date = new Date()) {
  window.localStorage.setItem(keyFor(userId), at.toISOString());
  notify();
}

export function clearAgeConfirmation(userId: string) {
  window.localStorage.removeItem(keyFor(userId));
  notify();
}

/** When this account confirmed being 18 or older (ISO date), or null. */
export function useAgeConfirmation(userId: string | undefined) {
  const confirmedAt = useSyncExternalStore(
    subscribe,
    () => read(userId),
    () => null,
  );
  return {
    confirmed: confirmedAt !== null,
    confirmedAt,
    confirm: () => userId && confirmAge(userId),
    undo: () => userId && clearAgeConfirmation(userId),
  };
}
