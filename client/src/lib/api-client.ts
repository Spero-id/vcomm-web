/**
 * API Client utilities for VComm Messenger
 * Handles dynamic server URL for both web and Capacitor platforms
 */

// Capacitor detection helper
const isCapacitor = () => {
  return !!(window as any).Capacitor;
};

/**
 * Get base API URL based on platform
 * - For Capacitor: Uses server IP from localStorage
 * - For Web: Uses current window location
 */
export const getApiBaseUrl = (): string => {
  if (isCapacitor()) {
    // For Capacitor Android app - connect to server IP
    const serverHost = localStorage.getItem('vcomm_server_host') || '192.168.1.100';
    const serverPort = localStorage.getItem('vcomm_server_port') || '5000';
    // Use HTTP (not HTTPS) for local network connections
    return `http://${serverHost}:${serverPort}`;
  } else {
    // For web browser - use relative path or current origin
    return window.location.origin;
  }
};

/**
 * Fetch wrapper with automatic base URL injection
 */
export const apiFetch = async (endpoint: string, options?: RequestInit): Promise<Response> => {
  const baseUrl = getApiBaseUrl();
  const url = endpoint.startsWith('/') ? `${baseUrl}${endpoint}` : `${baseUrl}/${endpoint}`;
  
  console.log(`[API] Fetching: ${url}`);
  
  // Get session token from localStorage for mobile app
  const sessionToken = localStorage.getItem('vcomm_session_token');
  
  console.log(`[API] Session token exists: ${!!sessionToken}`);
  if (sessionToken) {
    console.log(`[API] Session token value: ${sessionToken.substring(0, 20)}...`);
  }
  
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string> || {}),
  };
  
  // Send session token via header for mobile app
  if (sessionToken) {
    headers['X-Session-Token'] = sessionToken;
    console.log(`[API] Added X-Session-Token header`);
  } else {
    console.log(`[API] ⚠️ No session token found in localStorage!`);
  }
  
  return fetch(url, {
    ...options,
    headers,
    credentials: 'include', // Important for session cookies
  });
};

/**
 * Type-safe API fetch with JSON response
 */
export const apiRequest = async <T = any>(
  endpoint: string, 
  options?: RequestInit
): Promise<T> => {
  const response = await apiFetch(endpoint, options);
  
  if (!response.ok) {
    let errorMessage = `Request failed: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorMessage;
    } catch {
      // If response is not JSON, use status text
      errorMessage = response.statusText || errorMessage;
    }
    throw new Error(errorMessage);
  }
  
  return response.json();
};
