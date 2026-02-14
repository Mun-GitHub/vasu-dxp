import contentstack from 'contentstack';
import { initLivePreview } from './live-preview';

const API_KEY = import.meta.env.VITE_CONTENTSTACK_API_KEY;
const DELIVERY_TOKEN = import.meta.env.VITE_CONTENTSTACK_DELIVERY_TOKEN;
const ENVIRONMENT = import.meta.env.VITE_CONTENTSTACK_ENVIRONMENT;
const LIVE_PREVIEW_TOKEN = import.meta.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN;
const IS_LIVE_PREVIEW = import.meta.env.VITE_CONTENTSTACK_IS_LIVE_PREVIEW === 'true';
const BRANCH = import.meta.env.VITE_CONTENTSTACK_BRANCH;
const REGION = import.meta.env.VITE_CONTENTSTACK_REGION;
const HOST_ENV = import.meta.env.VITE_CONTENTSTACK_HOST_ENV;
const NONPROD_HOST_ENVS = ["dev9", "dev14"] as const;


// Debug mode: Use DEV mode (automatic) or custom VITE_DEBUG flag
// Set VITE_DEBUG=true in variables file to enable debug logs even in production builds
const DEBUG_MODE = import.meta.env.DEV || import.meta.env.VITE_DEBUG === 'true';

// Debug logging (only in development or when VITE_DEBUG=true)
if (DEBUG_MODE) {
    console.log('Contentstack Config:', {
        hasApiKey: !!API_KEY,
        apiKeyLength: API_KEY?.length || 0,
        hasDeliveryToken: !!DELIVERY_TOKEN,
        deliveryTokenLength: DELIVERY_TOKEN?.length || 0,
        environment: ENVIRONMENT,
        hasLivePreviewToken: !!LIVE_PREVIEW_TOKEN,
        isLivePreview: IS_LIVE_PREVIEW,
        debugMode: DEBUG_MODE,
    });
}

if (!API_KEY || !DELIVERY_TOKEN) {
    console.error('Missing Contentstack API Credentials');
    console.error('API_KEY:', API_KEY ? 'Set' : 'Missing');
    console.error('DELIVERY_TOKEN:', DELIVERY_TOKEN ? 'Set' : 'Missing');
    console.error('Please ensure .env file exists with VITE_CONTENTSTACK_API_KEY and VITE_CONTENTSTACK_DELIVERY_TOKEN');
}
const getModifiedHost = (baseHost: string, hostEnv?: string) => {
    if (hostEnv && NONPROD_HOST_ENVS.includes(hostEnv as (typeof NONPROD_HOST_ENVS)[number])) {
      const [subdomain] = baseHost.split(".");
      return `${hostEnv}-${subdomain}.csnonprod.com`;
    }
    return baseHost;
  };
const getHostByRegion = (region: string, hostEnv?: string) => {
    let baseHost: string;
    switch (region) {
      case "US":
        baseHost = "cdn.contentstack.io";
        break;
      case "EU":
        baseHost = "eu-cdn.contentstack.com";
        break;
      case "AZURE_NA":
        baseHost = "azure-na-cdn.contentstack.com";
        break;
      case "AZURE_EU":
        baseHost = "azure-eu-cdn.contentstack.com";
        break;
      case "GCP_NA":
        baseHost = "gcp-na-api.contentstack.com";
        break;
      default:      
        baseHost = "cdn.contentstack.io";
    }
    return getModifiedHost(baseHost, hostEnv);
  };

/**
 * Check if we're currently in Live Preview mode
 * Since URL parameters may not be present, we use a more lenient approach:
 * 1. Check URL parameters and hash (if present)
 * 2. Check for Live Preview token presence (if token exists, likely in Live Preview)
 * 3. Check for Contentstack-injected DOM elements (edit buttons, etc.)
 * 4. Check window properties set by Contentstack SDK
 */
const isLivePreviewMode = (): boolean => {
    return IS_LIVE_PREVIEW;
};

/**
 * Get the appropriate Stack instance based on current mode
 * - In Live Preview mode: uses LIVE_PREVIEW_ENV environment
 * - In production: uses ENVIRONMENT (dxpprod)
 */
const getStack = (): ReturnType<typeof contentstack.Stack> => {
    const inLivePreview = isLivePreviewMode();
    const environment = ENVIRONMENT;
    
    // Only enable Live Preview config when in Live Preview mode
    const livePreviewConfig = inLivePreview ? {
        enable: true,
        preview_token: LIVE_PREVIEW_TOKEN,
        host: 'rest-preview.contentstack.com'
    } : undefined;

    if (DEBUG_MODE) {
        console.log(`📦 Stack environment: ${environment} (Live Preview mode: ${inLivePreview})`);
        console.log(`📦 livePreviewConfig:`, livePreviewConfig);
    }

    const stackInstance = contentstack.Stack({
        api_key: API_KEY,
        delivery_token: DELIVERY_TOKEN,
        environment: environment,
        live_preview: livePreviewConfig,
    });
    // When served from localhost (dev or preview), configure the SDK to route requests
    // through the Vite proxy so we avoid CORS (dev9 CDN blocks the X-User-Agent header).
    // The SDK builds URLs as: protocol://host:port/v3/...
    const isLocalhost =
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (isLocalhost) {
        stackInstance.setProtocol(window.location.protocol === 'https:' ? 'https' : 'http');
        stackInstance.setHost(window.location.hostname);
        stackInstance.setPort(Number(window.location.port) || (window.location.protocol === 'https:' ? 443 : 80));
    } else {
        stackInstance.setHost(getHostByRegion(REGION as string, HOST_ENV as string));
    }
    return stackInstance;
};
const stack: ReturnType<typeof contentstack.Stack> = getStack();
initLivePreview(stack);
// Export Stack - created at module load (may use wrong environment initially)
// Note: getEntryByUrl calls getStack() fresh each time to ensure correct environment
export const Stack = stack;



