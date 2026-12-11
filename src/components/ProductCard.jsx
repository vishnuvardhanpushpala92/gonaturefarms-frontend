import React, { useState, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import api from '../api/client';
import { getOptimizedProductImageUrl, getImageDimensions } from '../utils/imageOptimizer.js';
import CircularSpinner from './CircularSpinner.jsx';

// Lazy load lightbox to reduce initial bundle size
const Lightbox = lazy(() => import('yet-another-react-lightbox'));
import 'yet-another-react-lightbox/styles.css';

export default function ProductCard({ product, onOpenReviews, onEdit, onDelete, onOpenCart }) {
  const navigate = useNavigate();
  const { isAdmin, isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const { layout } = useSite();
  const showToast = useToast();
  const isFuture = product.status === 'future';

  const [selectedVariant, setSelectedVariant] = useState(null);
  const [displayPrice, setDisplayPrice] = useState(product.price);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const touchX = React.useRef(null);

  const openLightbox = (index) => {
    setLightboxIndex(index);
    setIsLightboxOpen(true);
  };

  // Manual slider: main image first, wrap-around, no auto-rotation
  const goImage = (dir) => {
    setImgIndex((i) => (i + dir + allImages.length) % allImages.length);
  };
  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) goImage(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  const closeLightbox = () => {
    setIsLightboxOpen(false);
  };

  // Parse additional images from JSON string if needed
  const additionalImages = product.additional_images || product.additionalImages
    ? (typeof (product.additional_images || product.additionalImages) === 'string' ? JSON.parse(product.additional_images || product.additionalImages) : (product.additional_images || product.additionalImages))
    : [];
  const allImages = [product.img_url || product.imgUrl, ...additionalImages].filter(Boolean);

  const hasVariants = product.variants && product.variants.length > 0;

  // Log variants for debugging
  React.useEffect(() => {
    if (hasVariants && product.variants.length > 0) {
      setSelectedVariant(product.variants[0]);
      setDisplayPrice(product.variants[0].price);
    }
  }, [product.id, hasVariants]);

  // Reset gallery to main image when the product changes
  React.useEffect(() => { setImgIndex(0); }, [product.id]);

  // Initialize with first variant if available (only on mount or when product.id changes)
  React.useEffect(() => {
    if (hasVariants && product.variants.length > 0) {
      setSelectedVariant(product.variants[0]);
      setDisplayPrice(product.variants[0].price);
    }
  }, [product.id, hasVariants]);

  const handleVariantChange = (e) => {
    const variantId = parseInt(e.target.value);
    const variant = product.variants.find(v => v.id === variantId);
    if (variant) {
      setSelectedVariant(variant);
      setDisplayPrice(variant.price);
    }
  };

  // Availability: prefer the selected variant's stock, fall back to the
  // product-level stock. null/undefined means stock is untracked -> available.
  const variantStock = hasVariants && selectedVariant ? selectedVariant.stock : null;
  const stockQty = variantStock != null ? variantStock : product.stock;
  const isOutOfStock = stockQty != null && stockQty <= 0;

  const discountPct = product.mrp && product.mrp > displayPrice
    ? Math.round(((product.mrp - displayPrice) / product.mrp) * 100)
    : 0;

  const handleAdd = () => {
    if (!isAuthenticated) {
      // Store the intended action to restore after login
      sessionStorage.setItem('gnf_intended_action', JSON.stringify({
        type: 'add_to_cart',
        product: {
          ...product,
          price: displayPrice,
          variantId: selectedVariant ? selectedVariant.id : null,
          variantName: selectedVariant ? selectedVariant.variantName : null
        }
      }));
      navigate('/login');
      return;
    }
    const productToAdd = {
      ...product,
      price: displayPrice,
      variantId: selectedVariant ? selectedVariant.id : null,
      variantName: selectedVariant ? selectedVariant.variantName : null
    };
    addItem(productToAdd);
    // Open cart drawer after adding
    if (onOpenCart) {
      onOpenCart();
    }
  };

  const handleWishlist = async () => {
    try {
      await api.post(`/wishlist/${product.id}`);
      showToast('Added to wishlist');
    } catch {
      showToast('Please login to use wishlist');
    }
  };

  const getImageUrl = (imgUrl, isThumbnail = false) => {
    if (!imgUrl) return '';
    
    // Build full URL if relative
    let fullUrl = imgUrl;
    if (!imgUrl.startsWith('http://') && !imgUrl.startsWith('https://')) {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const cleanImgUrl = imgUrl.startsWith('/') ? imgUrl : `/${imgUrl}`;
      const cleanApiUrl = apiUrl.endsWith('/') ? apiUrl.slice(0, -1) : apiUrl;
      fullUrl = `${cleanApiUrl}${cleanImgUrl}`;
    }
    
    // Apply Cloudinary optimization for thumbnails
    if (isThumbnail) {
      return getOptimizedProductImageUrl(fullUrl, 400, 80);
    }
    
    return fullUrl;
  };

  return (
    <div className={`pcard${isFuture ? ' pcard-future' : ''}`} style={{ overflow: 'visible', zIndex: 10 }}>
      <div className="pcard-img" style={{ cursor: 'pointer', position: 'relative' }}
           onClick={() => openLightbox(imgIndex)}
           onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <img
          src={getImageUrl(allImages[imgIndex] || product.img_url || product.imgUrl, true)}
          alt={product.name}
          loading="lazy"
          width="400"
          height="400"
          style={{
            aspectRatio: getImageDimensions(layout?.productImageAspectRatio || '1/1', 400),
            objectFit: layout?.productImageFit || 'cover'
          }}
          onError={(e) => {
            console.error('Image load error:', product.img_url || product.imgUrl, e);
            e.target.style.display = 'none';
            e.target.parentElement.style.background = '#f0f0f0';
            e.target.parentElement.style.display = 'flex';
            e.target.parentElement.style.alignItems = 'center';
            e.target.parentElement.style.justifyContent = 'center';
            e.target.parentElement.innerHTML = '<span style="color: #999; font-size: 0.8rem;">Image not available</span>';
          }}
        />
        {allImages.length > 1 && (
          <>
            <button type="button" aria-label="Previous image"
              onClick={(e) => { e.stopPropagation(); goImage(-1); }}
              style={{ position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)',
                width: 30, height: 30, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.55)',
                color: '#fff', fontSize: 16, cursor: 'pointer', lineHeight: 1 }}>‹</button>
            <button type="button" aria-label="Next image"
              onClick={(e) => { e.stopPropagation(); goImage(1); }}
              style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                width: 30, height: 30, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.55)',
                color: '#fff', fontSize: 16, cursor: 'pointer', lineHeight: 1 }}>›</button>
            <div style={{
              position: 'absolute',
              bottom: 8,
              right: 8,
              background: 'rgba(0,0,0,0.6)',
              color: '#fff',
              padding: '2px 8px',
              borderRadius: 12,
              fontSize: '0.7rem'
            }}>
              {imgIndex + 1}/{allImages.length}
            </div>
          </>
        )}
      </div>
      <div className="pcard-body">
        <span className="pcard-cat">{product.cat}</span>
        <div className="pcard-name">{product.name}</div>
        <div className="pcard-desc">{product.description}</div>
        {(product.return_policy || product.returnPolicy) && (
          <span style={{
            display: 'inline-block', marginTop: 4, padding: '2px 8px', borderRadius: 10,
            fontSize: '.68rem', fontWeight: 600,
            background: (product.return_policy || product.returnPolicy) === 'NON_RETURNABLE' ? '#fee2e2' : '#dcfce7',
            color: (product.return_policy || product.returnPolicy) === 'NON_RETURNABLE' ? '#b91c1c' : '#15803d'
          }}>
            {(product.return_policy || product.returnPolicy) === 'NON_RETURNABLE' ? 'Non-Returnable' : 'Returnable'}
          </span>
        )}
        {!isFuture && stockQty != null && (
          <span style={{
            display: 'inline-block', marginTop: 4, marginLeft: 4, padding: '2px 8px', borderRadius: 10,
            fontSize: '.68rem', fontWeight: 600,
            background: stockQty <= 0 ? '#fee2e2' : stockQty <= 10 ? '#fef3c7' : '#dcfce7',
            color: stockQty <= 0 ? '#b91c1c' : stockQty <= 10 ? '#92400e' : '#15803d'
          }}>
            {stockQty <= 0 ? 'Out of Stock' : stockQty <= 10 ? `Only ${stockQty} left` : 'In Stock'}
          </span>
        )}
        
        {hasVariants && (
          <div style={{ marginBottom: 8 }}>
            <label htmlFor={`variant-select-${product.id}`} style={{ fontSize: '.7rem', color: 'var(--muted)', marginBottom: 2, display: 'block' }}>Select Variant:</label>
            <select 
              id={`variant-select-${product.id}`}
              name={`variant-${product.id}`}
              value={selectedVariant ? selectedVariant.id : ''} 
              onChange={handleVariantChange}
              style={{ 
                width: '100%', 
                padding: '6px 8px', 
                border: '1px solid var(--border)', 
                borderRadius: 'var(--r-sm)',
                fontSize: '.8rem',
                position: 'relative',
                zIndex: 100
              }}
            >
              {product.variants.map(variant => {
                const displayName = variant.variantName || variant.variant_name || 'Unknown';
                return (
                  <option key={variant.id} value={variant.id}>
                    {displayName} - ₹{variant.price}
                  </option>
                );
              })}
            </select>
          </div>
        )}
        
        <div className="pcard-price-block">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <span className="price-final">₹{displayPrice}</span>
            {product.mrp > displayPrice && <span className="price-mrp">₹{product.mrp}</span>}
            {discountPct > 0 && <span className="price-disc">{discountPct}% OFF</span>}
          </div>
          {product.gst > 0 && <div className="gst-line"><strong>+{product.gst}% GST</strong></div>}
          {product.hsn && <div className="hsn-line">HSN: {product.hsn}</div>}
        </div>

        {isFuture ? (
          <div className="coming-badge">🌱 Coming Soon</div>
        ) : isOutOfStock ? (
          <button className="btn-buy" disabled style={{ opacity: 0.5, cursor: 'not-allowed' }}>Sold Out</button>
        ) : (
          <button className="btn-buy" onClick={handleAdd}>Add to Cart</button>
        )}

        {!isAdmin && !isFuture && (
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn-e" onClick={() => onOpenReviews(product)}>★ Reviews</button>
            <button className="btn-e" onClick={handleWishlist}>♥ Wishlist</button>
          </div>
        )}

        {isAdmin && onEdit && onDelete && (
          <div className="admin-ctrl">
            <button className="btn-e" onClick={() => onEdit(product)}>Edit</button>
            <button className="btn-d" onClick={() => onDelete(product)}>Delete</button>
          </div>
        )}
      </div>

      {/* Lightbox for image gallery */}
      {isLightboxOpen && (
        <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CircularSpinner size={56} /></div>}>
          <Lightbox
            slides={allImages.map(img => ({ src: getImageUrl(img) }))}
            index={lightboxIndex}
            open={isLightboxOpen}
            close={closeLightbox}
            on={{
              click: () => {},
              enter: () => {},
              leave: () => {},
              view: () => {},
              prev: () => {},
              next: () => {},
            }}
          />
        </Suspense>
      )}
    </div>
  );
}