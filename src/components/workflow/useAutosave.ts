"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { storageMessage } from "@/lib/db/errors";

/** Edit one record: validate as you type, save after a pause, on blur and on leaving. */
export function useAutosave<T extends object>(initial: T, schema: z.ZodType<unknown>, persist: (value: never) => Promise<void>) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});
  const [status, setStatus] = useState("");
  const latest = useRef(initial);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const config = useRef({ schema, persist });
  useEffect(() => { config.current = { schema, persist }; });

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const current = latest.current;
    if (!dirty.current) return;
    const result = config.current.schema.safeParse(current);
    if (!result.success) { setStatus("▲ Not saved. Fix the highlighted field."); return; }
    setStatus("Saving…");
    try {
      await config.current.persist(result.data as never);
      if (latest.current === current) { dirty.current = false; setStatus("✓ Saved"); }
    } catch (e) {
      setStatus(`▲ Not saved. ${storageMessage(e)}`);
    }
  }, []);

  useEffect(() => {
    const hide = () => { void flush(); };
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("beforeunload", warn);
      void flush();
    };
  }, [flush]);

  function set(key: keyof T, value: unknown) {
    const next = { ...latest.current, [key]: value };
    latest.current = next;
    dirty.current = true;
    setDraft(next);
    const result = schema.safeParse(next);
    setErrors(result.success ? {} : (Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message])) as typeof errors));
    setStatus("Not saved yet");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  }

  const bind = (key: keyof T & string) => ({
    name: key, value: String(draft[key] ?? ""), autoComplete: "off", onBlur: () => void flush(),
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });

  return { draft, errors, status, bind, flush, set };
}
