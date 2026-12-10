import React, { memo, useMemo } from 'react';
import { useSite } from '../context/SiteContext.jsx';

/**
 * "Shop by Category" — circular category navigation for the homepage.
 * Sits between the feature/scroll area and the product search + grid.
 * Category images are derived from the first product image in each
 * category (SiteContext cache — no extra API calls). Categories with no
 * products get a styled initial fallback.
 */
function getImageUrl(imgUrl) {
  if (!imgUrl) return '';
  if (imgUrl.startsWith('http://') || imgUrl.startsWith('https://')) return imgUrl;
  const apiUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  const path = imgUrl.startsWith('/') ? imgUrl : `/${imgUrl}`;
  return `${apiUrl}${path}`;
}

function CategorySection({ categories = [], activeCategory = 'All', onSelect }) {
  const { products } = useSite();

  // Map category name -> first available product image (exact cat match,
  // same matching the backend filter uses; trimmed fallback for display).
  const imageByCat = useMemo(() => {
    const map = {};
    (products || []).forEach((p) => {
      const cat = p && p.cat;
      const img = p && (p.img_url || p.imgUrl);
      if (cat && img && !map[cat]) map[cat] = img;
    });
    return map;
  }, [products]);

  const resolveImage = (name) => imageByCat[name] || imageByCat[String(name).trim()];

  const renderItem = (key, label, img, isAll) => (
    <button
      key={key}
      type="button"
      className={`cat-item${activeCategory === key ? ' active' : ''}`}
      onClick={() => onSelect && onSelect(key)}
      aria-pressed={activeCategory === key}
    >
      {isAll ? (
        // "All Products" has no category image — render the label only,
        // aligned with the other category names (no circle/ring).
        <>
          <span className="cat-img-spacer" aria-hidden="true" />
          <span className="cat-name">{label}</span>
        </>
      ) : (
        <>
          <span className="cat-img-wrap">
            {img ? (
              <img src={getImageUrl(img)} alt={label} loading="lazy" />
            ) : (
              <span className="cat-img-fallback" aria-hidden="true">
                {String(label).charAt(0).toUpperCase()}
              </span>
            )}
          </span>
          <span className="cat-name">{label}</span>
        </>
      )}
    </button>
  );

  return (
    <section className="cat-section" aria-label="Shop by category">
      <div className="cat-head reveal">
        <h2>Shop by Category <span></span></h2>
      </div>
      <div className="cat-grid">
        {renderItem('All', 'All Products', null, true)}
        {categories.map((c) => {
          const name = typeof c === 'string' ? c : (c && (c.name || c.label)) || String(c);
          if (!name || name === 'All') return null;
          return renderItem(name, name, resolveImage(name), false);
        })}
      </div>
    </section>
  );
}

export default memo(CategorySection);
