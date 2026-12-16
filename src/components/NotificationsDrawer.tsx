import React from 'react';
import { 
  X, 
  Bell, 
  ShieldCheck, 
  Package, 
  CheckCircle2, 
  Clock, 
  Info,
  Check
} from 'lucide-react';
import { NotificationItem, Booking } from '../types/rental';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllAsRead: () => void;
  onMarkNotificationRead?: (id: string) => void;
  onDeleteNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
  onSelectNotification: (bookingId?: string) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllAsRead,
  onMarkNotificationRead,
  onDeleteNotification,
  onClearAllNotifications,
  onSelectNotification,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
      <div 
        className="w-full max-w-sm bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200"
        role="dialog"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onMarkAllAsRead}
              className="text-xs text-sky-600 hover:text-sky-800 font-semibold"
            >
              Mark all read
            </button>
            {onClearAllNotifications && notifications.length > 0 && (
              <button
                onClick={onClearAllNotifications}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold"
              >
                Clear
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              You are all caught up! No new notifications.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.isRead && onMarkNotificationRead) {
                    onMarkNotificationRead(n.id);
                  }
                  onSelectNotification(n.bookingId);
                  onClose();
                }}
                className={`p-3.5 rounded-xl cursor-pointer transition-colors space-y-1 ${
                  n.isRead ? 'bg-white hover:bg-slate-50' : 'bg-sky-50/60 hover:bg-sky-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-bold ${n.isRead ? 'text-slate-800' : 'text-sky-950'}`}>
                    {n.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] text-slate-400 font-mono">{n.timestamp}</span>
                    {onDeleteNotification && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNotification(n.id);
                        }}
                        className="p-0.5 text-slate-400 hover:text-rose-600 rounded"
                        aria-label="Delete notification"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {n.message}
                </p>
                {n.bookingId && (
                  <span className="text-[10px] text-sky-600 font-semibold inline-block pt-1">
                    View Booking Details →
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-100 bg-slate-50 text-center text-[11px] text-slate-400">
          RentMate System Realtime Alerts
        </div>

      </div>
    </div>
  );
};
