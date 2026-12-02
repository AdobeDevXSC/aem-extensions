/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useSyncExternalStore } from 'react';

// Keeps the latest persisted query responses so the "View GraphQL" flyout can display them.
let responses = {};
const listeners = new Set();

export function recordResponse(name, data) {
  responses = { ...responses, [name]: data };
  listeners.forEach((listener) => listener());
}

export function useResponses() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => responses
  );
}
