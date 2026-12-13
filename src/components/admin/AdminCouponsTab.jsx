import React from 'react';
import { useEffect, useState } from 'react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext.jsx';

const EMPTY = { code: '', discountType: 'flat', discountValue: '', minOrder: '', maxUses: '', expiresAt: '' };

export default function AdminCouponsTab() {
  const showToast = useToast();
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);

  const load = () => api.get('/coupons').then(({ data }) => setCoupons(data.coupons || []));
  useEffect(() => {
    load();
  }, []);

  const startEdit = (c) => {
    setEditing(c.id);
    setForm({
      code: c.code || '',
      discountType: c.discountType || 'flat',
      discountValue: c.discountValue ?? '',
      minOrder: c.minOrder ?? '',
      maxUses: c.maxUses ?? '',
      expiresAt: c.expiresAt ? String(c.expiresAt).slice(0, 10) : ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => { setEditing(null); setForm(EMPTY); };

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, expiresAt: form.expiresAt || undefined };
      const { data } = editing
        ? await api.put(`/coupons/${editing}`, payload)
        : await api.post('/coupons', payload);
      showToast(data.message || (editing ? 'Coupon updated' : 'Coupon created successfully'));
      if (data.success !== false) { setEditing(null); setForm(EMPTY); load(); }
    } catch (err) {
      showToast(err?.response?.data?.message || (editing ? 'Could not update coupon' : 'Could not create coupon'));
    }
  };

  const toggle = async (id) => {
    try {
      const { data } = await api.put(`/coupons/${id}/toggle`);
      showToast(data.message || 'Coupon status updated');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to toggle coupon');
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      const { data } = await api.delete(`/coupons/${id}`);
      showToast(data.message || 'Coupon deleted successfully');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete coupon');
    }
  };

  return (
    <div>
      <div className="admin-card">
        <h3 style={{ marginBottom: 12 }}>{editing ? 'Edit Coupon' : 'New Coupon'}</h3>
        <form onSubmit={save}>
          <div className="frow">
            <div className="fg"><label>Code</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
            <div className="fg"><label>Type</label>
              <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
                <option value="flat">Flat ₹</option>
                <option value="percent">Percent %</option>
              </select>
            </div>
          </div>
          <div className="frow">
            <div className="fg"><label htmlFor="coupon-discount">Discount Value</label><input id="coupon-discount" name="discountValue" required type="number" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} /></div>
            <div className="fg"><label htmlFor="coupon-minorder">Min Order</label><input id="coupon-minorder" name="minOrder" type="number" value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} /></div>
          </div>
          <div className="frow">
            <div className="fg"><label htmlFor="coupon-maxuses">Max Uses</label><input id="coupon-maxuses" name="maxUses" type="number" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} /></div>
            <div className="fg"><label htmlFor="coupon-expires">Expires At</label><input id="coupon-expires" name="expiresAt" type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary">{editing ? 'Update Coupon' : 'Create Coupon'}</button>
          {editing && <button type="button" className="btn btn-secondary" style={{ marginLeft: 8 }} onClick={cancelEdit}>Cancel</button>}
        </form>
      </div>

      <table className="data-table">
        <thead><tr><th>Code</th><th>Discount</th><th>Min Order</th><th>Used/Max</th><th>Active</th><th></th></tr></thead>
        <tbody>
          {coupons.map((c) => (
            <tr key={c.id}>
              <td>{c.code}</td>
              <td>{c.discountType === 'percent' ? `${c.discountValue}%` : `₹${c.discountValue}`}</td>
              <td>₹{c.minOrder}</td>
              <td>{c.usedCount}/{c.maxUses}</td>
              <td>{c.isActive ? 'Yes' : 'No'}</td>
              <td>
                <button className="btn-e" onClick={() => toggle(c.id)}>{c.isActive ? 'Disable' : 'Enable'}</button>{' '}
                <button className="btn-e" onClick={() => startEdit(c)}>Edit</button>{' '}
                <button className="btn-d" onClick={() => remove(c.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
