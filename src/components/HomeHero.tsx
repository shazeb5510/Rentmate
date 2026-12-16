import React, { useState } from 'react';
import { 
  Search, 
  Calendar, 
  MapPin, 
  ShieldCheck, 
  ArrowRight, 
  CheckCircle2, 
  RotateCcw, 
  Camera, 
  Tv, 
  Tent, 
  Wrench, 
  Speaker, 
  Plane,
  Sparkles,
  Truck,
  Star
} from 'lucide-react';
import { RentalItem, CategoryType } from '../types/rental';
import heroGearImg from '../assets/images/rentmate_hero_gear_1791991916098.jpg';
import { resolveImageUrl, handleItemImageError } from '../utils/imageAssets';

interface HomeHeroProps {
  onSearch: (query: string, category: CategoryType, city: string) => void;
  onSelectItem: (item: RentalItem) => void;
  featuredItems: RentalItem[];
  onExploreCategory: (category: CategoryType) => void;
  onOpenAIChat: () => void;
}

export const HomeHero: React.FC<HomeHeroProps> = ({
  onSearch,
  onSelectItem,
  featuredItems,
  onExploreCategory,
  onOpenAIChat,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('All');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [deliveryFilter, setDeliveryFilter] = useState<'All' | 'Self Pickup' | 'Local Delivery'>('All');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(searchQuery, selectedCategory, selectedCity);
  };

  const categories = [
    { label: 'Cameras & Optics' as CategoryType, icon: Camera, count: '14 Available', desc: 'Sony, Canon, Lenses & Cinema Rigs' },
    { label: 'Projectors & AV' as CategoryType, icon: Tv, count: '8 Available', desc: '4K Lasers, Screens & Sound' },
    { label: 'Camping & Outdoor' as CategoryType, icon: Tent, count: '19 Available', desc: 'Hunza & Skardu Tents, Stoves' },
    { label: 'Power Tools' as CategoryType, icon: Wrench, count: '12 Available', desc: 'DeWalt, Drills & Circular Saws' },
    { label: 'Event & Audio' as CategoryType, icon: Speaker, count: '11 Available', desc: 'PA Columns, Wireless Mics, Drums' },
    { label: 'Drones & Tech' as CategoryType, icon: Plane, count: '7 Available', desc: 'DJI Mini 4, Action Cams & Gimbals' },
  ];

  return (
    <div className="w-full">
      {/* Hero Section with Plain Black Background */}
      <section className="relative bg-black text-white pt-10 pb-20 overflow-hidden border-b border-neutral-900">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 relative z-10">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Left Column: Value Proposition & Fast Search */}
            <div className="lg:col-span-7 space-y-6">
              
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 border border-white/15 rounded-md text-xs font-medium text-sky-400">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>Pakistan's #1 Peer-to-Peer Equipment Rental Marketplace</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight font-sans">
                Access premium gear on demand in Pakistan,{' '}
                <br className="hidden sm:inline" />
                <span className="text-sky-400">
                  without the heavy purchase cost.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
                Rent high-end cinema cameras, 4K laser projectors, camping gear for northern trips, and power tools from CNIC-verified owners in Karachi, Lahore, and Islamabad.
              </p>

              {/* Fast Search & Booking Card */}
              <div className="bg-white rounded-2xl p-4 text-slate-900 shadow-2xl shadow-black/50 border border-slate-100">
                <form onSubmit={handleSearchSubmit} className="space-y-3">
                  
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    
                    {/* Item Query */}
                    <div className="sm:col-span-5 relative">
                      <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        Find Equipment
                      </label>
                      <div className="relative flex items-center">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Sony FX3, Projector, Tent, DeWalt..."
                          className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                        />
                      </div>
                    </div>

                    {/* Category Selection */}
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        Category
                      </label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value as CategoryType)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium text-slate-800"
                      >
                        <option value="All">All Categories</option>
                        <option value="Cameras & Optics">Cameras & Optics</option>
                        <option value="Projectors & AV">Projectors & AV</option>
                        <option value="Camping & Outdoor">Camping & Outdoor</option>
                        <option value="Power Tools">Power Tools</option>
                        <option value="Event & Audio">Event & Audio</option>
                        <option value="Drones & Tech">Drones & Tech</option>
                      </select>
                    </div>

                    {/* City Selection in Pakistan */}
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        City
                      </label>
                      <select
                        value={selectedCity}
                        onChange={(e) => setSelectedCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium text-slate-800"
                      >
                        <option value="All">All Cities</option>
                        <option value="Karachi">Karachi</option>
                        <option value="Lahore">Lahore</option>
                        <option value="Islamabad">Islamabad</option>
                        <option value="Rawalpindi">Rawalpindi</option>
                      </select>
                    </div>

                  </div>

                  {/* Delivery & Action Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Hand-off:</span>
                      <button
                        type="button"
                        onClick={() => setDeliveryFilter('All')}
                        className={`px-2.5 py-1 rounded text-xs transition-colors ${
                          deliveryFilter === 'All' ? 'bg-sky-100 text-sky-800 font-semibold' : 'hover:bg-slate-100 text-slate-600'
                        }`}
                      >
                        Any
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryFilter('Self Pickup')}
                        className={`px-2.5 py-1 rounded text-xs transition-colors ${
                          deliveryFilter === 'Self Pickup' ? 'bg-sky-100 text-sky-800 font-semibold' : 'hover:bg-slate-100 text-slate-600'
                        }`}
                      >
                        Self Pickup
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryFilter('Local Delivery')}
                        className={`px-2.5 py-1 rounded text-xs transition-colors ${
                          deliveryFilter === 'Local Delivery' ? 'bg-sky-100 text-sky-800 font-semibold' : 'hover:bg-slate-100 text-slate-600'
                        }`}
                      >
                        Local Delivery
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onOpenAIChat}
                        className="text-xs text-sky-700 hover:text-sky-800 font-medium px-2 py-1.5 flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                        <span>Need advice? Ask AI</span>
                      </button>

                      <button
                        type="submit"
                        className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-md shadow-sky-600/20"
                      >
                        <span>Search Items</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                </form>
              </div>

              {/* Trust Indicators */}
              <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-slate-300 pt-1">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Rs. 200,000 Escrow Deposit Guarantee</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-sky-400" />
                  <span>CNIC-Verified Pakistani Community</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-cyan-400" />
                  <span>Refundable Security Deposit</span>
                </div>
              </div>

            </div>

            {/* Right Column: Hero Visual Showcase */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl group">
                <img
                  src={heroGearImg}
                  alt="RentMate Rental Equipment Gear"
                  className="w-full h-80 sm:h-96 object-cover object-center group-hover:scale-102 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                  onError={(e) => handleItemImageError(e, 'Cameras & Optics')}
                />
                
                {/* Overlay Card: Live Rented Item in PKR */}
                <div className="absolute bottom-3 left-3 right-3 p-3 bg-[#08101E]/95 backdrop-blur-md rounded-xl border border-white/15 text-white">
                  <div className="flex items-center justify-between text-xs mb-1 text-slate-300">
                    <span className="font-medium text-sky-400">Featured Creator Kit</span>
                    <span className="font-mono tabular-nums text-slate-400">Clifton, Karachi · 2.1 km</span>
                  </div>
                  <h4 className="text-sm font-bold text-white leading-snug truncate">
                    Complete Sony FX3 + DJI RS3 Pro Gimbal Kit
                  </h4>
                  <div className="mt-2 flex items-center justify-between pt-2 border-t border-white/10">
                    <div className="flex items-baseline gap-1">
                      <span className="text-base font-bold text-white font-mono tabular-nums">Rs. 15,000</span>
                      <span className="text-[11px] text-slate-400">/ day</span>
                      <span className="text-[11px] text-slate-400 ml-2">· Rs. 60,000 deposit</span>
                    </div>
                    <button
                      onClick={() => onSelectItem(featuredItems[3] || featuredItems[0])}
                      className="px-3 py-1 bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold rounded-md transition-colors"
                    >
                      View Gear
                    </button>
                  </div>
                </div>

              </div>
            </div>

          </div>

        </div>
      </section>

      {/* Category Discovery Grid */}
      <section className="py-12 bg-white border-b border-slate-200">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
          
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <p className="text-xs font-semibold text-sky-600 uppercase tracking-wider mb-1">
                Browse Rental Categories
              </p>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                What are you renting in Pakistan this week?
              </h2>
            </div>
            <button
              onClick={() => onExploreCategory('All')}
              className="text-xs font-semibold text-slate-700 hover:text-sky-600 flex items-center gap-1 transition-colors self-start sm:self-auto"
            >
              <span>View All Catalog Items</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {categories.map((cat) => {
              const IconComp = cat.icon;
              return (
                <button
                  key={cat.label}
                  onClick={() => onExploreCategory(cat.label)}
                  className="group p-4 bg-slate-50 hover:bg-sky-50/70 border border-slate-200 hover:border-sky-300 rounded-xl text-left transition-all hover:shadow-md flex flex-col justify-between"
                >
                  <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 group-hover:text-sky-600 group-hover:border-sky-300 mb-3 transition-colors shadow-sm">
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-950 leading-tight">
                      {cat.label}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {cat.count}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

        </div>
      </section>

      {/* Featured Items Section with PKR Pricing */}
      <section className="py-14 bg-slate-50">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
          
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Top Rated Pakistani Listings
              </p>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Featured Rentals Ready Today
              </h2>
            </div>
            <button
              onClick={() => onExploreCategory('All')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1"
            >
              <span>Explore all {featuredItems.length} items</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredItems.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Image container */}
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
                      <span>{item.rating.toFixed(1)}</span>
                      <span className="text-slate-300">({item.reviewCount})</span>
                    </span>
                  </div>

                  {/* Body Content */}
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
                  </div>
                </div>

                {/* Footer Pricing & CTA */}
                <div className="p-4 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                        Rs. {item.dailyPrice.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500">/ day</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Deposit: Rs. {item.securityDeposit.toLocaleString()}
                    </p>
                  </div>

                  <button
                    onClick={() => onSelectItem(item)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#08101E] hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    View Details
                  </button>
                </div>

              </div>
            ))}
          </div>

        </div>
      </section>



    </div>
  );
};
