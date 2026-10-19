import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, EyeOff, Shield, AlertCircle, Train, XCircle } from 'lucide-react';
import logoImage from '../../assets/51a2e10862f1e2c14e3d10c41955bad7b6a0b15d.png';
import backgroundImage from '../../imports/image.png';
import { supabase } from '../../../backend/supabase';

interface LoginPageProps {
  readonly onLogin: () => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [showAccessDenied, setShowAccessDenied] = useState(false);
  const [rejectedRole, setRejectedRole] = useState('');
  
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    const isRemembered = localStorage.getItem('rememberMe') === 'true';
    setRememberMe(isRemembered);
    if (isRemembered) {
      const savedEmail = localStorage.getItem('rememberedEmail');
      if (savedEmail) {
        setUsername(savedEmail);
      }
    }
  }, []);

  // Forgot password states
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');

  const handleForgotPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');
    setForgotLoading(true);

    try {
      const inputIdentifier = forgotEmail.trim();

      // Pre-validate application RBAC permissions via secure RPC
      const { data: permCheck } = await supabase
        .schema('iam')
        .rpc('validate_forgot_password_permission', {
          p_identifier: inputIdentifier,
          p_app: 'command-center'
        });

      if (permCheck && !permCheck.allowed) {
        setForgotError(permCheck.error || 'Access Denied: Only Command Center Officers and Superadmins can reset passwords from this dashboard.');
        setForgotLoading(false);
        return;
      }

      const emailToSend = permCheck?.email || inputIdentifier;

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: { type: 'forgot-password', email: emailToSend, client: 'command-center' }
      });

      if (error) {
        let errorMsg = 'Failed to reset password';
        try {
          if (error.context && typeof error.context.json === 'function') {
            const errJson = await error.context.json();
            if (errJson?.error) errorMsg = errJson.error;
          } else if (error.message) {
            errorMsg = error.message;
          }
        } catch (_) {
          if (error.message) errorMsg = error.message;
        }
        setForgotError(errorMsg);
      } else if (data && data.error) {
        setForgotError(data.error);
      } else {
        setForgotSuccess(`Temporary password sent to ${emailToSend}. Please check your inbox.`);
      }
    } catch (err: any) {
      setForgotError(err?.message || 'An unexpected error occurred.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      setIsLoading(false);
      setShake(true);
      setTimeout(() => setShake(false), 600);
      return;
    }

    let loginEmail = username.trim();
    if (!loginEmail.includes('@')) {
      const { data: userData } = await supabase
        .schema('iam')
        .from('users')
        .select('email')
        .eq('username', loginEmail)
        .maybeSingle();

      if (userData?.email) {
        loginEmail = userData.email;
      }
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: password,
    });

    if (authError) {
      setError(authError.message);
      setIsLoading(false);
      setShake(true);
      setTimeout(() => setShake(false), 600);
      return;
    }

    // Single Active Device Check: Hard block if account is active on another device
    const userIdentifier = authData.user.id || authData.user.email || username;
    const { data: canLogin } = await supabase.schema('iam').rpc('can_account_login', {
      p_user_id: userIdentifier
    });

    if (canLogin && canLogin.allowed === false) {
      await supabase.auth.signOut();
      setError(canLogin.message || 'Account is currently active on another device. Please log out from the active device before signing in here.');
      setIsLoading(false);
      setShake(true);
      setTimeout(() => setShake(false), 600);
      return;
    }

    // RBAC Check
    const { data: roleData, error: roleError } = await supabase
      .schema('iam')
      .from('users')
      .select('role')
      .eq('auth_user_id', authData.user.id)
      .single();

    if (roleError || !roleData) {
      await supabase.schema('iam').rpc('log_audit_event', {
        p_action: 'System Login',
        p_target: 'Command Center Dashboard',
        p_result: 'error'
      });
      await supabase.auth.signOut();
      setError('Failed to verify user permissions.');
      setIsLoading(false);
      setShake(true);
      setTimeout(() => setShake(false), 600);
      return;
    }

    const isSuperadmin = ['Superadmin', 'Super Administrator', 'PO-ADMIN'].includes(roleData.role);
    const isAuthorized = roleData.role === 'Command Center Officer' || isSuperadmin;

    if (!isAuthorized) {
      await supabase.schema('iam').rpc('log_audit_event', {
        p_action: 'System Login',
        p_target: 'Command Center Dashboard',
        p_result: 'error'
      });
      await supabase.auth.signOut();
      setRejectedRole(roleData.role || 'Unknown Role');
      setShowAccessDenied(true);
      setIsLoading(false);
      return;
    }

    await supabase.schema('iam').rpc('log_audit_event', {
      p_action: 'System Login',
      p_target: 'Command Center Dashboard',
      p_result: 'success'
    });

    // Single Active Device Session Control
    const sessionToken = crypto.randomUUID();
    localStorage.setItem('active_session_token', sessionToken);
    localStorage.setItem('active_user_identity', username);

    try {
      await supabase.schema('iam').rpc('register_login_session', {
        p_user_id: userIdentifier,
        p_session_token: sessionToken
      });
    } catch (err) {
      console.error('Failed to register session token:', err);
    }

    if (rememberMe) {
      localStorage.setItem('rememberedEmail', username);
    } else {
      localStorage.removeItem('rememberedEmail');
    }

    onLogin();
  };

  return (
    <div className="min-h-screen flex font-['Inter'] relative overflow-hidden">
      {/* Background image */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${backgroundImage.src})`,
        }}
      />
      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#1a003a]/90 via-[#4B0082]/80 to-[#2d0057]/90" />

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full px-4 py-12">
        {/* Top branding */}
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="flex flex-col items-center mb-3"
        >
          <div className="flex items-center gap-4">
            <img
              src={logoImage.src}
              alt="LRT-2 Logo"
              className="w-16 h-16 object-contain drop-shadow-lg"
            />
            <div className="text-left">
              <h1 className="text-white text-2xl tracking-wide font-bold leading-tight">
                COMMAND CENTER
              </h1>
              <p className="text-[#D8BFD8] text-sm font-medium mt-0.5">
                Decision Support Dashboard
              </p>
            </div>
          </div>
        </motion.div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.15, ease: 'easeOut' }}
          className={`w-full max-w-md bg-white rounded-[16px] shadow-[0_24px_64px_rgba(0,0,0,0.35)] overflow-hidden transition-transform ${shake ? 'animate-[shake_0.4s_ease-in-out]' : ''}`}
          style={{
            animation: shake ? 'shake 0.4s ease-in-out' : undefined,
          }}
        >
          {/* Card Header */}
          <div className="bg-[#4B0082] px-8 py-6 flex items-center gap-3">
            <div>
              <p className="text-white font-semibold text-base">Authorized Personnel Only</p>
              <p className="text-[#D8BFD8] text-xs mt-0.5">Enter your credentials to access the dashboard</p>
            </div>
          </div>

          {/* Card Body */}
          <div className="px-8 py-8">
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              {/* Error Message */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3.5 shadow-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  <div className="flex flex-col text-left">
                    <p className="text-red-900 font-bold text-xs uppercase tracking-wider">Access Blocked</p>
                    <p className="text-red-800 text-xs mt-0.5 font-medium leading-relaxed">{error}</p>
                  </div>
                </motion.div>
              )}

              {/* Username Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="username"
                  className="text-[#2F2F2F] text-sm font-semibold"
                >
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  required
                  className="w-full px-4 py-3 rounded-lg border border-[#D1D1D6] bg-[#FAFAFA] text-[#2F2F2F] placeholder-[#A0A0A8] outline-none focus:ring-2 focus:ring-[#4B0082]/40 focus:border-[#4B0082] transition-all text-sm"
                />
              </div>

              {/* Password Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="password"
                  className="text-[#2F2F2F] text-sm font-semibold"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full px-4 py-3 pr-12 rounded-lg border border-[#D1D1D6] bg-[#FAFAFA] text-[#2F2F2F] placeholder-[#A0A0A8] outline-none focus:ring-2 focus:ring-[#4B0082]/40 focus:border-[#4B0082] transition-all text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A0A0A8] hover:text-[#4B0082] transition-colors p-1 rounded"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember + Forgot */}
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRememberMe(checked);
                      if (checked) {
                        localStorage.setItem('rememberMe', 'true');
                      } else {
                        localStorage.removeItem('rememberMe');
                      }
                    }}
                    className="w-4 h-4 rounded border-[#D1D1D6] accent-[#4B0082] cursor-pointer"
                  />
                  <span className="text-sm text-[#6B6B7B]">Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotPassword(true);
                    setForgotError('');
                    setForgotSuccess('');
                    setForgotEmail('');
                  }}
                  className="text-sm text-[#4B0082] hover:underline font-medium"
                >
                  Forgot password?
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-lg bg-[#4B0082] hover:bg-[#3a0066] active:bg-[#2d004f] text-white font-semibold text-sm transition-all shadow-[0_4px_12px_rgba(75,0,130,0.4)] hover:shadow-[0_6px_18px_rgba(75,0,130,0.5)] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-1"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>Authenticating…</span>
                  </>
                ) : (
                  <>
                    <Train className="w-4 h-4" />
                    <span>Access Command Center</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </motion.div>

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-8 text-[#D8BFD8]/60 text-xs text-center"
        >
          © 2026 CJMN Technologies
        </motion.p>
      </div>

      {/* Access Denied Modal */}
      <AnimatePresence>
        {showAccessDenied && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowAccessDenied(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full flex flex-col items-center text-center z-10"
            >
              <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mb-6 border-4 border-red-50 shadow-inner">
                <XCircle className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
              <p className="text-gray-600 mb-8 text-sm leading-relaxed">
                Your account is registered as a <span className="font-bold text-[#4B0082] px-1 py-0.5 bg-purple-50 rounded">{rejectedRole}</span>. 
                <br className="mb-2" />
                You are not authorized to access the Command Center Dashboard. Please use the appropriate platform for your operational role.
              </p>
              <button
                onClick={() => setShowAccessDenied(false)}
                className="w-full py-3 rounded-xl bg-[#4B0082] hover:bg-[#3a0066] active:bg-[#2d004f] text-white font-semibold text-sm transition-all shadow-[0_4px_12px_rgba(75,0,130,0.3)] hover:shadow-[0_6px_18px_rgba(75,0,130,0.4)]"
              >
                Acknowledge & Return
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgotPassword && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowForgotPassword(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full z-10"
            >
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Reset Password</h2>
              <p className="text-gray-600 mb-6 text-sm">
                Enter your registered Command Center Officer email address. We'll send you a secure temporary password.
              </p>
              
              <form onSubmit={handleForgotPassword} className="flex flex-col gap-4">
                {forgotError && (
                  <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-red-700 text-sm">{forgotError}</p>
                  </div>
                )}
                {forgotSuccess && (
                  <div className="flex items-start gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <Shield className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                    <p className="text-green-700 text-sm">{forgotSuccess}</p>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="forgotEmail" className="text-[#2F2F2F] text-sm font-semibold">Email Address</label>
                  <input
                    id="forgotEmail"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    className="w-full px-4 py-3 rounded-lg border border-[#D1D1D6] bg-[#FAFAFA] text-[#2F2F2F] outline-none focus:ring-2 focus:ring-[#4B0082]/40 focus:border-[#4B0082] transition-all text-sm"
                  />
                </div>
                <div className="flex justify-end gap-3 mt-4">
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-5 py-2 bg-[#4B0082] text-white rounded-lg text-sm font-semibold shadow-md hover:bg-[#3a0066] active:bg-[#2d004f] disabled:opacity-70 flex items-center gap-2"
                  >
                    {forgotLoading ? (
                      <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    ) : null}
                    {forgotLoading ? 'Processing...' : 'Send Temp Password'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Shake keyframe */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          15% { transform: translateX(-8px); }
          30% { transform: translateX(8px); }
          45% { transform: translateX(-6px); }
          60% { transform: translateX(6px); }
          75% { transform: translateX(-3px); }
          90% { transform: translateX(3px); }
        }
      `}</style>
    </div>
  );
}