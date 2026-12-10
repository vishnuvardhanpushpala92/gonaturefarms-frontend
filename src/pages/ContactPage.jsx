import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SupportModal from '../components/SupportModal.jsx';

/** Dedicated /contact-us page — opens the existing support modal over the layout. */
export default function ContactPage() {
  const [open, setOpen] = useState(true);
  const navigate = useNavigate();

  return (
    <SupportModal
      open={open}
      onClose={() => navigate('/', { replace: true })}
    />
  );
}
