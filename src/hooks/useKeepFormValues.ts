"use client";

import { FormEvent, startTransition, useCallback } from "react";

/**
 * React 19 resets a form after its `action` runs, even when the server
 * returned validation errors, so the user loses what they typed (and Radix
 * selects keep showing the old value while their hidden input is reset).
 * Submitting through this handler keeps the values; reset the form yourself
 * (e.g. by changing its `key`) once the action succeeds.
 */
export function useKeepFormValues(action: (formData: FormData) => void) {
  return useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      startTransition(() => action(formData));
    },
    [action]
  );
}
