import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'https://gonaturefarms-qf9o.onrender.com';

// Log the API URL for debugging
if (typeof window !== 'undefined') {
  console.log('Frontend using API URL:', API_BASE);
}

// Wake-up mechanism with improved retry logic and AbortController
let wakeUpPromise = null;
const WAKEUP_MAX_ATTEMPTS = 6;
const WAKEUP_TIMEOUT = 45000; // 45s per attempt - Render cold starts can take 30-90s
const WAKEUP_MAX_TOTAL_MS = 4 * 60 * 1000; // hard cap ~4 minutes

export const wakeUpBackend = async () => {
  if (wakeUpPromise) return wakeUpPromise; // Already in progress - share it

  const startedAt = Date.now();
  wakeUpPromise = (async () => {
    for (let attempt = 1; attempt <= WAKEUP_MAX_ATTEMPTS; attempt++) {
      if (Date.now() - startedAt > WAKEUP_MAX_TOTAL_MS) {
        console.warn('Backend wake-up aborted: exceeded maximum total duration');
        return false;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), WAKEUP_TIMEOUT);

      try {
        await axios.get(`${API_BASE}/api/health`, {
          signal: controller.signal,
          silent: true // Prevent excessive logging
        });
        clearTimeout(timeoutId);
        return true;
      } catch (error) {
        clearTimeout(timeoutId);

        const isTimeout = error.name === 'CanceledError' || error.code === 'ECONNABORTED';
        if (!isTimeout && error.response) {
          // Got an HTTP response - backend is up, this is a real API error, not a cold start
          console.warn(`Wake-up got HTTP ${error.response.status} - backend is responding`);
          return true;
        }

        if (attempt === WAKEUP_MAX_ATTEMPTS) {
          console.warn('Backend wake-up failed after retries:', error.message);
          return false;
        }

        const delay = Math.min(3000 * attempt, 10000); // 3s, 6s, 9s, 10s, 10s
        console.log(`Wake-up attempt ${attempt} failed (${isTimeout ? 'timeout' : error.message}), retrying in ${delay / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    return false;
  })().finally(() => {
    // Always clear so a later call can start a fresh wake-up cycle
    wakeUpPromise = null;
  });

  return wakeUpPromise;
};

// Keep-alive mechanism to prevent cold starts after initial wake-up
let keepAliveInterval = null;

export const startKeepAlive = () => {
  if (keepAliveInterval) return; // Already running
  
  // Ping the server every 5 minutes to keep it warm
  keepAliveInterval = setInterval(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    
    try {
      await axios.get(`${API_BASE}/api/health`, { 
        signal: controller.signal,
        silent: true
      });
      clearTimeout(timeoutId);
    } catch (error) {
      clearTimeout(timeoutId);
      // Silent fail - server may be sleeping
    }
  }, 5 * 60 * 1000); // 5 minutes
};

export const stopKeepAlive = () => {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }
};

// Start wake-up and keep-alive when page loads
if (typeof window !== 'undefined') {
  // Don't block initial load with wake-up - make it fire-and-forget
  wakeUpBackend().catch(err => {
    console.warn('Backend wake-up failed (non-blocking):', err.message);
  });
  
  // Start keep-alive after a short delay
  setTimeout(() => {
    startKeepAlive();
  }, 3000);
  
  // Stop when page unloads
  window.addEventListener('beforeunload', stopKeepAlive);
}

// Helper function to ensure HTTPS URLs
const ensureHttps = (url) => {
  if (!url) return url;
  return url.replace(/^http:\/\//, 'https://');
};

// List of public endpoints that don't require authentication
const PUBLIC_ENDPOINTS = [
  '/homepage',
  '/homepage-data',
  '/homepage-layout',
  '/homepage-layout/published',
  '/products',
  '/products/categories',
  '/videos',
  '/admin/settings/public',
  '/support-settings/public',
  '/support/track',
  '/admin/slides',
  '/admin/faqs',
  '/admin/faqs/categories',
  '/admin/scroll-content',
  '/footer-links',
  '/testimonials',
  '/admin/zones',
  '/orders/lookup',
  '/auth/register',
  '/auth/login',
  '/auth/admin-login',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/forgot-password/verify',
  '/auth/reset-password/security-question'
];

// Check if a URL is a public endpoint
const isPublicEndpoint = (url) => {
  if (!url) return false;
  const cleanUrl = url.replace(/^\//, '');
  return PUBLIC_ENDPOINTS.some(endpoint => {
    const pattern = endpoint.replace('*', '.*');
    return new RegExp(`^${pattern}$`).test(cleanUrl) || cleanUrl.startsWith(endpoint.replace('*', ''));
  });
};

export const api = axios.create({
  baseURL: API_BASE ? `${API_BASE}/api` : '/api',
  timeout: 30000 // 30 seconds - accommodate Render cold starts
});

// Dedicated API instance for file uploads with longer timeout
export const uploadApi = axios.create({
  baseURL: API_BASE ? `${API_BASE}/api` : '/api',
  timeout: 120000 // 2 minutes for file uploads
});

// Attach same interceptors to uploadApi
uploadApi.interceptors.request.use((config) => {
  const ssToken = sessionStorage.getItem('gnf_token');
  const lsToken = localStorage.getItem('gnf_token');
  const token = ssToken || lsToken;

  // Only attach token for protected endpoints
  if (token && !isPublicEndpoint(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.skipTransform) return config;
  if (config.data && !(config.data instanceof FormData)) {
    config.data = transformKeys(config.data, camelToSnake);
  }
  if (config.params) {
    config.params = transformKeys(config.params, camelToSnake);
  }
  return config;
});

uploadApi.interceptors.response.use(
  (response) => {
    if (response.config?.skipTransform) {
      if (response.data && !(response.data instanceof Blob) && !(response.data instanceof ArrayBuffer)) {
        response.data = sanitizeUrlsInObject(response.data);
      }
      return response;
    }
    if (response.data && !(response.data instanceof Blob) && !(response.data instanceof ArrayBuffer)) {
      response.data = transformKeys(response.data, snakeToCamel);
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      if (isPublicEndpoint(error.config?.url)) {
        console.warn('[UPLOAD API] 401 on public endpoint - backend configuration issue:', error.config?.url);
        error.isPublicEndpointError = true;
      } else {
        console.warn('[UPLOAD API] 401 on protected endpoint - clearing tokens');
        sessionStorage.removeItem('gnf_token');
        localStorage.removeItem('gnf_token');
        sessionStorage.removeItem('gnf_intended_action');
      }
    }
    return Promise.reject(error);
  }
);

// Transform keys (if your backend uses snake_case)
function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof File) && !(val instanceof Blob);
}

function camelToSnake(str) {
  return str.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
}

function snakeToCamel(str) {
  return str.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

function transformKeys(data, converter) {
  if (Array.isArray(data)) return data.map((item) => transformKeys(item, converter));
  if (isPlainObject(data)) {
    return Object.entries(data || {}).reduce((acc, [key, value]) => {
      acc[converter(key)] = transformKeys(value, converter);
      return acc;
    }, {});
  }
  return data;
}

// In-flight GET deduplication: identical simultaneous GET requests share
// one network call. Keyed by URL + params + transform flag.
const pendingGets = new Map();

// Short-lived cache for public GET endpoints (opt-in via config.cacheTtl).
const responseCache = new Map();
const DEFAULT_CACHE_TTL = 60 * 1000;

const getCacheKey = (url, config = {}) =>
  `${(config.method || 'get').toLowerCase()} ${url} ${JSON.stringify(config.params || {})} ${!!config.skipTransform}`;

const originalGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const dedupeKey = getCacheKey(url, config);

  // Serve fresh cached response when caller opted in via cacheTtl
  const ttl = config.cacheTtl ?? (config.cache ? DEFAULT_CACHE_TTL : 0);
  if (ttl > 0) {
    const cached = responseCache.get(dedupeKey);
    if (cached && Date.now() - cached.ts < ttl) {
      return Promise.resolve({ ...cached.response, data: cached.data, fromCache: true });
    }
  }

  if (pendingGets.has(dedupeKey)) {
    return pendingGets.get(dedupeKey);
  }

  const promise = originalGet(url, config)
    .then((response) => {
      if (ttl > 0 && response?.data !== undefined) {
        responseCache.set(dedupeKey, { ts: Date.now(), data: response.data, response });
        // Bound the cache size
        if (responseCache.size > 100) {
          const oldest = responseCache.keys().next().value;
          responseCache.delete(oldest);
        }
      }
      return response;
    })
    .finally(() => pendingGets.delete(dedupeKey));

  pendingGets.set(dedupeKey, promise);
  return promise;
};

// Attach token to every request (only for protected endpoints)
api.interceptors.request.use((config) => {
  const ssToken = sessionStorage.getItem('gnf_token');
  const lsToken = localStorage.getItem('gnf_token');
  const token = ssToken || lsToken;

  // Only attach token for protected endpoints
  if (token && !isPublicEndpoint(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // NOTE: no manual AbortController here — axios's own `timeout` option
  // produces ECONNABORTED (retryable). A manual abort() produces
  // CanceledError, which bypassed every retry path and surfaced as a
  // false "server unavailable" during Render cold starts.

  if (config.skipTransform) return config;
  if (config.data && !(config.data instanceof FormData)) {
    config.data = transformKeys(config.data, camelToSnake);
  }
  if (config.params) {
    config.params = transformKeys(config.params, camelToSnake);
  }
  return config;
});

// Helper function to sanitize URLs in API responses
function sanitizeUrlsInObject(obj) {
  if (!obj) return obj;
  if (typeof obj === 'string') {
    // Check if string is a URL and ensure HTTPS
    if (obj.match(/^https?:\/\/.*cloudinary\.com/)) {
      return ensureHttps(obj);
    }
    // Also sanitize other image URLs
    if (obj.match(/^https?:\/\/.*\.(jpg|jpeg|png|gif|webp|svg)/i)) {
      return ensureHttps(obj);
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(sanitizeUrlsInObject);
  }
  if (isPlainObject(obj)) {
    return Object.entries(obj || {}).reduce((acc, [key, value]) => {
      acc[key] = sanitizeUrlsInObject(value);
      return acc;
    }, {});
  }
  return obj;
}

// Handle 401 errors gracefully (prevent console spam and auto-logout)
api.interceptors.response.use(
  (response) => {
    // Clear timeout on success
    if (response.config?.timeoutId) {
      clearTimeout(response.config.timeoutId);
    }
    
    if (response.config?.skipTransform) {
      // Still sanitize URLs even with skipTransform
      if (response.data && !(response.data instanceof Blob) && !(response.data instanceof ArrayBuffer)) {
        response.data = sanitizeUrlsInObject(response.data);
      }
      return response;
    }
    if (response.data && !(response.data instanceof Blob) && !(response.data instanceof ArrayBuffer)) {
      response.data = transformKeys(response.data, snakeToCamel);
      // Sanitize URLs to prevent mixed content errors
      response.data = sanitizeUrlsInObject(response.data);
    }
    return response;
  },
  async (error) => {
    // Clear timeout on error
    if (error.config?.timeoutId) {
      clearTimeout(error.config.timeoutId);
    }

    const config = error.config;

    // Intentional cancellation (component unmount, navigation, dedup supersede):
    // reject silently — never retry, never surface as a server failure.
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }

    const method = (config?.method || 'get').toLowerCase();
    const isSafeMethod = ['get', 'head', 'options'].includes(method);
    const NEVER_RETRY_STATUSES = [400, 401, 403, 404];
    const RETRYABLE_STATUSES = [502, 503, 504];
    const status = error.response?.status;

    // Never retry client errors or requests that already produced a
    // definitive non-retryable HTTP response.
    const isPermanentFailure = status && NEVER_RETRY_STATUSES.includes(status);

    const isTimeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' ||
      error.message?.includes('timeout');
    const isNetworkError = !error.response && !!error.request;
    const isRetryableStatus = !!status && RETRYABLE_STATUSES.includes(status);

    const isRetryable = isSafeMethod && !isPermanentFailure && !config?.disableRetry &&
      (isTimeout || isNetworkError || isRetryableStatus);

    // Cold-start path (runs FIRST, once per request): on a network-level or
    // timeout failure for a safe method, await the shared wake-up routine —
    // all concurrent failing requests share the same wakeUpPromise — then
    // retry immediately against the now-warm backend.
    if (isSafeMethod && !isPermanentFailure && (isNetworkError || isTimeout) &&
        !config?.__wakeRetried && !config?.disableRetry) {
      config.__wakeRetried = true;
      const awake = await wakeUpBackend();
      if (awake) {
        return api(config);
      }
    }

    // Exponential backoff with jitter for remaining retryable failures.
    // Safe methods only — POST/PUT/PATCH/DELETE are never auto-retried
    // to avoid duplicate orders, payments, or content writes.
    if (isRetryable) {
      const retryCount = config?.__retryCount || 0;
      const maxRetries = 3;

      if (retryCount < maxRetries) {
        config.__retryCount = retryCount + 1;
        const base = 1000 * Math.pow(2, retryCount); // 1s, 2s, 4s
        const delay = base + Math.floor(Math.random() * 500); // jitter

        if (!config?.silent) {
          console.log(`Retrying ${method.toUpperCase()} ${config.url} in ${delay}ms (attempt ${retryCount + 1}/${maxRetries})`);
        }

        await new Promise(resolve => setTimeout(resolve, delay));
        return api(config);
      }
    }

    // Handle abort/timeout errors as user-friendly timeouts
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' ||
        error.message?.includes('timeout')) {
      error.userMessage = 'Request timed out. Please check your connection and try again.';
    }
    
    if (error.response && error.response.status === 401) {
      // Check if this is a public endpoint - if so, don't clear tokens or redirect
      if (isPublicEndpoint(error.config?.url)) {
        console.warn('[AXIOS INTERCEPTOR] 401 on public endpoint - this is a backend configuration issue:', error.config?.url);
        // Don't clear tokens for public endpoints
        // Don't redirect for public endpoints
        error.isPublicEndpointError = true;
      } else {
        // Clear tokens if unauthorized for protected endpoint, but keep cart intact
        sessionStorage.removeItem('gnf_token');
        sessionStorage.removeItem('gnf_user');
        localStorage.removeItem('gnf_token');
        localStorage.removeItem('gnf_user');
        // Do NOT remove cart - it should persist independently

        // Prevent infinite console spam
        if (!error.config?.silent) {
          console.warn('Unauthorized request on protected endpoint. Tokens cleared.');
          // Optional: Redirect to home or login
          // window.location.href = '/';
        }
      }
    }
    
    // Enhanced error logging for debugging
    if (error.response) {
      if (!error.config?.silent) {
        console.error('=== API ERROR DETAILS ===');
        console.error('Status:', error.response.status);
        console.error('Status Text:', error.response.statusText);
        console.error('Response Data:', JSON.stringify(error.response.data, null, 2));
        console.error('URL:', error.config?.url);
        console.error('Full URL:', error.config?.baseURL + error.config?.url);
        console.error('Method:', error.config?.method);
        console.error('Headers:', JSON.stringify(error.config?.headers, null, 2));
        console.error('==========================');
      }
      
      // Transform error data if needed
      if (!error.config?.skipTransform && error.response.data && !(error.response.data instanceof Blob) && !(error.response.data instanceof ArrayBuffer)) {
        error.response.data = transformKeys(error.response.data, snakeToCamel);
      }
      
      // Add user-friendly error message to error object
      const data = error.response.data;
      if (data?.message) {
        error.userMessage = data.message;
      } else if (error.response.status === 400) {
        // Check for specific validation errors
        if (data?.errors) {
          // Handle validation errors object
          const errorMessages = Object.values(data.errors);
          error.userMessage = errorMessages.join('; ') || 'Invalid request. Please check your input and try again.';
        } else {
          error.userMessage = 'Invalid request. Please check your input and try again.';
        }
      } else if (error.response.status === 401) {
        // Only show authentication message for genuine 401 errors
        error.userMessage = 'Your session has expired. Please log in again.';
      } else if (error.response.status === 403) {
        error.userMessage = 'You do not have permission to perform this action.';
      } else if (error.response.status === 409) {
        // Conflict - duplicate field or record
        if (data?.field) {
          error.userMessage = `${data.field} already exists.`;
        } else if (data?.error === 'DUPLICATE_FIELD') {
          error.userMessage = data.message || 'This field already exists.';
        } else if (data?.error === 'DUPLICATE_ADDRESS') {
          error.userMessage = data.message || 'This address already exists.';
        } else if (data?.error === 'DUPLICATE_RETURN') {
          error.userMessage = data.message || 'A return request already exists for this order.';
        } else {
          error.userMessage = data.message || 'This record already exists.';
        }
      } else if (error.response.status === 422) {
        // Validation/business-rule error
        if (data?.error === 'RETURN_NOT_ELIGIBLE') {
          error.userMessage = data.message || 'This order is not eligible for return.';
        } else if (data?.error === 'ORDER_NOT_FOUND') {
          error.userMessage = data.message || 'Order not found. Please check your tracking number.';
        } else if (data?.error === 'ORDER_OWNERSHIP') {
          error.userMessage = data.message || 'You can only access your own orders.';
        } else {
          error.userMessage = data.message || 'Invalid input. Please check your data and try again.';
        }
      } else if (error.response.status === 404) {
        if (error.config?.url?.includes('orders')) {
          error.userMessage = 'Order not found. Please check your tracking number.';
        } else {
          error.userMessage = 'The requested resource was not found.';
        }
      } else if (error.response.status === 500) {
        error.userMessage = 'Server error. Please try again later.';
      } else {
        error.userMessage = `Request failed with status ${error.response.status}`;
      }
    } else if (error.request) {
      if (!error.config?.silent) {
        console.error('=== NETWORK ERROR ===');
        console.error('Message:', error.message);
        console.error('URL:', error.config?.url);
        console.error('Method:', error.config?.method);
        console.error('===================');
      }
      error.userMessage = 'Network error. Please check your connection and try again.';
    } else {
      if (!error.config?.silent) {
        console.error('=== REQUEST ERROR ===');
        console.error('Message:', error.message);
        console.error('Config:', JSON.stringify(error.config, null, 2));
        console.error('===================');
      }
      error.userMessage = 'Request failed. Please try again.';
    }
    
    return Promise.reject(error);
  }
);

export default api;