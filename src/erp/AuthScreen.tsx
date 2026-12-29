import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Fingerprint,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { ErpRole, PublicUser, UniversityConfig } from '../../server/erpTypes';
import { erpFetch, setErpToken } from './api';
import { UniLogo } from './UniLogo';

type AuthMode = 'login' | 'register' | 'otp' | 'forgot';

interface AuthScreenProps {
  config: UniversityConfig;
  departments: Array<{ id: string; code: string; name: string }>;
  darkMode: boolean;
  onToggleDark: () => void;
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthScreen({
  config,
  departments,
  darkMode,
  onToggleDark,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [roleTab, setRoleTab] = useState<ErpRole>('student');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regId, setRegId] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regDept, setRegDept] = useState(departments[0]?.id || 'dept-cs');
  const [regSem, setRegSem] = useState(1);

  // OTP & Forgot Password
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const finishAuth = (token: string, user: PublicUser) => {
    setErpToken(token);
    onAuthenticated(user);
  };

  const handleDemoLogin = async (role: ErpRole) => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ token: string; user: PublicUser }>('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleBiometric = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ token: string; user: PublicUser }>('/auth/biometric-login', {
        method: 'POST',
        body: JSON.stringify({ role: roleTab }),
      });
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric login unavailable for this role.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ token: string; user: PublicUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (purpose: 'login' | 'reset') => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ sent: boolean; demoOtp?: string; message: string }>(
        '/auth/otp/send',
        {
          method: 'POST',
          body: JSON.stringify({ identifier, purpose }),
        }
      );
      setOtpSent(true);
      setPreviewOtp(res.demoOtp ?? null);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ token: string; user: PublicUser }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ identifier, code: otpCode }),
      });
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ token: string; user: PublicUser; message: string }>(
        '/auth/reset-password',
        {
          method: 'POST',
          body: JSON.stringify({ identifier, code: otpCode, newPassword }),
        }
      );
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await erpFetch<{ token: string; user: PublicUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          universityId: regId,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
          departmentId: regDept,
          semester: regSem,
          role: roleTab === 'faculty' ? 'faculty' : 'student',
        }),
      });
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setOtpSent(false);
    setPreviewOtp(null);
    setOtpCode('');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Compact top bar */}
      <header className="px-4 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <UniLogo className="w-8 h-8 shrink-0" />
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
            {config.shortName}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label="Toggle dark mode"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Hero Summary (desktop visible, compact on mobile) */}
          <section className="lg:col-span-6 bg-brand-700 text-white rounded-3xl p-7 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-blue-100">
                {config.name} · {config.academicYear}
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                One connected workspace for campus life.
              </h1>
              <p className="text-sm sm:text-[15px] leading-relaxed text-blue-100 max-w-md">
                Access daily timetables, attendance records, grade cards, timed quizzes, fee receipts, library loans, hostel, and transport from any phone or laptop.
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-blue-100">Explore with a Demo Account</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('student')}
                  className="px-3.5 py-3 text-left rounded-2xl bg-white text-slate-900 hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <p className="text-sm font-semibold">Student</p>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">MU26CS104</p>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('faculty')}
                  className="px-3.5 py-3 text-left rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  <p className="text-sm font-semibold">Faculty</p>
                  <p className="text-[11px] text-blue-100 font-mono mt-0.5">FAC-CS-014</p>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('admin')}
                  className="px-3.5 py-3 text-left rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  <p className="text-sm font-semibold">Admin</p>
                  <p className="text-[11px] text-blue-100 font-mono mt-0.5">ADM-001</p>
                </button>
              </div>
              <p className="text-[11px] text-blue-100/90 flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                Role-based session security with in-memory verification tokens.
              </p>
            </div>
          </section>

          {/* Right Auth Form Card */}
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col justify-center space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {mode === 'login' && 'Sign in to your account'}
                {mode === 'register' && 'Create a university account'}
                {mode === 'otp' && 'Sign in with OTP verification'}
                {mode === 'forgot' && 'Reset your password'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Use your University ID, institutional email, or registered mobile number.
              </p>
            </div>

            {/* Role segmented control */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(['student', 'faculty', 'admin'] as ErpRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleTab(r)}
                  className={`min-h-[38px] text-xs font-semibold capitalize rounded-lg transition-colors cursor-pointer ${
                    roleTab === r
                      ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2.5 px-3.5 py-3 text-xs rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="px-3.5 py-3 text-xs rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-200 space-y-1">
                <p>{notice}</p>
                {previewOtp && (
                  <p className="font-mono font-semibold">
                    Sandbox OTP Code: {previewOtp}
                  </p>
                )}
              </div>
            )}

            {/* LOGIN */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="block mb-1">University ID, Email, or Mobile</span>
                  <input
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      roleTab === 'student'
                        ? 'MU26CS104 or riya.sharma@meridian.edu.in'
                        : roleTab === 'faculty'
                        ? 'FAC-CS-014'
                        : 'ADM-001'
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="block mb-1">Password</span>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleBiometric}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4 text-brand-700 dark:text-blue-400" />
                  Sign in with Biometrics (Face ID / Fingerprint)
                </button>
              </form>
            )}

            {/* OTP LOGIN */}
            {mode === 'otp' && (
              <form onSubmit={handleVerifyOtpLogin} className="space-y-3.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="block mb-1">University ID, Email, or Mobile</span>
                  <input
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="MU26CS104"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </label>

                {!otpSent ? (
                  <button
                    type="button"
                    disabled={loading || !identifier.trim()}
                    onClick={() => handleSendOtp('login')}
                    className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                  </button>
                ) : (
                  <>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span className="block mb-1">Enter 6-Digit Verification Code</span>
                      <input
                        required
                        type="text"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="000000"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tracking-widest text-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={loading || otpCode.length < 6}
                      className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {loading ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* FORGOT PASSWORD */}
            {mode === 'forgot' && (
              <form onSubmit={handleResetPassword} className="space-y-3.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="block mb-1">University ID, Email, or Mobile</span>
                  <input
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="MU26CS104"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </label>

                {!otpSent ? (
                  <button
                    type="button"
                    disabled={loading || !identifier.trim()}
                    onClick={() => handleSendOtp('reset')}
                    className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {loading ? 'Sending...' : 'Send Reset OTP'}
                  </button>
                ) : (
                  <>
                    <input
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tracking-widest rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 6 characters)"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {loading ? 'Updating...' : 'Set New Password & Sign In'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* REGISTER */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Full Name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    required
                    placeholder="University ID"
                    value={regId}
                    onChange={(e) => setRegId(e.target.value)}
                    className="min-h-[42px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    type="email"
                    placeholder="University Email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    required
                    type="tel"
                    placeholder="Mobile Number"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    className="min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={regSem}
                    onChange={(e) => setRegSem(Number(e.target.value))}
                    placeholder="Semester"
                    className="min-h-[42px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <input
                  required
                  minLength={6}
                  type="password"
                  placeholder="Create Password (min 6 chars)"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {loading ? 'Creating account...' : `Register as ${roleTab === 'faculty' ? 'Faculty' : 'Student'}`}
                </button>
              </form>
            )}

            {/* Mode Switch Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              {mode === 'login' ? (
                <>
                  <button
                    type="button"
                    onClick={() => switchMode('otp')}
                    className="font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Login with OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Forgot password?
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Back to password sign-in
                </button>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
