import { useEffect, useRef, useState } from 'react';

// Bespoke BugBack developer reticle with tactile lock-on, scan-line, and click pulse animations
// Disabled on touch devices and prefers-reduced-motion; hides cleanly inside form inputs.
export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState('default'); // default | action | code | hidden
  const [pressed, setPressed] = useState(false);
  const [pulses, setPulses] = useState([]);

  const centerRef = useRef(null);
  const frameRef = useRef(null);
  const mouse = useRef({ x: -120, y: -120 });
  const frame = useRef({ x: -120, y: -120 });
  const modeRef = useRef('default');

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return undefined;

    setEnabled(true);
    document.body.classList.add('custom-cursor-active');

    let rafId;
    let pulseId = 0;

    const tick = () => {
      const lerp = modeRef.current === 'action' ? 0.28 : 0.2;
      frame.current.x += (mouse.current.x - frame.current.x) * lerp;
      frame.current.y += (mouse.current.y - frame.current.y) * lerp;

      if (centerRef.current) {
        centerRef.current.style.transform = `translate3d(${mouse.current.x}px, ${mouse.current.y}px, 0) translate(-50%, -50%)`;
      }
      if (frameRef.current) {
        frameRef.current.style.transform = `translate3d(${frame.current.x}px, ${frame.current.y}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;
      setVisible(true);

      const target = e.target;
      if (!target || typeof target.closest !== 'function') {
        setMode('default');
        return;
      }

      if (target.closest('input, textarea, select')) {
        setMode('hidden');
      } else if (target.closest('[data-cursor="code"]')) {
        setMode('code');
      } else if (target.closest('a, button, [role="tab"], [role="option"]')) {
        setMode('action');
      } else {
        setMode('default');
      }
    };

    const onLeave = () => setVisible(false);
    const onDown = (e) => {
      setPressed(true);
      if (modeRef.current === 'hidden') return;
      const id = ++pulseId;
      const isPink = modeRef.current === 'code';
      setPulses((prev) => [...prev.slice(-3), { id, x: e.clientX, y: e.clientY, isPink }]);
      setTimeout(() => {
        setPulses((prev) => prev.filter((item) => item.id !== id));
      }, 420);
    };
    const onUp = () => setPressed(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    rafId = requestAnimationFrame(tick);

    return () => {
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  const hidden = !visible || mode === 'hidden';
  const bracketSize = pressed ? 20 : mode === 'code' ? 38 : mode === 'action' ? 34 : 22;
  const strokeColor = mode === 'code' ? '#ff2e93' : '#00a6e6';

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100]">
      {/* Click lock-on square ping bursts */}
      {pulses.map((p) => (
        <div
          key={p.id}
          style={{
            left: p.x,
            top: p.y,
            borderColor: p.isPink ? 'rgba(255,46,147,0.85)' : 'rgba(0,166,230,0.85)',
          }}
          className="animate-reticle-ping fixed h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-[3px] border"
        />
      ))}

      {/* Outer trailing viewfinder brackets */}
      <div
        ref={frameRef}
        style={{
          width: bracketSize,
          height: bracketSize,
          opacity: hidden ? 0 : mode === 'default' ? 0.65 : 1,
          transition: 'width 180ms cubic-bezier(0.16,1,0.3,1), height 180ms cubic-bezier(0.16,1,0.3,1), opacity 140ms ease-out',
        }}
        className={`fixed left-0 top-0 ${mode === 'action' && !pressed ? 'animate-reticle-breathe' : ''}`}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 32 32"
          fill="none"
          style={{
            transform: pressed
              ? 'rotate(45deg) scale(0.84)'
              : mode === 'action'
                ? 'rotate(90deg)'
                : 'rotate(0deg)',
            transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
          }}
        >
          <path d="M2 10V2H10" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="square" />
          <path d="M22 2H30V10" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="square" />
          <path d="M30 22V30H22" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="square" />
          <path d="M10 30H2V22" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="square" />
        </svg>

        {/* Active scan line inside brackets when inspecting code */}
        {mode === 'code' && (
          <div className="pointer-events-none absolute inset-[4px] overflow-hidden">
            <div className="animate-reticle-scan h-[1.5px] w-full bg-pink/80" />
          </div>
        )}

        {/* Sliding INSPECT tag over code/diffs */}
        <span
          style={{
            opacity: mode === 'code' && !hidden ? 1 : 0,
            transform: mode === 'code' ? 'translate(0, -50%)' : 'translate(-6px, -50%)',
            transition: 'opacity 160ms ease-out, transform 180ms cubic-bezier(0.16,1,0.3,1)',
          }}
          className="absolute left-full top-1/2 ml-2.5 whitespace-nowrap rounded border border-pink-border bg-paper/95 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-pink"
        >
          inspect
        </span>
      </div>

      {/* Zero-lag center crosshair / </> */}
      <div
        ref={centerRef}
        style={{ opacity: hidden ? 0 : 1 }}
        className="fixed left-0 top-0 transition-opacity duration-100"
      >
        {mode === 'code' ? (
          <span
            style={{
              transform: pressed ? 'scale(0.85)' : 'scale(1)',
              transition: 'transform 120ms ease-out',
            }}
            className="block font-mono text-[11px] font-bold leading-none text-pink"
          >
            &lt;/&gt;
          </span>
        ) : (
          <div className="relative flex h-3 w-3 items-center justify-center">
            {/* Crosshair collapses smoothly into a sharp point while hovering buttons/links/tabs */}
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              style={{
                opacity: mode === 'action' ? 0 : 1,
                transform:
                  mode === 'action'
                    ? 'rotate(90deg) scale(0.2)'
                    : pressed
                      ? 'rotate(45deg) scale(0.85)'
                      : 'rotate(0deg) scale(1)',
                transition: 'opacity 140ms ease-out, transform 180ms cubic-bezier(0.16,1,0.3,1)',
              }}
              className="absolute"
            >
              <path d="M6 0.5V11.5M0.5 6H11.5" stroke="#ff2e93" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span
              style={{
                opacity: mode === 'action' ? 1 : 0,
                transform:
                  mode === 'action'
                    ? pressed
                      ? 'scale(1.4)'
                      : 'scale(1)'
                    : 'scale(0.2)',
                transition: 'opacity 140ms ease-out, transform 180ms cubic-bezier(0.16,1,0.3,1)',
              }}
              className="block h-[5px] w-[5px] rounded-full bg-ink shadow-[0_0_8px_rgba(0,166,230,0.85)]"
            />
          </div>
        )}
      </div>
    </div>
  );
}
