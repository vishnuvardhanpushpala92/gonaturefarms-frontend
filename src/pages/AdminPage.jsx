import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import AdminAnalyticsTab from '../components/admin/AdminAnalyticsTab.jsx';
import AdminProductsTab from '../components/admin/AdminProductsTab.jsx';
import AdminOrdersTab from '../components/admin/AdminOrdersTab.jsx';
import AdminPaymentsTab from '../components/admin/AdminPaymentsTab.jsx';
import AdminCouponsTab from '../components/admin/AdminCouponsTab.jsx';
import AdminReviewsTab from '../components/admin/AdminReviewsTab.jsx';
import AdminSupportTab from '../components/admin/AdminSupportTab.jsx';
import AdminUsersTab from '../components/admin/AdminUsersTab.jsx';
import AdminContentTab from '../components/admin/AdminContentTab.jsx';
import AdminSettingsTab from '../components/admin/AdminSettingsTab.jsx';
import AdminFooterTab from '../components/admin/AdminFooterTab.jsx';
import AdminPagesTab from '../components/admin/AdminPagesTab.jsx';
import AdminVideosTab from '../components/admin/AdminVideosTab.jsx';
import AdminTestimonialsTab from '../components/admin/AdminTestimonialsTab.jsx';
import AdminWhatsAppTab from '../components/admin/AdminWhatsAppTab.jsx';
import AdminDataDeletionTab from '../components/admin/AdminDataDeletionTab.jsx';
import AdminComplaintsInbox from '../components/admin/AdminComplaintsInbox.jsx';
import AdminReturnsTab from '../components/admin/AdminReturnsTab.jsx';
import AdminHomepageEditorTab from '../components/admin/AdminHomepageEditorTab.jsx';
import AdminSessionTimer from '../components/admin/AdminSessionTimer.jsx';
import AdminNotificationsTab from '../components/admin/AdminNotificationsTab.jsx';
import AdminNotificationBell from '../components/AdminNotificationBell.jsx';
import FloatingCart from '../components/FloatingCart.jsx';
import CartDrawer from '../components/CartDrawer.jsx';
import CheckoutModal from '../components/CheckoutModalNew.jsx';

const TABS = [
  { key: 'analytics', label: 'Dashboard' },
  { key: 'orders', label: 'Orders' },
  { key: 'payments', label: 'Payment Settings', icon: '💳' },
  { key: 'coupons', label: 'Coupons' },
  { key: 'support', label: 'Support' },
  { key: 'complaints', label: 'Customer Complaints' },
  { key: 'content', label: 'Content' },
  { key: 'testimonials', label: 'Testimonials' },
  { key: 'footer', label: 'Footer' },
  { key: 'pages', label: 'Pages' },
  { key: 'data-deletion', label: 'Data Deletion' },
  { key: 'homepage-editor', label: 'Homepage Editor' },
  { key: 'products', label: 'Products' },
  { key: 'returns', label: 'Returns' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'users', label: 'Customers' },
  { key: 'videos', label: 'Videos' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'settings', label: 'Settings' },
  { key: 'notifications', label: 'Notifications' }
];

