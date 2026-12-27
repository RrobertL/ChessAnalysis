// Short, softly damped taps. Create audio only in response to interaction.
let context,
  lastTap = -Infinity;
export function cue(kind) {
  try {
    const audio = (context ??= new AudioContext());
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const now = audio.currentTime;
    if (kind !== "reward" && now - lastTap < 0.1) return;
    lastTap = now;
    const reward = kind === "reward";
    const duration = reward ? 0.32 : 0.085;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const pitch = reward ? 720 : kind === "move" ? 320 : 480;
    tone.frequency.setValueAtTime(pitch, now);
    tone.frequency.exponentialRampToValueAtTime(
      reward ? 750 : pitch * 0.53,
      now + duration * 0.6,
    );
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(reward ? 0.045 : 0.032, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(now);
    tone.stop(now + duration);
  } catch {
    // Audio can be unavailable or blocked on embedded browsers.
  }
}

export function celebrate(anchor, opt) {
  if (opt.sound) cue("reward");
  if (
    !anchor ||
    !opt.animate ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !anchor.animate
  )
    return;
  const box = anchor.getBoundingClientRect();
  for (let i = -3; i <= 3; i++) {
    const star = document.createElement("span");
    star.setAttribute("aria-hidden", "true");
    star.textContent = i % 2 ? "✦" : "◆";
    Object.assign(star.style, {
      position: "fixed",
      pointerEvents: "none",
      zIndex: 999,
      left: box.left + box.width / 2 + "px",
      top: box.top + 10 + "px",
      color: i % 2 ? "#ffc339" : "#42cfad",
      fontSize: i % 2 ? "18px" : "9px",
    });
    document.body.append(star);
    const flight = star.animate(
      [
        { transform: "scale(0.3)", opacity: 0 },
        { opacity: 1, offset: 0.2 },
        {
          transform: `translate(${i * 29}px, ${-92 + i * i * 6}px) rotate(${i * 28}deg)`,
          opacity: 0,
        },
      ],
      { duration: 680, easing: "ease-out" },
    );
    flight.onfinish = flight.oncancel = () => star.remove();
  }
}
