import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Bell, 
  Bot, 
  ShieldCheck, 
  PlusCircle, 
  ChevronDown, 
  User, 
  LogIn,
  UserPlus,
  LogOut,
  Menu, 
  X,
  PackageCheck,
  Sparkles,
  LayoutDashboard
} from 'lucide-react';
import { UserAccount, NotificationItem } from '../types/rental';

import { RentMateLogo } from './RentMateLogo';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  currentUser: UserAccount | null;
  onLogout: () => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  notifications: NotificationItem[];
  onOpenNotifications: () => void;
  onOpenAIChat: () => void;
  onOpenAddItem: () => void;
  activeRentalsCount: number;
  pendingRequestsCount: number;
  isAdmin?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  setCurrentTab,
  currentUser,
  onLogout,
  onOpenAuth,
  notifications,
  onOpenNotifications,
  onOpenAIChat,
  onOpenAddItem,
  activeRentalsCount,
  pendingRequestsCount,
  isAdmin = false,
}) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.avatar]);

  const unreadCount = notifications.filter(n => !n.isRead).length;
  const isAdminAccount = isAdmin || currentUser?.role === 'admin';

  return (
    <>
      {/* Top Border Accent */}
      <div 
        className="w-full h-1 bg-sky-500 sticky top-0 z-50"
        title="RentMate Top Accent"
      />

      {/* Navy Blue Background Navbar as requested (#08101E) */}
      <header className="bg-[#08101E] text-white border-b border-slate-800 sticky top-1 z-40 shadow-lg">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14">
          <div className="flex items-center justify-between h-16 gap-4">
            
            {/* Zone 1: Official Brand Logo & Wordmark */}
            <div className="flex items-center gap-3 shrink-0">
              <button 
                onClick={() => setCurrentTab('home')}
                className="flex items-center gap-2.5 text-left group focus:outline-none rounded-lg p-1"
              >
                <RentMateLogo size={36} />
                <span className="text-xl font-bold tracking-tight text-white font-sans flex items-center gap-1">
                  Rent<span className="text-sky-400">Mate</span>
                  <span className="text-[10px] font-mono text-sky-300 ml-1 bg-sky-950/80 px-1.5 py-0.2 rounded border border-sky-800/60 hidden sm:inline">PK</span>
                </span>
              </button>
            </div>

            {/* Zone 2: Navigation Links (Clean text in white and sky hover) */}
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
              <button
                onClick={() => setCurrentTab('home')}
                className={`whitespace-nowrap transition-colors hover:text-white ${
                  currentTab === 'home' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                }`}
              >
                Home
              </button>

              <button
                onClick={() => setCurrentTab('browse')}
                className={`whitespace-nowrap transition-colors hover:text-white ${
                  currentTab === 'browse' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                }`}
              >
                Browse Items
              </button>

              {isAdminAccount ? (
                <button
                  onClick={() => setCurrentTab('admin')}
                  className={`whitespace-nowrap flex items-center gap-1.5 transition-colors hover:text-white ${
                    currentTab === 'admin' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Admin Console</span>
                </button>
              ) : currentUser?.role === 'renter' ? (
                <>
                  <button
                    onClick={() => setCurrentTab('dashboard')}
                    className={`whitespace-nowrap flex items-center gap-1.5 transition-colors hover:text-white ${
                      currentTab === 'dashboard' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                    }`}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
                    <span>Buyer Dashboard</span>
                  </button>

                  <button
                    onClick={() => setCurrentTab('bookings')}
                    className={`whitespace-nowrap flex items-center gap-1.5 transition-colors hover:text-white ${
                      currentTab === 'bookings' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                    }`}
                  >
                    <span>My Rentals</span>
                    {activeRentalsCount > 0 && (
                      <span className="text-[11px] font-semibold px-1.5 py-0.2 text-sky-300 bg-sky-950 rounded border border-sky-800">
                        {activeRentalsCount}
                      </span>
                    )}
                  </button>
                </>
              ) : currentUser?.role === 'owner' ? (
                <>
                  <button
                    onClick={() => setCurrentTab('listings')}
                    className={`whitespace-nowrap flex items-center gap-1.5 transition-colors hover:text-white ${
                      currentTab === 'listings' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                    }`}
                  >
                    <span>My Listings</span>
                    {pendingRequestsCount > 0 && (
                      <span className="text-[11px] font-semibold px-1.5 py-0.2 text-amber-300 bg-amber-950 rounded border border-amber-800">
                        {pendingRequestsCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => setCurrentTab('bookings')}
                    className={`whitespace-nowrap flex items-center gap-1.5 transition-colors hover:text-white ${
                      currentTab === 'bookings' ? 'text-white font-bold border-b-2 border-sky-400 pb-0.5' : ''
                    }`}
                  >
                    <span>Rentor Bookings</span>
                  </button>
                </>
              ) : (
                /* Guest */
                <button
                  onClick={() => onOpenAuth('signin')}
                  className="whitespace-nowrap flex items-center gap-1.5 transition-colors hover:text-white"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                  <span>Dashboard</span>
                </button>
              )}
            </nav>

            {/* Zone 3: AI Assistant, Notifications & User Auth / Profile */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              
              {/* AI Chatbot Launcher */}
              <button
                onClick={onOpenAIChat}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-300 bg-slate-800/80 hover:bg-slate-800 rounded-lg transition-colors border border-slate-700"
                title="RentMate AI Assistant"
              >
                <Bot className="w-4 h-4 text-sky-400" />
                <span className="hidden lg:inline">AI Assistant</span>
              </button>

              {/* Notification Button */}
              <button
                onClick={onOpenNotifications}
                className="relative p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors focus:outline-none"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-sky-400 rounded-full" />
                )}
              </button>

              {/* Action CTA: Admin Console for Admin, Rent Gear for Buyer, List Gear for Rentor */}
              {isAdminAccount ? (
                <button
                  onClick={() => setCurrentTab('admin')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#08101E] bg-white hover:bg-slate-100 rounded-lg transition-colors shadow-sm"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                  <span>Admin Console</span>
                </button>
              ) : currentUser?.role === 'renter' ? (
                <button
                  onClick={() => setCurrentTab('browse')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#08101E] bg-white hover:bg-slate-100 rounded-lg transition-colors shadow-sm"
                >
                  <Search className="w-3.5 h-3.5 text-sky-600" />
                  <span>Explore Gear</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (!currentUser) {
                      onOpenAuth('signin');
                    } else {
                      onOpenAddItem();
                    }
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#08101E] bg-white hover:bg-slate-100 rounded-lg transition-colors shadow-sm"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-sky-600" />
                  <span>List an Item</span>
                </button>
              )}

              {/* AUTH STATE: Initially NO PERSON IS LOGGED IN, shows Sign In & Sign Up */}
              {!currentUser ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenAuth('signin')}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5 text-sky-400" />
                    <span>Sign In</span>
                  </button>

                  <button
                    onClick={() => onOpenAuth('signup')}
                    className="px-3.5 py-1.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors shadow-sm hidden sm:inline-flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Sign Up</span>
                  </button>
                </div>
              ) : (
                /* WHEN LOGGED IN: Shows Pakistani User Avatar, Profile Dropdown and Log Out */
                <div className="relative">
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="flex items-center gap-2 p-1 pl-1.5 pr-2 rounded-lg border border-slate-700 hover:border-slate-600 hover:bg-slate-800 transition-colors focus:outline-none"
                  >
                    {currentUser.avatar && !avatarError ? (
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.name}
                        onError={() => setAvatarError(true)}
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-sky-500/60"
                      />
                    ) : (
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ring-1 ${
                        isAdminAccount
                          ? 'bg-amber-950 text-amber-300 ring-amber-500'
                          : currentUser.role === 'renter' 
                          ? 'bg-sky-950 text-sky-300 ring-sky-500' 
                          : 'bg-emerald-950 text-emerald-300 ring-emerald-500'
                      }`}>
                        {currentUser.name.charAt(0)}
                      </div>
                    )}
                    <div className="hidden lg:flex flex-col text-left">
                      <span className="text-xs font-semibold text-white leading-tight">
                        {currentUser.name}
                      </span>
                      <span className={`text-[10px] font-semibold leading-none ${isAdminAccount ? 'text-amber-300' : 'text-sky-300'}`}>
                        {isAdminAccount ? 'Platform Admin' : currentUser.role === 'renter' ? 'Buyer' : 'Rentor'}
                      </span>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {/* Dropdown Menu with Log Out */}
                  {userMenuOpen && (
                    <div 
                      className="absolute right-0 mt-2 w-64 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-left"
                      onMouseLeave={() => setUserMenuOpen(false)}
                    >
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                        <p className="text-xs text-slate-500">{currentUser.email}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {currentUser.city}{isAdminAccount && currentUser.phone ? ` · ${currentUser.phone}` : ''}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-600 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {isAdminAccount
                              ? `Admin Console Only${currentUser.cnic ? ` · CNIC ${currentUser.cnic}` : ''}`
                              : 'CNIC Verified · Escrow Protected'}
                          </span>
                        </div>
                      </div>

                      <div className="py-1">
                        {isAdminAccount ? (
                          <button
                            onClick={() => {
                              setCurrentTab('admin');
                              setUserMenuOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 text-xs text-sky-700 hover:bg-sky-50 flex items-center gap-2 font-semibold"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                            <span>Admin Console</span>
                          </button>
                        ) : (
                          <>
                            {currentUser.role === 'renter' ? (
                              <>
                                <button
                                  onClick={() => {
                                    setCurrentTab('dashboard');
                                    setUserMenuOpen(false);
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                                >
                                  <div className="flex items-center gap-2">
                                    <LayoutDashboard className="w-3.5 h-3.5 text-sky-500" />
                                    <span className="font-semibold text-slate-900">Buyer Dashboard</span>
                                  </div>
                                  <span className="text-[10px] text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded font-bold">Overview</span>
                                </button>

                                <button
                                  onClick={() => {
                                    setCurrentTab('bookings');
                                    setUserMenuOpen(false);
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                                >
                                  <div className="flex items-center gap-2">
                                    <PackageCheck className="w-3.5 h-3.5 text-slate-500" />
                                    <span>My Rentals & Gear</span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">{activeRentalsCount} active</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => {
                                    setCurrentTab('listings');
                                    setUserMenuOpen(false);
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                                >
                                  <span className="font-semibold text-slate-900">My Listings & Inventory</span>
                                  <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded font-bold">Manage</span>
                                </button>

                                <button
                                  onClick={() => {
                                    setCurrentTab('bookings');
                                    setUserMenuOpen(false);
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between"
                                >
                                  <span>Rentor Bookings</span>
                                  <span className="text-[10px] text-slate-400">{activeRentalsCount} active</span>
                                </button>
                              </>
                            )}

                            <button
                              onClick={() => {
                                setCurrentTab('profile');
                                setUserMenuOpen(false);
                              }}
                              className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                            >
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              <span>Personal Profile & CNIC</span>
                            </button>
                          </>
                        )}
                      </div>

                      {/* Log Out Button */}
                      <div className="border-t border-slate-100 pt-1 mt-1 px-2">
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            onLogout();
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2 font-semibold transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Log Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile menu toggle */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800 bg-[#08101E] px-4 pt-3 pb-5 space-y-2 text-slate-200">
            <button
              onClick={() => { setCurrentTab('home'); setMobileMenuOpen(false); }}
              className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg ${
                currentTab === 'home' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
              }`}
            >
              Home
            </button>
            <button
              onClick={() => { setCurrentTab('browse'); setMobileMenuOpen(false); }}
              className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg ${
                currentTab === 'browse' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
              }`}
            >
              Browse Items
            </button>
            {isAdminAccount ? (
              <button
                onClick={() => {
                  setCurrentTab('admin');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg flex items-center gap-2 ${
                  currentTab === 'admin' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>Admin Console</span>
              </button>
            ) : currentUser?.role === 'renter' ? (
              <>
                <button
                  onClick={() => { 
                    setCurrentTab('dashboard'); 
                    setMobileMenuOpen(false); 
                  }}
                  className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg flex items-center justify-between ${
                    currentTab === 'dashboard' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="w-4 h-4 text-sky-400" />
                    <span>Buyer Dashboard</span>
                  </div>
                  <span className="text-xs px-2 py-0.5 bg-sky-900 text-sky-200 rounded">Hub</span>
                </button>
                <button
                  onClick={() => { 
                    setCurrentTab('bookings'); 
                    setMobileMenuOpen(false); 
                  }}
                  className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg flex items-center justify-between ${
                    currentTab === 'bookings' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
                  }`}
                >
                  <span>My Rentals</span>
                  {activeRentalsCount > 0 && (
                    <span className="text-xs px-2 py-0.5 bg-sky-900 text-sky-200 rounded">
                      {activeRentalsCount}
                    </span>
                  )}
                </button>
              </>
            ) : currentUser?.role === 'owner' ? (
              <>
                <button
                  onClick={() => { 
                    setCurrentTab('listings'); 
                    setMobileMenuOpen(false); 
                  }}
                  className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg flex items-center justify-between ${
                    currentTab === 'listings' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
                  }`}
                >
                  <span>My Listings</span>
                  {pendingRequestsCount > 0 && (
                    <span className="text-xs px-2 py-0.5 bg-amber-900 text-amber-200 rounded">
                      {pendingRequestsCount} new
                    </span>
                  )}
                </button>
                <button
                  onClick={() => { 
                    setCurrentTab('bookings'); 
                    setMobileMenuOpen(false); 
                  }}
                  className={`w-full text-left px-3 py-2 text-sm font-medium rounded-lg flex items-center justify-between ${
                    currentTab === 'bookings' ? 'bg-sky-950 text-white font-bold' : 'hover:bg-slate-800'
                  }`}
                >
                  <span>Rentor Bookings</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => { 
                  onOpenAuth('signin'); 
                  setMobileMenuOpen(false); 
                }}
                className="w-full text-left px-3 py-2 text-sm font-medium rounded-lg hover:bg-slate-800 flex items-center gap-2"
              >
                <LayoutDashboard className="w-4 h-4 text-slate-400" />
                <span>Dashboard</span>
              </button>
            )}

            {/* Mobile Auth button */}
            {!currentUser ? (
              <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2">
                <button
                  onClick={() => { onOpenAuth('signin'); setMobileMenuOpen(false); }}
                  className="py-2 text-center text-xs font-semibold bg-slate-800 rounded-lg text-white"
                >
                  Sign In
                </button>
                <button
                  onClick={() => { onOpenAuth('signup'); setMobileMenuOpen(false); }}
                  className="py-2 text-center text-xs font-semibold bg-sky-600 rounded-lg text-white"
                >
                  Sign Up
                </button>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between px-3">
                <span className="text-xs text-slate-300">Logged in as {currentUser.name}</span>
                <button
                  onClick={() => { onLogout(); setMobileMenuOpen(false); }}
                  className="text-xs text-rose-400 font-semibold"
                >
                  Log Out
                </button>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
};
