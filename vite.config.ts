import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { personalizeMiddleware } from './vite-plugin-personalize-middleware'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Always load from variables file (for both dev and preview)
  const variablesPath = path.resolve(process.cwd(), 'variables')
  
  if (fs.existsSync(variablesPath)) {
    try {
      const variablesContent = fs.readFileSync(variablesPath, 'utf-8')
      const lines = variablesContent.split('\n').filter(line => line.trim() && !line.startsWith('#'))
      
      lines.forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/)
        if (match) {
          const key = match[1].trim()
          const value = match[2].trim()
          // Set in process.env so loadEnv can pick it up
          // Also handle CONTENTSTACK_LIVEPREVIEWTOKEN -> VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN mapping
          if (!process.env[key]) {
            process.env[key] = value
          }
          // Map CONTENTSTACK_LIVEPREVIEWTOKEN to VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN
          if (key === 'CONTENTSTACK_LIVEPREVIEWTOKEN' && !process.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN) {
            process.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN = value
          }
        }
      })
      console.log('✓ Loaded environment variables from variables file')
    } catch (error) {
      console.warn('Could not load variables file:', error)
    }
  }
  
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, process.cwd(), '')

  // Compute Contentstack CDN host for dev proxy (avoids CORS: x-user-agent not allowed by dev9 CDN)
  const region = env.VITE_CONTENTSTACK_REGION || process.env.VITE_CONTENTSTACK_REGION || 'US'
  const hostEnv = env.VITE_CONTENTSTACK_HOST_ENV || process.env.VITE_CONTENTSTACK_HOST_ENV
  const regionBase: Record<string, string> = {
    US: 'cdn.contentstack.io',
    EU: 'eu-cdn.contentstack.com',
    AZURE_NA: 'azure-na-cdn.contentstack.com',
    AZURE_EU: 'azure-eu-cdn.contentstack.com',
    GCP_NA: 'gcp-na-api.contentstack.com',
  }
  let cdnHost = regionBase[region] || 'cdn.contentstack.io'
  if (hostEnv && ['dev9', 'dev14'].includes(hostEnv)) {
    const subdomain = cdnHost.split('.')[0]
    cdnHost = `${hostEnv}-${subdomain}.csnonprod.com`
  }
  const contentstackCdnOrigin = `https://${cdnHost}`

  return {
    plugins: [
      react(),
      personalizeMiddleware({
        projectUid: env.VITE_CONTENTSTACK_PERSONALIZE_PROJECT_ID || process.env.VITE_CONTENTSTACK_PERSONALIZE_PROJECT_ID,
        edgeApiUrl: env.CONTENTSTACK_PERSONALIZE_EDGE_API_URL || process.env.CONTENTSTACK_PERSONALIZE_EDGE_API_URL,
      }),
    ],
    server: {
      host: '0.0.0.0', // Listen on all network interfaces
      port: 5173,
      strictPort: false, // Allow Vite to try the next available port if 5173 is taken
      open: false, // Don't auto-open browser
      proxy: {
        // Proxy Contentstack Delivery API in dev to avoid CORS (dev9 CDN blocks X-User-Agent header)
        '/v3': {
          target: contentstackCdnOrigin,
          changeOrigin: true,
          secure: true,
        },
      },
    },
    preview: {
      host: '0.0.0.0', // Also expose preview server to network
      port: 4173,
      strictPort: false,
      proxy: {
        // Same proxy for preview to avoid CORS
        '/v3': {
          target: contentstackCdnOrigin,
          changeOrigin: true,
          secure: true,
        },
      },
    },
    define: {
      // Explicitly define env vars to ensure they're available
      'import.meta.env.VITE_CONTENTSTACK_API_KEY': JSON.stringify(
        env.VITE_CONTENTSTACK_API_KEY || process.env.VITE_CONTENTSTACK_API_KEY || ''
      ),
      'import.meta.env.VITE_CONTENTSTACK_DELIVERY_TOKEN': JSON.stringify(
        env.VITE_CONTENTSTACK_DELIVERY_TOKEN || process.env.VITE_CONTENTSTACK_DELIVERY_TOKEN || ''
      ),
      'import.meta.env.VITE_CONTENTSTACK_ENVIRONMENT': JSON.stringify(
        env.VITE_CONTENTSTACK_ENVIRONMENT || process.env.VITE_CONTENTSTACK_ENVIRONMENT || 'dxpprod'
      ),
      'import.meta.env.VITE_CONTENTSTACK_LIVE_PREVIEW_ENVIRONMENT': JSON.stringify(
        env.VITE_CONTENTSTACK_LIVE_PREVIEW_ENVIRONMENT || process.env.VITE_CONTENTSTACK_LIVE_PREVIEW_ENVIRONMENT || 'livepreview'
      ),
      'import.meta.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN': JSON.stringify(
        env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN || process.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN || process.env.CONTENTSTACK_LIVEPREVIEWTOKEN || ''
      ),
    },
  }
})
