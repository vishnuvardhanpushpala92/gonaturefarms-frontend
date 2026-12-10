import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { getVideoThumbnailUrl, getOptimizedProductImageUrl } from '../utils/imageOptimizer.js';
import VideoPlayerModal from './VideoPlayerModal.jsx';

// Add shimmer animation for skeleton loading
const shimmerStyle = `
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  
  .skeleton-loading {
    background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
    background-size: 200% 100%;
    animation: shimmer 1.5s infinite;
  }
  
  /* Mobile optimization for video gallery */
  @media (max-width: 768px) {
    .video-carousel-track {
      scroll-snap-type: x mandatory;
      -webkit-overflow-scrolling: touch;
    }
    
    .video-card {
      scroll-snap-align: start;
      flex-shrink: 0;
    }
    
    .video-card-wrapper {
      width: 85vw;
      max-width: 320px;
    }
  }
`;

// Inject shimmer styles
if (typeof document !== 'undefined' && !document.getElementById('shimmer-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'shimmer-styles';
  styleSheet.textContent = shimmerStyle;
  document.head.appendChild(styleSheet);
}

export default function VideoGallery({ onOpenCart }) {
  const { videos: initialVideos, products: siteProducts, loaded, backendDown, layout } = useSite();
  const [mounted, setMounted] = useState(false);
  const carouselRef = useRef(null);
  const videoRefs = useRef({});
  const [playingVideoId, setPlayingVideoId] = useState(null);
  const [showTimeoutMessage, setShowTimeoutMessage] = useState(false);
  const [fullscreenVideo, setFullscreenVideo] = useState(null);
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const showToast = useToast();
  
  // Use videos from SiteContext instead of separate API call
  // The /homepage endpoint already returns videos, avoiding duplicate requests
  const videos = initialVideos || [];
  const videosLoading = !loaded && videos.length === 0;
  
  // Show timeout message after 5 seconds if still loading
  useEffect(() => {
    if (videosLoading) {
      const timeoutId = setTimeout(() => {
        setShowTimeoutMessage(true);
      }, 5000);
      return () => clearTimeout(timeoutId);
    } else {
      setShowTimeoutMessage(false);
    }
  }, [videosLoading]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle video play/pause
  const handleVideoClick = (e, video) => {
    e.stopPropagation();
    
    // Open full-screen player
    setFullscreenVideo(video);
  };

  // Handle video play state
  const handleVideoPlay = (videoId) => {
    setPlayingVideoId(videoId);
  };

  // Handle video pause state
  const handleVideoPause = (videoId) => {
    if (playingVideoId === videoId) {
      setPlayingVideoId(null);
    }
  };

  // Scroll one card-width at a time for smooth carousel paging
  const scrollByCards = (direction) => {
    const el = carouselRef.current;
    if (!el) return;
    const card = el.querySelector('.video-card');
    const step = card ? card.offsetWidth + 20 : 320;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const scrollLeft = () => scrollByCards(-1);
  const scrollRight = () => scrollByCards(1);

  // Resolve the product attached to a video. The backend now embeds
  // `video.product`; fall back to matching productId against the homepage
  // product list so the card still renders if enrichment is unavailable.
  const resolveProduct = (video) => {
    if (video.product) return video.product;
    const pid = video.productId ?? video.product_id;
    if (pid == null) return null;
    return (siteProducts || []).find((p) => String(p.id) === String(pid)) || null;
  };

  // Muted looping playback: only play videos currently in the viewport so
  // several carousel items don't stream at once.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        if (entry.isIntersecting) {
          const p = el.play();
          if (p && p.catch) p.catch(() => {});
        } else {
          el.pause();
        }
      });
    }, { threshold: 0.5 });
    Object.values(videoRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [videos]);

  const [posterStates, setPosterStates] = useState({});

  const handlePosterError = (videoId) => {
    if (!mounted) return;
    setPosterStates(prev => ({ ...prev, [videoId]: 'error' }));
  };

  // Get video URL with proper caching handling
  const getVideoUrl = (filePath) => {
    if (!filePath) return '';
    // Return clean URL to avoid caching issues
    return filePath;
  };

  // Get video URL from video object (handle both snake_case and camelCase)
  const getVideoUrlFromVideo = (video) => {
    const filePath = video.file_path || video.filePath;
    if (!filePath) return '';
    return filePath;
  };

  // Check if image URL is from external domain (may have CORS issues)
  const isExternalImage = (url) => {
    if (!url) return false;
    try {
      const urlObj = new URL(url);
      // Only check for external domains, not during SSR
      if (typeof window === 'undefined') return false;
      const currentDomain = window.location.hostname;
      return urlObj.hostname !== currentDomain &&
             !urlObj.hostname.includes('cloudinary.com') &&
             !urlObj.hostname.includes('gonaturefarms');
    } catch {
      return false;
    }
  };

  // Get poster URL with fallbacks using optimized images
  const getPosterUrl = (video) => {
    // 1. Try existing poster URL (handle both snake_case and camelCase)
    if ((video.posterUrl || video.poster_url) && !isExternalImage(video.posterUrl || video.poster_url)) {
      return getOptimizedProductImageUrl(video.posterUrl || video.poster_url, 400, 80);
    }
    // 2. Try product image (handle both snake_case and camelCase)
    if (video.product && (video.product.img_url || video.product.imgUrl) && !isExternalImage(video.product.img_url || video.product.imgUrl)) {
      return getOptimizedProductImageUrl(video.product.img_url || video.product.imgUrl, 400, 80);
    }
    // 3. Try Cloudinary thumbnail from video URL (handle both snake_case and camelCase)
    const videoFilePath = video.file_path || video.filePath;
    if (videoFilePath) {
      const cloudinaryThumb = getVideoThumbnailUrl(videoFilePath, 400, 600);
      if (cloudinaryThumb) return cloudinaryThumb;
    }
    // 4. Return null to use fallback placeholder
    return null;
  };

  const handleAddToCart = (e, product) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      showToast('Please login or register to add items to cart');
      return;
    }
    if (!product) {
      showToast('Product not available');
      return;
    }
    addItem(product);
    // Open cart preview after adding
    if (onOpenCart) {
      onOpenCart();
    }
  };

  const handleProductClick = (e, product) => {
    e.stopPropagation();
    if (!product) return;
    // Add to cart and open cart drawer
    handleAddToCart(e, product);
  };

  if (!mounted || videosLoading) {
    return (
      <section className="section video-section last-section">
        <div className="section-head">
          <h2>
            Watch and Buy
            <span />
          </h2>
        </div>
        <div className="video-carousel-container">
          <button className="video-nav-btn video-nav-left" disabled>‹</button>
          <div className="video-carousel-track">
            {/* Skeleton loading cards with vertical aspect ratio */}
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="video-card" style={{ pointerEvents: 'none' }}>
                <div className="video-card-wrapper" style={{ 
                  aspectRatio: '9/16',
                  maxWidth: '280px'
                }}>
                  <div className="skeleton-loading" style={{ 
                    height: '100%', 
                    borderRadius: '12px'
                  }} />
                </div>
                <div className="video-card-info">
                  <div className="skeleton-loading" style={{ 
                    height: '20px', 
                    borderRadius: '4px',
                    width: '80%'
                  }} />
                </div>
              </div>
            ))}
          </div>
          <button className="video-nav-btn video-nav-right" disabled>›</button>
        </div>
        {/* Show timeout message if taking too long */}
        {showTimeoutMessage && (
          <div style={{ 
            textAlign: 'center', 
            padding: '20px',
            backgroundColor: backendDown ? '#f8d7da' : '#fff3cd',
            borderRadius: '8px',
            marginTop: '20px',
            color: backendDown ? '#721c24' : '#856404',
            maxWidth: '600px',
            margin: '20px auto'
          }}>
            <p style={{ margin: 0, fontSize: '14px' }}>
              {backendDown 
                ? 'Server temporarily unavailable. Please refresh the page.'
                : 'Loading videos... Server is taking longer than expected'}
            </p>
            <button 
              onClick={() => window.location.reload()}
              style={{
                marginTop: '10px',
                padding: '8px 16px',
                backgroundColor: backendDown ? '#dc3545' : '#2d5a27',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '13px'
              }}
            >
              Refresh Page
            </button>
          </div>
        )}
      </section>
    );
  }

  if (videos.length === 0) {
    return (
      <section className="section video-section last-section">
        <div className="section-head">
          <h2>
            Watch and Buy
            <span />
          </h2>
        </div>
        <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
          No videos available at the moment.
        </div>
      </section>
    );
  }

  if (layout?.showVideos === false) return null;

  return (
    <section className="section video-section last-section">
      <div className="section-head">
        <h2>
          Watch and Buy
          <span />
        </h2>
      </div>
      <div className="video-carousel-container">
        <button className="video-nav-btn video-nav-left" onClick={scrollLeft}>
          ‹
        </button>
        <div className="video-carousel-track" ref={carouselRef}>
          {videos.map((video) => {
            const posterUrl = getPosterUrl(video);
            const posterState = posterStates[video.id];
            const showPlaceholder = !posterUrl || posterState === 'error';
            const product = resolveProduct(video);

            return (
              <div key={video.id} className="video-card">
                <div 
                  className="video-card-wrapper"
                  style={{ 
                    aspectRatio: '9/16',
                    maxWidth: '280px',
                    position: 'relative',
                    overflow: 'hidden',
                    borderRadius: '12px',
                    backgroundColor: '#000'
                  }}
                  onClick={(e) => handleVideoClick(e, video)}
                >
                  {showPlaceholder ? (
                    <div className="video-thumbnail-placeholder" style={{ height: '100%' }}>
                      <span className="video-placeholder-icon">🎬</span>
                    </div>
                  ) : (
                    <>
                      {/* Muted looping vertical video; IntersectionObserver
                          plays only visible cards. Click opens full player. */}
                      <video
                        ref={(el) => { videoRefs.current[video.id] = el; }}
                        src={getVideoUrlFromVideo(video)}
                        poster={posterUrl}
                        preload="metadata"
                        autoPlay
                        loop
                        muted
                        playsInline
                        width="280"
                        height="500"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          cursor: 'pointer'
                        }}
                      />
                      
                      {/* Play overlay — click for sound / full player */}
                      <div 
                        style={{
                          position: 'absolute',
                          top: '50%',
                          left: '50%',
                          transform: 'translate(-50%, -50%)',
                          width: '60px',
                          height: '60px',
                          backgroundColor: 'rgba(255, 255, 255, 0.8)',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          transition: 'transform 0.2s',
                          zIndex: 10
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleVideoClick(e, video);
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(1.1)'}
                        onMouseLeave={(e) => e.currentTarget.style.transform = 'translate(-50%, -50%) scale(1)'}
                      >
                        <span style={{ 
                          fontSize: '24px', 
                          color: '#333',
                          marginLeft: '4px'
                        }}>▶</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Attached product card — directly below the video */}
                {product ? (
                  <button
                    type="button"
                    className="video-product-card"
                    onClick={(e) => handleProductClick(e, product)}
                    aria-label={`Add ${product.name} to cart`}
                  >
                    {product.img_url || product.imgUrl ? (
                      <img
                        className="vpc-img"
                        src={getOptimizedProductImageUrl(product.img_url || product.imgUrl, 96, 96)}
                        alt={product.name}
                        loading="lazy"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    ) : (
                      <span className="vpc-img vpc-img-fallback" aria-hidden="true">No Image</span>
                    )}
                    <span className="vpc-info">
                      <span className="vpc-name">{product.name}</span>
                      <span className="vpc-price">
                        {product.price != null ? `₹${product.price}` : 'Price on request'}
                        {product.mrp != null && product.price != null && Number(product.mrp) > Number(product.price) && (
                          <s className="vpc-mrp">₹{product.mrp}</s>
                        )}
                      </span>
                    </span>
                  </button>
                ) : (
                  video.title && (
                    <div className="video-card-info">
                      <h4>{video.title}</h4>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
        <button className="video-nav-btn video-nav-right" onClick={scrollRight}>
          ›
        </button>
      </div>

      {/* Full-screen Video Player Modal */}
      {fullscreenVideo && (
        <VideoPlayerModal
          video={fullscreenVideo}
          onClose={() => setFullscreenVideo(null)}
          onOpenCart={onOpenCart}
        />
      )}
    </section>
  );
}
