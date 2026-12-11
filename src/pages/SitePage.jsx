import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import CircularSpinner from '../components/CircularSpinner.jsx';

/**
 * Public renderer for dynamic site pages.
 * Resolution order for /page/:slug:
 *   1. site_content row (title/description/image/optional link) — published only
 *   2. policies row matched by policyType (privacy, terms, refund, ...)
 * Draft/pending content is never returned by the public endpoints.
 */
export default function SitePage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null); // { type:'content'|'policy', data }
  const [state, setState] = useState('loading'); // loading | ready | notfound

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setPage(null);

    // Friendly slug → policy-type aliases so footer links like
    // /privacy-policy or /terms-and-conditions resolve correctly.
    const POLICY_ALIASES = {
      privacy: 'PRIVACY_POLICY', 'privacy-policy': 'PRIVACY_POLICY',
      terms: 'TERMS_CONDITIONS', 'terms-policy': 'TERMS_CONDITIONS',
      'terms-conditions': 'TERMS_CONDITIONS', 'terms-and-conditions': 'TERMS_CONDITIONS',
      refund: 'REFUND_POLICY', 'refund-policy': 'REFUND_POLICY',
      shipping: 'SHIPPING_POLICY', 'shipping-policy': 'SHIPPING_POLICY',
      cancellation: 'CANCELLATION_POLICY', 'cancellation-policy': 'CANCELLATION_POLICY',
      'return-policy': 'RETURN_POLICY', returns: 'RETURN_POLICY'
    };

    const tryPolicies = async () => {
      // Try the slug as-is, common casings, and known policy aliases
      const alias = POLICY_ALIASES[slug.toLowerCase()];
      const candidates = [slug, slug.toUpperCase(), slug.toLowerCase().replace(/-/g, '_').toUpperCase()];
      if (alias) candidates.push(alias);
      for (const type of [...new Set(candidates)]) {
        try {
          const { data } = await api.get(`/policies/${encodeURIComponent(type)}`);
          const policy = data?.policy;
          if (policy && policy.title) {
            if (!cancelled) { setPage({ type: 'policy', data: policy }); setState('ready'); }
            return true;
          }
        } catch { /* try next candidate */ }
      }
      return false;
    };

    (async () => {
      try {
        const { data } = await api.get(`/site-content?slug=${encodeURIComponent(slug)}`);
        const content = data?.content;
        if (content && content.title) {
          if (!cancelled) { setPage({ type: 'content', data: content }); setState('ready'); }
          return;
        }
      } catch { /* fall through to policies */ }

      const found = await tryPolicies();
      if (!cancelled) setState(found ? 'ready' : 'notfound');
    })();

    return () => { cancelled = true; };
  }, [slug]);

  if (state === 'loading') {
    return (
      <div className="section" style={{ padding: '80px 16px', display: 'flex', justifyContent: 'center' }}>
        <CircularSpinner />
      </div>
    );
  }

  if (state === 'notfound' || !page) {
    return (
      <div className="section" style={{ padding: '80px 16px', textAlign: 'center' }}>
        <h2 style={{ marginBottom: 12 }}>Page not found</h2>
        <p style={{ color: 'var(--muted)', marginBottom: 24 }}>
          The page you're looking for doesn't exist or hasn't been published yet.
        </p>
        <Link to="/" className="btn">Back to Home</Link>
      </div>
    );
  }

  const d = page.data;
  const isPolicy = page.type === 'policy';
  const bodyText = isPolicy ? d.content : d.description;
  const docUrl = !isPolicy ? (d.optionalLink || d.optional_link) : null;
  const imgUrl = !isPolicy ? (d.imageUrl || d.image_url) : null;

  return (
    <div className="section site-page">
      <div className="site-page-card">
        <h1 className="site-page-title">{d.title}</h1>
        {isPolicy && d.lastUpdated && (
          <p className="site-page-meta">Last updated: {new Date(d.lastUpdated).toLocaleDateString()}</p>
        )}
        {imgUrl && (
          <img
            src={imgUrl}
            alt={d.title}
            className="site-page-image"
            loading="lazy"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
        )}
        {bodyText && (
          <div className="site-page-body" style={{ whiteSpace: 'pre-wrap' }}>{bodyText}</div>
        )}
        {!isPolicy && (d.personName || d.personRole || d.personImageUrl || d.person_image_url) && (
          <div className="site-page-person">
            {(d.personImageUrl || d.person_image_url) && (
              <img src={d.personImageUrl || d.person_image_url} alt={d.personName} loading="lazy" />
            )}
            <div>
              {d.personName && <strong>{d.personName}</strong>}
              {d.personRole && <span> — {d.personRole}</span>}
            </div>
          </div>
        )}
        {docUrl && (
          <a
            href={docUrl}
            target={docUrl.startsWith('http') ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="btn site-page-doc-btn"
          >
            View Document
          </a>
        )}
      </div>
    </div>
  );
}
