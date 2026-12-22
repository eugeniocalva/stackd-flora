import { useEffect, useState } from 'react';

/** Now, read again whenever the app comes back to the front: iOS keeps it open for days. */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const back = () => {
      if (!document.hidden) setNow(new Date());
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  return now;
}
