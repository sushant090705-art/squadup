
import { useEffect, useState } from 'react';
import {
  UserRound,
  Gamepad2,
  MapPin,
  Languages,
  Save,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const initialForm = {
  displayName: '',
  bio: '',
  region: '',
  languages: 'Hindi, English',
  game: 'BGMI',
  inGameName: '',
  playerId: '',
  role: 'Assaulter',
  preferredMode: 'Squad',
  experienceYears: '1',
};

function Profile() {
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isExistingProfile, setIsExistingProfile] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const token = localStorage.getItem('squadup_token');

  // Load existing player profile
  useEffect(() => {
    async function loadProfile() {
      if (!token) {
        setError('Your session has expired. Please log in again.');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE_URL}/player-profile/me`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (response.status === 404) {
          setIsExistingProfile(false);
          return;
        }

        if (!response.ok) {
          throw new Error(data.message || 'Could not load your profile.');
        }

        const profile = data.profile || data.data?.profile || data;

        if (profile && profile.displayName) {
          const game = profile.games?.[0] || {};

          setForm({
            displayName: profile.displayName || '',
            bio: profile.bio || '',
            region: profile.region || '',
            languages: Array.isArray(profile.languages)
              ? profile.languages.join(', ')
              : '',
            game: game.game || 'BGMI',
            inGameName: game.inGameName || '',
            playerId: game.playerId || '',
            role: game.role || 'Assaulter',
            preferredMode: game.preferredMode || 'Squad',
            experienceYears: String(game.experienceYears ?? 1),
          });

          setIsExistingProfile(true);
        }
      } catch (err) {
        setError(err.message || 'Something went wrong.');
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [token]);

  // Handle input changes
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage('');
    setError('');
  }

  // Create or update player profile
  async function handleSubmit(event) {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!token) {
      setError('Please log in again to save your profile.');
      return;
    }

    if (
      !form.displayName.trim() ||
      !form.inGameName.trim() ||
      !form.playerId.trim()
    ) {
      setError('Please complete all required profile fields.');
      return;
    }

    const payload = {
      displayName: form.displayName.trim(),
      bio: form.bio.trim(),
      region: form.region.trim(),
      languages: form.languages
        .split(',')
        .map((language) => language.trim())
        .filter(Boolean),
      games: [
        {
          game: form.game,
          inGameName: form.inGameName.trim(),
          playerId: form.playerId.trim(),
          role: form.role,
          preferredMode: form.preferredMode,
          experienceYears: Number(form.experienceYears),
        },
      ],
    };

    try {
      setSaving(true);

      const method = isExistingProfile ? 'PUT' : 'POST';

      const response = await fetch(
        `${API_BASE_URL}/player-profile`,
        {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save your profile.');
      }

      setIsExistingProfile(true);

      setMessage(
        data.message ||
          (method === 'PUT'
            ? 'Your profile has been updated successfully.'
            : 'Your profile has been created successfully.')
      );
    } catch (err) {
      setError(err.message || 'Something went wrong while saving.');
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    'w-full rounded-xl border border-white/10 bg-[#181818] px-4 py-3 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-purple-500';

  const labelClass =
    'mb-2 block text-sm font-medium text-gray-300';

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090F] text-white">
        <LoaderCircle className="mr-3 animate-spin text-purple-400" size={22} />
        Loading your profile...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090F] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-4xl">

        <Link
          to="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </Link>

        <div className="mb-8">
          <div className="mb-3 flex items-center gap-3">
            <div className="rounded-xl bg-purple-500/15 p-3 text-purple-400">
              <UserRound size={25} />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-400">
                Player Identity
              </p>
              <h1 className="text-3xl font-bold tracking-tight">
                My Profile
              </h1>
            </div>
          </div>

          <p className="max-w-xl text-sm leading-6 text-gray-400">
            Build your player identity and help other gamers find you,
            connect with you, and build a stronger squad.
          </p>
        </div>

        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#121218] p-4">
          <ShieldCheck className="shrink-0 text-purple-400" size={22} />
          <div>
            <p className="text-sm font-semibold text-white">
              Your profile is linked to your account
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Your player details are saved securely through SquadUp's backend.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
            <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Basic Information */}
          <section className="rounded-2xl border border-white/10 bg-[#111116] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <UserRound className="text-purple-400" size={21} />
              <div>
                <h2 className="font-semibold">Basic Information</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Tell other players about yourself.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Display Name *</label>
                <input
                  name="displayName"
                  value={form.displayName}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="e.g. ShadowX02"
                  minLength={3}
                  maxLength={30}
                  required
                />
              </div>

              <div>
                <label className={labelClass}>Region</label>
                <div className="relative">
                  <MapPin
                    className="absolute left-4 top-3.5 text-gray-500"
                    size={17}
                  />
                  <input
                    name="region"
                    value={form.region}
                    onChange={handleChange}
                    className={`${inputClass} pl-11`}
                    placeholder="e.g. Uttarakhand"
                    maxLength={60}
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Bio</label>
                <textarea
                  name="bio"
                  value={form.bio}
                  onChange={handleChange}
                  className={`${inputClass} min-h-28 resize-y`}
                  placeholder="Tell your squad what kind of player you are..."
                  maxLength={300}
                />
                <p className="mt-1 text-right text-xs text-gray-600">
                  {form.bio.length}/300
                </p>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Languages</label>
                <div className="relative">
                  <Languages
                    className="absolute left-4 top-3.5 text-gray-500"
                    size={17}
                  />
                  <input
                    name="languages"
                    value={form.languages}
                    onChange={handleChange}
                    className={`${inputClass} pl-11`}
                    placeholder="Hindi, English"
                  />
                </div>
                <p className="mt-2 text-xs text-gray-600">
                  Separate multiple languages with commas.
                </p>
              </div>
            </div>
          </section>

          {/* Gaming Information */}
          <section className="rounded-2xl border border-white/10 bg-[#111116] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3">
              <Gamepad2 className="text-purple-400" size={22} />
              <div>
                <h2 className="font-semibold">Gaming Information</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Add your in-game identity and play style.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Game *</label>
                <select
                  name="game"
                  value={form.game}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="BGMI">BGMI</option>
                  <option value="FREE_FIRE">Free Fire</option>
                  <option value="COD_MOBILE">Call of Duty Mobile</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>In-Game Name *</label>
                <input
                  name="inGameName"
                  value={form.inGameName}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Your gaming name"
                  required
                />
              </div>

              <div>
                <label className={labelClass}>Player ID *</label>
                <input
                  name="playerId"
                  value={form.playerId}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Your in-game player ID"
                  required
                />
              </div>

              <div>
                <label className={labelClass}>Preferred Role</label>
                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="Assaulter">Assaulter</option>
                  <option value="Support">Support</option>
                  <option value="Sniper">Sniper</option>
                  <option value="IGL">IGL</option>
                  <option value="Fragger">Fragger</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Preferred Mode</label>
                <select
                  name="preferredMode"
                  value={form.preferredMode}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="Solo">Solo</option>
                  <option value="Duo">Duo</option>
                  <option value="Squad">Squad</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Experience (Years)</label>
                <input
                  type="number"
                  name="experienceYears"
                  value={form.experienceYears}
                  onChange={handleChange}
                  className={inputClass}
                  min="0"
                  max="30"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-gray-500">
              * Required fields
            </p>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <LoaderCircle className="animate-spin" size={18} />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={18} />
                  {isExistingProfile ? 'Save Changes' : 'Create Profile'}
                </>
              )}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

export default Profile;
