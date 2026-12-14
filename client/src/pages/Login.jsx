
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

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
      navigate('/dashboard', { replace: true });

    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#09090F] text-white flex items-center justify-center p-5">
      <div className="relative grid w-full max-w-6xl min-h-[650px] overflow-hidden rounded-3xl border border-white/10 bg-[#11111B] shadow-2xl shadow-purple-950/20 md:grid-cols-2">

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
              BUILT FOR COMPETITIVE GAMERS
            </div>

            <h1 className="max-w-lg text-5xl font-black leading-tight tracking-tight">
              FIND YOUR
              <span className="block bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                PERFECT SQUAD.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-base leading-7 text-gray-400">
              Stop playing alone. Discover skilled teammates, build your squad
              and take your game to the next level.
            </p>

            <div className="mt-12 grid grid-cols-3 gap-3">
              <FeatureCard
                icon={<Users size={23} />}
                title="Squads"
                description="Find teammates"
                color="text-purple-400"
              />

              <FeatureCard
                icon={<Trophy size={23} />}
                title="Scrims"
                description="Compete together"
                color="text-blue-400"
              />

              <FeatureCard
                icon={<ShieldCheck size={23} />}
                title="Players"
                description="Build your profile"
                color="text-purple-400"
              />
            </div>
          </div>

          <p className="relative z-10 text-xs text-gray-600">
            © 2026 SquadUp. Built for gamers.
          </p>
        </section>

        {/* RIGHT LOGIN FORM */}
        <section className="flex items-center justify-center p-7 sm:p-12">
          <div className="w-full max-w-md">

            <div className="mb-10 flex items-center gap-3 md:hidden">
              <div className="rounded-xl bg-purple-600 p-2.5">
                <Gamepad2 size={25} />
              </div>

              <span className="text-2xl font-black">
                SQUAD<span className="text-purple-400">UP</span>
              </span>
            </div>

            <div className="mb-8">
              <p className="mb-3 text-sm font-semibold uppercase tracking-[3px] text-purple-400">
                Welcome Back
              </p>

              <h2 className="text-3xl font-bold tracking-tight">
                Enter the Arena
              </h2>

              <p className="mt-3 text-sm text-gray-400">
                Login to find your squad and continue your journey.
              </p>
            </div>

            <form className="space-y-6" onSubmit={handleSubmit}>

              {/* EMAIL */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Email Address
                </label>

                <input
                  type="email"
                  name="email"
                  placeholder="player@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  className="w-full rounded-xl border border-white/10 bg-[#191925] px-4 py-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              {/* PASSWORD */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-300">
                    Password
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      setError('Password recovery is not available yet.')
                    }
                    className="text-xs text-purple-400 hover:text-purple-300"
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-white/10 bg-[#191925] px-4 py-4 pr-12 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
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
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400"
                >
                  {error}
                </div>
              )}

              {/* SUCCESS */}
              {success && (
                <div
                  role="status"
                  className="rounded-xl border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-400"
                >
                  {success}
                </div>
              )}

              {/* LOGIN BUTTON */}
              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 py-4 text-sm font-bold shadow-lg shadow-purple-600/20 transition hover:-translate-y-0.5 hover:from-purple-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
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

            <p className="mt-8 text-center text-sm text-gray-400">
              New to SquadUp?

              <Link
                to="/register"
                className="ml-2 font-semibold text-purple-400 hover:text-purple-300"
              >
                Create Account
              </Link>
            </p>

            <div className="mt-10 border-t border-white/10 pt-6 text-center">
              <p className="text-xs text-gray-600">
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
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className={`mb-3 ${color}`}>
        {icon}
      </div>

      <p className="text-lg font-bold">{title}</p>
      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  );
}

export default Login;
