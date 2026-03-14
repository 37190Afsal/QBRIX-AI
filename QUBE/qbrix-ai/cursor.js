/**
 * QBRIX AI - Custom Animated Cursor
 * Features: glowing blue gradient, smooth trailing animation,
 *           subtle particle glow, enlarges on hover over interactive elements.
 */

(function () {
  "use strict";

  /* ─── DOM Setup ─────────────────────────────────────────────────────── */
  const cursor = document.createElement("div");
  cursor.id = "qbrix-cursor";

  const trail = document.createElement("div");
  trail.id = "qbrix-cursor-trail";

  document.body.appendChild(cursor);
  document.body.appendChild(trail);

  /* ─── Inject Styles ─────────────────────────────────────────────────── */
  const styles = `
    *, *::before, *::after { cursor: none !important; }

    #qbrix-cursor {
      position: fixed;
      top: 0; left: 0;
      width: 18px; height: 18px;
      border-radius: 50%;
      background: linear-gradient(45deg, #3B82F6, #22D3EE);
      pointer-events: none;
      z-index: 999999;
      transform: translate(-50%, -50%);
      box-shadow: 0 0 12px #3B82F6, 0 0 24px #22D3EE55;
      transition: width 0.2s ease, height 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
      mix-blend-mode: normal;
    }

    #qbrix-cursor.hovering {
      width: 36px; height: 36px;
      background: linear-gradient(45deg, #22D3EE, #3B82F6);
      box-shadow: 0 0 20px #22D3EE, 0 0 40px #3B82F688, 0 0 60px #3B82F633;
    }

    #qbrix-cursor-trail {
      position: fixed;
      top: 0; left: 0;
      width: 40px; height: 40px;
      border-radius: 50%;
      border: 1.5px solid rgba(59, 130, 246, 0.5);
      pointer-events: none;
      z-index: 999998;
      transform: translate(-50%, -50%);
      transition: transform 0.12s ease, width 0.25s ease, height 0.25s ease, border-color 0.25s ease;
      box-shadow: 0 0 8px rgba(34, 211, 238, 0.2);
    }

    #qbrix-cursor-trail.hovering {
      width: 64px; height: 64px;
      border-color: rgba(34, 211, 238, 0.6);
      box-shadow: 0 0 16px rgba(34, 211, 238, 0.4);
    }

    /* Particle canvas */
    #qbrix-particle-canvas {
      position: fixed;
      top: 0; left: 0;
      width: 100%; height: 100%;
      pointer-events: none;
      z-index: 999997;
    }
  `;

  const styleTag = document.createElement("style");
  styleTag.textContent = styles;
  document.head.appendChild(styleTag);

  /* ─── Particle Canvas ───────────────────────────────────────────────── */
  const canvas = document.createElement("canvas");
  canvas.id = "qbrix-particle-canvas";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  const particles = [];
  const MAX_PARTICLES = 20;

  function spawnParticle(x, y) {
    const size = Math.random() * 4 + 2;
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 1.5,
      vy: (Math.random() - 0.5) * 1.5,
      alpha: 0.8,
      size,
      color: Math.random() > 0.5 ? "59,130,246" : "34,211,238",
    });
    if (particles.length > MAX_PARTICLES) particles.shift();
  }

  function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.03;
      if (p.alpha <= 0) { particles.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
      ctx.shadowColor = `rgba(${p.color},0.8)`;
      ctx.shadowBlur = 6;
      ctx.fill();
    }
    requestAnimationFrame(animateParticles);
  }
  animateParticles();

  /* ─── Mouse Tracking ────────────────────────────────────────────────── */
  let mouseX = 0, mouseY = 0;
  let trailX = 0, trailY = 0;
  let isHovering = false;
  let frameCount = 0;

  document.addEventListener("mousemove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    cursor.style.left = mouseX + "px";
    cursor.style.top  = mouseY + "px";

    frameCount++;
    if (frameCount % 2 === 0) spawnParticle(mouseX, mouseY);
  });

  /* Smooth trail follow */
  function animateTrail() {
    trailX += (mouseX - trailX) * 0.15;
    trailY += (mouseY - trailY) * 0.15;
    trail.style.left = trailX + "px";
    trail.style.top  = trailY + "px";
    requestAnimationFrame(animateTrail);
  }
  animateTrail();

  /* ─── Hover Detection ───────────────────────────────────────────────── */
  const INTERACTIVE = "a, button, input, textarea, select, [role='button'], label, .btn, .nav-link, .feature-card, .send-btn, .sidebar-item";

  document.addEventListener("mouseover", (e) => {
    if (e.target.closest(INTERACTIVE)) {
      isHovering = true;
      cursor.classList.add("hovering");
      trail.classList.add("hovering");
    }
  });

  document.addEventListener("mouseout", (e) => {
    if (e.target.closest(INTERACTIVE)) {
      isHovering = false;
      cursor.classList.remove("hovering");
      trail.classList.remove("hovering");
    }
  });

  /* Hide cursor when leaving window */
  document.addEventListener("mouseleave", () => {
    cursor.style.opacity = "0";
    trail.style.opacity = "0";
  });
  document.addEventListener("mouseenter", () => {
    cursor.style.opacity = "1";
    trail.style.opacity = "1";
  });

})();
