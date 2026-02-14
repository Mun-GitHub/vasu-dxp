
import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Section from './components/Section';
import Footer from './components/Footer';
import type { Product } from './components/ProductCard';
import { getVariantAliases, trackImpressions, trackConversion } from './lib/personalize';
import { getEntryByUrlWithFallback } from './lib/contentstack';
import { addLiveEditTags, onEntryChange, isLivePreviewMode } from './lib/live-preview';
//import { getVariantAliases } from './lib/personalize';
//import './lib/live-preview-debug'; // Load debug utilities

function App() {
  const [pageData, setPageData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasVariantData, setHasVariantData] = useState(false);
  const [isPersonalizing, setIsPersonalizing] = useState(false);

  useEffect(() => {
    const contentTypeOptions = ['landing_page_v2', 'my_landing_page', 'landing_page'];
    let isMounted = true;
    let variantFetchTimeout: ReturnType<typeof setTimeout> | null = null;
    
    const fetchData = async (useVariants: boolean = true) => {
      try {
        console.log('🔄 Fetching page data...');
        
        // 1. Get variant aliases from Personalize SDK
        // Following Contentstack documentation: https://www.contentstack.com/docs/personalize/setup-nextjs-website-with-personalize-vercel
        let variantAliases: string[] | null = null;
        if (useVariants) {
          try {
            variantAliases = await getVariantAliases();
            if (variantAliases && variantAliases.length > 0) {
              console.log(`🎯 Personalized variant aliases found: ${variantAliases.join(', ')}`);
            } else {
              console.log('ℹ️  No personalized variant aliases found, using base entry');
            }
          } catch (personalizeError: any) {
            console.warn('⚠️  Personalization error, using base entry:', personalizeError.message);
            // Continue to fetch base entry if personalization fails
          }
        }
        
        // 2. Fetch entry with variant aliases (if available)
        // The getEntryByUrlWithFallback will use variant aliases to fetch personalized content
        const entry = await getEntryByUrlWithFallback(
          contentTypeOptions,
          '/',
          ['components.product_section.products', 'components.product_section.products.image', 'components.hero.background_image'],
          variantAliases || undefined
        );
        console.log('✅ Entry fetched successfully');
        
        if (!isMounted) return;
        
        if (!entry) {
          console.error('❌ No entry data returned');
          setError('No page data found');
          setLoading(false);
          return;
        }
        
        // 3. Add Live Edit tags
        const entryWithLiveEdit = addLiveEditTags(entry, contentTypeOptions[0]);
        
        // Check if this is a variant entry
        const isVariantEntry = variantAliases && variantAliases.length > 0;
        
        // 4. Track impressions for personalized variants
        // Track after content is fetched and ready to display
        if (isVariantEntry && variantAliases) {
          // Use setTimeout to ensure content is rendered before tracking
          // This ensures impressions are only tracked when content is actually visible
          setTimeout(() => {
            trackImpressions(variantAliases);
          }, 100);
        }
        
        // 4. If variants were not available initially, poll for them dynamically
        // This prevents the flicker of showing base entry then switching to variant
        if (useVariants && (!variantAliases || variantAliases.length === 0)) {
          console.log('⏳ No variants found initially, polling for Personalize SDK to initialize...');
          setIsPersonalizing(true);
          // Keep loading state active - don't show base entry yet
          // Clear any existing timeout
          if (variantFetchTimeout) {
            clearTimeout(variantFetchTimeout);
          }
          
          // Store base entry for fallback
          const baseEntryWithLiveEdit = addLiveEditTags(entry, contentTypeOptions[0]);
          
          // Dynamic polling: check every 25ms, max 2 seconds total (80 attempts)
          let pollAttempts = 0;
          const maxAttempts = 80; // 80 * 25ms = 2 seconds max
          const pollInterval = 25; // Check every 25ms
          
          const pollForVariants = async () => {
            if (!isMounted || pollAttempts >= maxAttempts) {
              // Max attempts reached or component unmounted
              if (isMounted && pollAttempts >= maxAttempts) {
                console.log('ℹ️  Max polling attempts reached, showing base entry');
                setIsPersonalizing(false);
                setPageData({ ...baseEntryWithLiveEdit, _timestamp: Date.now() });
                setLoading(false);
              }
              return;
            }
            
            pollAttempts++;
            console.log(`🔄 Polling for variants (attempt ${pollAttempts}/${maxAttempts})...`);
            
            try {
              const retryVariantAliases = await getVariantAliases();
              if (retryVariantAliases && retryVariantAliases.length > 0) {
                console.log(`🎯 Variants now available: ${retryVariantAliases.join(', ')}`);
                console.log('🔄 Re-fetching entry with personalized variants...');
                // Re-fetch with variants
                const variantEntry = await getEntryByUrlWithFallback(
                  contentTypeOptions,
                  '/',
                  ['components.product_section.products', 'components.product_section.products.image', 'components.hero.background_image'],
                  retryVariantAliases
                );
                if (variantEntry && isMounted) {
                  console.log('✅ Variant entry fetched, updating page with personalized content...');
                  const variantEntryWithLiveEdit = addLiveEditTags(variantEntry, contentTypeOptions[0]);
                  // Force update by creating a new object reference with timestamp
                  setPageData({ ...variantEntryWithLiveEdit, _timestamp: Date.now() });
                  setHasVariantData(true);
                  setIsPersonalizing(false);
                  setLoading(false);
                  console.log('✅ Page updated with personalized content');
                  console.log('📄 Variant entry details:', {
                    entryUid: (variantEntry as any).uid,
                    entry: (variantEntry as any),
                    entryVariants: (variantEntry as any).variants,
                    componentsCount: variantEntryWithLiveEdit.components?.length || 0
                  });
                  
                  // Track impressions for the variant that was displayed
                  // Delay to ensure content is rendered before tracking
                  setTimeout(() => {
                    trackImpressions(retryVariantAliases);
                  }, 100);
                  
                  return; // Stop polling
                }
              }
              
              // Variants not ready yet, continue polling
              variantFetchTimeout = setTimeout(pollForVariants, pollInterval);
            } catch (variantErr: any) {
              console.warn('⚠️  Error checking for variants:', variantErr.message);
              // Continue polling on error (might be transient)
              variantFetchTimeout = setTimeout(pollForVariants, pollInterval);
            }
          };
          
          // Start polling
          variantFetchTimeout = setTimeout(pollForVariants, pollInterval);
        } else {
          // Variants available immediately OR no personalization needed
          if (isVariantEntry || !hasVariantData) {
            // Log entry details for debugging
            if (import.meta.env.DEV || import.meta.env.VITE_DEBUG === 'true') {
              console.log('📄 Setting page data:', {
                entryUid: (entry as any).uid,
                hasVariants: isVariantEntry,
                variantAliases: variantAliases,
                componentsCount: entryWithLiveEdit.components?.length || 0,
                isVariantEntry: isVariantEntry,
                hasVariantData: hasVariantData
              });
            }
            
            // Force React to detect the change by creating a new object reference
            setPageData({ ...entryWithLiveEdit, _timestamp: Date.now() });
            setError(null);
            setLoading(false);
            setIsPersonalizing(false);
            
            // Track if we have variant data
            if (isVariantEntry) {
              setHasVariantData(true);
              console.log('✅ Variant data set, will not overwrite with base entry');
              
              // Track impressions for personalized variants
              // Delay to ensure content is rendered before tracking
              setTimeout(() => {
                trackImpressions(variantAliases);
              }, 100);
            }
          } else {
            console.log('⏭️  Skipping base entry update - variant data already loaded');
          }
          
          if (variantAliases && variantAliases.length > 0) {
            console.log('✅ Entry fetched with variants on first attempt');
          }
        }
      } catch (err: any) {
        if (!isMounted) return;
        console.error('❌ Error fetching page:', err);
        console.error('Error details:', {
          message: err?.message,
          stack: err?.stack,
          name: err?.name
        });
        setError(err?.message || 'Failed to load page data. Please check your Contentstack configuration.');
        setLoading(false);
      } finally {
        console.log('🏁 Fetch complete');
      }
    };
    
    // Initial fetch
    fetchData(true);
    
    // Listen for Live Preview changes
    onEntryChange(() => {
      if (isMounted) {
        fetchData(true);
      }
    });
    
    // Cleanup
    return () => {
      isMounted = false;
      if (variantFetchTimeout) {
        clearTimeout(variantFetchTimeout);
      }
    };
  }, []);

  // Track page scroll event (engagement metric)
  useEffect(() => {
    let scrollTracked = false;
    
    const handleScroll = () => {
      // Calculate scroll percentage
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollPercent = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
      
      // Track scroll event when user scrolls past 50% of the page
      if (scrollPercent >= 50 && !scrollTracked) {
        scrollTracked = true;
        trackConversion('page_scroll').then(() => {
          if (import.meta.env.DEV || import.meta.env.VITE_DEBUG === 'true') {
            console.log('📊 Page scroll tracked: page_scroll (50% threshold reached)');
          }
        }).catch((error) => {
          // Don't block if tracking fails
          console.warn('⚠️  Failed to track page scroll:', error);
        });
      }
    };

    // Add scroll listener
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Cleanup
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
          <div className="text-indigo-600 text-lg font-medium">
            {isPersonalizing ? 'Personalizing your experience...' : 'Loading...'}
          </div>
          {isPersonalizing && (
            <div className="text-gray-500 text-sm mt-2">
              Finding the perfect content for you
            </div>
          )}
        </div>
      </div>
    );
  }

  if (error || !pageData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md px-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Page not found</h1>
          {error && (
            <p className="text-red-600 mb-4">{error}</p>
          )}
            <div className="text-sm text-gray-600 space-y-2">
            <p className="font-semibold">Possible issues:</p>
            <ul className="list-disc list-inside text-left space-y-1">
              <li>Contentstack entry not found for URL "/"</li>
              <li>Content types tried: landing_page_v2, my_landing_page, landing_page</li>
              <li>Environment variables not configured</li>
              <li>Entry not published to the current environment</li>
              <li>Network connectivity issues</li>
            </ul>
            <div className="mt-4 p-3 bg-blue-50 rounded border border-blue-200">
              <p className="font-semibold text-blue-900 mb-2">Quick Fix:</p>
              <ol className="list-decimal list-inside text-left space-y-1 text-blue-800">
                <li>Run: <code className="bg-blue-100 px-1 rounded">node scripts/create-entries.js</code></li>
                <li>Then: <code className="bg-blue-100 px-1 rounded">node scripts/publish-all.js dxpprod</code></li>
                <li>Refresh this page</li>
              </ol>
              <p className="mt-2 text-xs text-blue-700">See SETUP.md for detailed instructions</p>
            </div>
            <p className="mt-4 text-xs">Check the browser console for more details.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      {(pageData.components || []).map((block: any, index: number) => {
        // Use the $ object from addEditableTags() for Live Edit tags
        // According to Contentstack docs: https://www.contentstack.com/docs/developers/set-up-live-preview/set-up-live-edit-tags-for-entries-with-rest
        // The addEditableTags() method adds a '$' key at each level with edit tags in object format
        const inLivePreview = isLivePreviewMode();

        if (block.hero) {
          // Destructure edit tags from block.hero.$ if available
          const heroEditTag = inLivePreview ? (block.hero.$?.['data-cslp'] || block.$?.hero?.['data-cslp']) : null;
          
          return (
            <Hero
              key={index}
              headline={block.hero.headline}
              subheadline={block.hero.subheadline}
              background_image={block.hero.background_image}
              background_image_url={block.hero.background_image_url}
              cta_text={block.hero.cta_text}
              cta_link={block.hero.cta_link}
              {...(heroEditTag ? { 'data-cslp': heroEditTag } : {})}
            />
          );
        }
        if (block.product_section) {
          const products: Product[] = (block.product_section.products || []).map((p: any) => ({
            id: p.uid,
            name: p.title,
            price: p.price,
            image: p.image?.url || p.image_url,
            category: p.category || 'Product'
          }));

          // Destructure edit tags from block.product_section.$ if available
          const sectionEditTag = inLivePreview ? (block.product_section.$?.['data-cslp'] || block.$?.product_section?.['data-cslp']) : null;

          return (
            <Section
              key={index}
              title={block.product_section.title}
              subtitle={block.product_section.subtitle}
              products={products}
              bgColor={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} // Alternating backgrounds
              {...(sectionEditTag ? { 'data-cslp': sectionEditTag } : {})}
            />
          );
        }
        return null;
      })}
      <Footer />
    </div>
  );
}

export default App;
