import React from 'react';

/**
 * Reusable circular buffering spinner — organic green, CSS-animated.
 * Drop-in replacement for text "Loading..." indicators.
 */
export default function CircularSpinner({ size = 44, label = 'Loading' }) {
  return (
    <div
      className="gnf-spinner-wrap"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div
        className="gnf-spinner"
        aria-hidden="true"
        style={{
          width: size,
          height: size,
          borderWidth: Math.max(3, Math.round(size * 0.09))
        }}
      />
    </div>
  );
}
