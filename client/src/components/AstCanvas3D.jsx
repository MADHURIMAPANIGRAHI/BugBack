import { useEffect, useRef } from 'react';

export function AstCanvas3D({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 600;
      height = rect.height || 500;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const nodes = [];
    const total = 44;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i += 1) {
      const y = 1 - (i / (total - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const scale = i % 7 === 0 ? 1.08 : 0.96;
      nodes.push({
        x: Math.cos(theta) * radiusAtY * scale,
        y: y * scale,
        z: Math.sin(theta) * radiusAtY * scale,
        isBugNode: i % 9 === 2,
      });
    }

    const edges = [];
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dz = nodes[i].z - nodes[j].z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 0.72) {
          edges.push([i, j, dist]);
        }
      }
    }

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onMove = (e) => {
      pointer.targetX = (e.clientX / window.innerWidth - 0.5) * 0.7;
      pointer.targetY = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };

    let angleY = 0.4;
    let angleX = 0.25;
    let scrollTilt = 0;
    let rafId;

    const onScroll = () => {
      scrollTilt = Math.min(window.scrollY / 900, 1) * 0.85;
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      if (!reduced) {
        angleY += 0.0028;
      }
      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      const ry = angleY + pointer.x;
      const rx = angleX + pointer.y + scrollTilt;
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);

      const radius = Math.min(width, height) * 0.44;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const camera = 3.2;

      const projected = nodes.map((n) => {
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.x * sinY + n.z * cosY;
        const y2 = n.y * cosX - z1 * sinX;
        const z2 = n.y * sinX + z1 * cosX;
        const perspective = camera / (camera - z2);
        return {
          x: cx + x1 * radius * perspective,
          y: cy + y2 * radius * perspective,
          z: z2,
          scale: perspective,
          isBugNode: n.isBugNode,
        };
      });

      for (let i = 0; i < edges.length; i += 1) {
        const [aIdx, bIdx] = edges[i];
        const a = projected[aIdx];
        const b = projected[bIdx];
        const depth = (a.z + b.z) * 0.5;
        const alpha = Math.max(0.04, Math.min(0.42, (depth + 1.2) * 0.18));
        const touchesBug = a.isBugNode || b.isBugNode;

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = touchesBug
          ? `rgba(255, 46, 147, ${(alpha * 1.1).toFixed(3)})`
          : `rgba(0, 166, 230, ${alpha.toFixed(3)})`;
        ctx.lineWidth = touchesBug ? 1.1 : 0.8;
        ctx.stroke();
      }

      const sorted = [...projected].sort((a, b) => a.z - b.z);
      for (let i = 0; i < sorted.length; i += 1) {
        const p = sorted[i];
        const alpha = Math.max(0.18, Math.min(1, (p.z + 1.15) * 0.45));
        const r = (p.isBugNode ? 3.4 : 2.1) * p.scale;

        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = p.isBugNode
          ? `rgba(255, 46, 147, ${alpha.toFixed(3)})`
          : `rgba(0, 166, 230, ${(alpha * 0.9).toFixed(3)})`;
        ctx.fill();

        if (p.isBugNode && p.z > 0.2) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 46, 147, ${(alpha * 0.35).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (!reduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    draw();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
