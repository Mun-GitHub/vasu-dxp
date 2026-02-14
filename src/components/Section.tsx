import ProductCard, { type Product } from './ProductCard';

interface SectionProps {
    title: string;
    subtitle?: string;
    products: Product[];
    bgColor?: string;
    id?: string;
    'data-cslp'?: string; // Live Edit tag
}

export default function Section({ title, subtitle, products, bgColor = 'bg-white', id, 'data-cslp': liveEditTag }: SectionProps) {
    return (
        <section 
            id={id} 
            className={`py-20 ${bgColor}`}
            {...(liveEditTag ? { 'data-cslp': liveEditTag } : {})}
        >
            <div className="container mx-auto px-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
                    <div>
                        <h2 
                            className="text-3xl md:text-4xl font-bold text-gray-900 mb-4"
                            {...(liveEditTag ? { 'data-cslp': `${liveEditTag}.title` } : {})}
                        >
                            {title}
                        </h2>
                        {subtitle && (
                            <p 
                                className="text-gray-500 max-w-xl"
                                {...(liveEditTag ? { 'data-cslp': `${liveEditTag}.subtitle` } : {})}
                            >
                                {subtitle}
                            </p>
                        )}
                    </div>
                    <button className="hidden md:block text-indigo-600 font-medium hover:text-indigo-700 transition-colors">
                        View All Products &rarr;
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                    {products.map((product) => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </div>

                <div className="mt-12 text-center md:hidden">
                    <button className="text-indigo-600 font-medium hover:text-indigo-700 transition-colors">
                        View All Products &rarr;
                    </button>
                </div>
            </div>
        </section>
    );
}
