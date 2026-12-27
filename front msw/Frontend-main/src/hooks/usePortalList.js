import { useCallback, useEffect, useState } from "react";
import api from "../utils/axios";

// A change of filter or a refresh invalidates the previous request.
export default function usePortalList(path, key, { search, category, status, enabled = true } = {}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(v => v + 1), []);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const response = await api.get(path, {
          signal, params: { search: search?.trim() || undefined, category, status },
        });
        const rows = response.data?.data?.[key];
        if (!Array.isArray(rows)) throw new Error("Unexpected list response");
        if (!signal.aborted) setItems(rows);
      } catch {
        if (!signal.aborted) setError(`Could not load ${key}. Please retry.`);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, search ? 200 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, key, search, category, status, enabled, version]);

  return { items, loading, error, refresh };
}
