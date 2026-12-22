import { useEffect, useState } from "react";
import { api, message } from "../services/api";
export function useData<T>(path: string, version: number) {
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({
    path,
  });
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(path, { signal: controller.signal })
      .then((r) => set({ path, data: r.data.data }))
      .catch((e) => {
        if (!controller.signal.aborted) set({ path, error: message(e) });
      });
    return () => controller.abort();
  }, [path, version]);
  return state.path === path ? state : { data: undefined, error: undefined };
}
