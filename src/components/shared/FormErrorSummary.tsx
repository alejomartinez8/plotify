import { ModalFormState } from "@/hooks/useModalSubmit";

/**
 * Why a form was not saved. Goes next to the submit button, because in long
 * forms the message of the failing field can be scrolled out of view.
 */
export default function FormErrorSummary({ state }: { state: ModalFormState }) {
  if (state.success) return null;

  const fieldErrors = Object.values(state.errors ?? {}).flatMap(
    (messages) => messages ?? []
  );
  const messages = fieldErrors.length
    ? Array.from(new Set(fieldErrors))
    : state.message
      ? [state.message]
      : [];
  if (messages.length === 0) return null;

  return (
    <div role="alert" className="text-destructive space-y-1 text-sm">
      {messages.map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  );
}
