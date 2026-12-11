import React from 'react';
import Modal from './Modal.jsx';
import SupportContent from './SupportContent.jsx';

export default function SupportModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Contact Support" subtitle="We'll get back to you soon">
      <SupportContent />
    </Modal>
  );
}
