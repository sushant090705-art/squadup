import { useState } from 'react';
import {
  RefreshCw,
  Users,
  Plus,
  X,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import SquadCard from './SquadCard';
import Operator from '../art/Operator';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const ROLE_OPTIONS = [
  'Assaulter',
  'Support',
  'Sniper',
  'IGL',
  'Rusher',
  'Fragger',
  'Flex',
  'Other',
];

const INITIAL_FORM = {
  squadName: '',
  game: 'BGMI',
  description: '',
  region: '',
  languages: 'Hindi, English',
  requiredRoles: [],
};

function FindSquads({
  squadList,
  loadingSquads,
  squadsError,
  totalSquads,
  squadPagination,
  squadPage,
  setSquadPage,
  setSquadRefresh,
  squadGameFilter,
  setSquadGameFilter,
  squadRegionFilter,
  setSquadRegionFilter,
  squadStatusFilter,
  setSquadStatusFilter,
  resetSquadFilters,
  expandedSquadId,
  setExpandedSquadId,
  handleJoinSquad,
  joiningSquadId,
  joinRequestFeedback,
}) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [creatingSquad, setCreatingSquad] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setCreateError('');
    setCreateSuccess('');
  }

  function handleRoleChange(role) {
    setForm((previous) => ({
      ...previous,
      requiredRoles: previous.requiredRoles.includes(role)
        ? previous.requiredRoles.filter((item) => item !== role)
        : [...previous.requiredRoles, role],
    }));

    setCreateError('');
  }

  function closeCreateForm() {
    if (creatingSquad) return;

    setShowCreateForm(false);
    setForm(INITIAL_FORM);
    setCreateError('');
    setCreateSuccess('');
  }

  async function handleCreateSquad(event) {
    event.preventDefault();

    setCreateError('');
    setCreateSuccess('');

    const token = localStorage.getItem('squadup_token');

    if (!token) {
      setCreateError('Your session has expired. Please log in again.');
      return;
    }

    if (!form.squadName.trim()) {
      setCreateError('Please enter a squad name.');
      return;
    }

    if (form.squadName.trim().length < 3) {
      setCreateError('Squad name must contain at least 3 characters.');
      return;
    }

    if (form.squadName.trim().length > 40) {
      setCreateError('Squad name cannot exceed 40 characters.');
      return;
    }

    const languages = form.languages
      .split(',')
      .map((language) => language.trim())
      .filter(Boolean);

    if (form.languages.trim() && languages.length === 0) {
      setCreateError('Please enter valid languages.');
      return;
    }

    const payload = {
      squadName: form.squadName.trim(),
      game: form.game,
      description: form.description.trim(),
      region: form.region.trim(),
      languages,
      requiredRoles: form.requiredRoles,
    };

    try {
      setCreatingSquad(true);

      const response = await fetch(`${API_BASE_URL}/squads`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to create squad.');
      }

      setCreateSuccess('Your squad has been created successfully!');
      setForm(INITIAL_FORM);

      // Refresh the public squad list.
      setSquadRefresh((current) => current + 1);
      setSquadPage(1);

      // Close the form after a successful response.
      setShowCreateForm(false);
      setCreateSuccess('');

    } catch (error) {
      setCreateError(
        error.message || 'Something went wrong while creating the squad.'
      );
    } finally {
      setCreatingSquad(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-4xl md:text-5xl">Discover Squads</h2>
          <p className="mt-2 text-base text-gray-300">
            Find a team that matches your game, region and play style.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setShowCreateForm(true);
              setCreateError('');
              setCreateSuccess('');
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-[15px] font-bold text-white transition hover:bg-purple-500"
          >
            <Plus size={16} />
            Create Squad
          </button>

          <button
            onClick={() => setSquadRefresh((current) => current + 1)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-5 py-3 text-[15px] font-semibold text-white transition hover:border-purple-400/60 hover:bg-purple-500/15"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {showCreateForm && (
        <div className="glass anim-pop overflow-hidden rounded-2xl p-5 sm:p-6">
          <div className="game-photo photo-squad relative -mx-5 -mt-5 mb-5 h-24 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38] sm:-mx-6 sm:-mt-6">
            <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 80% 40%, #FF4D9455, transparent 60%)' }} />
            <span className="pointer-events-none absolute -bottom-3 left-5 select-none whitespace-nowrap font-display text-6xl font-extrabold uppercase leading-none tracking-wide text-white/10">
              New Squad
            </span>
            <div className="pointer-events-none absolute right-4 top-0 w-[160px]">
              <Operator color="#FF4D94" variant={2} height={96} align="min" backdrop={false} />
            </div>
          </div>

          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-3xl text-white">
                Create Your Squad
              </h3>
              <p className="mt-1 text-sm text-gray-300">
                Set up your team and start finding players.
              </p>
            </div>

            <button
              type="button"
              onClick={closeCreateForm}
              disabled={creatingSquad}
              className="rounded-lg border border-white/[0.16] p-2 text-gray-400 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-40"
              aria-label="Close create squad form"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleCreateSquad} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm font-semibold text-gray-300">
                Squad Name *
                <input
                  type="text"
                  name="squadName"
                  value={form.squadName}
                  onChange={handleFormChange}
                  placeholder="e.g. Alpha Warriors"
                  minLength={3}
                  maxLength={40}
                  required
                  className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition placeholder:text-gray-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                />
              </label>

              <label className="space-y-2 text-sm font-semibold text-gray-300">
                Game *
                <select
                  name="game"
                  value={form.game}
                  onChange={handleFormChange}
                  required
                  className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                >
                  <option value="BGMI">BGMI</option>
                  <option value="FREE_FIRE">Free Fire</option>
                  <option value="COD_MOBILE">COD Mobile</option>
                </select>
              </label>

              <label className="space-y-2 text-sm font-semibold text-gray-300">
                Region
                <input
                  type="text"
                  name="region"
                  value={form.region}
                  onChange={handleFormChange}
                  placeholder="e.g. India"
                  maxLength={60}
                  className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition placeholder:text-gray-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                />
              </label>

              <label className="space-y-2 text-sm font-semibold text-gray-300">
                Languages
                <input
                  type="text"
                  name="languages"
                  value={form.languages}
                  onChange={handleFormChange}
                  placeholder="Hindi, English"
                  className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition placeholder:text-gray-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                />
                <span className="block font-normal text-gray-400">
                  Separate multiple languages with commas.
                </span>
              </label>
            </div>

            <label className="block space-y-2 text-sm font-semibold text-gray-300">
              Description
              <textarea
                name="description"
                value={form.description}
                onChange={handleFormChange}
                placeholder="Tell players about your squad and play style..."
                rows={3}
                maxLength={300}
                className="w-full resize-none rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition placeholder:text-gray-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
              />
              <span className="block text-right font-normal text-gray-400">
                {form.description.length}/300
              </span>
            </label>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-gray-300">
                Required Roles
              </p>

              <div className="flex flex-wrap gap-2">
                {ROLE_OPTIONS.map((role) => {
                  const selected = form.requiredRoles.includes(role);

                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleRoleChange(role)}
                      className={`rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
                        selected
                          ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                          : 'border-white/20 bg-[#170a31]/80 text-gray-300 hover:border-purple-400/60 hover:text-white'
                      }`}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-normal text-gray-400">
                Select the roles your squad is looking for. You can leave this
                empty if you have no specific requirements.
              </p>
            </div>

            {createError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <p>{createError}</p>
              </div>
            )}

            {createSuccess && (
              <div className="flex items-start gap-2 rounded-xl border border-green-500/20 bg-green-500/5 p-3 text-sm text-green-300">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                <p>{createSuccess}</p>
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeCreateForm}
                disabled={creatingSquad}
                className="rounded-xl border border-white/[0.16] px-5 py-3 text-sm font-semibold text-gray-300 transition hover:bg-white/[0.07] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={creatingSquad}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creatingSquad ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus size={16} />
                    Create Squad
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="glass grid gap-3 rounded-2xl p-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-2 text-sm font-semibold text-gray-300">
          Game
          <select
            value={squadGameFilter}
            onChange={(event) => {
              setSquadGameFilter(event.target.value);
              setSquadPage(1);
            }}
            className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
          >
            <option value="">All games</option>
            <option value="BGMI">BGMI</option>
            <option value="FREE_FIRE">Free Fire</option>
            <option value="COD_MOBILE">COD Mobile</option>
          </select>
        </label>

        <label className="space-y-2 text-sm font-semibold text-gray-300">
          Region
          <input
            value={squadRegionFilter}
            onChange={(event) => {
              setSquadRegionFilter(event.target.value);
              setSquadPage(1);
            }}
            placeholder="e.g. India"
            className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition placeholder:text-gray-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
          />
        </label>

        <label className="space-y-2 text-sm font-semibold text-gray-300">
          Availability
          <select
            value={squadStatusFilter}
            onChange={(event) => {
              setSquadStatusFilter(event.target.value);
              setSquadPage(1);
            }}
            className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-3 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
          >
            <option value="OPEN">Looking for players</option>
            <option value="FULL">Full squads</option>
          </select>
        </label>

        <div className="flex items-end">
          <button
            onClick={resetSquadFilters}
            className="w-full rounded-xl border border-white/[0.16] px-4 py-3 text-sm font-semibold text-gray-300 transition hover:bg-white/[0.07]"
          >
            Reset filters
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-gray-300">
        <span>
          {totalSquads} squad{totalSquads === 1 ? '' : 's'} found
        </span>
        <span>
          Page {squadPagination.currentPage || squadPage} of{' '}
          {squadPagination.totalPages || 1}
        </span>
      </div>

      {loadingSquads ? (
        <div className="glass rounded-2xl py-16 text-center text-sm text-gray-400">
          Loading squads...
        </div>
      ) : squadsError ? (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-12 text-center">
          <p className="text-sm text-red-300">{squadsError}</p>
          <button
            onClick={() => setSquadRefresh((current) => current + 1)}
            className="mt-4 rounded-lg border border-red-400/30 px-4 py-2 text-sm font-semibold text-red-200"
          >
            Try again
          </button>
        </div>
      ) : squadList.length === 0 ? (
        <div className="glass rounded-2xl px-5 py-16 text-center">
          <Users size={38} className="mx-auto text-purple-300" />
          <h3 className="mt-4 text-3xl">No squads found</h3>
          <p className="mt-2 text-base text-gray-300">
            Try changing your search or filters. You can also create a squad
            and bring your teammates together.
          </p>
          <button
            onClick={resetSquadFilters}
            className="mt-5 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {squadList.map((squad) => (
            <SquadCard
              key={squad._id}
              squad={squad}
              expanded={expandedSquadId === squad._id}
              onToggleDetails={() =>
                setExpandedSquadId(
                  expandedSquadId === squad._id ? null : squad._id
                )
              }
              onJoin={() => handleJoinSquad(squad._id)}
              joining={joiningSquadId === squad._id}
              requestFeedback={joinRequestFeedback[squad._id]}
            />
          ))}
        </div>
      )}

      {!loadingSquads && !squadsError && squadList.length > 0 && (
        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            disabled={squadPage <= 1}
            onClick={() => {
              setSquadPage((current) => current - 1);
              setExpandedSquadId(null);
            }}
            className="rounded-lg border border-white/[0.16] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          <span className="text-sm text-gray-400">
            {squadPage} / {squadPagination.totalPages || 1}
          </span>

          <button
            disabled={squadPage >= (squadPagination.totalPages || 1)}
            onClick={() => {
              setSquadPage((current) => current + 1);
              setExpandedSquadId(null);
            }}
            className="rounded-lg border border-white/[0.16] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}

export default FindSquads;