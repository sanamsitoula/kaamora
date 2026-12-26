import { useCallback, useState } from "react";
import { useLocation } from "react-router";

/** Which row's dialog is open. Forgotten when the filter or page changes. */
export function useOpenRow<T>(): [T | null, (row: T) => void, () => void] {
  const { search } = useLocation();
  const [opened, setOpened] = useState<{ row: T; search: string } | null>(null);
  const open = useCallback((row: T) => setOpened({ row, search }), [search]);
  const close = useCallback(() => setOpened(null), []);
  return [opened?.search === search ? opened.row : null, open, close];
}