export default function AdminPage() {
  const { user, isAdmin, adminLogin, logout, isTimerActive, isSessionExpired, isLocked, hasTimerStarted, startAdminTimer } = useAuth();
  const showToast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('analytics');
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [previewTimestamp, setPreviewTimestamp] = useState(Date.now());

  // ✅ FIX: Force re-render when admin logs out
  useEffect(() => {
    if (!isAdmin) {
      setTab('analytics');
    }
  }, [isAdmin]);

  if (!isAdmin) {
    const handleLogin = async (e) => {
      e.preventDefault();
      setBusy(true);
      try {
        const result = await adminLogin(form.username, form.password);
        if (result.success) {
          showToast('Login successful! Redirecting to dashboard...');
        } else {
          const errorMessage = result.message || 'Login failed. Please try again.';
          
          // Provide specific error messages
          if (errorMessage.includes('Admin account not found')) {
            showToast('Admin account not found. Please check your username.');
          } else if (errorMessage.includes('Incorrect admin password')) {
            showToast('Incorrect admin password. Please try again.');
          } else {
            showToast(errorMessage);
          }
        }
      } catch (err) {
        console.error('Admin login error:', err);
        const errorMsg = err?.response?.data?.message || err?.message || 'Login failed. Please try again.';
        
        // Provide specific error messages
        if (errorMsg.includes('Admin account not found')) {
          showToast('Admin account not found. Please check your username.');
        } else if (errorMsg.includes('Incorrect admin password')) {
          showToast('Incorrect admin password. Please try again.');
        } else {
          showToast(errorMsg);
        }
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="admin-login-shell">
        <div className="admin-card">
          <h2 style={{ marginBottom: 4 }}>Admin Login</h2>
          <p style={{ color: 'var(--muted)', fontSize: '.8rem', marginBottom: 16 }}>Go Nature Farms Admin Panel</p>
          {/* Show session expiry message if user was logged in but session expired */}
          {(isSessionExpired || isLocked) && (
            <div style={{
              backgroundColor: '#fff3cd',
              color: '#856404',
              padding: '10px',
              borderRadius: '4px',
              marginBottom: '16px',
              fontSize: '0.85rem',
              border: '1px solid #ffeeba'
            }}>
              ⚠️ Your admin session has expired. Please log in again to continue.
            </div>
          )}
          <form onSubmit={handleLogin}>
            <div className="fg">
              <label htmlFor="admin-username">Username</label>
              <input id="admin-username" name="username" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="Enter username" />
            </div>
            <div className="fg">
              <label htmlFor="admin-password">Password</label>
              <input id="admin-password" name="password" required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Enter password" />
            </div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Please wait...' : 'Login'}</button>
          </form>
          <button className="btn btn-secondary btn-block" style={{ marginTop: 10 }} onClick={() => navigate('/')}>
            Back to Store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <h2>Admin Dashboard</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ alignSelf: 'center', fontSize: '.82rem', color: 'var(--muted)' }}>Hi, {user?.name}</span>
          {!hasTimerStarted && (
            <button
              className="btn btn-primary"
              onClick={() => {
                startAdminTimer(30);
                showToast('Timer started for 30 minutes');
              }}
              style={{ fontSize: '.85rem', padding: '6px 12px' }}
            >
              Start Timer
            </button>
          )}
          <AdminNotificationBell onOpenOrder={() => setTab('orders')} />
          <button className="btn btn-secondary" onClick={() => navigate('/')}>View Store</button>
          <button className="btn btn-danger" onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="admin-tabs">
        {TABS.map((t) => (
          <button key={t.key} className={`fbtn${tab === t.key ? ' active' : ''}`} onClick={() => setTab(t.key)}>
            {t.icon && <span style={{ marginRight: 6 }}>{t.icon}</span>}{t.label}
          </button>
        ))}
      </div>

      <AdminSessionTimer />

      {tab === 'analytics' && <AdminAnalyticsTab />}
      {tab === 'products' && <AdminProductsTab />}
      {tab === 'orders' && <AdminOrdersTab />}
      {tab === 'payments' && <AdminPaymentsTab />}
      {tab === 'returns' && <AdminReturnsTab />}
      {tab === 'coupons' && <AdminCouponsTab />}
      {tab === 'reviews' && <AdminReviewsTab />}
      {tab === 'support' && <AdminSupportTab />}
      {tab === 'users' && <AdminUsersTab />}
      {tab === 'content' && <AdminContentTab />}
      {tab === 'videos' && <AdminVideosTab />}
      {tab === 'testimonials' && <AdminTestimonialsTab />}
      {tab === 'whatsapp' && <AdminWhatsAppTab />}
      {tab === 'footer' && <AdminFooterTab />}
      {tab === 'pages' && <AdminPagesTab />}
      {tab === 'homepage-editor' && <AdminHomepageEditorTab />}
      {tab === 'settings' && <AdminSettingsTab />}
      {tab === 'data-deletion' && <AdminDataDeletionTab />}
      {tab === 'complaints' && <AdminComplaintsInbox />}
      {tab === 'notifications' && <AdminNotificationsTab onOpenOrder={() => setTab('orders')} />}

      <FloatingCart onClick={() => setCartOpen(true)} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} />
      <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
}