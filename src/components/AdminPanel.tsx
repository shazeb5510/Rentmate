import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Users, 
  Package, 
  Calendar, 
  Star, 
  BarChart3, 
  Search, 
  CheckCircle, 
  AlertTriangle, 
  Trash2, 
  DollarSign,
  TrendingUp,
  RotateCcw
} from 'lucide-react';
import { UserAccount, RentalItem, Booking } from '../types/rental';
import { resolveImageUrl, handleItemImageError } from '../utils/imageAssets';

interface AdminPanelProps {
  users: UserAccount[];
  items: RentalItem[];
  bookings: Booking[];
  onToggleUserVerification: (userId: string) => void;
  onApproveListing: (itemId: string) => void;
  onDelistItem: (itemId: string) => void;
  onReleaseEscrowDispute: (bookingId: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  users,
  items,
  bookings,
  onToggleUserVerification,
  onApproveListing,
  onDelistItem,
  onReleaseEscrowDispute,
}) => {
  const [adminTab, setAdminTab] = useState<'reports' | 'users' | 'listings' | 'bookings' | 'reviews'>('reports');
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  // Calculate platform metrics in PKR
  const totalGMV = bookings.reduce((sum, b) => sum + b.totalPaid, 0);
  const platformRevenue = Math.round(totalGMV * 0.10);
  const escrowHeld = bookings.filter(b => b.depositStatus === 'Held in Escrow').reduce((sum, b) => sum + b.securityDeposit, 0);

  return (
    <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-8 space-y-8">
      
      {/* Admin Title Card with Navy Blue styling */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-sky-700 font-bold bg-sky-50 px-2.5 py-0.5 rounded">
                Operations Pakistan
              </span>
              <span className="text-xs text-slate-500">RentMate Pakistan Console</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Admin & Trust Operations Center (PKR)
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>NADRA CNIC Verification Compliant</span>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-6 border-t border-slate-100 overflow-x-auto">
          <button
            onClick={() => setAdminTab('reports')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              adminTab === 'reports' ? 'bg-[#08101E] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Reports & GMV (PKR)</span>
          </button>

          <button
            onClick={() => setAdminTab('users')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              adminTab === 'users' ? 'bg-[#08101E] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Pakistani Users ({users.length})</span>
          </button>

          <button
            onClick={() => setAdminTab('listings')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              adminTab === 'listings' ? 'bg-[#08101E] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Listings ({items.length})</span>
          </button>

          <button
            onClick={() => setAdminTab('bookings')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              adminTab === 'bookings' ? 'bg-[#08101E] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Bookings & Escrow ({bookings.length})</span>
          </button>

          <button
            onClick={() => setAdminTab('reviews')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 shrink-0 ${
              adminTab === 'reviews' ? 'bg-[#08101E] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Reviews Moderation</span>
          </button>
        </div>

      </div>

      {/* 1. REPORTS & ANALYTICS IN PKR */}
      {adminTab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Gross Rental Volume (PKR)</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">Rs. {totalGMV.toLocaleString()}</p>
              <span className="text-[11px] text-emerald-600 font-medium">↑ +32% across Karachi & Lahore</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Platform Commission (10%)</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">Rs. {platformRevenue.toLocaleString()}</p>
              <span className="text-[11px] text-slate-500">Net platform earnings</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Escrow Balance</span>
              <p className="text-2xl font-bold font-mono text-sky-700 mt-1">Rs. {escrowHeld.toLocaleString()}</p>
              <span className="text-[11px] text-sky-600">Held in escrow account</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Safe Return Pass Rate</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">99.2%</p>
              <span className="text-[11px] text-emerald-600 font-medium">Clean returns without deductions</span>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Rental Volume by Category (Pakistan)</h3>
            <div className="space-y-3">
              {[
                { name: 'Cameras & Optics', share: '46%', gmv: 'Rs. 720,000', count: '48 Rentals' },
                { name: 'Projectors & AV', share: '22%', gmv: 'Rs. 340,000', count: '29 Rentals' },
                { name: 'Camping & Outdoor (Northern Areas)', share: '18%', gmv: 'Rs. 280,000', count: '31 Rentals' },
                { name: 'Power Tools', share: '14%', gmv: 'Rs. 145,000', count: '22 Rentals' },
              ].map((c) => (
                <div key={c.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{c.name} ({c.count})</span>
                    <span className="font-mono tabular-nums text-slate-600">{c.gmv} · {c.share}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div 
                      className="bg-sky-600 h-full rounded-full"
                      style={{ width: c.share }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. USERS MANAGEMENT */}
      {adminTab === 'users' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Registered Pakistani Users</h3>
            <span className="text-xs text-slate-500">{users.length} verified accounts</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="p-3 pl-4">User</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">City</th>
                  <th className="p-3">CNIC Number</th>
                  <th className="p-3">Identity Status</th>
                  <th className="p-3 pr-4 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="p-3 pl-4">
                      <div className="flex items-center gap-2.5">
                        {u.avatar && !failedAvatars[u.id] ? (
                          <img 
                            src={u.avatar} 
                            alt={u.name} 
                            onError={() => setFailedAvatars((prev) => ({ ...prev, [u.id]: true }))}
                            className="w-7 h-7 rounded-full object-cover" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            u.role === 'admin'
                              ? 'bg-amber-100 text-amber-900'
                              : u.role === 'renter'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {u.name.charAt(0)}
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-slate-900">{u.name}</p>
                          <p className="text-slate-400 text-[11px]">{u.email}</p>
                          {u.phone && (
                            <p className="text-slate-500 text-[10px] font-mono">{u.phone}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-3 font-medium text-slate-700">
                      {u.role === 'admin' ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                          Admin Console
                        </span>
                      ) : u.role === 'owner' ? (
                        'Rentor'
                      ) : (
                        'Buyer'
                      )}
                    </td>
                    <td className="p-3 text-slate-600">{u.city}</td>
                    <td className="p-3 font-mono text-slate-600">{u.cnic || '42201-XXXXXXX-X'}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        u.isIdentityVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {u.isIdentityVerified ? 'CNIC Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="p-3 pr-4 text-right">
                      {u.role === 'admin' ? (
                        <span className="text-[11px] font-semibold text-amber-700">
                          Platform Admin
                        </span>
                      ) : (
                        <button
                          onClick={() => onToggleUserVerification(u.id)}
                          className="text-[11px] font-semibold text-sky-600 hover:text-sky-800"
                        >
                          {u.isIdentityVerified ? 'Revoke Status' : 'Verify CNIC'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. LISTINGS MODERATION */}
      {adminTab === 'listings' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Equipment Catalog Moderation (Pakistan)</h3>
            <span className="text-xs text-slate-500">{items.length} live listings</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="p-3 pl-4">Listing</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Daily Rate (PKR)</th>
                  <th className="p-3">Security Deposit</th>
                  <th className="p-3">Owner</th>
                  <th className="p-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50">
                    <td className="p-3 pl-4 max-w-xs">
                      <div className="flex items-center gap-2.5">
                        <img 
                          src={resolveImageUrl(item.imageUrl, item.category)} 
                          alt={item.title} 
                          onError={(e) => handleItemImageError(e, item.category)}
                          className="w-8 h-8 rounded-lg object-cover" 
                          referrerPolicy="no-referrer"
                        />
                        <span className="font-bold text-slate-900 truncate">{item.title}</span>
                      </div>
                    </td>
                    <td className="p-3 text-slate-600">{item.category}</td>
                    <td className="p-3 font-mono font-semibold text-slate-900">Rs. {item.dailyPrice.toLocaleString()}/day</td>
                    <td className="p-3 font-mono text-slate-700">Rs. {item.securityDeposit.toLocaleString()}</td>
                    <td className="p-3 text-slate-700">{item.ownerName} ({item.city})</td>
                    <td className="p-3 pr-4 text-right">
                      <button
                        onClick={() => onDelistItem(item.id)}
                        className="text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                      >
                        Remove Listing
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. BOOKINGS & ESCROW */}
      {adminTab === 'bookings' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Platform Bookings & Escrow (PKR)</h3>
            <span className="text-xs text-slate-500">{bookings.length} recorded bookings</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="p-3 pl-4">Booking ID</th>
                  <th className="p-3">Equipment</th>
                  <th className="p-3">Renter & Owner</th>
                  <th className="p-3">Rental Dates</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Escrow Deposit</th>
                  <th className="p-3 pr-4 text-right">Dispute Mgmt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/50">
                    <td className="p-3 pl-4 font-mono font-bold text-slate-800">{b.id}</td>
                    <td className="p-3 max-w-xs truncate font-medium text-slate-900">{b.itemTitle}</td>
                    <td className="p-3 text-slate-600">
                      <span>{b.renterName}</span> <span className="text-slate-400">→</span> <span>{b.ownerName}</span>
                    </td>
                    <td className="p-3 text-slate-600">{b.startDate} to {b.endDate}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-100 text-sky-800">
                        {b.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono font-semibold text-emerald-700">
                      Rs. {b.securityDeposit.toLocaleString()} ({b.depositStatus})
                    </td>
                    <td className="p-3 pr-4 text-right">
                      {b.depositStatus === 'Held in Escrow' ? (
                        <button
                          onClick={() => onReleaseEscrowDispute(b.id)}
                          className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-800"
                        >
                          Manual Release
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. REVIEWS MODERATION */}
      {adminTab === 'reviews' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Community Reviews & Trust Logs (Pakistan)</h3>
          <div className="space-y-3">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">Shazeb Ahmed</span>
                  <span className="text-slate-400">reviewed</span>
                  <span className="font-semibold text-slate-700">Sony Alpha a7 IV</span>
                </div>
                <span className="text-amber-500 font-bold">5.0 ★</span>
              </div>
              <p className="text-xs text-slate-600">
                "Tent was in pristine condition! Kept us warm and completely dry in Fairy Meadows. Hamza was super responsive and pickup was seamless."
              </p>
              <span className="text-[10px] text-emerald-700 font-semibold block">
                ✓ Verified Hand-off & Return Completed
              </span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
