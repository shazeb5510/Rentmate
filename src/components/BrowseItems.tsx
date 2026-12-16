import React, { useState, useMemo } from 'react';
import { 
  Search, 
  SlidersHorizontal, 
  Star, 
  MapPin, 
  Truck, 
  ShieldCheck, 
  Filter, 
  RotateCcw,
  Clock,
  Sparkles,
  Check,
  Database,
  Loader2
} from 'lucide-react';
import { RentalItem, CategoryType, ItemCondition, DeliveryMethod } from '../types/rental';
import { resolveImageUrl, handleItemImageError } from '../utils/imageAssets';

interface BrowseItemsProps {
  items: RentalItem[];
  onSelectItem: (item: RentalItem) => void;
  initialCategory?: CategoryType;
  initialQuery?: string;
  initialCity?: string;
  onOpenAIChat: () => void;
  isPreviewCatalog?: boolean;
  canSeedCatalog?: boolean;
  onSeedDemoCatalog?: () => Promise<void>;
  isSeedingCatalog?: boolean;
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
}

export const BrowseItems: React.FC<BrowseItemsProps> = ({
  items,
  onSelectItem,
  initialCategory = 'All',
  initialQuery = '',
  initialCity = 'All',
  onOpenAIChat,
  isPreviewCatalog = false,
  canSeedCatalog = false,
  onSeedDemoCatalog,
  isSeedingCatalog = false,
  onOpenAuth,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCity, setSelectedCity] = useState<string>(initialCity);
  const [maxPrice, setMaxPrice] = useState<number>(20000); // PKR
  const [selectedDelivery, setSelectedDelivery] = useState<string>('All');
  const [selectedCondition, setSelectedCondition] = useState<string>('All');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const categories: CategoryType[] = [
    'All',
    'Cameras & Optics',
    'Projectors & AV',
    'Camping & Outdoor',
    'Power Tools',
    'Event & Audio',
    'Drones & Tech',
  ];

  const cities = ['All', 'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi'];

  // Filtering & Sorting
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      // Category filter
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      // City filter
      if (selectedCity !== 'All' && item.city !== selectedCity) {
        return false;
      }
      // Search query
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchDesc = item.description.toLowerCase().includes(q);
        const matchCat = item.category.toLowerCase().includes(q);
        const matchLoc = item.location.toLowerCase().includes(q);
        const matchCity = item.city.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchCat && !matchLoc && !matchCity) {
          return false;
        }
      }
      // Price per day in PKR
      if (item.dailyPrice > maxPrice) {
        return false;
      }
      // Delivery
      if (selectedDelivery === 'Self Pickup' && item.deliveryOption === 'Local Delivery') {
        return false;
      }
      if (selectedDelivery === 'Local Delivery' && item.deliveryOption === 'Self Pickup') {
        return false;
      }
      // Condition
      if (selectedCondition !== 'All' && item.condition !== selectedCondition) {
        return false;
      }
      // Rating
      if (minRating > 0 && item.rating < minRating) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.dailyPrice - b.dailyPrice;
      if (sortBy === 'price-desc') return b.dailyPrice - a.dailyPrice;
      if (sortBy === 'rating') return b.rating - a.rating;
      return 0;
    });
  }, [items, selectedCategory, selectedCity, searchQuery, maxPrice, selectedDelivery, selectedCondition, minRating, sortBy]);

  const resetFilters = () => {
    setSelectedCategory('All');
    setSelectedCity('All');
    setSearchQuery('');
    setMaxPrice(20000);
    setSelectedDelivery('All');
    setSelectedCondition('All');
    setMinRating(0);
    setSortBy('featured');
  };

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-8">
      
      {/* Top Banner / Heading */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-200 gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#08101E] tracking-tight">
            Browse Rental Gear in Pakistan
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Compare verified cameras, projectors, camping and power tools in Karachi, Lahore, and Islamabad with secure PKR escrow.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onOpenAIChat}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>AI Equipment Advice</span>
          </button>
          
          <button
            onClick={() => setShowFiltersMobile(!showFiltersMobile)}
            className="md:hidden inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters ({filteredItems.length})</span>
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="py-4 overflow-x-auto no-scrollbar flex items-center gap-2 border-b border-slate-200">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`whitespace-nowrap px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              selectedCategory === cat
                ? 'bg-[#08101E] text-white shadow-sm'
                : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* City & Search Controls */}
      <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cameras, audio, tents, tools in Pakistan..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick City Dropdown */}
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {cities.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Cities' : c}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 whitespace-nowrap">
            Showing <strong className="text-slate-800 font-mono tabular-nums">{filteredItems.length}</strong> items
          </span>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-slate-500">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rating</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid with Sidebar Filter */}
      <div className="flex flex-col lg:flex-row items-start gap-8 pt-2">
        
        {/* Desktop Sidebar Filters */}
        <div className={`w-full lg:w-72 xl:w-80 shrink-0 space-y-6 ${showFiltersMobile ? 'block mb-6' : 'hidden lg:block'}`}>
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-6 shadow-xs">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-sky-600" />
                <span>Refine Search</span>
              </span>
              <button
                onClick={resetFilters}
                className="text-[11px] text-sky-600 hover:text-sky-800 font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            {/* Price Per Day Slider in PKR */}
            <div>
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-semibold text-slate-700">Max Daily Rate (PKR)</span>
                <span className="font-mono tabular-nums text-slate-900 font-bold">Rs. {maxPrice.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="2000"
                max="25000"
                step="500"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#08101E] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-mono">
                <span>Rs. 2,000</span>
                <span>Rs. 25,000+</span>
              </div>
            </div>

            {/* Delivery Method Filter */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Handoff Method
              </span>
              <div className="space-y-1.5 text-xs">
                {['All', 'Self Pickup', 'Local Delivery'].map((method) => (
                  <label key={method} className="flex items-center gap-2 cursor-pointer text-slate-600 hover:text-slate-900">
                    <input
                      type="radio"
                      name="deliveryMethod"
                      checked={selectedDelivery === method}
                      onChange={() => setSelectedDelivery(method)}
                      className="text-sky-600 focus:ring-sky-500"
                    />
                    <span>{method}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Item Condition */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Item Condition
              </span>
              <div className="space-y-1.5 text-xs">
                {['All', 'Like New', 'Excellent', 'Good'].map((cond) => (
                  <label key={cond} className="flex items-center gap-2 cursor-pointer text-slate-600 hover:text-slate-900">
                    <input
                      type="radio"
                      name="condition"
                      checked={selectedCondition === cond}
                      onChange={() => setSelectedCondition(cond)}
                      className="text-sky-600 focus:ring-sky-500"
                    />
                    <span>{cond}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Minimum Rating */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Owner Rating
              </span>
              <div className="space-y-1.5 text-xs">
                {[
                  { label: 'Any Rating', val: 0 },
                  { label: '4.5+ Stars', val: 4.5 },
                  { label: '4.9+ Stars (Top Rated)', val: 4.9 },
                ].map((r) => (
                  <label key={r.val} className="flex items-center gap-2 cursor-pointer text-slate-600 hover:text-slate-900">
                    <input
                      type="radio"
                      name="rating"
                      checked={minRating === r.val}
                      onChange={() => setMinRating(r.val)}
                      className="text-sky-600 focus:ring-sky-500"
                    />
                    <span>{r.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Escrow Guarantee Callout */}
            <div className="p-3 bg-sky-50/80 border border-sky-100 rounded-lg text-xs text-sky-950 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-sky-900">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                <span>RentMate Pakistan Escrow</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Security deposits are held in PKR third-party escrow and only released after return inspection.
              </p>
            </div>

          </div>
        </div>

        {/* Item Cards Grid with PKR */}
        <div className="flex-1 min-w-0 w-full">
          {filteredItems.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No rental items match your criteria</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try widening your price range, clearing specific filters, or selecting "All Cities".
              </p>
              <button
                onClick={resetFilters}
                className="px-4 py-2 bg-[#08101E] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg transition-all flex flex-col justify-between group"
                >
                  <div>
                    {/* Item Image */}
                    <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={resolveImageUrl(item.imageUrl, item.category)}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        referrerPolicy="no-referrer"
                        onError={(e) => handleItemImageError(e, item.category)}
                      />
                      
                      {item.instantBooking && (
                        <span className="absolute top-2.5 left-2.5 text-[10px] font-bold text-slate-800 bg-white/95 backdrop-blur-sm px-2 py-0.5 rounded shadow-sm">
                          Instant Book
                        </span>
                      )}

                      <span className="absolute bottom-2.5 right-2.5 text-[10px] font-semibold text-white bg-slate-900/80 backdrop-blur-sm px-2 py-0.5 rounded flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                        <span className="font-mono tabular-nums">{item.rating.toFixed(1)}</span>
                        <span className="text-slate-300">({item.reviewCount})</span>
                      </span>
                    </div>

                    {/* Card Content */}
                    <div className="p-4 space-y-2">
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-slate-700">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.condition}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-700 font-semibold">{item.city}</span>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-sky-600 transition-colors">
                        {item.title}
                      </h3>

                      <p className="text-xs text-slate-500 line-clamp-2">
                        {item.description}
                      </p>

                      <div className="pt-2 flex items-center gap-2 text-xs text-slate-600 border-t border-slate-100">
                        <span className="truncate font-semibold text-slate-800">{item.ownerName}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-[11px] text-slate-400 truncate">{item.location}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Pricing in PKR & Action */}
                  <div className="p-4 pt-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                          Rs. {item.dailyPrice.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500">/ day</span>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        Deposit: Rs. {item.securityDeposit.toLocaleString()}
                      </span>
                    </div>

                    <button
                      onClick={() => onSelectItem(item)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#08101E] hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      Book Gear
                    </button>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
