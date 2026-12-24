import { useEffect, useState } from 'react';

const hourOf = (now: Date) => new Date(now).setMinutes(0, 0, 0);

/** Now, read again whenever the app comes back to the front, because iOS keeps it open for days, and at every full hour while it stays there. */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const back = () => {
      if (!document.hidden) setNow(new Date());
    };
    const timer = setInterval(() => setNow((before) => (hourOf(before) === hourOf(new Date()) ? before : new Date())), 20_000);
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  return now;
}
