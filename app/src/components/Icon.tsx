import React from "react";

export function Icon({
  name,
  className = "",
  size,
}: {
  name: string;
  className?: string;
  size?: number;
}) {
  return (
    <svg
      className={`icon${className ? " " + className : ""}`}
      aria-hidden="true"
      style={size ? { width: size, height: size } : undefined}
    >
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
}
