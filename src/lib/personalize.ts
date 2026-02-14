import Personalize from '@contentstack/personalize-edge-sdk';

const PROJECT_UID = import.meta.env.VITE_CONTENTSTACK_PERSONALIZE_PROJECT_ID;
const PERSONALIZE_ENABLED = import.meta.env.VITE_CONTENTSTACK_PERSONALIZE_ENABLED === 'true';

const DEBUG_MODE = import.meta.env.DEV || import.meta.env.VITE_DEBUG === 'true';

let personalizeInstance: any = null;

/**
 * Initialize Personalize SDK
 * Following Contentstack documentation: https://www.contentstack.com/docs/personalize/setup-nextjs-website-with-personalize-vercel
 */
export const initPersonalize = async (): Promise<any | null> => {
  if (!PERSONALIZE_ENABLED) {
    if (DEBUG_MODE) {
      console.log('🎯 Personalize: Disabled (VITE_CONTENTSTACK_PERSONALIZE_ENABLED is not true)');
    }
    return null;
  }

  if (!PROJECT_UID) {
    if (DEBUG_MODE) {
      console.warn('🎯 Personalize: Project UID not configured');
    }
    return null;
  }

  // Check if SDK is already initialized
  if (Personalize.getInitializationStatus()) {
    if (DEBUG_MODE) {
      console.log('🎯 Personalize SDK already initialized');
    }
    return personalizeInstance;
  }

  try {
    if (DEBUG_MODE) {
      console.log('🎯 Initializing Personalize SDK...');
      console.log(`   Project UID: ${PROJECT_UID}`);
    }

    // Initialize Personalize SDK for browser environment
    // According to docs: For browser environments, initialize without request object
    personalizeInstance = await Personalize.init(PROJECT_UID, {
      userId: undefined, // Optional - can be set if you have user ID
    });

    // Set user attributes for audience matching
    // The audiences use date-based matching, so we set the current date
    await personalizeInstance.set({
      date: new Date().toISOString(),
    });

    if (DEBUG_MODE) {
      console.log('✅ Personalize SDK initialized');
      console.log(`   Active experiences:`, personalizeInstance.getExperiences());
      console.log(`   Variant aliases:`, personalizeInstance.getVariantAliases());
    }

    return personalizeInstance;
  } catch (error: any) {
    console.error('❌ Error initializing Personalize SDK:', error.message);
    return null;
  }
};

/**
 * Get variant aliases from Personalize SDK
 * Following Contentstack documentation: https://www.contentstack.com/docs/personalize/setup-nextjs-website-with-personalize-vercel
 * 
 * This function follows the documentation pattern:
 * 1. Gets variant parameter from SDK (or URL query param like Next.js middleware)
 * 2. Converts variant parameter to variant aliases using Personalize.variantParamToVariantAliases()
 * 3. Returns variant aliases that can be used with Contentstack Delivery API .variants() method
 */
export const getVariantAliases = async (): Promise<string[] | null> => {
  if (!PERSONALIZE_ENABLED || !PROJECT_UID) {
    return null;
  }

  try {
    const personalize = await initPersonalize();
    if (!personalize) {
      return null;
    }

    if (DEBUG_MODE) {
      console.log('🎯 Getting variant aliases from Personalize SDK...');
    }

    // Method 1: Check URL for variant parameter (like Next.js middleware does)
    // This allows variant param to be passed via URL query string: ?personalize_variants=0_0,1_0
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const variantParamFromUrl = urlParams.get(personalize.VARIANT_QUERY_PARAM);
      
      if (variantParamFromUrl) {
        if (DEBUG_MODE) {
          console.log(`   Found variant param in URL: ${variantParamFromUrl}`);
        }
        // Convert variant parameter to variant aliases (as per documentation)
        const aliases = Personalize.variantParamToVariantAliases(variantParamFromUrl);
        if (aliases && aliases.length > 0) {
          if (DEBUG_MODE) {
            console.log(`   Converted to variant aliases: ${aliases.join(', ')}`);
          }
          return aliases;
        }
      }
    }

    // Method 2: Get variant parameter from SDK and convert to aliases
    const variantParam = personalize.getVariantParam();
    
    if (variantParam) {
      if (DEBUG_MODE) {
        console.log(`   Variant param from SDK: ${variantParam}`);
      }
      // Convert variant parameter to variant aliases (as per documentation)
      const aliases = Personalize.variantParamToVariantAliases(variantParam);
      if (aliases && aliases.length > 0) {
        if (DEBUG_MODE) {
          console.log(`   Converted to variant aliases: ${aliases.join(', ')}`);
        }
        return aliases;
      }
    }

    // Method 3: Directly get variant aliases (fallback if variant param not available)
    const variantAliases = personalize.getVariantAliases();
    
    if (DEBUG_MODE) {
      console.log('   Direct variant aliases from SDK:', variantAliases);
      console.log('   Active experiences:', personalize.getExperiences());
    }

    if (variantAliases && variantAliases.length > 0) {
      return variantAliases;
    }

    return null;
  } catch (error: any) {
    console.error('❌ Error getting variant aliases:', error.message);
    return null;
  }
};

