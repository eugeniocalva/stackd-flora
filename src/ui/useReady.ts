import { useEffect, useRef, useState } from 'react';

/**
 * For buttons that appear right where the last ones were: the second tap of a double tap must not
 * count, and neither may a tap while the first one is being saved.
 */
export function useReady(): [ready: boolean, run: (act: () => Promise<unknown>) => Promise<void>] {
  const [ready, setReady] = useState(false);
  const busy = useRef(false); // counts at once, before the buttons are drawn again
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);
  async function run(act: () => Promise<unknown>) {
    if (!ready || busy.current) return;
    busy.current = true;
    setReady(false);
    await act();
    busy.current = false;
    setReady(true);
  }
  return [ready, run];
}
