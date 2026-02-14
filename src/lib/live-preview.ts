import ContentstackLivePreview from '@contentstack/live-preview-utils';
import contentstack from 'contentstack';
const IS_LIVE_PREVIEW = import.meta.env.VITE_CONTENTSTACK_IS_LIVE_PREVIEW === 'true';
const LIVE_PREVIEW_TOKEN = import.meta.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN;
const API_KEY = import.meta.env.VITE_CONTENTSTACK_API_KEY;
const ENVIRONMENT = import.meta.env.VITE_CONTENTSTACK_ENVIRONMENT;
// const LIVE_PREVIEW_ENV = import.meta.env.VITE_CONTENTSTACK_LIVE_PREVIEW_ENVIRONMENT; // Not currently used
        
/**
 * Initialize Live Preview for Contentstack
 * This enables real-time content updates when editing in Contentstack UI
 * Documentation: https://www.contentstack.com/docs/developers/set-up-live-preview
 */
/**
 * Check if we're currently in Live Preview mode
 * Since URL parameters may not be present, we use a more lenient approach:
 * 1. Check URL parameters and hash (if present)
 * 2. Check for Live Preview token presence (if token exists, likely in Live Preview)
 * 3. Check for Contentstack-injected DOM elements (edit buttons, etc.)
 * 4. Check window properties set by Contentstack SDK
 */
export const isLivePreviewMode = (): boolean => {
  return IS_LIVE_PREVIEW;
};

export const initLivePreview = (
   stackSDK: contentstack.Stack
) => {

    // Check if we're in Live Preview mode
    const inLivePreview = isLivePreviewMode();
    if (!inLivePreview) {
        // Not in Live Preview mode - explicitly disable edit buttons
        if (import.meta.env.DEV) {
            console.log('🚫 Not in Live Preview mode - disabling edit buttons');
            console.log(`   Current URL: ${window.location.href}`);
            console.log(`   URL params: ${window.location.search}`);
        }
       
        return;
    }

  
    if (!LIVE_PREVIEW_TOKEN || !API_KEY) {
        if (import.meta.env.DEV) {
            console.warn('Live Preview token or API key not found. Live Preview will not be available.');
            console.warn('Add CONTENTSTACK_LIVEPREVIEWTOKEN and VITE_CONTENTSTACK_API_KEY to your variables file.');
        }
        return;
    }

    try {
        // Initialize Live Preview SDK
        // According to Contentstack docs: https://www.contentstack.com/docs/developers/set-up-live-preview
        // The SDK needs stackDetails with apiKey, live_preview_token, and environment
        // Use Live Preview specific environment, fallback to 'livepreview'
        
        // Initialize Live Preview SDK
        // The SDK automatically detects VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN from environment
        // According to Contentstack docs, only apiKey and environment are required in stackDetails
        ContentstackLivePreview.init({
            ssr: false,
            stackSdk: stackSDK,
            stackDetails: {
                apiKey: API_KEY,
                environment: ENVIRONMENT, // Use 'livepreview' environment for Live Preview
            },
            // Enable Edit button - this allows clicking on content to jump to fields
            editButton: {
                enable: true,
            },
        } as any); // Type assertion needed as SDK types may not include all properties

      

        // Enable Live Edit - this allows clicking on content to jump to fields
        // The SDK automatically handles Live Edit when data-cslp tags are present
        if (import.meta.env.DEV) {
            console.log('✓ Live Preview initialized');
            //console.log(`   Content Type: ${contentTypeUid}`);
           // console.log(`   Entry UID: ${entryUid}`);
            //console.log(`   Locale: ${locale}`);
            console.log(`   Environment: ${ENVIRONMENT}`);
            console.log(`   Live Edit: Enabled (requires data-cslp tags on elements)`);
            console.log(`   Edit Button: Enabled`);
            console.log(`   Make sure your HTML elements have data-cslp attributes`);
        }
    } catch (error) {
        console.error('Error initializing Live Preview:', error);
    }
};

export const onEntryChange = (callback: () => void) => {
    // Subscribe to entry changes for real-time updates
    ContentstackLivePreview.onEntryChange(() => {
        console.log('Live Preview: Entry changed, refetching...');
        callback();
    });
};

/**
 * Get Live Edit tag for a specific field
 * Format: data-cslp={contentTypeUid}.{entryUid}.{locale}.{fieldPath}
 */
export const getLiveEditTag = (
    contentTypeUid: string,
    entryUid: string,
    locale: string,
    fieldPath: string
): string => {
    return `${contentTypeUid}.${entryUid}.${locale}.${fieldPath}`;
};

