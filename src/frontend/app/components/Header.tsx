import { useState, useEffect, useRef } from 'react';
import { LogOut, AlertCircle, Key, Lock, CheckCircle, User, Shield, Eye, EyeOff } from 'lucide-react';
import logoImage from '../../assets/51a2e10862f1e2c14e3d10c41955bad7b6a0b15d.png';
import { supabase } from '../../../backend/supabase';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

interface HeaderProps {
  readonly onLogout: () => void;
}

export function Header({ onLogout }: HeaderProps) {
  const isOnline = useNetworkStatus();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const getUser = async () => {
      const { data } = await supabase.auth.getUser();
      setUserEmail(data.user?.email || null);
      if (data.user) {
        const { data: profile } = await supabase
          .schema('iam')
          .from('users')
          .select('role')
          .eq('auth_user_id', data.user.id)
          .single();
        setUserRole(profile?.role || null);
      }
    };
    getUser();
    
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Change Password States
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }

    setPasswordLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordLoading(false);

    if (error) {
      setPasswordError(error.message);
    } else {
      setPasswordSuccess("Password updated successfully.");
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setShowPasswordModal(false), 2000);
    }
  };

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
      <div className="header-container bg-[#4B0082] shadow-[0_4px_16px_rgba(0,0,0,0.12)] relative z-10 flex flex-col">
        {/* Main Navigation Bar - LRTA Purple */}
        <div className="px-4 sm:px-6 py-3 flex items-center justify-between relative">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {/* LRT Logo in upper left */}
            <img src={logoImage.src} alt="LRT Logo" className="w-10 h-10 sm:w-14 sm:h-14 object-contain shrink-0" />
            <div className="min-w-0">
              <h1 className="text-white tracking-wide font-bold truncate leading-tight" style={{ fontSize: "1.25rem", letterSpacing: "0.02em" }}>Command Center</h1>
              <p className="header-subtitle text-[#D8BFD8] font-medium font-['Inter'] truncate" style={{ fontSize: "0.85rem", marginTop: "2px" }}>Decision Support Dashboard</p>
            </div>
          </div>

          {/* Date/Time and Logout */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Date: 16px Inter Medium */}
            <div className="text-white font-medium font-['Inter'] whitespace-nowrap" style={{ fontSize: "0.95rem" }}>
              {new Date().toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              })}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/25 border border-white/20 text-white transition-all shrink-0"
                title="Profile Menu"
              >
                <User className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2.5 w-64 rounded-xl bg-white shadow-[0_12px_36px_rgba(0,0,0,0.18)] border border-gray-100 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="px-4 py-3.5 border-b border-gray-100 bg-slate-50/80">
                    <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      Logged in as
                    </p>
                    <p className="text-sm font-bold text-gray-900 truncate mb-2" title={userEmail || 'User'}>
                      {userEmail || 'Loading...'}
                    </p>
                    {userRole && (() => {
                      const isSuper = userRole === 'Superadmin' || userRole === 'Super Administrator';
                      const isPoAdmin = userRole === 'PO-ADMIN' || userRole === 'Provision Officer';
                      const isCco = userRole === 'Command Center Officer';
                      const displayRole = isSuper ? 'Superadmin' : isPoAdmin ? 'Provision Officer' : userRole;
                      const roleBg = isSuper ? '#FEF3C7' : isPoAdmin ? '#FEF9C3' : isCco ? '#EDE9FE' : '#E0F2FE';
                      const roleColor = isSuper ? '#B45309' : isPoAdmin ? '#A16207' : isCco ? '#4B0082' : '#0284C7';
                      const roleBorder = isSuper ? '#FDE68A' : isPoAdmin ? '#FEF08A' : isCco ? '#DDD6FE' : '#BAE6FD';

                      return (
                        <div className="flex items-center">
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap"
                            style={{
                              background: roleBg,
                              color: roleColor,
                              border: `1px solid ${roleBorder}`,
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}
                          >
                            <Shield className="w-3.5 h-3.5 shrink-0" />
                            {displayRole}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                  
                  <div className="p-1.5">
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        setShowPasswordModal(true);
                      }}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-gray-700 font-medium rounded-lg hover:bg-purple-50 hover:text-[#4B0082] transition-colors"
                    >
                      <Key className="w-4 h-4 text-gray-500" />
                      Change Password
                    </button>
                    
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        handleLogoutClick();
                      }}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-red-600 font-medium rounded-lg hover:bg-red-50 transition-colors mt-0.5"
                    >
                      <LogOut className="w-4 h-4 text-red-500" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        
        {/* Offline Indicator Banner */}
        {!isOnline && (
          <div className="bg-amber-500 text-white text-xs sm:text-sm font-medium py-1.5 px-4 sm:px-6 flex items-center justify-center gap-2 shadow-inner">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>You are currently offline. Displaying cached data. Some features may be disabled.</span>
          </div>
        )}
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
      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-lg shadow-[0_24px_64px_rgba(0,0,0,0.35)] w-full max-w-md mx-auto overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#4B0082] px-6 py-4 flex items-center gap-3">
              <Lock className="w-5 h-5 text-white" />
              <h2 className="text-white font-bold text-lg">Change Password</h2>
            </div>

            {/* Modal Content */}
            <div className="px-6 py-6">
              <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
                <div className="bg-purple-50 border border-purple-100 rounded-lg p-3 flex items-start gap-2.5">
                  <Shield className="w-4 h-4 text-[#4B0082] mt-0.5 shrink-0" />
                  <p className="text-xs text-purple-900 leading-relaxed font-medium">
                    Password must be at least 8 characters and include uppercase, lowercase, numbers, and symbols.
                  </p>
                </div>

                {passwordError && (
                  <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-red-700 text-sm">{passwordError}</p>
                  </div>
                )}
                {passwordSuccess && (
                  <div className="flex items-start gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                    <p className="text-green-700 text-sm">{passwordSuccess}</p>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[#2F2F2F] text-sm font-semibold">New Password</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      className="w-full pl-4 pr-10 py-2 rounded-lg border border-[#D1D1D6] bg-[#FAFAFA] text-sm outline-none focus:ring-2 focus:ring-[#4B0082]/40 focus:border-[#4B0082] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[#2F2F2F] text-sm font-semibold">Confirm New Password</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="w-full pl-4 pr-10 py-2 rounded-lg border border-[#D1D1D6] bg-[#FAFAFA] text-sm outline-none focus:ring-2 focus:ring-[#4B0082]/40 focus:border-[#4B0082] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                
                <div className="flex justify-end gap-3 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasswordModal(false);
                      setNewPassword('');
                      setConfirmPassword('');
                      setPasswordError('');
                      setPasswordSuccess('');
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="px-5 py-2 bg-[#4B0082] text-white rounded-lg text-sm font-semibold shadow-md hover:bg-[#3a0066] active:bg-[#2d004f] disabled:opacity-70 flex items-center gap-2"
                  >
                    {passwordLoading ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}