import React from 'react';
import FaqSection from '../components/FaqSection.jsx';

/** Dedicated /faq page — renders the same admin-managed FAQ list used on the homepage. */
export default function FaqPage() {
  return (
    <div className="section" style={{ paddingTop: 40 }}>
      <FaqSection />
    </div>
  );
}
