"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getRepository } from "@/lib/db/dexie";
import { storageMessage } from "@/lib/db/errors";

/** Everything stored in this browser, kept current as it changes. Undefined while opening. */
export function useWorkspace() {
  return useLiveQuery(async () => {
    try {
      return { data: await getRepository().exportAll() };
    } catch (e) {
      return { failure: storageMessage(e) };
    }
  }, []);
}
