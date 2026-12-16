import React from 'react';
import { ShieldCheck, Heart } from 'lucide-react';
import { RentMateLogo } from './RentMateLogo';

interface FooterProps {
  onNavigate: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-[#08101E] text-slate-300 text-xs border-t border-slate-800">
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-12">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          
          {/* Brand info */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <RentMateLogo size={32} />
              <span className="text-lg font-bold text-white tracking-tight">
                Rent<span className="text-sky-400">Mate</span>
                <span className="text-[10px] text-sky-300 ml-1.5 font-mono">Pakistan</span>
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed max-w-sm">
              Pakistan's peer-to-peer equipment rental network. Rent high-end cameras, projectors, camping gear, and power tools across Karachi, Lahore, and Islamabad.
            </p>
            <div className="flex items-center gap-2 text-emerald-400 font-medium pt-1">
              <ShieldCheck className="w-4 h-4" />
              <span>All rentals secured by Rs. 200,000 Escrow Protection</span>
            </div>
          </div>

          {/* Column 1: Rent Gear */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Rent Gear</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><button onClick={() => onNavigate('browse')} className="hover:text-white transition-colors">Cameras & Cinema</button></li>
              <li><button onClick={() => onNavigate('browse')} className="hover:text-white transition-colors">4K Laser Projectors</button></li>
              <li><button onClick={() => onNavigate('browse')} className="hover:text-white transition-colors">Northern Camping Kits</button></li>
              <li><button onClick={() => onNavigate('browse')} className="hover:text-white transition-colors">Power Tools & Drills</button></li>
              <li><button onClick={() => onNavigate('browse')} className="hover:text-white transition-colors">DJI Drones & Gimbals</button></li>
            </ul>
          </div>

          {/* Column 2: For Owners */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">For Owners</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><button onClick={() => onNavigate('listings')} className="hover:text-white transition-colors">List Your Equipment</button></li>
              <li><button onClick={() => onNavigate('profile')} className="hover:text-white transition-colors">Owner CNIC Guarantee</button></li>
              <li><button onClick={() => onNavigate('listings')} className="hover:text-white transition-colors">JazzCash & Bank Payouts</button></li>
              <li><button onClick={() => onNavigate('listings')} className="hover:text-white transition-colors">Availability Calendar</button></li>
            </ul>
          </div>

          {/* Column 3: Platform Trust */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Pakistan Operations</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><button onClick={() => onNavigate('admin')} className="hover:text-white transition-colors">Admin Console</button></li>
              <li><button onClick={() => onNavigate('bookings')} className="hover:text-white transition-colors">Pickup Handshake Token</button></li>
              <li><button onClick={() => onNavigate('profile')} className="hover:text-white transition-colors">CNIC Verification</button></li>
              <li><span className="text-slate-500">PKR Escrow Deposit Policy</span></li>
            </ul>
          </div>

        </div>

        <div className="mt-12 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between text-slate-500 gap-4">
          <p>© 2026 RentMate Pakistan Pvt Ltd. All rights reserved.</p>
          <div className="flex items-center gap-4 text-[11px]">
            <span>Karachi · Lahore · Islamabad · Rawalpindi</span>
            <span>·</span>
            <span>Privacy Policy</span>
            <span>·</span>
            <span>Terms of Service</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
