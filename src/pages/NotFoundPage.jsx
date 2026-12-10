import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="section" style={{ padding: '80px 16px', textAlign: 'center' }}>
      <h1 style={{ fontSize: '3rem', marginBottom: 8 }}>404</h1>
      <h2 style={{ marginBottom: 12 }}>Page not found</h2>
      <p style={{ color: 'var(--muted)', marginBottom: 24 }}>
        The page you're looking for doesn't exist or may have been moved.
      </p>
      <Link to="/" className="btn">Back to Home</Link>
    </div>
  );
}
