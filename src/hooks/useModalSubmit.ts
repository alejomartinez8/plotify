"use client";

import { FormEvent, useRef, useState } from "react";

export interface ModalFormState {
  errors?: Partial<Record<string, string[]>>;
  message?: string | null;
  success?: boolean;
}

interface ModalSubmitOptions<State extends ModalFormState> {
  action: (prevState: State, formData: FormData) => Promise<State>;
  initialState: State;
  /** Runs before the action, e.g. to upload a file and add its data. */
  prepare?: (formData: FormData) => Promise<void>;
  /** Runs only once the server confirms the record was saved. */
  onSaved: (formData: FormData, result: State) => void;
}

/**
 * Submits a modal form through a server action and waits for its result:
 * the modal stays open, with what the user typed, until the record is saved.
 * Use it with `onSubmit`, because React 19 resets forms submitted through
 * `action` even when the server returns validation errors.
 */
export function useModalSubmit<State extends ModalFormState>({
  action,
  initialState,
  prepare,
  onSaved,
}: ModalSubmitOptions<State>) {
  const [state, setState] = useState(initialState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // State updates are async: the ref also blocks a double click
  const submittingRef = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    const formData = new FormData(event.currentTarget);
    setState(initialState);
    setIsSubmitting(true);

    try {
      await prepare?.(formData);
      const result = await action(initialState, formData);
      setState(result);
      if (result.success) {
        // Stay locked while the modal closes, so it can't be saved twice
        onSaved(formData, result);
        return;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      alert(`Error: ${message}`);
    }
    submittingRef.current = false;
    setIsSubmitting(false);
  };

  return { state, isSubmitting, handleSubmit };
}
