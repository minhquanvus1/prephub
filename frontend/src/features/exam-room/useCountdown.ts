import { useEffect, useState } from 'react';

/**
 * Seconds left until `expiresAt`, measured against the server clock (not the user's device clock,
 * which may be wrong). Returns null for untimed attempts.
 */
export function useCountdown(expiresAt: string | null, serverNow: string): number | null {
  const [offsetMs] = useState(() => new Date(serverNow).getTime() - Date.now());
  const compute = () =>
    expiresAt === null ? null : Math.max(0, Math.ceil((new Date(expiresAt).getTime() - (Date.now() + offsetMs)) / 1000));
  const [remaining, setRemaining] = useState<number | null>(compute);

  useEffect(() => {
    if (expiresAt === null) return;
    const timer = setInterval(() => setRemaining(compute()), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt, offsetMs]);

  return remaining;
}
