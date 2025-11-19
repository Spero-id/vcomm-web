/**
 * Server Setup Component - DEPRECATED
 * 
 * Server URL is now configured at build time via VITE_API_URL environment variable.
 * To build for different servers, use different .env files:
 * 
 * Example .env:
 * VITE_API_URL=http://31.97.50.227:5000
 * 
 * Build command:
 * npm run build
 * 
 * This component is kept for backward compatibility but returns null.
 */
export function ServerSetup() {
  // Server configuration is now handled via environment variables at build time
  // No runtime server selection needed
  return null;
}
