import { useEffect, useState } from 'react';
import { ClockIcon } from './Icons';

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Timer({ expiresAt, serverNow, durationSeconds = 180, onExpire }) {
  const [remaining, setRemaining] = useState(() => {
    if (!expiresAt) return durationSeconds;
    const serverTime = serverNow ? new Date(serverNow).getTime() : Date.now();
    return Math.max(0, (new Date(expiresAt).getTime() - serverTime) / 1000);
  });

  useEffect(() => {
    if (!expiresAt) return undefined;
    const targetMs = new Date(expiresAt).getTime();
    const serverOffsetMs = serverNow ? new Date(serverNow).getTime() - Date.now() : 0;
    let expiredFired = false;

    const tick = () => {
      const nowServerMs = Date.now() + serverOffsetMs;
      const left = Math.max(0, (targetMs - nowServerMs) / 1000);
      setRemaining(left);
      if (left <= 0 && !expiredFired) {
        expiredFired = true;
        onExpire?.();
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [expiresAt, serverNow, onExpire]);

  const ratio = durationSeconds > 0 ? Math.min(1, Math.max(0, remaining / durationSeconds)) : 0;
  const isUrgent = remaining <= 30;
  const isExpired = remaining <= 0;

  return (
    <div
      className={`rounded-2xl border px-4 py-3 backdrop-blur-xl transition-colors duration-300 ${
        isUrgent
          ? 'border-pink-border bg-pink-soft/80 shadow-[0_0_24px_-8px_rgba(255,16,168,0.55)]'
          : 'border-white/[0.1] bg-[#0b0e14]/75'
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            isUrgent ? 'text-pink' : 'text-ink-muted'
          }`}
        >
          <ClockIcon className="h-3.5 w-3.5" />
          {isExpired ? 'Time expired' : isUrgent ? 'Less than 30s left' : 'Server clock'}
        </span>
        <span
          className={`font-mono text-xl font-semibold tabular-nums tracking-tight ${
            isUrgent ? 'text-pink' : 'text-pine'
          }`}
        >
          {formatClock(remaining)}
        </span>
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          style={{ transform: `scaleX(${ratio})`, transformOrigin: 'left' }}
          className={`h-full w-full transition-transform duration-200 ${
            isUrgent
              ? 'bg-gradient-to-r from-pink to-[#ff6eb4]'
              : 'bg-gradient-to-r from-pine to-[#38c6ff]'
          }`}
        />
      </div>
    </div>
  );
}
