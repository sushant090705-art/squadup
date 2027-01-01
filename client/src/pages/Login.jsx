import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import {
  Gamepad2,
  Trophy,
  Users,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
  Zap,
} from 'lucide-react';

import { loginUser } from '../services/authService';
import Operator from '../components/art/Operator';
import { isLoggedIn } from '../utils/appEnv';

// Only same-site paths, so a crafted link cannot send users elsewhere.
// Control characters and backslashes are refused: browsers drop a tab in
// "/\t/evil.com", which would turn it into "//evil.com".
function safeNext(search) {
  const next = new URLSearchParams(search).get('next') || '';
  // eslint-disable-next-line no-control-regex -- control characters are exactly what we refuse
  if (!next.startsWith('/') || next.startsWith('//') || /[\u0000-\u001f\u007f\\]/.test(next)) return '';
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : '';
  } catch {
    return '';
  }
}


function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(
    location.state?.registrationSuccess
      ? 'Registration successful! Please login to continue.'
      : ''
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const data = await loginUser({
        email: email.trim(),
        password,
      });

      if (!data.token) {
        throw new Error('Authentication token was not received.');
      }

      // Save authentication token
      localStorage.setItem('squadup_token', data.token);

      // Save user details
      if (data.user) {
        localStorage.setItem('squadup_user', JSON.stringify(data.user));
      }

      // Redirect after successful login
      navigate(safeNext(window.location.search) || '/dashboard', { replace: true });

    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  const fieldClass =
    'w-full rounded-xl border border-white/15 bg-white/[0.07] px-4 py-4 text-[15px] text-white outline-none transition placeholder:text-gray-600 focus:border-purple-400 focus:bg-white/10 focus:ring-4 focus:ring-purple-500/20';

  // Already signed in (e.g. the app reopened on this page): skip the form.
  if (isLoggedIn()) {
    return <Navigate to={safeNext(location.search) || '/dashboard'} replace />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4 text-white sm:p-6">
      <div className="anim-rise glass relative grid min-h-[680px] w-full max-w-6xl overflow-hidden rounded-[28px] shadow-2xl shadow-purple-950/40 md:grid-cols-[1.1fr_1fr]">

        {/* LEFT BRANDING PANEL */}
        <section className="game-photo photo-headsets photo-wide relative flex min-h-[600px] flex-col justify-between gap-6 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] p-6 sm:p-8 md:min-h-0 md:p-10 lg:p-12">

          <div className="anim-drift absolute -left-20 -top-32 h-96 w-96 rounded-full bg-purple-500/40 blur-[100px]" />
          <div className="anim-drift absolute -bottom-20 right-0 h-80 w-80 rounded-full bg-cyan-400/25 blur-[100px]" style={{ animationDelay: '-6s' }} />

          {/* Illustrated operator (desktop / tablet) */}
          <div
            className="pointer-events-none absolute -right-16 bottom-0 hidden w-[400px] md:block lg:-right-10 lg:w-[440px]"
            style={{
              WebkitMaskImage: 'radial-gradient(ellipse 70% 75% at 62% 62%, #000 40%, transparent 78%)',
              maskImage: 'radial-gradient(ellipse 70% 75% at 62% 62%, #000 40%, transparent 78%)',
            }}
          >
            <Operator color="#FF4D94" variant={1} height={520} />
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <div className="rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 p-2.5 shadow-lg shadow-purple-500/40">
              <Gamepad2 size={27} />
            </div>

            <span className="font-display text-3xl font-extrabold tracking-wide">
              SQUAD<span className="text-purple-400">UP</span>
            </span>
          </div>

          <div className="stagger relative z-10 mt-6 md:mt-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-500/15 px-4 py-2 text-xs font-bold text-purple-200">
              <Zap size={14} />
              BUILT FOR COMPETITIVE GAMERS
            </div>

            <h1 className="max-w-[360px] text-4xl sm:text-5xl">
              FIND YOUR
              <span className="block bg-gradient-to-r from-purple-400 to-cyan-300 bg-clip-text text-transparent">
                PERFECT SQUAD.
              </span>
            </h1>

            <p className="mt-6 max-w-[330px] text-base leading-7 text-gray-300">
              Stop playing alone. Discover skilled teammates, build your squad
              and take your game to the next level.
            </p>
          </div>

          {/* Illustrated operator (phones and small tablets) */}
          <div
            className="pointer-events-none relative z-0 -mx-6 h-[210px] overflow-hidden sm:-mx-8 md:hidden"
            style={{
              WebkitMaskImage: 'radial-gradient(ellipse 60% 85% at 50% 70%, #000 45%, transparent 85%)',
              maskImage: 'radial-gradient(ellipse 60% 85% at 50% 70%, #000 45%, transparent 85%)',
            }}
          >
            <div className="anim-float mx-auto h-full w-[260px]">
              <Operator color="#FF4D94" variant={1} height="100%" />
            </div>
          </div>

          <div className="relative z-10 mt-6 md:mt-10">
            <div className="stagger grid grid-cols-3 gap-2 sm:gap-3">
              <FeatureCard
                icon={<Users size={23} />}
                title="Squads"
                description="Find teammates"
                color="text-purple-300"
              />

              <FeatureCard
                icon={<Trophy size={23} />}
                title="Scrims"
                description="Compete together"
                color="text-cyan-300"
              />

              <FeatureCard
                icon={<ShieldCheck size={23} />}
                title="Players"
                description="Build your profile"
                color="text-purple-300"
              />
            </div>

            <p className="mt-6 text-xs text-gray-400">
              © 2026 SquadUp. Built for gamers.
            </p>
          </div>
        </section>

        {/* RIGHT LOGIN FORM */}
        <section className="flex items-center justify-center p-6 sm:p-10 md:p-12">
          <div className="stagger w-full max-w-md">

            <div className="mb-8">
              <p className="mb-3 text-sm font-bold uppercase tracking-[3px] text-purple-300">
                Welcome Back
              </p>

              <h2 className="text-4xl">
                Enter the Arena
              </h2>

              <p className="mt-3 text-sm text-gray-300">
                Login to find your squad and continue your journey.
              </p>
            </div>

            <form className="space-y-6" onSubmit={handleSubmit}>

              {/* EMAIL */}
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold text-gray-300">
                  Email Address
                </label>

                <input
                  id="email"
                  type="email"
                  name="email"
                  placeholder="player@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  className={fieldClass}
                />
              </div>

              {/* PASSWORD */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-semibold text-gray-300">
                    Password
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      setError('Password recovery is not available yet.')
                    }
                    className="text-xs font-semibold text-purple-300 hover:text-purple-200"
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    autoComplete="current-password"
                    className={`${fieldClass} pr-12`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {/* ERROR */}
              {error && (
                <div
                  role="alert"
                  className="anim-pop rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
                >
                  {error}
                </div>
              )}

              {/* SUCCESS */}
              {success && (
                <div
                  role="status"
                  className="anim-pop rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300"
                >
                  {success}
                </div>
              )}

              {/* LOGIN BUTTON */}
              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-purple-600 py-4 text-base font-bold text-white transition hover:-translate-y-0.5 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? 'Logging In...' : 'Login to SquadUp'}

                {!loading && (
                  <ArrowRight
                    size={18}
                    className="transition group-hover:translate-x-1"
                  />
                )}
              </button>

            </form>

            <p className="mt-8 text-center text-sm text-gray-300">
              New to SquadUp?

              <Link
                to={safeNext(window.location.search) ? `/register?next=${encodeURIComponent(safeNext(window.location.search))}` : '/register'}
                className="ml-2 font-bold text-purple-300 hover:text-purple-200"
              >
                Create Account
              </Link>
            </p>

            <div className="mt-10 border-t border-white/15 pt-6 text-center">
              <p className="text-xs text-gray-400">
                Your squad. Your game. Your journey.
              </p>
            </div>

          </div>
        </section>
      </div>
    </main>
  );
}

function FeatureCard({ icon, title, description, color }) {
  return (
    <div className="lift rounded-2xl border border-white/15 bg-white/[0.08] p-3 backdrop-blur sm:p-4">
      <div className={`mb-3 ${color}`}>
        {icon}
      </div>

      <p className="font-display text-xl font-bold uppercase leading-none sm:text-2xl">{title}</p>
      <p className="mt-1.5 text-[11px] text-gray-300 sm:text-xs">{description}</p>
    </div>
  );
}

export default Login;