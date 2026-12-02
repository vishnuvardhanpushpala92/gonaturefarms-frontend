import React, { useEffect, useState } from 'react';
import api, { uploadApi } from '../../api/client';
import { useToast } from '../../context/ToastContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';

const EMPTY = { title: '', productId: '', posterUrl: '', enabled: true, sortOrder: '', orientation: 'landscape' };

export default function AdminVideosTab() {
  const showToast = useToast();
  const { invalidateCache } = useSite();
  const [videos, setVideos] = useState([]);
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const load = () => {
    console.log('=== ADMIN VIDEOS LOAD DEBUG ===');
    api.get('/videos/admin/all').then(({ data }) => {
      console.log('Videos API response:', data);
      console.log('Videos array:', data.videos);
      console.log('Number of videos:', data.videos ? data.videos.length : 0);
      if (data.videos && data.videos.length > 0) {
        console.log('First video:', data.videos[0]);
        console.log('First video keys:', Object.keys(data.videos[0]));
        console.log('First video product:', data.videos[0].product);
      }
      setVideos(data.videos || []);
    }).catch(error => {
      console.error('Error loading videos:', error);
      console.error('Error response:', error.response);
    });
    api.get('/products').then(({ data }) => {
      console.log('Products loaded:', data.products);
      setProducts(data.products || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const startEdit = (video) => {
    setEditing(video.id);
    const productId = video.productId || video.product_id || '';
    const product = products.find(p => p.id === productId);
    setForm({
      title: video.title || '',
      productId: productId,
      posterUrl: video.posterUrl || video.poster_url || '',
      enabled: video.enabled,
      sortOrder: video.sortOrder !== null && video.sortOrder !== undefined ? video.sortOrder : (video.sort_order !== null && video.sort_order !== undefined ? video.sort_order : ''),
      orientation: video.orientation
    });
    setProductSearch(product ? product.name : '');
    setFile(null);
  };

  const resetForm = () => {
    setEditing(null);
    setForm(EMPTY);
    setProductSearch('');
    setFile(null);
  };

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!file && !editing) {
      showToast('Video file is required');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      if (form.title) formData.append('title', form.title);
      if (file) formData.append('file', file);
      // Always send productId (even if empty) to allow removing product association
      formData.append('productId', form.productId || '');
      if (form.posterUrl) formData.append('posterUrl', form.posterUrl);
      formData.append('enabled', form.enabled);
      if (form.sortOrder !== '' && form.sortOrder !== null) formData.append('sortOrder', form.sortOrder);
      formData.append('orientation', form.orientation);

      const data = editing
        ? (await uploadApi.put(`/videos/admin/${editing}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            skipTransform: true
          })).data
        : (await uploadApi.post('/videos/admin', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            skipTransform: true
          })).data;

      showToast(data.message);
      if (data.success) {
        resetForm();
        load();
        invalidateCache();
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save video');
    } finally {
      setUploading(false);
    }
  };

  const toggleEnabled = async (id) => {
    try {
      const { data } = await api.put(`/videos/admin/${id}/toggle`);
      showToast(data.message);
      if (data.success) {
        load();
        invalidateCache();
      }
    } catch (err) {
      showToast('Failed to toggle video status');
    }
  };

  const approveVideo = async (id) => {
    try {
      const { data } = await api.put(`/videos/admin/${id}/approve`);
      showToast(data.message);
      if (data.success) {
        load();
        invalidateCache();
      }
    } catch (err) {
      showToast('Failed to approve video');
    }
  };

  const rejectVideo = async (id) => {
    if (!window.confirm('Are you sure you want to reject this video?')) return;
    try {
      const { data } = await api.put(`/videos/admin/${id}/reject`);
      showToast(data.message);
      if (data.success) {
        load();
        invalidateCache();
      }
    } catch (err) {
      showToast('Failed to reject video');
    }
  };

  const deleteVideo = async (id) => {
    if (!window.confirm('Are you sure you want to delete this video?')) return;
    try {
      const { data } = await api.delete(`/videos/admin/${id}`);
      showToast(data.message);
      if (data.success) {
        load();
        invalidateCache();
      }
    } catch (err) {
      showToast('Failed to delete video');
    }
  };

  return (
    <div className="admin-card">
      <h3>Videos Management</h3>
      
      <form onSubmit={save} className="admin-form">
        <div className="fg">
          <label>Video Title (Optional)</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>

        <div className="fg">
          <label>Video File {!editing && '*'}</label>
          <input
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            required={!editing}
          />
          {editing && !file && <small>Current video will be kept if no new file is selected</small>}
        </div>

        <div className="fg" style={{ position: 'relative' }}>
          <label>Link to Product (Optional)</label>
          <input
            type="text"
            value={productSearch}
            onChange={(e) => {
              setProductSearch(e.target.value);
              setShowProductDropdown(true);
            }}
            onFocus={() => setShowProductDropdown(true)}
            placeholder="Search products..."
            onBlur={() => setTimeout(() => setShowProductDropdown(false), 200)}
          />
          {showProductDropdown && (
            <div style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              maxHeight: '200px',
              overflowY: 'auto',
              backgroundColor: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              marginTop: '4px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              zIndex: 1000,
            }}>
              <div
                style={{
                  padding: '8px 12px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #f3f4f6',
                  backgroundColor: !form.productId ? '#f9fafb' : '#fff',
                }}
                onClick={() => {
                  setForm({ ...form, productId: '' });
                  setProductSearch('');
                  setShowProductDropdown(false);
                }}
              >
                No Product
              </div>
              {products
                .filter(p => 
                  p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
                  ((p.cat || p.category || '').toLowerCase().includes(productSearch.toLowerCase()))
                )
                .map(p => (
                  <div
                    key={p.id}
                    style={{
                      padding: '8px 12px',
                      cursor: 'pointer',
                      borderBottom: '1px solid #f3f4f6',
                      backgroundColor: form.productId === p.id ? '#f0fdf4' : '#fff',
                    }}
                    onClick={() => {
                      setForm({ ...form, productId: p.id });
                      setProductSearch(p.name);
                      setShowProductDropdown(false);
                    }}
                  >
                    <div style={{ fontWeight: '600', fontSize: '14px' }}>{p.name}</div>
                    <div style={{ fontSize: '12px', color: '#6b7280' }}>₹{p.price}</div>
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="fg">
          <label>Poster Image URL (Optional)</label>
          <input
            type="text"
            value={form.posterUrl}
            onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
            placeholder="https://example.com/poster.jpg"
          />
        </div>

        <div className="frow">
          <div className="fg">
            <label>Priority (Display Order)</label>
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: parseInt(e.target.value) })}
              placeholder="1 = first, 2 = second, etc."
            />
          </div>
          <div className="fg">
            <label>Orientation</label>
            <select
              value={form.orientation}
              onChange={(e) => setForm({ ...form, orientation: e.target.value })}
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
            </select>
          </div>
        </div>

        <div className="fg">
          <label>
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            />
            {' '}Enabled
          </label>
        </div>

        <div className="admin-ctrl">
          <button type="submit" className="btn-buy" disabled={uploading}>
            {uploading ? 'Saving...' : (editing ? 'Update' : 'Add Video')}
          </button>
          {editing && (
            <button type="button" className="btn-e" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="admin-list">
        <h4>Existing Videos ({videos.length})</h4>
        {videos.length === 0 ? (
          <div className="empty-grid">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <p>No videos added yet</p>
          </div>
        ) : (
          <div className="admin-list-items">
            {videos.map(video => (
              <div key={video.id} className="admin-list-item">
                <div className="admin-list-item-content">
                  <h5>{video.title}</h5>
                  {video.product && (
                    <p className="admin-list-item-sub">Product: {video.product.name} - ₹{video.product.price}</p>
                  )}
                  <p className="admin-list-item-sub">Priority: {video.sortOrder} | {video.orientation}</p>
                  <p className="admin-list-item-sub">Status: {video.enabled ? 'Enabled' : 'Disabled'}</p>
                  {video.pending && <span className="badge-pending">Pending Approval</span>}
                </div>
                <div className="admin-list-item-actions">
                  {video.pending && (
                    <>
                      <button className="btn-sm bsm-g" onClick={() => approveVideo(video.id)}>Approve</button>
                      <button className="btn-sm bsm-r" onClick={() => rejectVideo(video.id)}>Reject</button>
                    </>
                  )}
                  <button className="btn-e" onClick={() => startEdit(video)}>Edit</button>
                  <button className="btn-e" onClick={() => toggleEnabled(video.id)}>
                    {video.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button className="btn-d" onClick={() => deleteVideo(video.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}