/**
 * Add Live Edit tags to content using Contentstack's addEditableTags() method
 * This follows the official Contentstack documentation:
 * https://www.contentstack.com/docs/developers/set-up-live-preview/set-up-live-edit-tags-for-entries-with-rest
 * 
 * The method adds a '$' key at each level with the edit tag path in object format for React
 */
export const addLiveEditTags = (entry: any, contentTypeUid: string) => {
    if (!entry || typeof window === 'undefined') return entry;

    // Only add Live Edit tags if we're in Live Preview mode
    if (!isLivePreviewMode()) {
        // Not in Live Preview mode, don't add tags
        return entry;
    }

    const LIVE_PREVIEW_TOKEN = import.meta.env.VITE_CONTENTSTACK_LIVE_PREVIEW_TOKEN;
    if (!LIVE_PREVIEW_TOKEN) return entry;

    try {
        const locale = entry.locale || 'en-us';
        const ctUid = entry._content_type_uid || contentTypeUid;

        // Use Contentstack's addEditableTags() method if available
        // According to docs: https://www.contentstack.com/docs/developers/set-up-live-preview/set-up-live-edit-tags-for-entries-with-rest
        // The method is available from Contentstack.Utils.addEditableTags or from @contentstack/utils package
        const entryUid = entry.uid;
        if (!entryUid || !ctUid) return entry;

        // Use addEditableTags from Contentstack Utils
        // According to docs: https://www.contentstack.com/docs/developers/set-up-live-preview/set-up-live-edit-tags-for-entries-with-rest
        // The method is available from contentstack.Utils.addEditableTags
        try {
            // Access addEditableTags from Contentstack Utils (using type assertion as types may not include it)
            // The method modifies the entry in place and adds '$' keys at each level
            // Format: {content_type_uid}.{entry_uid}.{locale}.{field_uid}
            // tagsAsObject: true returns tags as objects for React (can be destructured)
            // tagsAsObject: false returns tags as strings
            const Utils = contentstack.Utils as any;
            const addEditableTags = Utils?.addEditableTags;
            
            if (addEditableTags && typeof addEditableTags === 'function') {
                // Call addEditableTags with: entry, contentTypeUid, tagsAsObject, locale
                // Signature: addEditableTags(entry, contentTypeUid, tagsAsObject, locale)
                addEditableTags(entry, ctUid, true, locale); // tagsAsObject = true for React
                
                if (import.meta.env.DEV) {
                    console.log('✓ Live Edit tags added using addEditableTags()');
                    console.log('   Tags are available in entry.$ object for React destructuring');
                    console.log('   Entry structure:', {
                        hasDollarSign: !!entry.$,
                        hasComponents: !!entry.$?.components,
                        componentCount: entry.components?.length || 0
                    });
                }
                return entry;
            } else {
                throw new Error('addEditableTags is not a function');
            }
        } catch (e: any) {
            // Fall through to manual generation
            if (import.meta.env.DEV) {
                console.warn('addEditableTags() not available or failed, using manual tag generation:', e?.message || e);
            }
        }

        // Manual tag generation (fallback)
        // Create the $ object structure that addEditableTags would create
        const basePath = `${ctUid}.${entryUid}.${locale}`;
        
        // Add $ key at entry level
        if (!entry.$) entry.$ = {};
        
        // Add tags for components array (Modular Blocks)
        if (entry.components && Array.isArray(entry.components)) {
            if (!entry.$.components) entry.$.components = {};
            
            entry.components = entry.components.map((component: any, index: number) => {
                // Add $ key at component level
                if (!component.$) component.$ = {};
                
                // Tag for the component block itself
                // Format: {content_type_uid}.{entry_uid}.{locale}.components.{index}
                const componentTag = `${basePath}.components.${index}`;
                component.$['data-cslp'] = componentTag;
                entry.$.components[`components__${index}`] = { 'data-cslp': componentTag };
                
                // Add tags for nested hero block
                if (component.hero) {
                    if (!component.hero.$) component.hero.$ = {};
                    component.hero.$['data-cslp'] = `${componentTag}.hero`;
                    if (!component.$.hero) component.$.hero = {};
                    component.$.hero['data-cslp'] = `${componentTag}.hero`;
                }
                
                // Add tags for nested product_section block
                if (component.product_section) {
                    if (!component.product_section.$) component.product_section.$ = {};
                    component.product_section.$['data-cslp'] = `${componentTag}.product_section`;
                    if (!component.$.product_section) component.$.product_section = {};
                    component.$.product_section['data-cslp'] = `${componentTag}.product_section`;
                }
                
                return component;
            });
        }

        return entry;

        return entry;
    } catch (error) {
        console.error('Error adding Live Edit tags:', error);
        return entry;
    }
};

