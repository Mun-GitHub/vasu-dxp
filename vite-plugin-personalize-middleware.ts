/**
 * Vite Plugin for Personalize Middleware
 * Mimics Next.js middleware behavior for Personalize Edge SDK
 * Based on: https://www.contentstack.com/docs/personalize/setup-nextjs-website-with-personalize-vercel
 */

import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import Personalize from '@contentstack/personalize-edge-sdk';

interface PersonalizeMiddlewareOptions {
  projectUid?: string;
  edgeApiUrl?: string;
}

/**
 * Create a mock NextRequest-like object from Node.js IncomingMessage
 * This allows the Personalize Edge SDK to work with Vite's dev server
 */
function createMockRequest(req: IncomingMessage, baseUrl: string): any {
  const url = new URL(req.url || '/', baseUrl);
  
  // Extract headers
  const headers = new Headers();
  Object.keys(req.headers).forEach((key) => {
    const value = req.headers[key];
    if (value) {
      if (Array.isArray(value)) {
        value.forEach((v) => headers.append(key, v));
      } else {
        headers.set(key, value);
      }
    }
  });

  // Extract cookies
  const cookieHeader = req.headers.cookie || '';
  const cookies: Record<string, string> = {};
  cookieHeader.split(';').forEach((cookie) => {
    const [key, value] = cookie.trim().split('=');
    if (key && value) {
      cookies[key] = value;
    }
  });

  return {
    url: url.toString(),
    headers,
    cookies,
    method: req.method || 'GET',
    // Add other properties that Personalize SDK might need
    ip: req.socket.remoteAddress,
    userAgent: req.headers['user-agent'] || '',
  };
}

export function personalizeMiddleware(options: PersonalizeMiddlewareOptions = {}): Plugin {
  const projectUid = options.projectUid || process.env.VITE_CONTENTSTACK_PERSONALIZE_PROJECT_ID;
  const edgeApiUrl = options.edgeApiUrl || process.env.CONTENTSTACK_PERSONALIZE_EDGE_API_URL;

  if (!projectUid) {
    console.warn('⚠️  Personalize middleware: Project UID not configured. Middleware will be disabled.');
    return {
      name: 'personalize-middleware',
      configureServer() {
        // No-op if not configured
      },
    };
  }

  return {
    name: 'personalize-middleware',
    configureServer(server) {
      // Set custom edge API URL if provided
      if (edgeApiUrl) {
        Personalize.setEdgeApiUrl(edgeApiUrl);
        console.log(`✓ Personalize middleware: Using custom Edge API URL: ${edgeApiUrl}`);
      }

      // Add middleware to intercept all requests
      server.middlewares.use(async (req: IncomingMessage, _res: ServerResponse, next: () => void) => {
        try {
          // Skip middleware for:
          // - Static assets (JS, CSS, images, etc.)
          // - Vite HMR requests
          // - API routes (if any)
          const url = req.url || '/';
          if (
            url.startsWith('/@') ||
            url.startsWith('/node_modules') ||
            url.match(/\.(js|css|ts|tsx|json|svg|png|jpg|jpeg|gif|ico|woff|woff2|ttf|eot)$/) ||
            url.startsWith('/api/')
          ) {
            return next();
          }

          // Get the base URL for constructing full URL
          const protocol = req.headers['x-forwarded-proto'] || 'http';
          const host = req.headers.host || 'localhost:5173';
          const baseUrl = `${protocol}://${host}`;

          // Create mock request object compatible with Personalize SDK
          const mockRequest = createMockRequest(req, baseUrl);

          // Initialize Personalize SDK with the request
          // This extracts user context and fetches User Manifest from Personalize Edge API
          const personalizeSdk = await Personalize.init(projectUid, {
            request: mockRequest,
          });

          // Get the variant parameter from the SDK
          const variantParam = personalizeSdk.getVariantParam();

          if (variantParam) {
            // Parse the current URL
            const parsedUrl = new URL(url, baseUrl);

            // Set the variant parameter as a query param in the URL
            // This matches the Next.js middleware behavior
            parsedUrl.searchParams.set(personalizeSdk.VARIANT_QUERY_PARAM, variantParam);

            // Rewrite the request URL with the variant parameter
            req.url = parsedUrl.pathname + parsedUrl.search;

            console.log(`🎯 Personalize middleware: Added variant param to ${url} -> ${req.url}`);
          }

          // Continue with the request
          next();
        } catch (error: any) {
          // If Personalize middleware fails, continue without it
          console.warn('⚠️  Personalize middleware error:', error.message);
          next();
        }
      });

      console.log('✓ Personalize middleware: Enabled');
      console.log(`   Project UID: ${projectUid}`);
      if (edgeApiUrl) {
        console.log(`   Edge API URL: ${edgeApiUrl}`);
      }
    },
  };
}

