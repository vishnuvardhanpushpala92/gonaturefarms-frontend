import React from 'react';
import { useEffect, useState } from 'react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';

const EMPTY = { name: '', description: '', price: '', mrp: '', gst: '', hsn: '', cat: '', imgUrl: '', additionalImages: [], status: 'current', returnPolicy: 'RETURNABLE' };

export default function AdminProductsTab() {
  const showToast = useToast();
  const { invalidateCache } = useSite();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [newCat, setNewCat] = useState('');
  const [variants, setVariants] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [addingDemoVariants, setAddingDemoVariants] = useState(false);
  const [removingDemoVariants, setRemovingDemoVariants] = useState(false);

  const load = () => {
    console.log('=== ADMIN PRODUCT LOAD DEBUG ===');
    console.log('Starting product load...');
    
    // Load categories first
    api.get('/products/categories').then(({ data }) => {
      console.log('Categories loaded successfully:', data.categories);
      setCategories(data.categories || []);
    }).catch(error => {
      console.error('Error loading categories:', error);
    });
    
    // Load products
    console.log('Loading products from /products/admin-list');
    api.get('/products/admin-list').then(({ data }) => {
      console.log('=== API RESPONSE RECEIVED ===');
      console.log('Full response:', data);
      console.log('Response keys:', Object.keys(data));
      console.log('Response.success:', data.success);
      console.log('Response.products:', data.products);
      console.log('Number of products:', data.products ? data.products.length : 0);
      
      if (data.products && Array.isArray(data.products)) {
        console.log('Products array details:');
        data.products.forEach((p, i) => {
          console.log(`  Product ${i}: ID=${p.id}, Name=${p.name}, Category=${p.cat}`);
        });
      }
      
      setProducts(data.products || []);
      console.log('=== END API RESPONSE ===');
    }).catch(error => {
      console.error('=== ERROR LOADING PRODUCTS ===');
      console.error('Error:', error);
      console.error('Error message:', error.message);
      console.error('Error response:', error.response);
      console.error('Error status:', error.response?.status);
      console.error('Error data:', error.response?.data);
      console.error('=== END ERROR ===');
    });
  };

  useEffect(() => {
    load();
  }, []);

  const startEdit = (p) => {
    setEditing(p.id);
    setForm({
      name: p.name, description: p.description || '', price: p.price, mrp: p.mrp, gst: p.gst,
      hsn: p.hsn || '', cat: p.cat || '', imgUrl: p.imgUrl || p.img_url || '', status: p.status,
      returnPolicy: p.returnPolicy || p.return_policy
        || ((p.returnEligible ?? p.return_eligible) === false ? 'NON_RETURNABLE' : 'RETURNABLE'),
      additionalImages: (() => {
        const raw = p.additionalImages ?? p.additional_images;
        if (!raw) return [];
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
      })()
    });
    // Load variants for editing
    setVariants(p.variants || []);
  };

  const resetForm = () => { 
    setEditing(null); 
    setForm(EMPTY); 
    setVariants([]);
  };

  const addVariant = () => {
    setVariants([...variants, { variantName: '', price: '', mrp: '', stock: 100 }]);
  };

  const formatVariantDisplay = (variant) => {
    if (variant.variantName) {
      return `${variant.variantName} - ₹${variant.price}`;
    }
    return `Standard - ₹${variant.price}`;
  };

  const removeVariant = (index) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (index, field, value) => {
    const updated = [...variants];
    updated[index][field] = value;
    setVariants(updated);
    console.log('Updated variant at index', index, ':', field, '=', value);
    console.log('Updated variant object:', updated[index]);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const { data } = await api.post('/admin/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        skipTransform: true
      });

      if (data.success && data.url) {
        setForm({ ...form, imgUrl: data.url });
        showToast('Image uploaded successfully');
      } else {
        showToast(data.message || 'Failed to upload image');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const setAdditionalImageAt = (index, url) => {
    const list = [...form.additionalImages];
    list[index] = url;
    setForm({ ...form, additionalImages: list });
  };

  const handleAdditionalImageUpload = async (e, index) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const { data } = await api.post('/admin/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        skipTransform: true
      });

      if (data.success && data.url) {
        if (form.additionalImages.includes(data.url)) {
          showToast('This image is already added');
        } else {
          setAdditionalImageAt(index, data.url);
          showToast('Additional image uploaded successfully');
        }
      } else {
        showToast(data.message || 'Failed to upload image');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addAdditionalImageEntry = () => {
    if (form.additionalImages.length >= 15) {
      showToast('Maximum 15 additional images per product');
      return;
    }
    setForm({ ...form, additionalImages: [...form.additionalImages, ''] });
  };

  const applyAdditionalImageUrl = (index, rawUrl) => {
    const url = (rawUrl || '').trim();
    if (!/^https?:\/\//i.test(url)) {
      showToast('Enter a valid image URL (https://…)');
      return;
    }
    if (form.additionalImages.some((u, i) => i !== index && u === url)) {
      showToast('This image URL is already added');
      return;
    }
    setAdditionalImageAt(index, url);
    showToast('Image URL added');
  };

  const removeAdditionalImage = (index) => {
    setForm({ ...form, additionalImages: form.additionalImages.filter((_, i) => i !== index) });
  };

  const addDemoVariantsToAllProducts = async () => {
    if (!window.confirm('This will add demo variants (Small, Medium, Large) to all products that currently have no variants. Continue?')) {
      return;
    }
    
    setAddingDemoVariants(true);
    try {
      const { data } = await api.post('/products/add-demo-variants');
      showToast(data.message || 'Demo variants added successfully');
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.userMessage || err?.response?.data?.message || 'Failed to add demo variants');
    } finally {
      setAddingDemoVariants(false);
    }
  };

  const removeDemoVariantsFromAllProducts = async () => {
    if (!window.confirm('This will remove demo variants (Small, Medium, Large) from all products. Continue?')) {
      return;
    }
    
    setRemovingDemoVariants(true);
    try {
      const { data } = await api.post('/products/remove-demo-variants');
      showToast(data.message || 'Demo variants removed successfully');
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.userMessage || err?.response?.data?.message || 'Failed to remove demo variants');
    } finally {
      setRemovingDemoVariants(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      // Remove duplicate variant names before sending
      const seen = new Set();
      const filteredVariants = variants.filter(v => {
        if (!v.variantName) return false;
        if (seen.has(v.variantName)) return false;
        seen.add(v.variantName);
        return true;
      });

      // If no variants are added, create a default variant for all products
      let finalVariants = filteredVariants;
      if (finalVariants.length === 0) {
        finalVariants = [{
          variantName: '1 Piece',
          price: form.price ? parseFloat(form.price) : 0,
          mrp: form.mrp ? parseFloat(form.mrp) : (form.price ? parseFloat(form.price) : 0),
          stock: 100
        }];
      } else {
        // Use variants exactly as entered - do not override variantName
        finalVariants = finalVariants.map(v => ({
          variantName: v.variantName,
          price: v.price ? parseFloat(v.price) : (v.mrp ? parseFloat(v.mrp) : 0),
          mrp: v.mrp ? parseFloat(v.mrp) : (v.price ? parseFloat(v.price) : 0),
          stock: v.stock ? parseInt(v.stock) : 100
        }));
      }

      const payload = {
        ...form,
        additionalImages: JSON.stringify((form.additionalImages || []).filter(Boolean)),
        variants: finalVariants.map(v => ({
          variantName: v.variantName,
          price: v.price ? parseFloat(v.price) : (v.mrp ? parseFloat(v.mrp) : 0),
          mrp: v.mrp ? parseFloat(v.mrp) : (v.price ? parseFloat(v.price) : 0),
          stock: v.stock ? parseInt(v.stock) : 100
        }))
      };

      console.log('Product payload:', payload);
      console.log('Variants being sent:', payload.variants);

      const data = editing
        ? (await api.put(`/products/${editing}`, payload)).data
        : (await api.post('/products', payload)).data;
      showToast(data.message);
      if (data.success) { 
        resetForm(); 
        load(); 
        invalidateCache();
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Save failed');
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      const { data } = await api.delete(`/products/${p.id}`);
      showToast(data.message || 'Product deleted successfully');
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete product');
    }
  };

  const addCategory = async () => {
    if (!newCat.trim()) return;
    try {
      const { data } = await api.post('/admin/categories', { name: newCat.trim() });
      showToast(data.message || 'Category added successfully');
      setNewCat('');
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to add category');
    }
  };

  const renameCategory = async (oldName) => {
    const newName = window.prompt('Rename category:', oldName);
    if (!newName || !newName.trim() || newName.trim() === oldName) return;
    try {
      const { data } = await api.put(`/admin/categories/${encodeURIComponent(oldName)}`, { name: newName.trim() });
      showToast(data.message || 'Category renamed');
      load();
      invalidateCache();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to rename category');
    }
  };

  return (
    <div>
      {/* 1. Add / Edit Product Form */}
      <div className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{editing ? 'Edit Product' : 'Add Product'}</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button 
              className="btn btn-secondary" 
              onClick={addDemoVariantsToAllProducts}
              disabled={addingDemoVariants}
              style={{ fontSize: '.8rem', padding: '6px 12px' }}
            >
              {addingDemoVariants ? 'Adding...' : 'Add Demo Variants'}
            </button>
            <button 
              className="btn btn-danger" 
              onClick={removeDemoVariantsFromAllProducts}
              disabled={removingDemoVariants}
              style={{ fontSize: '.8rem', padding: '6px 12px' }}
            >
              {removingDemoVariants ? 'Removing...' : 'Remove Demo Variants'}
            </button>
          </div>
        </div>
        <form onSubmit={save}>
          <div className="frow">
            <div className="fg"><label htmlFor="product-name">Name</label><input id="product-name" name="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="fg"><label htmlFor="product-category">Category</label>
              <select id="product-category" name="cat" value={form.cat} onChange={(e) => setForm({ ...form, cat: e.target.value })}>
                <option value="">Select category</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="fg"><label htmlFor="product-description">Description</label><textarea id="product-description" name="description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="frow">
            <div className="fg"><label htmlFor="product-price">Price</label><input id="product-price" name="price" required type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
            <div className="fg"><label htmlFor="product-mrp">MRP</label><input id="product-mrp" name="mrp" type="number" step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} /></div>
          </div>
          <div className="frow">
            <div className="fg"><label htmlFor="product-gst">GST %</label><input id="product-gst" name="gst" type="number" step="0.01" value={form.gst} onChange={(e) => setForm({ ...form, gst: e.target.value })} /></div>
            <div className="fg"><label>HSN Code</label><input value={form.hsn} onChange={(e) => setForm({ ...form, hsn: e.target.value })} /></div>
          </div>
          <div className="fg">
            <label>Product Image</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={uploading}
                style={{ flex: 1 }}
              />
              <span style={{ fontSize: '.7rem', color: 'var(--muted)' }}>OR</span>
              <input
                placeholder="Image URL"
                value={form.imgUrl}
                onChange={(e) => setForm({ ...form, imgUrl: e.target.value })}
                style={{ flex: 1 }}
              />
            </div>
            {uploading && <span style={{ fontSize: '.7rem', color: 'var(--accent)' }}>Uploading...</span>}
            {form.imgUrl && (
              <div style={{ marginTop: 8 }}>
                <img
                  src={form.imgUrl}
                  alt="Product preview"
                  style={{ maxWidth: 100, maxHeight: 100, objectFit: 'contain', borderRadius: 8 }}
                />
              </div>
            )}
          </div>
          <div className="fg">
            <label>Additional Images (optional)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={addAdditionalImageEntry}>
                + Add Image
              </button>
              <span style={{ fontSize: '.78rem', color: 'var(--muted)' }}>Each entry accepts a file upload or an image URL.</span>
            </div>
            {form.additionalImages.map((imgUrl, index) => (
              <div key={index} style={{
                display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
                padding: '8px', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 8
              }}>
                {imgUrl ? (
                  <img src={imgUrl} alt={`Additional ${index + 1}`} style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6 }} />
                ) : (
                  <div style={{ width: 56, height: 56, borderRadius: 6, background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: '.7rem' }}>No img</div>
                )}
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAdditionalImageUpload(e, index)}
                      disabled={uploading}
                      style={{ fontSize: '.78rem', maxWidth: 200 }}
                    />
                    <span style={{ fontSize: '.75rem', color: 'var(--muted)' }}>OR</span>
                    <input
                      type="text"
                      placeholder="Paste image URL (https://…)"
                      defaultValue={imgUrl}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyAdditionalImageUrl(index, e.target.value); } }}
                      style={{ flex: 1, minWidth: 160, fontSize: '.82rem' }}
                    />
                    <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '.78rem' }}
                      onClick={(e) => applyAdditionalImageUrl(index, e.currentTarget.parentElement.querySelector('input[type="text"]').value)}>
                      Set URL
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeAdditionalImage(index)}
                  style={{
                    background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%',
                    width: 22, height: 22, cursor: 'pointer', fontSize: 13, flexShrink: 0
                  }}
                  title="Remove image"
                >
                  ×
                </button>
              </div>
            ))}
            {form.additionalImages.length === 0 && (
              <p style={{ fontSize: '.8rem', color: 'var(--muted)' }}>No additional images yet — click “+ Add Image”.</p>
            )}
          </div>
          <div className="fg"><label>Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="current">Current</option>
              <option value="future">Coming Soon</option>
            </select>
          </div>
          <div className="fg"><label>Return Policy *</label>
            <select value={form.returnPolicy} onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })} required>
              <option value="RETURNABLE">Returnable</option>
              <option value="NON_RETURNABLE">Non-Returnable</option>
            </select>
          </div>
          
          {/* Simple Variants Section */}
          <div style={{ marginTop: 16, padding: 16, background: '#f9fafb', borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h4 style={{ margin: 0 }}>Variants (Sizes/Quantities)</h4>
              <button type="button" className="btn btn-secondary" onClick={addVariant} style={{ fontSize: '.8rem', padding: '4px 8px' }}>
                + Add Variant
              </button>
            </div>
            
            {variants.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: '.8rem', margin: 0 }}>No variants added</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {variants.map((variant, index) => (
                  <div key={index} style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                    <div style={{ flex: 2 }}>
                      <label style={{ fontSize: '.7rem', color: 'var(--muted)' }}>Quantity + Unit (Required)</label>
                      <input
                        type="text"
                        placeholder="e.g., 500 g, 1 kg, 1 L, 2 Pieces"
                        value={variant.variantName}
                        onChange={(e) => updateVariant(index, 'variantName', e.target.value)}
                        required
                        style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 4 }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '.7rem', color: 'var(--muted)' }}>Price</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="₹"
                        value={variant.price}
                        onChange={(e) => updateVariant(index, 'price', e.target.value)}
                        style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 4 }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '.7rem', color: 'var(--muted)' }}>Stock</label>
                      <input
                        type="number"
                        placeholder="100"
                        value={variant.stock}
                        onChange={(e) => updateVariant(index, 'stock', e.target.value)}
                        style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 4 }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-d"
                      onClick={() => removeVariant(index)}
                      style={{ padding: '6px 12px', fontSize: '.8rem' }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="btn btn-primary">{editing ? 'Update' : 'Add'} Product</button>
            {editing && <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>}
          </div>
        </form>
      </div>

      {/* 2. Categories Section */}
      <div className="admin-card">
        <h3 style={{ marginBottom: 12 }}>Categories</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <input placeholder="New category name" value={newCat} onChange={(e) => setNewCat(e.target.value)} style={{ flex: 1, padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 6, background: '#fff' }} />
          <button className="btn btn-secondary" onClick={addCategory}>Add</button>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {categories.map((c) => (
            <span key={c} className="pcard-cat" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {c}
              <button
                onClick={() => renameCategory(c)}
                title="Rename category"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#2563eb', fontSize: '0.85rem' }}
              >✎</button>
              <button
                onClick={async () => { if (window.confirm(`Delete category "${c}"? Products in this category will become uncategorized.`)) { await api.delete(`/admin/categories/${encodeURIComponent(c)}`); load(); } }}
                title="Delete category"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626' }}
              >✕</button>
            </span>
          ))}
        </div>
      </div>

      {/* 3. All Products Table with Edit/Delete */}
      <table className="data-table">
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>
                {p.name}
                {p.pending && <span style={{ marginLeft: 8, padding: '2px 6px', backgroundColor: '#fef3c7', color: '#92400e', borderRadius: 4, fontSize: '0.7rem' }}>Pending</span>}
              </td>
              <td>{p.cat}</td><td>₹{p.price}</td><td>{p.status}</td>
              <td>
                <button className="btn-e" onClick={() => startEdit(p)}>Edit</button>{' '}
                <button className="btn-d" onClick={() => remove(p)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}