/**
 * Get variant parameter from Personalize SDK
 * This can be used to convert to variant aliases
 */
export const getVariantParam = async (): Promise<string | null> => {
  if (!PERSONALIZE_ENABLED || !PROJECT_UID) {
    return null;
  }

  try {
    const personalize = await initPersonalize();
    if (!personalize) {
      return null;
    }

    const variantParam = personalize.getVariantParam();
    
    if (DEBUG_MODE) {
      console.log('🎯 Variant parameter:', variantParam);
    }

    return variantParam || null;
  } catch (error: any) {
    console.error('❌ Error getting variant parameter:', error.message);
    return null;
  }
};

/**
 * Convert variant parameter to variant aliases
 * Following Contentstack documentation pattern
 */
export const variantParamToVariantAliases = (variantParam: string): string[] => {
  try {
    // Use Personalize SDK's utility method to convert variant param to aliases
    return Personalize.variantParamToVariantAliases(variantParam);
  } catch (error: any) {
    console.error('❌ Error converting variant param to aliases:', error.message);
    return [];
  }
};

/**
 * Track impressions for personalized variants
 * 
 * According to Contentstack documentation:
 * https://www.contentstack.com/docs/developers/sdks/personalize-edge-sdk/javascript/reference
 * 
 * The triggerImpressions() method should be called on the SDK instance (not as global function).
 * It accepts either experienceShortUids or variant aliases.
 * 
 * @param variantAliases - Array of variant aliases that were displayed (e.g., ['cs_personalize_a_0'])
 * @returns Promise that resolves when impression is tracked
 */
export const trackImpressions = async (
  variantAliases: string[] | null
): Promise<void> => {
  if (!PERSONALIZE_ENABLED || !PROJECT_UID) {
    if (DEBUG_MODE) {
      console.log('ℹ️  Personalize disabled, skipping impression tracking');
    }
    return;
  }

  if (!variantAliases || variantAliases.length === 0) {
    if (DEBUG_MODE) {
      console.log('ℹ️  No variant aliases to track impressions for');
    }
    return;
  }

  try {
    const personalize = await initPersonalize();
    if (!personalize) {
      if (DEBUG_MODE) {
        console.warn('⚠️  Personalize SDK not initialized, cannot track impressions');
      }
      return;
    }

    if (DEBUG_MODE) {
      console.log('📊 Tracking impressions for variants:', variantAliases);
    }

    // Use SDK instance method triggerImpressions() with variant aliases
    // According to docs: triggerImpressions({ aliases: ['cs_personalize_a_0', 'cs_personalize_b_1'] })
    await personalize.triggerImpressions({ aliases: variantAliases });

    if (DEBUG_MODE) {
      console.log('✅ Impressions tracked successfully');
      console.log(`   Tracked ${variantAliases.length} variant(s): ${variantAliases.join(', ')}`);
    }
  } catch (error: any) {
    console.error('❌ Error tracking impressions:', error.message);
    // Don't throw - impression tracking failure shouldn't break the app
    if (DEBUG_MODE && error.stack) {
      console.error('Stack:', error.stack);
    }
  }
};

/**
 * Track impression for a specific experience
 * 
 * @param experienceShortUid - The short UID of the experience (e.g., 'a', 'b')
 * @returns Promise that resolves when impression is tracked
 */
export const trackImpression = async (
  experienceShortUid: string
): Promise<void> => {
  if (!PERSONALIZE_ENABLED || !PROJECT_UID) {
    return;
  }

  if (!experienceShortUid) {
    if (DEBUG_MODE) {
      console.warn('⚠️  No experience short UID provided for impression tracking');
    }
    return;
  }

  try {
    const personalize = await initPersonalize();
    if (!personalize) {
      return;
    }

    if (DEBUG_MODE) {
      console.log(`📊 Tracking impression for experience: ${experienceShortUid}`);
    }

    // Use SDK instance method triggerImpression() with experience short UID
    await personalize.triggerImpression(experienceShortUid);

    if (DEBUG_MODE) {
      console.log(`✅ Impression tracked for experience: ${experienceShortUid}`);
    }
  } catch (error: any) {
    console.error('❌ Error tracking impression:', error.message);
  }
};

/**
 * Track conversion events
 * 
 * @param eventKey - Event key defined in Personalize Events module
 * @returns Promise that resolves when event is tracked
 */
export const trackConversion = async (eventKey: string): Promise<void> => {
  if (!PERSONALIZE_ENABLED || !PROJECT_UID) {
    return;
  }

  if (!eventKey) {
    if (DEBUG_MODE) {
      console.warn('⚠️  No event key provided for conversion tracking');
    }
    return;
  }

  try {
    const personalize = await initPersonalize();
    if (!personalize) {
      return;
    }

    if (DEBUG_MODE) {
      console.log(`🎯 Tracking conversion event: ${eventKey}`);
    }

    // Use SDK instance method triggerEvent() with event key
    await personalize.triggerEvent(eventKey);

    if (DEBUG_MODE) {
      console.log(`✅ Conversion event tracked: ${eventKey}`);
    }
  } catch (error: any) {
    console.error('❌ Error tracking conversion:', error.message);
  }
};

