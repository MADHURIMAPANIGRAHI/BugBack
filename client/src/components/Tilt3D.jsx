import { useRef, useState } from 'react';

export function Tilt3D({ children, maxTilt = 5.5, className = '', spotlightColor = 'rgba(0, 166, 230, 0.14)' }) {
  const cardRef = useRef(null);
  const [style, setStyle] = useState({});
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  function handleMove(e) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const rotateY = (px - 0.5) * maxTilt * 2;
    const rotateX = (0.5 - py) * maxTilt * 2;

    setStyle({
      transform: `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(0)`,
      transition: 'transform 90ms ease-out',
    });
    setSpot({ x: px * 100, y: py * 100, active: true });
  }

  function handleLeave() {
    setStyle({
      transform: 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)',
      transition: 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1)',
    });
    setSpot((prev) => ({ ...prev, active: false }));
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ ...style, transformStyle: 'preserve-3d' }}
      className={`relative will-change-transform ${className}`}
    >
      <div
        aria-hidden="true"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${spot.x}% ${spot.y}%, ${spotlightColor}, transparent 65%)`,
        }}
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-200"
      />
      {children}
    </div>
  );
}
