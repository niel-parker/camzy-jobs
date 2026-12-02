'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { LogIn, Mail, Phone, ShieldCheck, CheckCircle2, AlertCircle, ArrowRight, RefreshCw, Sparkles, KeyRound, X, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const { sdk, login, setUser } = useTheme();
  const router = useRouter();

  const [authMode, setAuthMode] = useState<'OTP' | 'PASSWORD'>('OTP');
  const [identifier, setIdentifier] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [demoOtp, setDemoOtp] = useState<string | null>(null);

  // Traditional password state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Candidate Forgot Password State
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [showForgotPass, setShowForgotPass] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [demoForgotOtp, setDemoForgotOtp] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // 3-Minute Resend Timer (180 Seconds)
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let interval: any = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendTimer]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await sdk.requestOtp(identifier);
      setOtpSent(true);
      setResendTimer(180); // Start 3-minute timer
      if (res.otpCode) setDemoOtp(res.otpCode);
      setSuccessMsg(res.message || 'OTP verification code dispatched successfully.');
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch verification OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const authRes = await sdk.verifyOtp(identifier, otpCode);
      setUser(authRes.user);
      setSuccessMsg(authRes.message || 'Authentication successful!');

      setTimeout(() => {
        if (authRes.user.role === 'SUPER_ADMIN') {
          router.push('/admin/dashboard');
        } else if (authRes.user.role === 'COMPANY_ADMIN' || authRes.user.role === 'RECRUITER') {
          router.push('/employer/dashboard');
        } else {
          router.push('/candidate/profile');
        }
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Invalid verification OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const loggedInUser = await login(email, password);
      setSuccessMsg(`Welcome back, ${loggedInUser.firstName}!`);

      setTimeout(() => {
        if (loggedInUser.role === 'SUPER_ADMIN') {
          router.push('/admin/dashboard');
        } else if (loggedInUser.role === 'COMPANY_ADMIN' || loggedInUser.role === 'RECRUITER') {
          router.push('/employer/dashboard');
        } else {
          router.push('/candidate/profile');
        }
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotMsg(null);
    if (!forgotEmail.trim()) {
      setForgotError('Please enter your registered email address.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await sdk.requestPasswordResetOtp(forgotEmail.toLowerCase().trim());
      if (res.otpCode) setDemoForgotOtp(res.otpCode);
      setForgotStep('VERIFY');
      setForgotMsg(res.message || 'Verification code sent to your registered email.');
    } catch (err: any) {
      setForgotError(err.message || 'Failed to send password reset code.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    if (!forgotOtp.trim() || !forgotNewPassword) {
      setForgotError('Please enter both the OTP and your new password.');
      return;
    }
    if (forgotNewPassword.length < 6) {
      setForgotError('New password must be at least 6 characters.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await sdk.resetPassword({
        email: forgotEmail.toLowerCase().trim(),
        otp: forgotOtp.trim(),
        newPassword: forgotNewPassword,
      });
      setForgotMsg(res.message || 'Password updated successfully! You can now log in.');
      setEmail(forgotEmail.trim());
      setPassword(forgotNewPassword);
      setTimeout(() => {
        setIsForgotPasswordOpen(false);
        setForgotStep('REQUEST');
        setForgotEmail('');
        setForgotOtp('');
        setForgotNewPassword('');
        setDemoForgotOtp(null);
      }, 2000);
    } catch (err: any) {
      setForgotError(err.message || 'Invalid or expired reset OTP code.');
    } finally {
      setForgotLoading(false);
    }
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="theme-surface border theme-border rounded-3xl shadow-2xl p-8 space-y-6 relative overflow-hidden">
        {/* Decorative ambient background */}
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header Title */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-block mb-1 group">
            <img
              src="/logo.png"
              alt="Camzy Jobs"
              className="h-12 w-auto mx-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>
          <h1 className="text-2xl font-black tracking-tight theme-text">
            Sign In or <span className="text-indigo-500">Register</span>
          </h1>
          <p className="text-xs theme-muted">
            Single entry: Existing users sign in instantly, new candidates are auto-registered via OTP
          </p>
        </div>

        {/* Employer / Recruiter Entry Banner */}
        {/* <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/50 flex items-center justify-between text-xs">
          <div>
            <div className="text-purple-700 dark:text-purple-300 font-bold">Hiring Top Talent?</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Post jobs &amp; search 10M+ resumes</div>
          </div>
          <Link
            href="/employer/login"
            className="px-3 py-1.5 rounded-xl bg-[#5e17eb] hover:bg-[#4d0ec5] text-white font-bold text-xs shadow-sm flex items-center gap-1 transition-all"
          >
            <span>Employer Login</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div> */}

        {/* Toggle Mode Tabs */}
        <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 theme-border border text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setAuthMode('OTP');
              setError(null);
            }}
            className={`py-2 rounded-xl transition-all flex items-center justify-center space-x-1.5 ${authMode === 'OTP'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'theme-muted hover:theme-text'
              }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>OTP One-Click</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('PASSWORD');
              setError(null);
            }}
            className={`py-2 rounded-xl transition-all flex items-center justify-center space-x-1.5 ${authMode === 'PASSWORD'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'theme-muted hover:theme-text'
              }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Password Login</span>
          </button>
        </div>

        {/* Status Alerts */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* OTP Authentication Flow */}
        {authMode === 'OTP' && (
          <div>
            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold theme-text uppercase tracking-wider mb-1.5">
                    Email Address or Phone Number
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 theme-muted" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. 9876543210 or alex@example.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border theme-border theme-input theme-text text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                    />
                  </div>
                  <p className="text-[11px] theme-muted mt-1.5">
                    Enter your 10-digit mobile number (SMS OTP) or email address to receive a 6-digit OTP code. If your account exists, you will be logged in; otherwise a candidate account is created instantly.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || !identifier.trim()}
                  className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center space-x-2"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{loading ? 'Sending OTP...' : 'Get Verification OTP'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300">
                  OTP sent to <strong>{identifier}</strong>.{' '}
                  {identifier.includes('@') ? 'Check your email inbox!' : 'Check your mobile SMS messages!'}
                  {demoOtp && (
                    <div className="mt-1.5 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                      Code: <span className="font-bold underline tracking-widest">{demoOtp}</span> (or 123456)
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold theme-text uppercase tracking-wider mb-1.5">
                    Enter 6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full text-center tracking-[0.5em] font-mono font-extrabold py-3 rounded-xl border theme-border theme-input theme-text text-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || otpCode.length < 6}
                  className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center space-x-2"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{loading ? 'Verifying OTP Code...' : 'Verify OTP & Continue'}</span>
                </button>

                {/* 3-Minute Countdown Resend Button */}
                <div className="pt-2 text-center">
                  {resendTimer > 0 ? (
                    <p className="text-xs theme-muted flex items-center justify-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                      Resend OTP available in{' '}
                      <span className="font-mono font-bold text-indigo-500">
                        {formatTimer(resendTimer)}
                      </span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={loading}
                      className="text-xs font-bold text-indigo-500 hover:underline flex items-center justify-center gap-1 mx-auto"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Resend Verification OTP Code Now
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        )}

        {/* Password Authentication Flow */}
        {authMode === 'PASSWORD' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold theme-text uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 theme-muted" />
                <input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border theme-border theme-input theme-text text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold theme-text uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPasswordOpen(true);
                    setForgotEmail(email || '');
                    setForgotError(null);
                    setForgotMsg(null);
                    setForgotStep('REQUEST');
                  }}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 theme-muted" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border theme-border theme-input theme-text text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-1.5"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Authenticating...' : 'Sign In with Password'}</span>
            </button>
          </form>
        )}
      </div>

      {/* ----------------- CANDIDATE FORGOT PASSWORD MODAL ----------------- */}
      {isForgotPasswordOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="theme-surface border theme-border rounded-2xl max-w-sm w-full p-6 shadow-2xl relative space-y-4">
            <button
              onClick={() => setIsForgotPasswordOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-2">
              <KeyRound className="w-5 h-5 text-indigo-500" />
              <h3 className="text-base font-bold theme-text">Reset Candidate Password</h3>
            </div>

            {forgotMsg && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs rounded-xl flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{forgotMsg}</span>
              </div>
            )}

            {forgotError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs rounded-xl flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{forgotError}</span>
              </div>
            )}

            {forgotStep === 'REQUEST' ? (
              <form onSubmit={handleForgotRequestOtp} className="space-y-3">
                <p className="text-xs theme-muted">
                  Enter your registered candidate email address. We will send you a 6-digit verification code to reset your password.
                </p>
                <div>
                  <label className="block text-xs font-semibold theme-text mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="candidate@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border theme-border theme-surface theme-text text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  {forgotLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Verification Code...</span>
                    </>
                  ) : (
                    <span>Send Verification Code</span>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotReset} className="space-y-3">
                {demoForgotOtp && (
                  <div className="text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800">
                    Verification Code: <strong className="font-mono tracking-wider">{demoForgotOtp}</strong>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold theme-text mb-1">6-Digit Verification Code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 text-center font-mono tracking-widest rounded-xl border theme-border theme-surface theme-text text-base font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold theme-text mb-1">New Password</label>
                  <div className="relative">
                    <input
                      type={showForgotPass ? 'text' : 'password'}
                      required
                      value={forgotNewPassword}
                      onChange={(e) => setForgotNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border theme-border theme-surface theme-text text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowForgotPass(!showForgotPass)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showForgotPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  {forgotLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <span>Verify & Set New Password</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
