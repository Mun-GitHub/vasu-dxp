import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { trackConversion } from '../lib/personalize';

interface HeroProps {
    headline?: string;
    subheadline?: string;
    background_image_url?: string;
    background_image?: {
        url?: string;
        uid?: string;
    };
    cta_text?: string;
    cta_link?: string;
    'data-cslp'?: string; // Live Edit tag edited
}

export default function Hero({
    headline = "Redefine Your Unique Style Your Own",
    subheadline = "Discover the latest trends in sustainable fashion. Elevate your wardrobe with pieces designed for comfort and elegance.",
    background_image_url,
    background_image,
    cta_text = "Shop Now",
    cta_link = "#",
    'data-cslp': liveEditTag
}: HeroProps) {
    // Prioritize asset over URL
    const imageUrl = background_image?.url || background_image_url || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=2070&auto=format&fit=crop";
    
    return (
        <section 
            className="relative h-screen flex items-center justify-center overflow-hidden bg-gray-50"
            {...(liveEditTag ? { 'data-cslp': liveEditTag } : {})}
        >
            <div className="absolute inset-0 z-0">
                <img
                    src={imageUrl}
                    alt="Fashion Background"
                    className="w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-black/30" />
            </div>

            <div className="relative z-10 text-center px-6 max-w-4xl mx-auto text-white">
                <motion.span
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                    className="block text-sm md:text-base font-medium tracking-widest uppercase mb-4 text-indigo-200"
                >
                    Spring Collection 2025
                </motion.span>
                <motion.h1
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                    className="text-5xl md:text-7xl font-bold tracking-tight mb-8 leading-tight"
                    {...(liveEditTag ? { 'data-cslp': `${liveEditTag}.headline` } : {})}
                >
                    <span dangerouslySetInnerHTML={{ __html: headline.replace(/\n/g, '<br/>') }} />
                </motion.h1>
                <motion.p
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.4 }}
                    className="text-lg md:text-xl text-gray-200 mb-10 max-w-2xl mx-auto"
                    {...(liveEditTag ? { 'data-cslp': `${liveEditTag}.subheadline` } : {})}
                >
                    {subheadline}
                </motion.p>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.6 }}
                    className="flex flex-col sm:flex-row items-center justify-center gap-4"
                >
                    <a 
                        href={cta_link} 
                        onClick={async () => {
                            // Track CTA click conversion event
                            try {
                                await trackConversion('cta_click_shopping');
                                if (import.meta.env.DEV || import.meta.env.VITE_DEBUG === 'true') {
                                    console.log('🎯 CTA click tracked: cta_click_shopping');
                                }
                            } catch (error) {
                                // Don't block navigation if tracking fails
                                console.warn('⚠️  Failed to track CTA click:', error);
                            }
                        }}
                        className="px-8 py-4 bg-white text-gray-900 font-semibold rounded-full hover:bg-gray-100 transition-colors flex items-center gap-2"
                        {...(liveEditTag ? { 'data-cslp': `${liveEditTag}.cta_link` } : {})}
                    >
                        <span {...(liveEditTag ? { 'data-cslp': `${liveEditTag}.cta_text` } : {})}>
                            {cta_text}
                        </span> <ArrowRight size={20} />
                    </a>
                    <button className="px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/30 text-white font-semibold rounded-full hover:bg-white/20 transition-colors">
                        View Lookbook
                    </button>
                </motion.div>
            </div>
        </section>
    );
}
