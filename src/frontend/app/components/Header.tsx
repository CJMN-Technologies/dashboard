import { useState } from 'react';
import { LogOut, AlertCircle } from 'lucide-react';
import logoImage from '../../assets/51a2e10862f1e2c14e3d10c41955bad7b6a0b15d.png';

interface HeaderProps {
  readonly onLogout: () => void;
}

export function Header({ onLogout }: HeaderProps) {
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogoutClick = () => {
    setShowLogoutModal(true);
  };

  const handleConfirmLogout = () => {
    setShowLogoutModal(false);
    onLogout();
  };

  const handleCancelLogout = () => {
    setShowLogoutModal(false);
  };

  return (
    <>
      <div className="header-container bg-[#4B0082] shadow-[0_4px_16px_rgba(0,0,0,0.12)] relative z-10">
        {/* Main Navigation Bar - LRTA Purple */}
        <div className="px-4 sm:px-6 py-3 flex items-center justify-between relative">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {/* LRT Logo in upper left */}
            <img src={logoImage.src} alt="LRT Logo" className="w-10 h-10 sm:w-14 sm:h-14 object-contain shrink-0" />
            <div className="min-w-0">
              <h1 className="text-white text-base sm:text-xl tracking-wide font-bold truncate">Command Center</h1>
              <p className="header-subtitle text-xs sm:text-sm text-[#D8BFD8] font-medium font-['Inter'] truncate">Decision Support Dashboard</p>
            </div>
          </div>

          {/* Date/Time and Logout */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Date: 16px Inter Medium */}
            <div className="text-white text-xs sm:text-sm font-medium font-['Inter'] whitespace-nowrap">
              {new Date().toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              })}
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogoutClick}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-white/10 hover:bg-white/20 active:bg-white/25 border border-white/20 text-white transition-all group shrink-0"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-medium">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-[0_24px_64px_rgba(0,0,0,0.35)] w-full max-w-md mx-4 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#4B0082] px-6 py-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-white" />
              <h2 className="text-white font-bold text-lg">Confirm Logout</h2>
            </div>

            {/* Modal Content */}
            <div className="px-6 py-6">
              <p className="text-slate-700 text-sm leading-relaxed">
                Are you sure you want to logout from this session? You will need to re-authenticate to access the portal.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="px-6 pb-6 flex gap-3 justify-end">
              <button
                onClick={handleCancelLogout}
                className="px-6 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold text-sm hover:bg-gray-50 transition-all shadow-sm"
              >
                No
              </button>
              <button
                onClick={handleConfirmLogout}
                className="px-6 py-2.5 rounded-lg bg-[#4B0082] text-white font-semibold text-sm hover:bg-[#3a0066] transition-all shadow-[0_4px_12px_rgba(75,0,130,0.4)]"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}