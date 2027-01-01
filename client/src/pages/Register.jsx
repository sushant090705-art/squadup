import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  Gamepad2,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Users,
  Trophy,
  ShieldCheck,
  Zap,
  CheckCircle2,
} from 'lucide-react';

import { registerUser } from '../services/authService';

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

import Operator from '../components/art/Operator';

function Register() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setLoading(true);

    try {
      await registerUser({
        username: formData.username.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });

      const next = safeNext(window.location.search);
      navigate(next ? `/login?next=${encodeURIComponent(next)}` : '/login', {
        replace: true,
        state: {
          registrationSuccess: true,
          email: formData.email.trim(),
        },
      });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    'w-full rounded-xl border border-white/15 bg-white/[0.07] py-4 pl-12 pr-12 text-[15px] text-white outline-none transition placeholder:text-gray-600 focus:border-purple-400 focus:bg-white/10 focus:ring-4 focus:ring-purple-500/20';

  return (
    <main className="flex min-h-screen items-center justify-center p-4 text-white sm:p-6">
      <div className="anim-rise glass relative grid w-full max-w-6xl overflow-hidden rounded-[28px] shadow-2xl shadow-purple-950/40 md:grid-cols-[1.1fr_1fr]">

        {/* LEFT BRANDING PANEL */}
        <section className="game-photo photo-cafe photo-wide relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] p-6 sm:p-8 md:p-10 lg:p-12">
          <div className="anim-drift absolute -left-20 -top-32 h-96 w-96 rounded-full bg-purple-500/40 blur-[100px]" />
          <div className="anim-drift absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-cyan-400/25 blur-[100px]" style={{ animationDelay: '-6s' }} />

          {/* slowly turning rings */}
          <div className="anim-orbit pointer-events-none absolute -bottom-52 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full border border-dashed border-white/20" />
          <div className="anim-orbit-rev pointer-events-none absolute -bottom-36 left-1/2 h-[400px] w-[400px] -translate-x-1/2 rounded-full border border-purple-300/30" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 p-2.5 shadow-lg shadow-purple-500/40">
              <Gamepad2 size={27} />
            </div>
            <span className="font-display text-3xl font-extrabold tracking-wide">
              SQUAD<span className="text-purple-400">UP</span>
            </span>
          </div>

          <div className="stagger relative z-10 mt-8">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-500/15 px-4 py-2 text-xs font-bold text-purple-200">
              <Zap size={14} />
              YOUR GAME STARTS HERE
            </div>

            <h1 className="max-w-lg text-4xl sm:text-5xl">
              BUILD YOUR
              <span className="block bg-gradient-to-r from-purple-400 to-cyan-300 bg-clip-text text-transparent">
                LEGACY.
              </span>
            </h1>

            <p className="mt-5 max-w-md text-base leading-7 text-gray-300">
              Create your gaming identity, discover teammates
              and become part of a competitive gaming community.
            </p>

            <div className="mt-8 space-y-4">
              <Feature
                icon={<Users size={20} />}
                title="Find Your Squad"
                description="Connect with players who match your playstyle."
              />
              <Feature
                icon={<Trophy size={20} />}
                title="Compete in Scrims"
                description="Organize matches and improve together."
              />
              <Feature
                icon={<ShieldCheck size={20} />}
                title="Build Your Identity"
                description="Create your own competitive player profile."
              />
            </div>
          </div>

          {/* ILLUSTRATED SQUAD */}
          <div className="relative z-0 -mx-6 -mb-6 mt-6 h-[220px] overflow-hidden sm:-mx-8 sm:-mb-8 sm:h-[260px] md:-mx-10 md:-mb-10 lg:-mx-12 lg:-mb-12">
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#1A0C38] to-transparent" />

            <div className="anim-float absolute bottom-0 left-[3%] h-[165px] w-[36%] sm:h-[230px]" style={{ animationDelay: '-1.2s' }}>
              <Operator color="#3FD8FF" variant={1} height="100%" backdrop={false} />
            </div>

            <div className="anim-float absolute bottom-0 right-[2%] h-[165px] w-[36%] sm:h-[230px]" style={{ animationDelay: '-2.6s' }}>
              <Operator color="#FFB84D" variant={3} height="100%" backdrop={false} />
            </div>

            <div className="absolute bottom-0 left-1/2 z-10 h-[200px] w-[46%] -translate-x-1/2 sm:h-[270px]">
              <div className="anim-float h-full" style={{ animationDelay: '-0.4s' }}>
                <Operator color="#FF4D94" variant={2} height="100%" backdrop={false} />
              </div>
            </div>

            {/* floating chips */}
            <div className="anim-float absolute left-[8%] top-3 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold backdrop-blur" style={{ animationDelay: '-3s' }}>
              <Trophy size={14} className="text-amber-300" /> Scrim ready
            </div>
            <div className="anim-float absolute right-[6%] top-10 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold backdrop-blur" style={{ animationDelay: '-1.8s' }}>
              <Users size={14} className="text-cyan-300" /> 4/4 squad
            </div>

            <p className="absolute bottom-3 left-6 z-20 text-xs text-gray-300 sm:left-8 md:left-10 lg:left-12">
              © 2026 SquadUp. Built for gamers.
            </p>
          </div>
        </section>

        {/* RIGHT REGISTER FORM */}
        <section className="flex items-center justify-center p-6 sm:p-10 md:p-12">
          <div className="stagger w-full max-w-md">

            <div className="mb-7">
              <p className="mb-3 text-sm font-bold uppercase tracking-[3px] text-purple-300">
                Join The Community
              </p>

              <h2 className="text-4xl">
                Create Account
              </h2>

              <p className="mt-3 text-sm text-gray-300">
                Start your journey. Your squad is waiting.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>

              <InputField
                label="Username"
                name="username"
                type="text"
                placeholder="Choose a gaming username"
                icon={<User size={18} />}
                value={formData.username}
                onChange={handleChange}
              />

              <InputField
                label="Email Address"
                name="email"
                type="email"
                placeholder="player@example.com"
                icon={<Mail size={18} />}
                value={formData.email}
                onChange={handleChange}
              />

              {/* PASSWORD */}
              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-semibold text-gray-300">
                  Password
                </label>

                <div className="relative">
                  <Lock
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                    size={18}
                  />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Create a strong password"
                    required
                    minLength={8}
                    value={formData.password}
                    onChange={handleChange}
                    className={inputClass}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* CONFIRM PASSWORD */}
              <div>
                <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold text-gray-300">
                  Confirm Password
                </label>

                <div className="relative">
                  <Lock
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                    size={18}
                  />

                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Confirm your password"
                    required
                    minLength={8}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={inputClass}
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* TERMS */}
              <label className="flex cursor-pointer items-start gap-3 pt-2 text-xs leading-5 text-gray-300">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                  className="mt-1 h-4 w-4 accent-purple-500"
                />
                <span>
                  I agree to the{' '}
                  <span className="font-semibold text-purple-300">Terms of Service</span>
                  {' '}and{' '}
                  <span className="font-semibold text-purple-300">Privacy Policy</span>.
                </span>
              </label>

              {/* ERROR MESSAGE */}
              {error && (
                <div
                  role="alert"
                  className="anim-pop rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
                >
                  {error}
                </div>
              )}

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-purple-600 py-4 text-base font-bold text-white transition hover:-translate-y-0.5 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? 'Creating Account...' : 'Create My Account'}
                {!loading && (
                  <ArrowRight size={18} className="transition group-hover:translate-x-1" />
                )}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-gray-300">
              Already have an account?
              <Link
                to={safeNext(window.location.search) ? `/login?next=${encodeURIComponent(safeNext(window.location.search))}` : '/login'}
                className="ml-2 font-bold text-purple-300 hover:text-purple-200"
              >
                Login
              </Link>
            </p>

            <div className="mt-8 flex items-center justify-center gap-2 border-t border-white/15 pt-6 text-xs text-gray-400">
              <CheckCircle2 size={15} className="text-purple-300" />
              Your squad. Your game. Your journey.
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Feature({ icon, title, description }) {
  return (
    <div className="lift flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur">
      <div className="rounded-xl border border-purple-300/30 bg-purple-500/20 p-3 text-purple-200">
        {icon}
      </div>
      <div>
        <h3 className="text-xl leading-none">{title}</h3>
        <p className="mt-1.5 text-xs leading-5 text-gray-300">{description}</p>
      </div>
    </div>
  );
}

function InputField({
  label,
  name,
  type,
  placeholder,
  icon,
  value,
  onChange,
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-semibold text-gray-300">
        {label}
      </label>

      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
          {icon}
        </span>

        <input
          id={name}
          type={type}
          name={name}
          placeholder={placeholder}
          required
          value={value}
          onChange={onChange}
          autoComplete={name === 'username' ? 'username' : 'email'}
          className="w-full rounded-xl border border-white/15 bg-white/[0.07] py-4 pl-12 pr-4 text-[15px] text-white outline-none transition placeholder:text-gray-600 focus:border-purple-400 focus:bg-white/10 focus:ring-4 focus:ring-purple-500/20"
        />
      </div>
    </div>
  );
}

export default Register;