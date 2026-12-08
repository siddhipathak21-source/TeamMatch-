'use client';

import { useEffect, useRef } from 'react';

interface LandingViewProps {
  onOpenAuth: (mode: 'in' | 'up') => void;
  onQuickDemo: () => void;
}

const NAMES = [
  'Sneha',
  'Kabir',
  'Meera',
  'Dev',
  'Isha',
  'Aarav',
  'Tara',
  'Rohan',
  'Nikhil',
  'Anya',
  'Vik',
  'Zoya',
  'Leo',
  'Maya',
  'Ravi',
  'Ira',
  'Om',
  'Pia',
];
const ROLES = ['Frontend', 'ML', 'Design', 'Backend'];

export default function LandingView({ onOpenAuth, onQuickDemo }: LandingViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggerTeamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    type Node = {
      n: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      k: number;
      t?: { k: number; x: number; y: number } | null;
    };

    let W = 0;
    let Hh = 0;
    let nodes: Node[] = [];
    let mx = -999;
    let my = -999;
    let animId = 0;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      W = cv.width = cv.offsetWidth * dpr;
      Hh = cv.height = cv.offsetHeight * dpr;
      nodes = NAMES.map((n, i) => ({
        n,
        x: Math.random() * W,
        y: Math.random() * Hh,
        vx: (Math.random() - 0.5) * 0.25 * dpr,
        vy: (Math.random() - 0.5) * 0.25 * dpr,
        k: i % 4,
        t: null,
      }));
    };

    const draw = () => {
      const d = window.devicePixelRatio || 1;
      ctx.clearRect(0, 0, W, Hh);

      nodes.forEach((n) => {
        if (n.t) {
          n.x += (n.t.x - n.x) * 0.04;
          n.y += (n.t.y - n.y) * 0.04;
        } else {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > W) n.vx *= -1;
          if (n.y < 0 || n.y > Hh) n.vy *= -1;
        }
      });

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dd = Math.hypot(a.x - b.x, a.y - b.y);
          const near = Math.hypot((a.x + b.x) / 2 - mx, (a.y + b.y) / 2 - my) < 180 * d;
          const tm = Boolean(a.t && b.t);
          if (tm || (near && a.k !== b.k && dd < 260 * d)) {
            ctx.strokeStyle = tm ? '#B08A4E' : 'rgba(176,138,78,.45)';
            ctx.lineWidth = tm ? 1.6 * d : d;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      nodes.forEach((n) => {
        const h = Math.hypot(n.x - mx, n.y - my) < 90 * d;
        ctx.fillStyle = n.t ? '#F3E7CC' : h ? '#B08A4E' : 'rgba(239,230,210,.5)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, (n.t ? 7 : h ? 6 : 3.5) * d, 0, Math.PI * 2);
        ctx.fill();
        if (h || n.t) {
          ctx.fillStyle = '#EFE6D2';
          ctx.font = `${12 * d}px Inter, sans-serif`;
          ctx.fillText(`${n.n} · ${ROLES[n.k]}`, n.x + 12 * d, n.y + 4 * d);
        }
      });

      if (!reduced) {
        animId = requestAnimationFrame(draw);
      }
    };

    const formTeam = () => {
      const cx = W * 0.76;
      const cy = Hh * 0.42;
      const targets = [0, 1, 2, 3].map((k, i) => ({
        k,
        x: cx + Math.cos(i * 1.57 + 0.5) * Hh * 0.14,
        y: cy + Math.sin(i * 1.57 + 0.5) * Hh * 0.14,
      }));
      nodes.forEach((n) => {
        n.t = null;
      });
      targets.forEach((t) => {
        let best: Node | null = null;
        let minD = 1e12;
        nodes.forEach((n) => {
          if (n.t) return;
          const dd = (n.x - t.x) ** 2 + (n.y - t.y) ** 2;
          if (n.k === t.k && dd < minD) {
            minD = dd;
            best = n;
          }
        });
        if (best) {
          (best as Node).t = t;
          if (reduced) {
            (best as Node).x = t.x;
            (best as Node).y = t.y;
          }
        }
      });

      if (reduced) {
        draw();
      } else {
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          nodes.forEach((n) => {
            n.t = null;
          });
        }, 6000);
      }
    };

    triggerTeamRef.current = formTeam;

    const parent = cv.parentElement;
    const onPointerMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const d = window.devicePixelRatio || 1;
      mx = (e.clientX - r.left) * d;
      my = (e.clientY - r.top) * d;
    };

    resize();
    window.addEventListener('resize', resize);
    parent?.addEventListener('pointermove', onPointerMove);

    if (reduced) {
      formTeam();
    } else {
      draw();
    }

    const introTimer = setTimeout(formTeam, 2500);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(introTimer);
      if (resetTimer) clearTimeout(resetTimer);
      window.removeEventListener('resize', resize);
      parent?.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <div id="land">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <nav className="top" aria-label="Primary">
        <a className="logo" href="#">
          <i />
          TeamMatch
        </a>
        <div className="links">
          <a className="h" href="#">
            Home
          </a>
          <a className="h" href="#how">
            Explore
          </a>
          <a className="h" href="#about">
            About
          </a>
          <button type="button" className="link-btn" onClick={() => onOpenAuth('in')}>
            Sign in
          </button>
          <button type="button" className="btn pri sm" onClick={() => onOpenAuth('up')}>
            Get started
          </button>
        </div>
      </nav>

      <main id="main-content">
        <div className="hero">
        <canvas
          id="cv"
          ref={canvasRef}
          aria-label="Interactive constellation of students forming a team"
          role="img"
        />
        <div className="in">
          <h1 className="serif">Your next big idea deserves the right team.</h1>
          <p>
            Find your people. Build meaningful projects. Prove your skills. Discover opportunities.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn pri" onClick={() => onOpenAuth('up')}>
              Get started
            </button>
            <button type="button" className="btn" onClick={() => triggerTeamRef.current?.()}>
              Watch a team form
            </button>
            <button type="button" className="btn" onClick={onQuickDemo}>
              Instant Evaluator Demo
            </button>
          </div>
        </div>
        <div className="hint">
          <b>Move your cursor</b> through the constellation. Each point is a student; brass lines
          appear where skills genuinely complement. Illustrative data.
        </div>
      </div>

      <section className="blk" id="how">
        <h2 className="big serif">
          A journey from &ldquo;I have an idea&rdquo; to &ldquo;I&rsquo;m hired&rdquo;, with
          evidence at every step.
        </h2>
        <div className="steps">
          <span>Profile</span>
          <span>Project discovery</span>
          <span>AI team matching</span>
          <span>Skill verification</span>
          <span>Team</span>
          <span>Portfolio</span>
          <span>Placement</span>
        </div>
        <div className="grid">
          <div>
            <h3>Discover projects</h3>
            <p className="mu">
              Browse, filter and apply to projects by role and skill, or post your own.
            </p>
          </div>
          <div>
            <h3>Matching that explains itself</h3>
            <p className="mu">
              Six weighted factors, adjustable by the project owner. Every recommendation shows why.
            </p>
          </div>
          <div>
            <h3>Skill verification</h3>
            <p className="mu">
              Self-declared claims become evidence-backed. Anomalies are review signals, never
              verdicts.
            </p>
          </div>
          <div>
            <h3>Team workspace</h3>
            <p className="mu">Roles, tasks, milestones and contribution records in one place.</p>
          </div>
          <div>
            <h3>Career portfolio</h3>
            <p className="mu">You control exactly what is visible and to whom.</p>
          </div>
          <div>
            <h3>Placement hub</h3>
            <p className="mu">
              Deterministic eligibility first. AI suggests, people decide. Recruiters need your
              consent.
            </p>
          </div>
        </div>
      </section>

      <section className="blk cream" id="about">
        <h2 className="big serif">Students find their people. Then turn potential into proof.</h2>
        <p className="mu" style={{ maxWidth: 560, margin: '20px 0 28px' }}>
          Full-stack student collaboration, evidence-based skill verification, and consent-first
          campus placement powered by PostgreSQL / SQLite and JWT authentication.
        </p>
        <button
          type="button"
          className="btn"
          style={{ borderColor: '#18181A' }}
          onClick={onQuickDemo}
        >
          Try the demo
        </button>
      </section>
      </main>

      <footer>
        <span>TeamMatch. Student collaboration &amp; skill-verified placement platform.</span>
        <span>Phase 1 · Auth, Database &amp; Profile</span>
      </footer>
    </div>
  );
}
