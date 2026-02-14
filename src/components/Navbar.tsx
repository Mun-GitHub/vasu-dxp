import { useState, useEffect } from 'react';
import { ShoppingCart, Menu, X, Search, User, ChevronDown, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const categories = {
    Men: ['Topwear', 'Bottomwear', 'Footwear', 'Sports & Active Wear', 'Fashion Accessories', 'Watches'],
    Women: ['Indian & Fusion Wear', 'Western Wear', 'Footwear', 'Sports & Active Wear', 'Beauty & Personal Care', 'Jewellery'],
    Kids: ['Boys Clothing', 'Girls Clothing', 'Footwear', 'Toys', 'Infants'],
    'Home & Living': ['Bed Linen & Furnishing', 'Flooring', 'Bath', 'Lamps & Lighting', 'Home Décor'],
    Beauty: ['Makeup', 'Skincare', 'Haircare', 'Fragrances', 'Men\'s Grooming'],
};

export default function Navbar() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 20);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <nav
            className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${isScrolled || activeCategory ? 'bg-white shadow-md' : 'bg-white/95 backdrop-blur-sm'
                }`}
            onMouseLeave={() => setActiveCategory(null)}
        >
            <div className="container mx-auto px-6 h-20 flex items-center justify-between">
                <div className="flex items-center gap-12">
                    <a href="#" className="text-2xl font-bold tracking-tighter text-gray-900">
                        LUXE<span className="text-indigo-600">.</span>
                    </a>

                    {/* Desktop Nav */}
                    <div className="flex items-center h-20">
                        {Object.keys(categories).map((category) => (
                            <div
                                key={category}
                                className="relative h-full flex items-center px-4"
                                onMouseEnter={() => setActiveCategory(category)}
                            >
                                <a
                                    href={`#${category.toLowerCase()}`}
                                    className={`text-sm font-bold uppercase tracking-wide transition-colors ${activeCategory === category ? 'text-indigo-600 border-b-4 border-indigo-600' : 'text-gray-700 hover:text-gray-900'
                                        } h-full flex items-center`}
                                >
                                    {category}
                                </a>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Search & Icons */}
                <div className="flex items-center space-x-6">
                    {/* Search Input - Force Visible */}
                    <div className="flex items-center bg-gray-100 rounded-lg px-4 py-2 w-64 focus-within:bg-white focus-within:ring-1 focus-within:ring-gray-300 transition-all">
                        <Search size={18} className="text-gray-500 mr-2" />
                        <input
                            type="text"
                            placeholder="Search for products..."
                            className="bg-transparent border-none outline-none text-sm w-full text-gray-700 placeholder-gray-500"
                            onKeyDown={(e) => e.key === 'Enter' && alert(`Searching for: ${e.currentTarget.value}`)}
                        />
                    </div>
                    {/* Search Icon - Hidden as input is now always visible */}
                    <button
                        className="hidden text-gray-700 hover:text-indigo-600"
                        onClick={() => alert('Mobile Search clicked')}
                    >
                        <Search size={22} />
                    </button>

                    <div className="flex items-center space-x-6 text-gray-700">
                        <div
                            className="hidden md:flex flex-col items-center cursor-pointer hover:text-indigo-600 transition-colors"
                            onClick={() => alert('Profile clicked')}
                        >
                            <User size={20} />
                            <span className="text-xs font-medium mt-1">Profile</span>
                        </div>
                        <div
                            className="hidden md:flex flex-col items-center cursor-pointer hover:text-indigo-600 transition-colors"
                            onClick={() => alert('Wishlist clicked')}
                        >
                            <Heart size={20} />
                            <span className="text-xs font-medium mt-1">Wishlist</span>
                        </div>
                        <div
                            className="flex flex-col items-center cursor-pointer hover:text-indigo-600 transition-colors relative"
                            onClick={() => alert('Bag clicked')}
                        >
                            <ShoppingCart size={20} />
                            <span className="text-xs font-medium mt-1">Bag</span>
                            <span className="absolute -top-1 right-1 w-4 h-4 bg-indigo-600 text-white text-[10px] flex items-center justify-center rounded-full">
                                2
                            </span>
                        </div>
                    </div>

                    {/* Mobile Toggle */}
                    <button
                        className="md:hidden text-gray-900"
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    >
                        {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
            </div>

            {/* Mega Menu Dropdown */}
            <AnimatePresence>
                {activeCategory && categories[activeCategory as keyof typeof categories] && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                        className="absolute top-20 left-0 right-0 bg-white shadow-xl border-t border-gray-100 py-8"
                        onMouseEnter={() => setActiveCategory(activeCategory)}
                        onMouseLeave={() => setActiveCategory(null)}
                    >
                        <div className="container mx-auto px-6">
                            <div className="flex">
                                <div className="w-1/5">
                                    <h4 className="font-bold text-indigo-600 mb-4">{activeCategory}</h4>
                                    <ul className="space-y-2">
                                        {categories[activeCategory as keyof typeof categories].map((item) => (
                                            <li key={item}>
                                                <a href="#" className="text-gray-500 hover:text-gray-900 text-sm">{item}</a>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                {/* Placeholder for images or more cols */}
                                <div className="w-4/5 flex gap-4">
                                    <div className="flex-1 bg-gray-50 rounded-lg h-64 flex items-center justify-center text-gray-400">
                                        Top Brands
                                    </div>
                                    <div className="flex-1 bg-gray-50 rounded-lg h-64 flex items-center justify-center text-gray-400">
                                        New In {activeCategory}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Mobile Menu */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: '100vh' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="md:hidden bg-white fixed inset-0 z-40 pt-20 overflow-y-auto"
                    >
                        <div className="flex flex-col px-6 py-4 space-y-6">
                            {Object.keys(categories).map((category) => (
                                <div key={category}>
                                    <div className="flex justify-between items-center text-gray-900 font-bold text-lg border-b pb-2 mb-2">
                                        {category} <ChevronDown size={16} />
                                    </div>
                                    <ul className="pl-4 space-y-2">
                                        {categories[category as keyof typeof categories].map(item => (
                                            <li key={item} className="text-gray-500 text-sm">{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    );
}
