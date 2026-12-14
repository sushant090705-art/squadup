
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

      navigate('/login', {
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

  return (
    <main className="min-h-screen bg-[#09090F] p-5 text-white flex items-center justify-center">
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-[#11111B] shadow-2xl shadow-purple-950/20 md:grid-cols-2">

        {/* LEFT BRANDING PANEL */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#17112D] via-[#11111B] to-[#09090F] p-12 md:flex">
          <div className="absolute -left-20 -top-32 h-96 w-96 rounded-full bg-purple-600/20 blur-[100px]" />
          <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-blue-600/20 blur-[100px]" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="rounded-xl bg-purple-600 p-2.5 shadow-lg shadow-purple-600/30">
              <Gamepad2 size={27} />
            </div>
            <span className="text-2xl font-black tracking-wider">
              SQUAD<span className="text-purple-400">UP</span>
            </span>
          </div>

          <div className="relative z-10">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-500/10 px-4 py-2 text-xs font-semibold text-purple-300">
              <Zap size={14} />
              YOUR GAME STARTS HERE
            </div>

            <h1 className="max-w-lg text-5xl font-black leading-tight tracking-tight">
              BUILD YOUR
              <span className="block bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                LEGACY.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-base leading-7 text-gray-400">
              Create your gaming identity, discover teammates
              and become part of a competitive gaming community.
            </p>

            <div className="mt-12 space-y-4">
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

          <p className="relative z-10 text-xs text-gray-600">
            © 2026 SquadUp. Built for gamers.
          </p>
        </section>

        {/* RIGHT REGISTER FORM */}
        <section className="flex items-center justify-center p-7 sm:p-12">
          <div className="w-full max-w-md">

            <div className="mb-8 flex items-center gap-3 md:hidden">
              <div className="rounded-xl bg-purple-600 p-2.5">
                <Gamepad2 size={25} />
              </div>
              <span className="text-2xl font-black">
                SQUAD<span className="text-purple-400">UP</span>
              </span>
            </div>

            <div className="mb-7">
              <p className="mb-3 text-sm font-semibold uppercase tracking-[3px] text-purple-400">
                Join The Community
              </p>

              <h2 className="text-3xl font-bold tracking-tight">
                Create Account
              </h2>

              <p className="mt-3 text-sm text-gray-400">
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
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Password
                </label>

                <div className="relative">
                  <Lock
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                    size={18}
                  />

                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Create a strong password"
                    required
                    minLength={8}
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-white/10 bg-[#191925] py-4 pl-12 pr-12 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* CONFIRM PASSWORD */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Confirm Password
                </label>

                <div className="relative">
                  <Lock
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                    size={18}
                  />

                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Confirm your password"
                    required
                    minLength={8}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-white/10 bg-[#191925] py-4 pl-12 pr-12 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* TERMS */}
              <label className="flex cursor-pointer items-start gap-3 pt-2 text-xs leading-5 text-gray-400">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                  className="mt-1 accent-purple-500"
                />
                <span>
                  I agree to the{' '}
                  <span className="text-purple-400">Terms of Service</span>
                  {' '}and{' '}
                  <span className="text-purple-400">Privacy Policy</span>.
                </span>
              </label>

              {/* ERROR MESSAGE */}
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400"
                >
                  {error}
                </div>
              )}

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 py-4 text-sm font-bold shadow-lg shadow-purple-600/20 transition hover:-translate-y-0.5 hover:from-purple-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? 'Creating Account...' : 'Create My Account'}
                {!loading && (
                  <ArrowRight size={18} className="transition group-hover:translate-x-1" />
                )}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-gray-400">
              Already have an account?
              <Link
                to="/login"
                className="ml-2 font-semibold text-purple-400 hover:text-purple-300"
              >
                Login
              </Link>
            </p>

            <div className="mt-8 flex items-center justify-center gap-2 border-t border-white/10 pt-6 text-xs text-gray-600">
              <CheckCircle2 size={15} className="text-purple-400" />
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
    <div className="flex items-start gap-4">
      <div className="rounded-xl border border-purple-400/20 bg-purple-500/10 p-3 text-purple-400">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>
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
      <label className="mb-2 block text-sm font-medium text-gray-300">
        {label}
      </label>

      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
          {icon}
        </span>

        <input
          type={type}
          name={name}
          placeholder={placeholder}
          required
          value={value}
          onChange={onChange}
          autoComplete={name === 'username' ? 'username' : 'email'}
          className="w-full rounded-xl border border-white/10 bg-[#191925] py-4 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
        />
      </div>
    </div>
  );
}

export default Register;
