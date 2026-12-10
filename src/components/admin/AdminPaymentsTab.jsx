import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useSite } from '../../context/SiteContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import UpiQrManager from './UpiQrManager.jsx';

/** Dedicated Payment Settings tab: UPI config, instructions, status, QR. */
export default function AdminPaymentsTab() {
  const { settings, reload } = useSite();
  const showToast = useToast();
  const [form, setForm] = useState({});
  const [status, setStatus] = useState(null); // live config from /payments/config
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        upi_enabled: settings.upi_enabled ?? 'true',
        upi_id: settings.upi_id || '',
        upi_payee_name: settings.upi_payee_name || '',
        payment_instructions: settings.payment_instructions || ''
      });
    }
  }, [settings]);

  const loadStatus = async () => {
    try {
      const { data } = await api.get('/payments/config', { silent: true });
      if (data.success) setStatus(data);
    } catch { /* non-fatal */ }
  };

  useEffect(() => { loadStatus(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/admin/settings', form, { skipTransform: true });
      showToast(data.message || 'Payment settings saved');
      reload();
      loadStatus();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save payment settings');
    } finally {
      setSaving(false);
    }
  };

  const upiOn = !(form.upi_enabled === 'false' || form.upi_enabled === '0' || form.upi_enabled === 'no');
  const configured = status?.configured;

  return (
    <div>
      {/* ── A. UPI Payment Settings ─────────────────────────── */}
      <div className="admin-card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 4 }}>UPI Payment Settings</h3>
        <p style={{ fontSize: '.82rem', color: 'var(--muted)', marginBottom: 12 }}>
          Customers pay directly to your UPI ID — no payment gateway involved.
        </p>
        <form onSubmit={save}>
          <div className="fg">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
              <input
                type="checkbox"
                checked={upiOn}
                onChange={(e) => setForm({ ...form, upi_enabled: e.target.checked ? 'true' : 'false' })}
              />
              Enable UPI payments at checkout
            </label>
          </div>
          <div className="fg">
            <label>UPI ID</label>
            <input
              type="text"
              value={form.upi_id || ''}
              onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              placeholder="yourname@okaxis"
            />
          </div>
          <div className="fg">
            <label>Merchant UPI Display Name</label>
            <input
              type="text"
              value={form.upi_payee_name || ''}
              onChange={(e) => setForm({ ...form, upi_payee_name: e.target.value })}
              placeholder="Shown to customers as the payee name"
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* ── QR code manager (reused existing component) ────── */}
      <UpiQrManager />

      {/* ── B. Payment Instructions ─────────────────────────── */}
      <div className="admin-card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Payment Instructions</h3>
        <form onSubmit={save}>
          <div className="fg">
            <label>Instructions shown to customers on the payment screen</label>
            <textarea
              rows={5}
              value={form.payment_instructions || ''}
              onChange={(e) => setForm({ ...form, payment_instructions: e.target.value })}
              placeholder="e.g. Pay the exact order amount to the UPI ID shown, then click 'I HAVE COMPLETED PAYMENT' and share the UTR number."
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Instructions'}
          </button>
        </form>
      </div>

      {/* ── C. Payment Status ───────────────────────────────── */}
      <div className="admin-card">
        <h3 style={{ marginBottom: 12 }}>Payment Status</h3>
        {status ? (
          <div style={{ fontSize: '.88rem', lineHeight: 1.9 }}>
            <div>
              UPI payments:{' '}
              <strong style={{ color: status.upi_enabled ? '#166534' : '#b91c1c' }}>
                {status.upi_enabled ? 'Enabled' : 'Disabled'}
              </strong>
            </div>
            <div>UPI ID: <code>{status.upi_id || '— not set —'}</code></div>
            <div>Payee name: {status.payee_name || '—'}</div>
            <div>
              QR code:{' '}
              {status.qr_image_url
                ? <span style={{ color: '#166534' }}>Custom QR active</span>
                : <span style={{ color: '#92400e' }}>Auto-generated QR (no custom upload)</span>}
            </div>
            <div>
              Checkout readiness:{' '}
              <strong style={{ color: configured ? '#166534' : '#b91c1c' }}>
                {configured ? 'Ready — customers can pay' : (status.config_error || 'Not configured')}
              </strong>
            </div>
          </div>
        ) : (
          <p style={{ color: 'var(--muted)', fontSize: '.85rem' }}>Loading payment status…</p>
        )}
      </div>
    </div>
  );
}
