import React, { useEffect, useState } from 'react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';

const EMPTY = {
  slug: '', title: '', description: '', image_url: '',
  person_name: '', person_role: '', person_image_url: '',
  optional_link: ''
};

/**
 * Website Pages admin — manages site_content rows rendered publicly at
 * /page/:slug. New/edited pages start as drafts (pending) and go live via
 * Publish (or the Dashboard "Commit pending changes" action). The
 * optional_link field doubles as the certificate/document link.
 */
export default function AdminPagesTab() {
  const showToast = useToast();
  const { invalidateCache } = useSite();
  const [pages, setPages] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = () => {
    api.get('/site-content/admin-list')
      .then(({ data }) => setPages(data.content || []))
      .catch(() => setPages([]));
  };

  useEffect(() => { load(); }, []);

  const startEdit = (p) => {
    setEditing(p.id);
    setForm({
      slug: p.slug || '',
      title: p.title || '',
      description: p.description || '',
      image_url: p.imageUrl || p.image_url || '',
      person_name: p.personName || p.person_name || '',
      person_role: p.personRole || p.person_role || '',
      person_image_url: p.personImageUrl || p.person_image_url || '',
      optional_link: p.optionalLink || p.optional_link || ''
    });
  };

  const resetForm = () => { setEditing(null); setForm(EMPTY); };

  const save = async (e) => {
    e.preventDefault();
    if (!form.slug?.trim()) return showToast('Slug is required');
    if (!form.title?.trim()) return showToast('Title is required');
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/site-content/${editing}`, form);
      } else {
        await api.post('/site-content', form);
      }
      showToast(editing ? 'Page saved as draft' : 'Draft page created');
      resetForm();
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save page');
    } finally {
      setSaving(false);
    }
  };

  const setPublished = async (p, publish) => {
    try {
      await api.put(`/site-content/${p.id}`, {
        slug: p.slug, title: p.title, description: p.description || '',
        image_url: p.imageUrl || p.image_url || '',
        person_name: p.personName || p.person_name || '',
        person_role: p.personRole || p.person_role || '',
        person_image_url: p.personImageUrl || p.person_image_url || '',
        optional_link: p.optionalLink || p.optional_link || '',
        pending: !publish
      });
      showToast(publish ? 'Page published' : 'Page unpublished (back to draft)');
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update page');
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete page "${p.title}" (${p.slug})? This cannot be undone.`)) return;
    try {
      await api.delete(`/site-content/${p.id}`);
      showToast('Page deleted');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete page');
    }
  };

  return (
    <div className="admin-card">
      <h3>{editing ? 'Edit Page' : 'Create Page / Document'}</h3>
      <p style={{ fontSize: '.82rem', color: 'var(--muted)', marginBottom: 12 }}>
        Pages are public at <code>/page/your-slug</code>. New and edited pages start as
        drafts — click <strong>Publish</strong> to make them visible. Use the link field
        for certificates or external documents.
      </p>
      <form onSubmit={save} className="admin-form">
        <div className="fg"><label>Slug (URL)</label>
          <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="e.g. privacy-policy" /></div>
        <div className="fg"><label>Title</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Privacy Policy" /></div>
        <div className="fg"><label>Description / Content</label>
          <textarea rows={6} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Page content…" /></div>
        <div className="fg"><label>Image URL (optional)</label>
          <input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })}
            placeholder="https://… or /uploads/…" /></div>
        <div className="fg"><label>Person Name (optional)</label>
          <input value={form.person_name} onChange={(e) => setForm({ ...form, person_name: e.target.value })} /></div>
        <div className="fg"><label>Person Role (optional)</label>
          <input value={form.person_role} onChange={(e) => setForm({ ...form, person_role: e.target.value })} /></div>
        <div className="fg"><label>Person Image URL (optional)</label>
          <input value={form.person_image_url} onChange={(e) => setForm({ ...form, person_image_url: e.target.value })} /></div>
        <div className="fg"><label>Link / Certificate Document URL (optional)</label>
          <input value={form.optional_link} onChange={(e) => setForm({ ...form, optional_link: e.target.value })}
            placeholder="https://… or /uploads/certificate.pdf" /></div>
        <div className="admin-ctrl">
          <button type="submit" className="btn-buy" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save as Draft' : 'Create Draft'}
          </button>
          {editing && <button type="button" className="btn-e" onClick={resetForm}>Cancel</button>}
        </div>
      </form>

      <h3 style={{ marginTop: 28 }}>All Pages ({pages.length})</h3>
      <div className="admin-list">
        {pages.length === 0 ? (
          <div className="empty-grid"><p>No pages yet. Create one above or add a footer link to /page/slug.</p></div>
        ) : (
          <div className="admin-list-items">
            {pages.map((p) => {
              const isDraft = p.pending === true || p.pending === null;
              return (
                <div key={p.id} className="admin-list-item">
                  <div className="admin-list-item-content">
                    <strong>{p.title || '(untitled)'}</strong>
                    <p className="admin-list-item-sub">/page/{p.slug}</p>
                    <p className="admin-list-item-sub">
                      Status: {isDraft ? 'Draft (hidden)' : 'Published'}
                      {p.optionalLink || p.optional_link ? ' · has document link' : ''}
                    </p>
                  </div>
                  <div className="admin-list-item-actions">
                    <a className="btn-e" href={`/page/${p.slug}`} target="_blank" rel="noreferrer"
                      style={{ textDecoration: 'none', display: 'inline-block', padding: '6px 12px' }}>
                      View
                    </a>
                    <button className="btn-e" onClick={() => startEdit(p)}>Edit</button>
                    {isDraft ? (
                      <button className="btn-buy" style={{ padding: '6px 12px' }} onClick={() => setPublished(p, true)}>Publish</button>
                    ) : (
                      <button className="btn-e" onClick={() => setPublished(p, false)}>Unpublish</button>
                    )}
                    <button className="btn-danger" style={{ padding: '6px 12px' }} onClick={() => remove(p)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
