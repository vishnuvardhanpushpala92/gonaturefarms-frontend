import React from 'react';
import SupportContent from '../components/SupportContent.jsx';

/** Dedicated /contact-us page — same support content as the modal, as a real page. */
export default function ContactPage() {
  return (
    <div className="section" style={{ paddingTop: 40, maxWidth: 720, margin: '0 auto' }}>
      <div className="admin-card" style={{ padding: 24 }}>
        <h2 style={{ marginBottom: 4 }}>Contact Support</h2>
        <p style={{ color: 'var(--muted)', fontSize: '.85rem', marginBottom: 16 }}>
          We'll get back to you soon
        </p>
        <SupportContent />
      </div>
    </div>
  );
}
