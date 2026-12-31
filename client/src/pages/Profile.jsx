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
  Swords,
  Clock3,
  Fingerprint,
  Camera,
} from 'lucide-react';
import { Link } from 'react-router-dom';

import Operator from '../components/art/Operator';
import Avatar from '../components/media/Avatar';
import ImageUploadControl from '../components/media/ImageUploadControl';
import PlayerStats from '../components/stats/PlayerStats';
import BlockedPlayers from '../components/safety/BlockedPlayers';
import { getCurrentUser } from '../services/authService';
import {
  uploadAvatar,
  removeAvatar,
  updateStoredUser,
} from '../services/uploadService';

// UI-only helpers for the live player card preview
const GAME_LABELS = {
  BGMI: 'BGMI',
  FREE_FIRE: 'Free Fire',
  COD_MOBILE: 'COD Mobile',
};

const GAME_COLORS = {
  BGMI: '#FF4D94',
  FREE_FIRE: '#FF7A2F',
  COD_MOBILE: '#3FD8FF',
};

const ROLE_VARIANT = {
  Assaulter: 1,
  Support: 3,
  Sniper: 2,
  IGL: 1,
  Fragger: 2,
};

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

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('squadup_user') || '{}');
  } catch {
    return {};
  }
}

function Profile() {
  const [form, setForm] = useState(initialForm);
  const [avatarUrl, setAvatarUrl] = useState(() => getStoredUser().avatarUrl || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isExistingProfile, setIsExistingProfile] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const token = localStorage.getItem('squadup_token');

  // Refresh the profile photo from the server
  useEffect(() => {
    if (!token) return;
    getCurrentUser(token)
      .then((data) => {
        if (data?.user) {
          setAvatarUrl(data.user.avatarUrl || null);
          updateStoredUser({ avatarUrl: data.user.avatarUrl || null });
        }
      })
      .catch(() => {});
  }, [token]);

  async function handleAvatarUpload(file) {
    const data = await uploadAvatar(file, token);
    setAvatarUrl(data.avatarUrl);
    updateStoredUser({ avatarUrl: data.avatarUrl });
    setMessage('Profile photo updated.');
    setError('');
  }

  async function handleAvatarRemove() {
    await removeAvatar(token);
    setAvatarUrl(null);
    updateStoredUser({ avatarUrl: null });
    setMessage('Profile photo removed.');
    setError('');
  }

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
    'w-full rounded-xl border border-white/15 bg-white/[0.07] px-4 py-3.5 text-[15px] text-white outline-none transition placeholder:text-gray-600 focus:border-purple-400 focus:bg-white/10 focus:ring-4 focus:ring-purple-500/20';

  const labelClass = 'mb-2 block text-sm font-semibold text-gray-300';

  const sectionClass = 'glass rounded-3xl p-5 sm:p-7';

  const accent = GAME_COLORS[form.game] || '#FF4D94';
  const previewName = form.displayName.trim() || 'Your gamertag';
  const languageList = form.languages
    .split(',')
    .map((language) => language.trim())
    .filter(Boolean);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-white">
        <LoaderCircle className="mr-3 animate-spin text-purple-400" size={22} />
        Loading your profile...
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">

        <Link
          to="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-gray-300 transition hover:-translate-x-1 hover:text-white"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </Link>

        {/* HERO */}
        <header className="game-photo photo-room photo-wide anim-rise relative mb-8 overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] p-7 sm:p-10">
          <div className="anim-drift pointer-events-none absolute -left-16 -top-20 h-72 w-72 rounded-full bg-purple-500/40 blur-[90px]" />

          <div className="pointer-events-none absolute -bottom-1 right-2 hidden w-[300px] md:block lg:right-10 lg:w-[340px]">
            <Operator color={accent} variant={ROLE_VARIANT[form.role] || 1} height={280} />
          </div>

          <div className="relative max-w-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-xl bg-purple-500/20 p-3 text-purple-300">
                <UserRound size={24} />
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-purple-300">
                Player Identity
              </p>
            </div>

            <h1 className="text-5xl sm:text-6xl">My Profile</h1>

            <p className="mt-4 max-w-md text-base leading-7 text-gray-300">
              Build your player identity and help other gamers find you,
              connect with you, and build a stronger squad.
            </p>

            <div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-black/25 px-4 py-3 backdrop-blur">
              <ShieldCheck className="shrink-0 text-purple-300" size={22} />
              <div>
                <p className="text-sm font-semibold text-white">
                  Your profile is linked to your account
                </p>
                <p className="mt-0.5 text-xs text-gray-400">
                  Your player details are saved securely through SquadUp's backend.
                </p>
              </div>
            </div>
          </div>
        </header>

        <PlayerStats playerId={getStoredUser()._id || getStoredUser().id} />

        {error && (
          <div className="anim-pop mb-5 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            {error}
          </div>
        )}

        {message && (
          <div className="anim-pop mb-5 flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
            <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
            {message}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">

          <form onSubmit={handleSubmit} className="stagger space-y-6">

            {/* Profile Photo */}
            <section className={sectionClass}>
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-xl bg-purple-500/20 p-2.5 text-purple-300">
                  <Camera size={20} />
                </div>
                <div>
                  <h2 className="text-2xl">Profile Photo</h2>
                  <p className="mt-1 text-xs text-gray-400">
                    Shown on your player card, squads and leaderboards. Saves instantly.
                  </p>
                </div>
              </div>

              <ImageUploadControl
                src={avatarUrl}
                name={previewName}
                onUpload={handleAvatarUpload}
                onRemove={handleAvatarRemove}
              />
            </section>

            {/* Basic Information */}
            <section className={sectionClass}>
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-purple-500/20 p-2.5 text-purple-300">
                  <UserRound size={20} />
                </div>
                <div>
                  <h2 className="text-2xl">Basic Information</h2>
                  <p className="mt-1 text-xs text-gray-400">
                    Tell other players about yourself.
                  </p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="displayName" className={labelClass}>Display Name *</label>
                  <input
                    id="displayName"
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
                  <label htmlFor="region" className={labelClass}>Region</label>
                  <div className="relative">
                    <MapPin className="absolute left-4 top-4 text-gray-500" size={17} />
                    <input
                      id="region"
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
                  <label htmlFor="bio" className={labelClass}>Bio</label>
                  <textarea
                    id="bio"
                    name="bio"
                    value={form.bio}
                    onChange={handleChange}
                    className={`${inputClass} min-h-28 resize-y`}
                    placeholder="Tell your squad what kind of player you are..."
                    maxLength={300}
                  />
                  <p className="mt-1 text-right text-xs text-gray-500">
                    {form.bio.length}/300
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="languages" className={labelClass}>Languages</label>
                  <div className="relative">
                    <Languages className="absolute left-4 top-4 text-gray-500" size={17} />
                    <input
                      id="languages"
                      name="languages"
                      value={form.languages}
                      onChange={handleChange}
                      className={`${inputClass} pl-11`}
                      placeholder="Hindi, English"
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    Separate multiple languages with commas.
                  </p>
                </div>
              </div>
            </section>

            {/* Gaming Information */}
            <section className={sectionClass}>
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-purple-500/20 p-2.5 text-purple-300">
                  <Gamepad2 size={21} />
                </div>
                <div>
                  <h2 className="text-2xl">Gaming Information</h2>
                  <p className="mt-1 text-xs text-gray-400">
                    Add your in-game identity and play style.
                  </p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="game" className={labelClass}>Game *</label>
                  <select
                    id="game"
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
                  <label htmlFor="inGameName" className={labelClass}>In-Game Name *</label>
                  <input
                    id="inGameName"
                    name="inGameName"
                    value={form.inGameName}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Your gaming name"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="playerId" className={labelClass}>Player ID *</label>
                  <input
                    id="playerId"
                    name="playerId"
                    value={form.playerId}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Your in-game player ID"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="role" className={labelClass}>Preferred Role</label>
                  <select
                    id="role"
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
                  <label htmlFor="preferredMode" className={labelClass}>Preferred Mode</label>
                  <select
                    id="preferredMode"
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
                  <label htmlFor="experienceYears" className={labelClass}>Experience (Years)</label>
                  <input
                    id="experienceYears"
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
              <p className="text-xs text-gray-400">* Required fields</p>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-8 py-4 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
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

          {/* LIVE PLAYER CARD (preview of what other players will see) */}
          <aside className="anim-rise glass overflow-hidden rounded-3xl lg:sticky lg:top-6" style={{ animationDelay: '0.2s' }}>
            <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#4A2490] to-[#1C0F3D]">
              <Operator color={accent} variant={ROLE_VARIANT[form.role] || 1} height={176} align="min" />
              <span className="absolute left-4 top-4 rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                {GAME_LABELS[form.game] || form.game}
              </span>
            </div>

            <div className="px-6">
              <Avatar
                src={avatarUrl}
                name={previewName}
                size={72}
                className="relative z-10 -mt-9 border-4 border-[#1C0F3D] shadow-lg"
              />
            </div>

            <div className="p-6 pt-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gray-400">
                Player card preview
              </p>
              <h2 className="mt-2 break-words text-4xl" style={{ color: accent }}>
                {previewName}
              </h2>
              <p className="mt-2 flex items-center gap-2 text-sm text-gray-300">
                <MapPin size={15} className="text-purple-300" />
                {form.region.trim() || 'Region not set'}
              </p>

              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-white/[0.08] px-2 py-3">
                  <Swords size={16} className="mx-auto text-purple-300" />
                  <p className="mt-1 text-sm font-bold">{form.role}</p>
                  <p className="text-[11px] text-gray-400">Role</p>
                </div>
                <div className="rounded-xl bg-white/[0.08] px-2 py-3">
                  <Gamepad2 size={16} className="mx-auto text-purple-300" />
                  <p className="mt-1 text-sm font-bold">{form.preferredMode}</p>
                  <p className="text-[11px] text-gray-400">Mode</p>
                </div>
                <div className="rounded-xl bg-white/[0.08] px-2 py-3">
                  <Clock3 size={16} className="mx-auto text-purple-300" />
                  <p className="mt-1 text-sm font-bold">{form.experienceYears || 0} yr</p>
                  <p className="text-[11px] text-gray-400">Experience</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <p className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.05] px-3 py-2.5">
                  <span className="text-gray-400">IGN</span>
                  <span className="truncate font-semibold">{form.inGameName.trim() || '-'}</span>
                </p>
                <p className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.05] px-3 py-2.5">
                  <span className="flex items-center gap-1.5 text-gray-400"><Fingerprint size={14} /> Player ID</span>
                  <span className="truncate font-semibold">{form.playerId.trim() || '-'}</span>
                </p>
              </div>

              {languageList.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {languageList.map((language) => (
                    <span key={language} className="rounded-full bg-purple-500/20 px-3 py-1 text-xs font-bold text-purple-200">
                      {language}
                    </span>
                  ))}
                </div>
              )}

              {form.bio.trim() && (
                <p className="mt-4 line-clamp-4 text-sm leading-6 text-gray-300">
                  {form.bio.trim()}
                </p>
              )}
            </div>
          </aside>

        </div>

        <BlockedPlayers />
      </div>
    </div>
  );
}

export default Profile;