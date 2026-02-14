/**
 * Debug utilities for Live Edit
 * Use these in browser console to diagnose Live Edit issues
 */

export const debugLiveEdit = () => {
    if (typeof window === 'undefined') {
        console.warn('This function must be run in browser console');
        return;
    }

    console.log('=== Live Edit Debug ===');
    
    // Check for data-cslp tags
    const tags = document.querySelectorAll('[data-cslp]');
    console.log(`Found ${tags.length} elements with data-cslp tags`);
    
    if (tags.length === 0) {
        console.error('❌ No data-cslp tags found! Live Edit will not work.');
        console.log('Check that:');
        console.log('1. CONTENTSTACK_LIVEPREVIEWTOKEN is set');
        console.log('2. Entry has uid and locale');
        console.log('3. addLiveEditTags function is being called');
        return;
    }
    
    // Show all tags
    console.log('\n📋 All Live Edit tags:');
    tags.forEach((el, index) => {
        const tag = el.getAttribute('data-cslp');
        const text = el.textContent?.substring(0, 50) || '';
        console.log(`${index + 1}. ${el.tagName}: "${tag}"`);
        console.log(`   Text: "${text}..."`);
    });
    
    // Check tag format
    console.log('\n🔍 Tag Format Check:');
    const firstTag = tags[0]?.getAttribute('data-cslp');
    if (firstTag) {
        const parts = firstTag.split('.');
        console.log('Tag parts:', parts);
        console.log('Expected format: {contentType}.{uid}.{locale}.{fieldPath}');
        
        if (parts.length >= 3) {
            console.log(`✅ Content Type: ${parts[0]}`);
            console.log(`✅ Entry UID: ${parts[1]}`);
            console.log(`✅ Locale: ${parts[2]}`);
            console.log(`✅ Field Path: ${parts.slice(3).join('.')}`);
        } else {
            console.error('❌ Tag format incorrect! Should have at least 3 parts.');
        }
    }
    
    // Check Live Preview SDK
    console.log('\n🔧 Live Preview SDK Check:');
    const livePreview = (window as any).ContentstackLivePreview;
    if (livePreview) {
        console.log('✅ Live Preview SDK is loaded');
    } else {
        console.error('❌ Live Preview SDK not found');
    }
    
    console.log('\n=== End Debug ===');
};

// Make it available globally in development
if (import.meta.env.DEV && typeof window !== 'undefined') {
    (window as any).debugLiveEdit = debugLiveEdit;
    console.log('💡 Run debugLiveEdit() in console to debug Live Edit issues');
}