export const getEntryByUrl = async (contentTypeUid: string, url: string, references: string[] = [], _fallbackToProd: boolean = true, variantAliases?: string[]) => {
    return new Promise((resolve, reject) => {
        // Determine environment BEFORE creating Stack to ensure correct Stack config
        const inLivePreview = IS_LIVE_PREVIEW;
        const env = ENVIRONMENT;
        
        // Always log in dev mode to debug environment selection
        if (DEBUG_MODE) {
            console.log(`🔍 Fetching entry - Environment selection:`);
            console.log(`   isLivePreviewMode(): ${inLivePreview}`);
            // console.log(`   LIVE_PREVIEW_ENV: ${ENVIRONMENT}`);
            console.log(`   ENVIRONMENT: ${ENVIRONMENT}`);
            console.log(`   Selected environment: ${env}`);
            console.log(`   URL params: ${window.location.search}`);
            if (variantAliases && variantAliases.length > 0) {
                console.log(`   Using variant aliases: ${variantAliases.join(', ')}`);
            }
        }
        
        const query = stack.ContentType(contentTypeUid).Query();
        
        // Set environment parameter FIRST, before any other query operations
        // This ensures the environment is set correctly in the API URL
        query.addParam('environment', env);
        
        query.where('url', url);
        if (references.length > 0) {
            query.includeReference(references);
        }
        
        // Find the entry first to get the entry UID
        query.toJSON()
            .find()
            .then(
                async (result) => {
                    if (result && result[0] && result[0].length > 0) {
                        let entry = result[0][0];
                        
                        // If variant aliases are provided, fetch the variant entry FIRST
                        // Following Contentstack documentation: https://www.contentstack.com/docs/personalize/setup-nextjs-website-with-personalize-vercel
                        if (variantAliases && variantAliases.length > 0 && entry.uid) {
                            const variantAliasString = variantAliases.join(',');
                            try {
                                if (DEBUG_MODE) {
                                    console.log(`🎯 Fetching personalized variant with aliases: ${variantAliasString}`);
                                }
                                
                                // Fetch entry with variant aliases using Contentstack Delivery API
                                // According to Contentstack docs, variant aliases are passed as a query parameter
                                // Use Query API instead of Entry API to support query parameters
                                const variantQuery = stack.ContentType(contentTypeUid).Query();
                                
                                // Set environment parameter
                                variantQuery.addParam('environment', env);
                                
                                // Query by entry UID
                                variantQuery.where('uid', entry.uid);
                                
                                // Add variants as query parameter (standard Contentstack API approach)
                                variantQuery.variants(variantAliasString);
                                
                                // Include references if provided
                                if (references.length > 0) {
                                    variantQuery.includeReference(references);
                                }
                                
                                // Fetch the variant entry using Query API
                                const variantEntry = await new Promise((resolveVariant, rejectVariant) => {
                                    variantQuery.toJSON()
                                        .find()
                                        .then((result: any) => {
                                            // Query.find() returns array of arrays, get first entry
                                            if (result && result[0] && result[0].length > 0) {
                                                resolveVariant(result[0][0]);
                                            } else {
                                                rejectVariant(new Error('Variant entry not found'));
                                            }
                                        })
                                        .catch((error: any) => {
                                            rejectVariant(error);
                                        });
                                });
                                
                                if (variantEntry && DEBUG_MODE) {
                                    console.log('✅ Personalized variant entry fetched successfully');
                                    console.log('   Variant entry UID:', (variantEntry as any).uid);
                                }
                                
                                if (variantEntry) {
                                    // Resolve with variant entry immediately
                                    resolve(variantEntry);
                                    return;
                                }
                            } catch (variantError: any) {
                                if (DEBUG_MODE) {
                                    console.warn('⚠️ Could not fetch variant, using base entry');
                                    console.warn('   Error message:', variantError.message);
                                    console.warn('   Error stack:', variantError.stack);
                                    console.warn('   Full error:', variantError);
                                    console.warn('   Variant aliases attempted:', variantAliasString || variantAliases.join(','));
                                }
                                // Fallback to base entry if variant fetch fails
                            }
                        }
                        
                        // Note: Live Edit tags are added by addLiveEditTags function
                        // The Live Preview Utils SDK handles the real-time connection
                        
                        // Resolve with base entry (if no variants or variant fetch failed)
                        if (DEBUG_MODE) {
                            console.log('📄 Using base entry (no variants or variant fetch failed)');
                        }
                        resolve(entry);
                    } else {
                        reject(new Error(`No entry found for contentType "${contentTypeUid}" with url "${url}"`));
                    }
                },
                (error) => {
                    console.error('Contentstack API Error:', error);
                    reject(error);
                }
            );
    });
};

// Try multiple content type names as fallback
export const getEntryByUrlWithFallback = async (contentTypeUids: string[], url: string, references: string[] = [], variantAliases?: string[]) => {
    let lastError: any = null;
    
    for (const contentTypeUid of contentTypeUids) {
        try {
            const entry = await getEntryByUrl(contentTypeUid, url, references, true, variantAliases);
            if (entry) {
                console.log(`✓ Found entry using content type: ${contentTypeUid}`);
                return entry;
            }
        } catch (error: any) {
            console.log(`✗ Failed to fetch from ${contentTypeUid}:`, error.message || error);
            lastError = error;
            // Continue to next content type
        }
    }
    
    // If all failed, throw the last error with helpful message
    throw new Error( 
        `No entry found in any of the content types: ${contentTypeUids.join(', ')}. ` +
        `Last error: ${lastError?.message || 'Unknown error'}`
    );
};
