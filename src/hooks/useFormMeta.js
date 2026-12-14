import { useEffect, useRef } from "react";
import { newIdempotencyKey } from "../services/api";

// Per-form spam/duplicate metadata: when the form was shown, and one
// idempotency key per distinct submission (reset after success).
export function useFormMeta() {
  const startedAt = useRef(0);
  const key = useRef(null);
  useEffect(() => {
    startedAt.current = Date.now();
    key.current = newIdempotencyKey();
  }, []);
  return {
    meta: () => ({ formStartedAt: startedAt.current, idempotencyKey: key.current || newIdempotencyKey() }),
    reset: () => {
      startedAt.current = Date.now();
      key.current = newIdempotencyKey();
    },
  };
}
