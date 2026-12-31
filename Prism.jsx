import React from "react";
const asset = (name) => globalThis.window?.packed?.[name] || name;
export function Crystal({ index = 0 }) {
  return (
    <i
      aria-hidden="true"
      className="crystal"
      style={{
        backgroundImage: 'url("' + asset("/studies.webp") + '")',
        backgroundPosition:
          (index % 3) * 50 + "% " + (index >= 3 ? 100 : 0) + "%",
      }}
    />
  );
}
export function Sculpture({ complete, study }) {
  return (
    <div
      className="sculpture"
      aria-hidden="true"
      onPointerMove={(e) => {
        if (
          e.pointerType !== "mouse" ||
          e.currentTarget.closest("[data-motion=false]") ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const node = e.currentTarget,
          b = node.getBoundingClientRect();
        node.style.setProperty(
          "--beamX",
          (100 * (e.clientX - b.left)) / b.width + "%",
        );
        node.style.setProperty(
          "--beamY",
          (100 * (e.clientY - b.top)) / b.height + "%",
        );
      }}
    >
      {complete || study != null ? (
        <Crystal index={complete ? 1 : study} />
      ) : (
        <img src={asset("/prism.webp")} alt="" fetchPriority="high" />
      )}
      <div className="orbitCube">
        {Array.from({ length: 6 }, (_, i) => (
          <i
            key={i}
            style={{
              transform:
                (i < 4
                  ? "rotateY(" + i * 90
                  : "rotateX(" + (i === 4 ? 90 : -90)) +
                "deg) translateZ(var(--half))",
            }}
          />
        ))}
      </div>
    </div>
  );
}
