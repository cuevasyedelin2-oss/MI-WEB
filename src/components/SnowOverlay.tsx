import React from 'react';

interface SnowflakeConfig {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  drift: string;
  topOffset: string;
}

const FLAKES: SnowflakeConfig[] = Array.from({ length: 42 }, (_, i) => {
  const seed = (i * 37 + 13) % 100;
  return {
    id: i,
    left: `${(i * 2.4 + (seed % 7)) % 98}%`,
    size: i % 6 === 0 ? 6 : i % 3 === 0 ? 4 : 3,
    duration: `${9 + (seed % 10)}s`,
    delay: `-${(i * 1.1) % 13}s`,
    opacity: 0.35 + ((seed % 48) / 100),
    drift: `${(i % 2 === 0 ? 1 : -1) * (14 + (seed % 22))}px`,
    topOffset: `${(seed % 20) - 10}px`,
  };
});

export const SnowOverlay: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="snow-overlay pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className="snowflake absolute rounded-full bg-sky-50"
          style={
            {
              top: flake.topOffset,
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              '--snow-drift': flake.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
