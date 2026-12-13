/* =========================================================
   一个没用的网站 — behaviour
   No frameworks. No dependencies. Nothing useful.
   ========================================================= */

(() => {
  "use strict";

  const doc = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  doc.classList.add("js");

  /* ---------------------------------------------------------
     Shared scroll state
     --------------------------------------------------------- */

  const nav = $(".site-nav");
  const hero = $(".hero");
  const heroInner = $(".hero-inner");
  const heroFoot = $(".hero-foot");
  const track = $("[data-pin-track]");
  const stage = $("[data-stage]");
  const captions = $$(".caption");
  const wastedEl = $("[data-wasted]");
  const toastEl = $("[data-toast]");
  const stageHint = $("[data-stage-hint]");
  const stageHintText = $("[data-stage-hint-text]");

  let toastTimer = 0;

  function showToast(message, duration = 2800) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.remove("is-visible");
    void toastEl.offsetWidth;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, duration);
  }

  let scrollY = window.scrollY;
  let pinProgress = 0;
  let activeCaption = -2;
  let scrollQueued = false;
  let heroHeight = hero ? hero.offsetHeight : window.innerHeight;
  let stageHeight = stage ? stage.offsetHeight : window.innerHeight;
  let trackHeight = track ? track.offsetHeight : 0;
  let lastNavState = null;

  function updateScroll() {
    scrollQueued = false;
    scrollY = window.scrollY;

    if (nav) {
      const scrolled = scrollY > 24;
      if (scrolled !== lastNavState) {
        nav.classList.toggle("is-scrolled", scrolled);
        lastNavState = scrolled;
      }
    }

    if (hero && heroInner && !prefersReducedMotion.matches) {
      const heroP = clamp(scrollY / Math.max(heroHeight * 0.9, 1), 0, 1);
      const eased = easeOutCubic(heroP);
      heroInner.style.transform = `translate3d(0, ${eased * 84}px, 0) scale(${1 - eased * 0.035})`;
      heroInner.style.opacity = String(1 - smoothstep(0.35, 1, heroP));
      hero.style.setProperty("--hero-y", `${eased * 80}px`);
      if (heroFoot) heroFoot.style.opacity = String(1 - smoothstep(0, 0.55, heroP));
    }

    updatePin();
  }

  function requestScrollUpdate() {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(updateScroll);
    }
  }

  function measure() {
    heroHeight = hero ? hero.offsetHeight : window.innerHeight;
    stageHeight = stage ? stage.offsetHeight : window.innerHeight;
    trackHeight = track ? track.offsetHeight : 0;
    updateScroll();
  }

  function updatePin() {
    if (!track || !stage) return;

    const total = Math.max(trackHeight - stageHeight, 1);
    const rect = track.getBoundingClientRect();
    const raw = clamp(-rect.top / total, 0, 1);
    pinProgress = raw;
    stage.style.setProperty("--p", raw.toFixed(4));

    const mid = raw > 0.17 && raw < 0.8;
    stage.classList.toggle("is-mid", mid);
    stage.classList.toggle("show-glyph", raw > 0.835);
    stage.classList.toggle("is-ending", raw > 0.962);

    let nextCaption = -1;
    if (raw >= 0.055) {
      if (raw < 0.285) nextCaption = 0;
      else if (raw < 0.505) nextCaption = 1;
      else if (raw < 0.705) nextCaption = 2;
      else nextCaption = 3;
    }

    if (nextCaption !== activeCaption) {
      activeCaption = nextCaption;
      captions.forEach((caption, index) => {
        caption.classList.toggle("is-active", index === nextCaption);
      });
    }

    if (orbScene) {
      orbScene.setProgress(prefersReducedMotion.matches ? 0.28 : raw);
    }

    if (prefersReducedMotion.matches && stage) {
      stage.classList.add("is-mid");
    }
  }

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", () => {
    measure();
    if (orbScene) orbScene.resize();
  });

  /* ---------------------------------------------------------
     Section reveals
     --------------------------------------------------------- */

  const revealItems = $$("[data-reveal]");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  /* ---------------------------------------------------------
     Pointer parallax
     --------------------------------------------------------- */

  let pointerX = 0;
  let pointerY = 0;

  if (finePointer.matches && !prefersReducedMotion.matches) {
    window.addEventListener(
      "pointermove",
      (event) => {
        pointerX = event.clientX / window.innerWidth - 0.5;
        pointerY = event.clientY / window.innerHeight - 0.5;

        if (hero) {
          hero.style.setProperty("--mx", pointerX.toFixed(3));
          hero.style.setProperty("--my", pointerY.toFixed(3));
        }

        if (orbScene) {
          orbScene.pointerX = pointerX;
          orbScene.pointerY = pointerY;

          if (stage) {
            const rect = stage.getBoundingClientRect();
            const inside =
              event.clientX >= rect.left &&
              event.clientX <= rect.right &&
              event.clientY >= rect.top &&
              event.clientY <= rect.bottom;
            orbScene.setCursor(
              event.clientX - rect.left,
              event.clientY - rect.top,
              inside
            );
          }
        }
      },
      { passive: true }
    );
  }

  if (stage) {
    stage.addEventListener("pointerleave", () => {
      if (orbScene) orbScene.clearCursor();
    });
  }

  /* ---------------------------------------------------------
     The product: a canvas particle field
     --------------------------------------------------------- */

  const canvas = $("[data-canvas]");
  let orbScene = null;

  function goToPin() {
    if (!track || !stage) return;
    const total = Math.max(track.offsetHeight - stage.offsetHeight, 0);
    const top = track.getBoundingClientRect().top + window.scrollY;
    const target = top + total * 0.18;
    window.scrollTo({
      top: target,
      behavior: prefersReducedMotion.matches ? "auto" : "smooth",
    });
    if (window.history.replaceState) {
      try {
        window.history.replaceState(null, "", "#nothing");
      } catch {
        // file:// and other unusual origins may refuse a history update.
      }
    }
  }

  if (!prefersReducedMotion.matches) {
    $$('a[href="#nothing"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        goToPin();
      });
    });
  }

  class OrbScene {
    constructor(element) {
      this.canvas = element;
      this.ctx = element.getContext("2d", { alpha: true });
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.points = [];
      this.progress = 0;
      this.pointerX = 0;
      this.pointerY = 0;
      this.smoothX = 0;
      this.smoothY = 0;
      this.cursorX = 0;
      this.cursorY = 0;
      this.cursorActive = false;
      this.pulseStart = -10;
      this.pulseX = 0;
      this.pulseY = 0;
      this.running = false;
      this.raf = 0;
      this.sprites = this.makeSprites();
      this.coreSprite = this.makeCoreSprite();
      this.lastFrame = 0;
      this.reduced = prefersReducedMotion.matches;
      this.resizeObserver = null;
      this.visibilityObserver = null;
      this.setup();
    }

    setup() {
      if (window.ResizeObserver) {
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(this.canvas);
      }
      this.resize();

      if ("IntersectionObserver" in window) {
        this.visibilityObserver = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((entry) => entry.isIntersecting);
            if (visible) this.start();
            else this.stop();
          },
          { threshold: 0.01 }
        );
        this.visibilityObserver.observe(this.canvas);
      } else {
        this.start();
      }

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.stop();
        else this.start();
      });

      this.resize();
      this.draw(performance.now());
    }

    makeSprites() {
      const tones = [
        [246, 248, 255],
        [139, 233, 253],
        [196, 181, 253],
        [255, 215, 168],
      ];

      return tones.map(([r, g, b]) => {
        const sprite = document.createElement("canvas");
        sprite.width = 48;
        sprite.height = 48;
        const ctx = sprite.getContext("2d");
        const gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
        gradient.addColorStop(0, "rgba(255,255,255,1)");
        gradient.addColorStop(0.1, `rgba(${r},${g},${b},0.95)`);
        gradient.addColorStop(0.32, `rgba(${r},${g},${b},0.3)`);
        gradient.addColorStop(0.7, `rgba(${r},${g},${b},0.06)`);
        gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 48, 48);
        return sprite;
      });
    }

    makeCoreSprite() {
      const sprite = document.createElement("canvas");
      sprite.width = 256;
      sprite.height = 256;
      const ctx = sprite.getContext("2d");
      const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      gradient.addColorStop(0, "rgba(255,255,255,0.95)");
      gradient.addColorStop(0.08, "rgba(222,229,255,0.65)");
      gradient.addColorStop(0.24, "rgba(154,157,255,0.18)");
      gradient.addColorStop(0.55, "rgba(108,96,220,0.05)");
      gradient.addColorStop(1, "rgba(80,70,190,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 256);
      return sprite;
    }

    makePoints(count) {
      const points = [];
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      let randomState = 421337;

      const random = () => {
        randomState = (randomState * 1664525 + 1013904223) >>> 0;
        return randomState / 4294967296;
      };

      for (let i = 0; i < count; i += 1) {
        const t = count === 1 ? 0 : i / (count - 1);
        const y = 1 - t * 2;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        const sphereScale = 0.94 + random() * 0.12;

        const sphere = {
          x: Math.cos(theta) * radius * sphereScale,
          y: y * sphereScale,
          z: Math.sin(theta) * radius * sphereScale,
        };

        const scatterU = random() * 2 - 1;
        const scatterAngle = random() * Math.PI * 2;
        const scatterRadius = 1.55 + random() * 1.85;
        const scatterRing = Math.sqrt(Math.max(0, 1 - scatterU * scatterU));

        const scatter = {
          x: Math.cos(scatterAngle) * scatterRing * scatterRadius,
          y: scatterU * scatterRadius * 0.88,
          z: Math.sin(scatterAngle) * scatterRing * scatterRadius,
        };

        const ringTheta = random() * Math.PI * 2;
        const ringPhi = random() * Math.PI * 2;
        const ringRadius = 1.05;
        const tubeRadius = 0.18 + random() * 0.025;
        const ring = {
          x: (ringRadius + tubeRadius * Math.cos(ringPhi)) * Math.cos(ringTheta),
          y: tubeRadius * Math.sin(ringPhi),
          z: (ringRadius + tubeRadius * Math.cos(ringPhi)) * Math.sin(ringTheta),
        };

        const length = Math.sqrt(
          sphere.x * sphere.x + sphere.y * sphere.y + sphere.z * sphere.z
        ) || 1;
        const burstRadius = 1.8 + random() * 1.1;
        const burst = {
          x: (sphere.x / length) * burstRadius,
          y: (sphere.y / length) * burstRadius * (0.7 + random() * 0.55),
          z: (sphere.z / length) * burstRadius,
        };

        const point = {
          x: (random() - 0.5) * 0.09,
          y: (random() - 0.5) * 0.09,
          z: (random() - 0.5) * 0.09,
        };

        const toneRoll = random();
        const tone = toneRoll < 0.54 ? 0 : toneRoll < 0.76 ? 1 : toneRoll < 0.94 ? 2 : 3;

        points.push({
          sphere,
          scatter,
          ring,
          burst,
          point,
          phase: random() * Math.PI * 2,
          size: 0.55 + random() * 0.9,
          tone,
        });
      }

      return points;
    }

    resize() {
      if (!this.ctx) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rect.width;
      this.height = rect.height;
      this.dpr = nextDpr;
      this.canvas.width = Math.round(rect.width * nextDpr);
      this.canvas.height = Math.round(rect.height * nextDpr);

      const count = rect.width < 700 ? 620 : 1050;
      if (this.points.length !== count) {
        this.points = this.makePoints(count);
      }

      if (this.reduced || !this.running) {
        this.draw(performance.now());
      }
    }

    setProgress(value) {
      this.progress = clamp(value, 0, 1);
      if (this.reduced) {
        this.draw(performance.now());
      }
    }

    setCursor(x, y, active = true) {
      this.cursorX = x;
      this.cursorY = y;
      this.cursorActive = active;
    }

    clearCursor() {
      this.cursorActive = false;
    }

    pulse(x, y) {
      if (this.reduced) return;
      this.pulseX = x;
      this.pulseY = y;
      this.pulseStart = performance.now() * 0.001;
    }

    start() {
      if (this.running || !this.ctx) return;
      if (prefersReducedMotion.matches) {
        this.reduced = true;
        this.draw(performance.now());
        return;
      }
      this.running = true;
      this.lastFrame = performance.now();
      this.raf = requestAnimationFrame((now) => this.tick(now));
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }

    tick(now) {
      if (!this.running) return;
      this.lastFrame = now;
      this.draw(now);
      this.raf = requestAnimationFrame((next) => this.tick(next));
    }

    draw(now) {
      if (!this.ctx || !this.width || !this.height) return;

      const ctx = this.ctx;
      const { width: w, height: h, dpr } = this;
      const time = now * 0.001;
      const p = this.progress;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      this.smoothX = lerp(this.smoothX, this.pointerX, 0.04);
      this.smoothY = lerp(this.smoothY, this.pointerY, 0.04);

      const opacity = smoothstep(0.006, 0.06, p);
      if (opacity <= 0.001) return;

      const cx = w * 0.5 + this.smoothX * 20;
      const cy = h * (w < 700 ? 0.43 : 0.42) + this.smoothY * 16;
      const baseRadius = Math.min(w, h) * (w < 700 ? 0.29 : 0.26);
      const yaw = time * 0.13 + p * Math.PI * 2.15 + this.smoothX * 0.22;
      const pitch = -0.34 + Math.sin(time * 0.22) * 0.04 + this.smoothY * 0.14;
      const cosYaw = Math.cos(yaw);
      const sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);

      let ax;
      let ay;
      let az;
      let bx;
      let by;
      let bz;
      let morph = 0;

      if (p < 0.16) {
        morph = easeInOutCubic(p / 0.16);
      } else if (p < 0.5) {
        morph = 0;
      } else if (p < 0.64) {
        morph = easeInOutCubic((p - 0.5) / 0.14);
      } else if (p < 0.8) {
        morph = 0;
      } else if (p < 0.9) {
        morph = easeInOutCubic((p - 0.8) / 0.1);
      } else {
        morph = easeInOutCubic((p - 0.9) / 0.1);
      }

      const scatterDrift = 0.055;
      const pointFade = 1 - smoothstep(0.9, 0.995, p) * 0.86;
      const collapseScale = 1 - smoothstep(0.9, 1, p) * 0.35;
      const endBurst = p >= 0.8 ? 1 : 0;

      const pulseAge = time - this.pulseStart;
      const pulseDuration = 0.95;
      const pulseActive = pulseAge >= 0 && pulseAge < pulseDuration;
      const pulseT = pulseActive ? pulseAge / pulseDuration : 0;
      const pulseRadius = pulseT * Math.max(w, h) * 0.72;

      ctx.globalCompositeOperation = "lighter";

      // Atmospheric core — it becomes the only thing left at the end.
      const corePulse = 0.7 + Math.sin(time * 1.15) * 0.06;
      const coreSize = baseRadius * (1.5 + smoothstep(0.8, 1, p) * 1.2);
      ctx.globalAlpha = (0.12 + smoothstep(0.72, 1, p) * 0.38) * corePulse;
      ctx.drawImage(
        this.coreSprite,
        cx - coreSize / 2,
        cy - coreSize / 2,
        coreSize,
        coreSize
      );

      for (let i = 0; i < this.points.length; i += 1) {
        const point = this.points[i];

        if (p < 0.16) {
          ax = point.scatter.x + Math.sin(time * 0.26 + point.phase) * scatterDrift;
          ay = point.scatter.y + Math.cos(time * 0.21 + point.phase) * scatterDrift;
          az = point.scatter.z + Math.sin(time * 0.18 + point.phase) * scatterDrift;
          bx = point.sphere.x;
          by = point.sphere.y;
          bz = point.sphere.z;
        } else if (p < 0.5) {
          ax = point.sphere.x;
          ay = point.sphere.y;
          az = point.sphere.z;
          bx = ax;
          by = ay;
          bz = az;
        } else if (p < 0.64) {
          ax = point.sphere.x;
          ay = point.sphere.y;
          az = point.sphere.z;
          bx = point.ring.x;
          by = point.ring.y;
          bz = point.ring.z;
        } else if (p < 0.8) {
          ax = point.ring.x;
          ay = point.ring.y;
          az = point.ring.z;
          bx = ax;
          by = ay;
          bz = az;
        } else if (p < 0.9) {
          ax = point.ring.x;
          ay = point.ring.y;
          az = point.ring.z;
          bx = point.burst.x;
          by = point.burst.y;
          bz = point.burst.z;
        } else {
          ax = point.burst.x;
          ay = point.burst.y;
          az = point.burst.z;
          bx = point.point.x;
          by = point.point.y;
          bz = point.point.z;
        }

        const px = lerp(ax, bx, morph);
        const py = lerp(ay, by, morph);
        const pz = lerp(az, bz, morph);

        const rotX = px * cosYaw - pz * sinYaw;
        const rotZ = px * sinYaw + pz * cosYaw;
        const rotY = py * cosPitch - rotZ * sinPitch;
        const depthZ = py * sinPitch + rotZ * cosPitch;

        const perspective = 2.9 / (2.9 - depthZ * 0.55);
        let screenX = cx + rotX * baseRadius * perspective;
        let screenY = cy + rotY * baseRadius * perspective;

        // The cursor nudges the nebula away, but it never takes the hint.
        if (this.cursorActive) {
          const cdx = screenX - this.cursorX;
          const cdy = screenY - this.cursorY;
          const cursorDistance = Math.hypot(cdx, cdy);
          const cursorRadius = Math.min(w, h) * 0.14;

          if (cursorDistance > 0.001 && cursorDistance < cursorRadius) {
            const force = (1 - cursorDistance / cursorRadius) * 17;
            screenX += (cdx / cursorDistance) * force;
            screenY += (cdy / cursorDistance) * force;
          }
        }

        if (pulseActive) {
          const pdx = screenX - this.pulseX;
          const pdy = screenY - this.pulseY;
          const pulseDistance = Math.hypot(pdx, pdy) || 1;
          const band = 1 - Math.min(1, Math.abs(pulseDistance - pulseRadius) / 130);

          if (band > 0) {
            const push = band * (1 - pulseT) * 24;
            screenX += (pdx / pulseDistance) * push;
            screenY += (pdy / pulseDistance) * push;
          }
        }

        if (screenX < -50 || screenX > w + 50 || screenY < -50 || screenY > h + 50) {
          continue;
        }

        const depth = clamp((depthZ + 1.8) / 3.6, 0, 1);
        const sizeBase = (6.5 + depth * 13) * point.size * (endBurst ? 1.1 : 1);
        const size = sizeBase * collapseScale;

        let alpha = (0.12 + depth * 0.72) * opacity * pointFade;
        if (p > 0.8) alpha *= 0.9;
        if (p > 0.16 && p < 0.5) alpha *= 0.95;

        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.drawImage(
          this.sprites[point.tone],
          screenX - size / 2,
          screenY - size / 2,
          size,
          size
        );
      }

      if (pulseActive) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = `rgba(203, 205, 255, ${0.34 * (1 - pulseT)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(this.pulseX, this.pulseY, pulseRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }

  if (canvas) {
    orbScene = new OrbScene(canvas);
    orbScene.setProgress(prefersReducedMotion.matches ? 0.28 : pinProgress);
    if (prefersReducedMotion.matches && stage) {
      stage.classList.add("is-mid");
    }
  }

  prefersReducedMotion.addEventListener?.("change", () => {
    if (!orbScene) return;
    orbScene.reduced = prefersReducedMotion.matches;
    if (orbScene.reduced) {
      orbScene.stop();
      if (stage) stage.classList.add("is-mid");
      orbScene.setProgress(0.28);
    } else {
      orbScene.start();
    }
  });

  /* ---------------------------------------------------------
     Poking the product
     --------------------------------------------------------- */

  const stageResponses = ["无响应。", "它没有理你。", "什么也没有发生。", "早说过了。"];
  const stageHintDefault = finePointer.matches ? "移动 / 点击 · 无响应" : "点击 · 无响应";
  let stageClickCount = 0;
  let stageHintTimer = 0;

  if (stageHintText) {
    stageHintText.textContent = stageHintDefault;
  }

  function showStageResponse(x, y) {
    if (!stage) return;

    const label = document.createElement("span");
    label.className = "stage-response";
    label.textContent = stageResponses[stageClickCount % stageResponses.length];
    label.style.left = `${x}px`;
    label.style.top = `${y}px`;
    stage.appendChild(label);

    const ring = document.createElement("span");
    ring.className = "stage-click-ring";
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    stage.appendChild(ring);

    window.setTimeout(() => {
      label.remove();
      ring.remove();
    }, 1600);

    if (stageHintText) {
      stageHintText.textContent = "无响应。";
      stageHint?.classList.add("is-hit");
      window.clearTimeout(stageHintTimer);
      stageHintTimer = window.setTimeout(() => {
        stageHintText.textContent = stageHintDefault;
        stageHint?.classList.remove("is-hit");
      }, 1600);
    }
  }

  if (stage) {
    stage.addEventListener("click", (event) => {
      if (prefersReducedMotion.matches) return;
      if (pinProgress <= 0.04 || pinProgress >= 0.97) return;
      if (event.target.closest("a, button, summary")) return;

      const rect = stage.getBoundingClientRect();
      const x = clamp(event.clientX - rect.left, 60, rect.width - 60);
      const y = clamp(event.clientY - rect.top, 90, rect.height - 100);

      stageClickCount += 1;
      showStageResponse(x, y);
      if (orbScene) orbScene.pulse(x, y);
    });
  }

  /* ---------------------------------------------------------
     Feature cards — pointer tilt and spotlight
     --------------------------------------------------------- */

  if (finePointer.matches && !prefersReducedMotion.matches) {
    $$("[data-tilt]").forEach((card) => {
      let tiltFrame = 0;
      let latestEvent = null;

      const applyTilt = () => {
        tiltFrame = 0;
        if (!latestEvent) return;
        const rect = card.getBoundingClientRect();
        const x = clamp((latestEvent.clientX - rect.left) / rect.width, 0, 1);
        const y = clamp((latestEvent.clientY - rect.top) / rect.height, 0, 1);
        card.style.setProperty("--mx", `${(x * 100).toFixed(2)}%`);
        card.style.setProperty("--my", `${(y * 100).toFixed(2)}%`);
        card.style.setProperty("--rx", `${((0.5 - y) * 5).toFixed(2)}deg`);
        card.style.setProperty("--ry", `${((x - 0.5) * 7).toFixed(2)}deg`);
      };

      card.addEventListener("pointermove", (event) => {
        latestEvent = event;
        card.classList.add("is-tilting");
        if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt);
      });

      card.addEventListener("pointerleave", () => {
        latestEvent = null;
        card.classList.remove("is-tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--mx", "50%");
        card.style.setProperty("--my", "50%");
      });
    });
  }

  /* ---------------------------------------------------------
     Specs, but make them unfold
     --------------------------------------------------------- */

  const specRows = $$(".spec-row");
  specRows.forEach((row) => {
    row.addEventListener("toggle", () => {
      if (!row.open) return;
      specRows.forEach((otherRow) => {
        if (otherRow !== row) otherRow.open = false;
      });
    });
  });

  const copySpecsButton = $("[data-copy-specs]");
  const copySpecsLabel = $("[data-copy-label]");

  const specsPlainText = [
    "一个没用的网站 · 技术规格",
    "处理器：无",
    "内存：0 GB",
    "存储：0 GB",
    "显示屏：无",
    "电池：永不耗尽（从未开始）",
    "重量：0 g",
    "连接：不连接",
    "价格：你的时间",
    "",
    "点开每一行，还有更多无用的细节。",
  ].join("\n");

  function legacyCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    document.body.appendChild(textarea);
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    textarea.remove();
    return copied;
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to the old-fashioned way.
      }
    }
    return legacyCopy(text);
  }

  if (copySpecsButton) {
    let copyResetTimer = 0;

    copySpecsButton.addEventListener("click", async () => {
      const copied = await copyText(specsPlainText);

      copySpecsButton.classList.toggle("is-done", copied);
      if (copySpecsLabel) {
        copySpecsLabel.textContent = copied ? "已复制 · 依然无用" : "复制失败";
      }

      showToast(
        copied ? "规格已复制。但它们依然没有用。" : "复制失败。这也很符合本站的气质。"
      );

      window.clearTimeout(copyResetTimer);
      copyResetTimer = window.setTimeout(() => {
        copySpecsButton.classList.remove("is-done");
        if (copySpecsLabel) copySpecsLabel.textContent = "复制全部规格";
      }, 2200);
    });
  }

  /* ---------------------------------------------------------
     The useless button
     --------------------------------------------------------- */

  const uselessButton = $("[data-useless-button]");
  const clicksEl = $("[data-clicks]");
  const messageEl = $("#button-message");
  const buttonHint = $(".button-hint");
  const comboEl = $("[data-combo]");

  const clickMessages = [
    "什么也没有发生。",
    "还是什么也没有发生。",
    "你看，我们没骗你。",
    "恭喜。你已掌握本站的全部功能。",
    "也许，浪费时间本身就是意义。",
    "够了。真的够了。",
    "好吧，你很坚持。它依然没用。",
  ];

  let clickCount = 0;
  let comboCount = 0;
  let lastClickAt = 0;
  let comboTimer = 0;

  const buttonWrap = $(".button-wrap");

  if (uselessButton && buttonWrap && finePointer.matches && !prefersReducedMotion.matches) {
    const resetMagnet = () => {
      uselessButton.style.setProperty("--bx", "0px");
      uselessButton.style.setProperty("--by", "0px");
    };

    buttonWrap.addEventListener(
      "pointermove",
      (event) => {
        const wrapRect = buttonWrap.getBoundingClientRect();
        const centerX = wrapRect.left + wrapRect.width / 2;
        const centerY = wrapRect.top + uselessButton.offsetHeight / 2;
        const dx = event.clientX - centerX;
        const dy = event.clientY - centerY;
        const radius = uselessButton.offsetWidth * 0.78;

        if (Math.hypot(dx, dy) < radius) {
          const nx = clamp(dx / (uselessButton.offsetWidth * 0.5), -1, 1);
          const ny = clamp(dy / (uselessButton.offsetHeight * 0.5), -1, 1);
          uselessButton.style.setProperty("--bx", `${(nx * 7).toFixed(2)}px`);
          uselessButton.style.setProperty("--by", `${(ny * 6).toFixed(2)}px`);
        } else {
          resetMagnet();
        }
      },
      { passive: true }
    );

    buttonWrap.addEventListener("pointerleave", resetMagnet);
  }

  function bumpNumber(element) {
    if (!element) return;
    element.classList.remove("is-bumped");
    void element.offsetWidth;
    element.classList.add("is-bumped");
  }

  if (uselessButton) {
    uselessButton.addEventListener("click", (event) => {
      clickCount += 1;

      const now = performance.now();
      comboCount = clickCount > 1 && now - lastClickAt < 520 ? comboCount + 1 : 1;
      lastClickAt = now;

      if (comboEl && comboCount >= 2) {
        comboEl.textContent = `连击 ×${comboCount}`;
        comboEl.classList.toggle("is-hot", comboCount >= 5);
        comboEl.classList.add("is-visible");
        window.clearTimeout(comboTimer);
        comboTimer = window.setTimeout(() => {
          comboEl.classList.remove("is-visible", "is-hot");
        }, 1100);
      }

      if (clicksEl) {
        clicksEl.textContent = String(clickCount).padStart(2, "0");
        bumpNumber(clicksEl);
      }

      if (messageEl) {
        messageEl.textContent =
          clickMessages[Math.min(clickCount - 1, clickMessages.length - 1)];
        messageEl.classList.remove("is-changing");
        void messageEl.offsetWidth;
        messageEl.classList.add("is-changing");
      }

      if (buttonHint && clickCount === 3) {
        buttonHint.textContent = "真的，什么都不会发生";
      }
      if (buttonHint && clickCount === 10) {
        buttonHint.textContent = "你已获得 0 样东西";
      }
      if (buttonHint && clickCount === 25) {
        buttonHint.textContent = "你已经不需要这个按钮了";
      }

      if (clickCount === 10) {
        showToast("成就解锁 · 熟练的无用之人");
      }
      if (clickCount === 25) {
        showToast("成就解锁 · 无用大师");
      }

      const rect = uselessButton.getBoundingClientRect();
      const localX = event.detail === 0 ? rect.width / 2 : event.clientX - rect.left;
      const localY = event.detail === 0 ? rect.height / 2 : event.clientY - rect.top;

      // Liquid ripple at the point of contact.
      const ripple = document.createElement("span");
      ripple.className = "button-ripple";
      ripple.style.left = `${localX}px`;
      ripple.style.top = `${localY}px`;
      uselessButton.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 1100);

      // Confetti that celebrates absolutely nothing.
      const colors = ["#8be9fd", "#c4b5fd", "#ffd7a8", "#ffffff", "#f0abfc"];
      const count = 22 + Math.min(Math.max(comboCount - 1, 0), 4) * 4;
      for (let i = 0; i < count; i += 1) {
        const dot = document.createElement("i");
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.55;
        const distance = 72 + Math.random() * 150;
        dot.className = "burst-dot";
        dot.style.setProperty("--bx", `${Math.cos(angle) * distance}px`);
        dot.style.setProperty("--by", `${Math.sin(angle) * distance + 22}px`);
        dot.style.setProperty("--dot-color", colors[i % colors.length]);
        dot.style.animationDuration = `${0.65 + Math.random() * 0.45}s`;
        dot.style.width = dot.style.height = `${3 + Math.random() * 4}px`;
        uselessButton.appendChild(dot);
        window.setTimeout(() => dot.remove(), 1200);
      }
    });
  }

  /* ---------------------------------------------------------
     A small, useless easter egg
     --------------------------------------------------------- */

  const easterTriggers = $$("[data-easter]");
  const rainGlyphs = ["无", "无用", "0", "空", "没有"];
  let rainTimer = 0;
  let lastEasterAt = 0;
  let easterCount = 0;

  function triggerUselessRain() {
    const now = performance.now();
    if (now - lastEasterAt < 500) return;
    lastEasterAt = now;
    easterCount += 1;

    if (prefersReducedMotion.matches) {
      showToast("彩蛋拒绝运动。");
      return;
    }

    // The full-screen overlay does not get along with a focused, transformed
    // button in some Chromium builds. Let it go before the rain starts.
    if (document.activeElement === uselessButton) {
      uselessButton.blur();
    }

    $(".useless-rain")?.remove();
    // Put the celebration away before starting a bigger celebration.
    document.querySelectorAll(".burst-dot, .button-ripple").forEach((dot) => dot.remove());

    const rain = document.createElement("div");
    rain.className = "useless-rain";
    rain.setAttribute("aria-hidden", "true");

    const count = window.innerWidth < 640 ? 14 : 23;
    for (let i = 0; i < count; i += 1) {
      const glyph = document.createElement("span");
      glyph.className = "rain-glyph";
      glyph.textContent = rainGlyphs[Math.floor(Math.random() * rainGlyphs.length)];
      if (i % 4 === 0) glyph.classList.add("is-outline");
      if (i % 7 === 0) glyph.classList.add("is-dim");

      glyph.style.setProperty("--x", `${Math.random() * 100}%`);
      glyph.style.setProperty("--size", `${16 + Math.random() * 62}px`);
      glyph.style.setProperty("--dur", `${3.2 + Math.random() * 2.1}s`);
      glyph.style.setProperty("--delay", `${Math.random() * 0.35}s`);
      glyph.style.setProperty("--drift", `${-60 + Math.random() * 120}px`);
      glyph.style.setProperty("--rot", `${-30 + Math.random() * 60}deg`);
      rain.appendChild(glyph);
    }

    document.body.appendChild(rain);
    showToast(
      easterCount === 1 ? "你找到了一个没用的彩蛋。" : `又发现一个。这已经是第 ${easterCount} 次了。`
    );

    window.clearTimeout(rainTimer);
    rainTimer = window.setTimeout(() => rain.remove(), 7000);
  }

  easterTriggers.forEach((trigger) => {
    trigger.addEventListener("click", triggerUselessRain);
  });

  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
    ) {
      return;
    }
    if (event.key.toLowerCase() !== "u") return;
    triggerUselessRain();
  });

  /* ---------------------------------------------------------
     Time, wasted (live)
     --------------------------------------------------------- */

  const startedAt = performance.now();

  function updateWastedTime() {
    if (!wastedEl) return;
    const seconds = (performance.now() - startedAt) / 1000;
    wastedEl.textContent = seconds.toFixed(1);
  }

  updateWastedTime();
  window.setInterval(updateWastedTime, 100);

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */

  function boot() {
    measure();
    requestAnimationFrame(() => {
      updateScroll();
      // Re-measure after fonts and layout settle.
      window.setTimeout(measure, 400);
    });

    if (window.location.hash === "#nothing" && !prefersReducedMotion.matches) {
      window.setTimeout(goToPin, 120);
    }
  }

  if (document.readyState === "complete") {
    boot();
  } else {
    window.addEventListener("load", boot, { once: true });
  }

  // Expose nothing useful.
})();
