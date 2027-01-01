import { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  Shield,
  Users,
  Check,
  X,
  AlertCircle,
  Pencil,
  Save,
  LoaderCircle,
  UserRound,
  Crown,
  Trash2,
  Star,
  LogOut,
} from 'lucide-react';

import Operator from '../art/Operator';
import Avatar from '../media/Avatar';
import ImageUploadControl from '../media/ImageUploadControl';
import ChatPanel from '../chat/ChatPanel';
import SquadInvite from './SquadInvite';
import { uploadSquadLogo, removeSquadLogo } from '../../services/uploadService';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const AVAILABLE_ROLES = [
  'Assaulter',
  'Support',
  'Sniper',
  'IGL',
  'Rusher',
  'Fragger',
  'Flex',
  'Other',
];

// UI-only lookups
const GAME_COLORS = {
  BGMI: '#FF4D94',
  FREE_FIRE: '#FF7A2F',
  COD_MOBILE: '#3FD8FF',
};

const getToken = () => localStorage.getItem('squadup_token');

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('squadup_user') || 'null');
  } catch {
    return null;
  }
};

const getCurrentUserId = () => {
  const user = getCurrentUser();
  return user?._id || user?.id || '';
};

function MySquad() {
  const [squads, setSquads] = useState([]);
  const [requestsBySquad, setRequestsBySquad] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyRequestId, setBusyRequestId] = useState(null);
  const [busyMemberId, setBusyMemberId] = useState(null);
  const [busyIGLId, setBusyIGLId] = useState(null);
  const [busyOwnerId, setBusyOwnerId] = useState(null);
  const [deletingSquadId, setDeletingSquadId] = useState(null);
  const [leavingSquadId, setLeavingSquadId] = useState(null);
  const [savingSquad, setSavingSquad] = useState(false);
  const [editingSquadId, setEditingSquadId] = useState(null);
  const [editForm, setEditForm] = useState({
    squadName: '',
    description: '',
    region: '',
    languages: '',
    requiredRoles: [],
  });

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  function setSquadLogo(squadId, logo) {
    setSquads((current) =>
      current.map((item) => (item._id === squadId ? { ...item, logo } : item))
    );
  }

  async function handleLogoUpload(squad, file) {
    const data = await uploadSquadLogo(squad._id, file, getToken());
    setSquadLogo(squad._id, data.logo);
    setFeedback(data.message || 'Squad logo updated.');
  }

  async function handleLogoRemove(squad) {
    const data = await removeSquadLogo(squad._id, getToken());
    setSquadLogo(squad._id, data.logo);
    setFeedback(data.message || 'Squad logo removed.');
  }

  const loadMySquads = useCallback(async () => {
    const token = getToken();

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    setFeedback('');

    try {
      const response = await fetch(`${API_BASE_URL}/squads/my-squads`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not load your squads.');
      }

      const mySquads = Array.isArray(data.squads) ? data.squads : [];
      setSquads(mySquads);

      const currentUserId = getCurrentUserId();

      const ownedSquads = mySquads.filter((squad) => {
        const ownerId = squad.owner?._id || squad.owner;
        return currentUserId && String(ownerId) === String(currentUserId);
      });

      const results = await Promise.all(
        ownedSquads.map(async (squad) => {
          const reqResponse = await fetch(
            `${API_BASE_URL}/squads/${squad._id}/join-requests`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          const reqData = await reqResponse.json();

          if (!reqResponse.ok) {
            throw new Error(
              reqData.message ||
                `Could not load requests for ${squad.squadName}.`
            );
          }

          return [
            squad._id,
            Array.isArray(reqData.requests) ? reqData.requests : [],
          ];
        })
      );

      setRequestsBySquad(Object.fromEntries(results));
    } catch (err) {
      setError(err.message || 'Something went wrong while loading My Squad.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMySquads();
  }, [loadMySquads, refreshKey]);

  function startEditing(squad) {
    setEditingSquadId(squad._id);
    setError('');
    setFeedback('');

    setEditForm({
      squadName: squad.squadName || '',
      description: squad.description || '',
      region: squad.region || '',
      languages: Array.isArray(squad.languages)
        ? squad.languages.join(', ')
        : '',
      requiredRoles: Array.isArray(squad.requiredRoles)
        ? squad.requiredRoles
        : [],
    });
  }

  function cancelEditing() {
    setEditingSquadId(null);
    setSavingSquad(false);
    setError('');
  }

  function handleEditChange(event) {
    const { name, value } = event.target;

    setEditForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function toggleRequiredRole(role) {
    setEditForm((previous) => {
      const alreadySelected = previous.requiredRoles.includes(role);

      return {
        ...previous,
        requiredRoles: alreadySelected
          ? previous.requiredRoles.filter((item) => item !== role)
          : [...previous.requiredRoles, role],
      };
    });
  }

  async function saveSquadChanges(squadId) {
    const token = getToken();

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }

    const squadName = editForm.squadName.trim();
    const description = editForm.description.trim();
    const region = editForm.region.trim();

    if (squadName.length < 3 || squadName.length > 40) {
      setError('Squad name must be between 3 and 40 characters.');
      return;
    }

    if (description.length > 300) {
      setError('Description cannot exceed 300 characters.');
      return;
    }

    if (region.length > 60) {
      setError('Region cannot exceed 60 characters.');
      return;
    }

    const languages = editForm.languages
      .split(',')
      .map((language) => language.trim())
      .filter(Boolean);

    setSavingSquad(true);
    setError('');
    setFeedback('');

    try {
      const response = await fetch(`${API_BASE_URL}/squads/${squadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          squadName,
          description,
          region,
          languages,
          requiredRoles: editForm.requiredRoles,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not update squad.');
      }

      const updatedSquad = data.squad || {
        _id: squadId,
        squadName,
        description,
        region,
        languages,
        requiredRoles: editForm.requiredRoles,
      };

      setSquads((previous) =>
        previous.map((squad) =>
          squad._id === squadId
            ? { ...squad, ...updatedSquad }
            : squad
        )
      );

      setEditingSquadId(null);
      setFeedback(data.message || 'Squad updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update squad.');
    } finally {
      setSavingSquad(false);
    }
  }

  async function removeMember(squadId, member) {
    const token = getToken();
    const memberId = member?._id || member?.id || member;
    const memberName =
      member?.playerProfile?.displayName ||
      member?.username ||
      'this player';

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }

    if (!memberId) {
      setError('Could not identify this squad member. Refresh and try again.');
      return;
    }

    if (!window.confirm(`Remove ${memberName} from this squad?`)) return;

    setBusyMemberId(String(memberId));
    setError('');
    setFeedback('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/squads/${squadId}/members/${memberId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not remove this member.');
      }

      setSquads((previous) =>
        previous.map((squad) => {
          if (squad._id !== squadId) return squad;

          const updatedMembers = (squad.members || []).filter((item) => {
            const id = item?._id || item?.id || item;
            return String(id) !== String(memberId);
          });

          return {
            ...squad,
            members: updatedMembers,
            status: updatedMembers.length >= 4 ? 'FULL' : 'OPEN',
            igl:
              String(squad.igl?._id || squad.igl || '') === String(memberId)
                ? null
                : squad.igl,
          };
        })
      );

      setFeedback(data.message || `${memberName} was removed from the squad.`);
    } catch (err) {
      setError(err.message || 'Unable to remove this member.');
    } finally {
      setBusyMemberId(null);
    }
  }

  async function leaveSquad(squad) {
    const token = getToken();
    const squadId = squad?._id;

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }

    if (!squadId) {
      setError('Could not identify this squad. Refresh and try again.');
      return;
    }

    const confirmed = window.confirm(
      `Leave "${squad.squadName}"? You will no longer be a member of this squad.`
    );

    if (!confirmed) return;

    setLeavingSquadId(squadId);
    setError('');
    setFeedback('');

    try {
      const response = await fetch(`${API_BASE_URL}/squads/${squadId}/leave`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not leave this squad.');
      }

      setSquads((previous) => previous.filter((item) => item._id !== squadId));
      setRequestsBySquad((previous) => {
        const updated = { ...previous };
        delete updated[squadId];
        return updated;
      });

      setFeedback(data.message || `You left ${squad.squadName} successfully.`);
    } catch (err) {
      setError(err.message || 'Unable to leave this squad.');
    } finally {
      setLeavingSquadId(null);
    }
  }

  async function deleteSquad(squad) {
    const token = getToken();

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }

    const squadId = squad?._id;
    if (!squadId) {
      setError('Could not identify this squad. Refresh and try again.');
      return;
    }

    const confirmed = window.confirm(
      `Delete "${squad.squadName}" permanently? This will remove the squad and its pending join requests. This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingSquadId(squadId);
    setError('');
    setFeedback('');

    try {
      const response = await fetch(`${API_BASE_URL}/squads/${squadId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not delete this squad.');
      }

      setSquads((previous) =>
        previous.filter((item) => item._id !== squadId)
      );

      setRequestsBySquad((previous) => {
        const updated = { ...previous };
        delete updated[squadId];
        return updated;
      });

      if (editingSquadId === squadId) {
        setEditingSquadId(null);
      }

      setFeedback(data.message || 'Squad deleted successfully.');
    } catch (err) {
      setError(err.message || 'Unable to delete this squad.');
    } finally {
      setDeletingSquadId(null);
    }
  }

  async function assignIGL(squadId, member) {
    const token = getToken();
    const memberId = member?._id || member?.id || member;
    const memberName =
      member?.playerProfile?.displayName || member?.username || 'this player';

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }

    if (!memberId) {
      setError('Could not identify this squad member. Refresh and try again.');
      return;
    }

    setBusyIGLId(String(memberId));
    setError('');
    setFeedback('');

    try {
      const response = await fetch(`${API_BASE_URL}/squads/${squadId}/igl`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ memberId: String(memberId) }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not assign this player as IGL.');
      }

      setSquads((previous) =>
        previous.map((squad) =>
          squad._id === squadId
            ? { ...squad, igl: data.squad?.igl || memberId }
            : squad
        )
      );

      setFeedback(data.message || `${memberName} is now the squad IGL.`);
    } catch (err) {
      setError(err.message || 'Unable to assign IGL.');
    } finally {
      setBusyIGLId(null);
    }
  }

  // Hand the squad to another member (the owner can leave afterwards).
  async function transferOwner(squadId, member) {
    const token = getToken();
    const memberId = member?._id || member?.id || member;
    const memberName =
      member?.playerProfile?.displayName || member?.username || 'this player';

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }
    if (!memberId) {
      setError('Could not identify this squad member. Refresh and try again.');
      return;
    }
    if (!window.confirm(`Make ${memberName} the owner? You will no longer be able to manage this squad.`)) return;

    setBusyOwnerId(String(memberId));
    setError('');
    setFeedback('');

    try {
      const response = await fetch(`${API_BASE_URL}/squads/${squadId}/owner`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ memberId: String(memberId) }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || 'Could not transfer ownership.');
      }

      setSquads((previous) =>
        previous.map((squad) =>
          squad._id === squadId ? { ...squad, owner: data.squad?.owner || memberId } : squad
        )
      );

      setFeedback(`${memberName} is now the squad owner.`);
    } catch (err) {
      setError(err.message || 'Unable to transfer ownership.');
    } finally {
      setBusyOwnerId(null);
    }
  }

  async function reviewRequest(squadId, requestId, action) {
    const token = getToken();

    if (!token) {
      setError('Your login session is missing. Please log in again.');
      return;
    }

    setBusyRequestId(requestId);
    setFeedback('');
    setError('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/squads/${squadId}/join-requests/${requestId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || `Could not ${action.toLowerCase()} request.`
        );
      }

      setFeedback(
        data.message || `Join request ${action.toLowerCase()} successfully.`
      );

      setRequestsBySquad((previous) => ({
        ...previous,
        [squadId]: (previous[squadId] || []).filter(
          (request) => request._id !== requestId
        ),
      }));

      if (action === 'ACCEPTED' && data.squad) {
        setSquads((previous) =>
          previous.map((squad) =>
            squad._id === squadId ? data.squad : squad
          )
        );
      }
    } catch (err) {
      setError(err.message || 'Unable to review this request.');
    } finally {
      setBusyRequestId(null);
    }
  }

  if (loading) {
    return (
      <div className="glass rounded-2xl p-10 text-center text-base text-gray-300">
        <LoaderCircle className="mx-auto mb-3 animate-spin text-purple-300" size={28} />
        Loading your squads...
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-4xl md:text-5xl">My Squad</h2>
          <p className="mt-2 text-base text-gray-300">
            Manage your squads and review incoming player requests.
          </p>
        </div>

        <button
          onClick={() => setRefreshKey((value) => value + 1)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-5 py-3 text-[15px] font-semibold text-white hover:border-purple-400/60 hover:bg-purple-500/15"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="anim-pop flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {feedback && (
        <div className="anim-pop rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          {feedback}
        </div>
      )}

      {squads.length === 0 ? (
        <div className="glass overflow-hidden rounded-2xl px-5 pb-14 pt-6 text-center">
          <div
            className="pointer-events-none mx-auto w-[220px]"
            style={{
              WebkitMaskImage: 'radial-gradient(ellipse 65% 80% at 50% 45%, #000 45%, transparent 85%)',
              maskImage: 'radial-gradient(ellipse 65% 80% at 50% 45%, #000 45%, transparent 85%)',
            }}
          >
            <Operator color="#FF4D94" variant={1} height={150} align="min" />
          </div>
          <Shield size={34} className="mx-auto text-purple-300" />
          <h3 className="mt-4 text-3xl">
            You are not in a squad yet
          </h3>
          <p className="mt-2 text-base text-gray-300">
            Create a squad or send a join request from Find Squads.
          </p>
        </div>
      ) : (
        squads.map((squad) => {
          const ownerId = squad.owner?._id || squad.owner;
          const currentUserId = getCurrentUserId();

          const isOwner =
            String(ownerId) === String(currentUserId);

          const members = Array.isArray(squad.members)
            ? squad.members
            : [];

          const requests = requestsBySquad[squad._id] || [];
          const isEditing = editingSquadId === squad._id;

          return (
            <div
              key={squad._id}
              className="glass overflow-hidden rounded-2xl"
            >
              <div className="game-photo photo-squad relative h-28 overflow-hidden bg-gradient-to-br from-[#5A2A9A] via-[#2A1650] to-[#1A0C38]">
                <div
                  className="absolute inset-0"
                  style={{ background: `radial-gradient(circle at 80% 40%, ${GAME_COLORS[squad.game] || '#FF4D94'}55, transparent 60%)` }}
                />
                <span className="pointer-events-none absolute -bottom-3 left-5 max-w-[75%] select-none overflow-hidden whitespace-nowrap font-display text-6xl font-extrabold uppercase leading-none tracking-wide text-white/10">
                  {squad.squadName}
                </span>
                <div className="pointer-events-none absolute right-4 top-0 w-[170px]">
                  <Operator
                    color={GAME_COLORS[squad.game] || '#FF4D94'}
                    variant={((squad.squadName || '').length % 3) + 1}
                    height={112}
                    align="min"
                    backdrop={false}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  {isOwner ? (
                    <div className="relative z-10 -mt-14 mb-4">
                      <ImageUploadControl
                        src={squad.logo?.url}
                        name={squad.squadName}
                        shape="square"
                        size={80}
                        uploadLabel="Upload logo"
                        changeLabel="Change logo"
                        onUpload={(file) => handleLogoUpload(squad, file)}
                        onRemove={() => handleLogoRemove(squad)}
                      />
                    </div>
                  ) : (
                    <Avatar
                      src={squad.logo?.url}
                      name={squad.squadName}
                      shape="square"
                      size={80}
                      maxInitials={3}
                      className="relative z-10 -mt-14 mb-4 border-2 border-white/30 shadow-lg shadow-purple-950/50"
                    />
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-3xl text-white">
                      {squad.squadName}
                    </h3>

                    <span className="rounded-full bg-purple-500/25 px-3 py-1 text-xs font-semibold text-purple-100">
                      {squad.game}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        squad.status === 'FULL'
                          ? 'bg-gray-500/15 text-gray-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {squad.status === 'FULL' ? 'Full' : 'Recruiting'}
                    </span>
                  </div>

                  <p className="mt-2 text-[15px] text-gray-300">
                    {squad.description || 'No squad description added.'}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-300">
                    <span className="inline-flex items-center gap-1">
                      <Users size={14} />
                      {members.length}/4 members
                    </span>

                    <span>
                      {squad.region || 'Region not specified'}
                    </span>

                    <span>
                      {isOwner ? 'You are the owner' : 'Squad member'}
                    </span>
                  </div>

                  {Array.isArray(squad.languages) &&
                    squad.languages.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {squad.languages.map((language) => (
                          <span
                            key={language}
                            className="rounded-full bg-white/[0.07] px-2.5 py-1 text-xs text-gray-300"
                          >
                            {language}
                          </span>
                        ))}
                      </div>
                    )}

                  {Array.isArray(squad.requiredRoles) &&
                    squad.requiredRoles.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-2 text-xs text-gray-400">
                          Looking for
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {squad.requiredRoles.map((role) => (
                            <span
                              key={role}
                              className="rounded-full border border-purple-400/20 bg-purple-500/10 px-2.5 py-1 text-xs text-purple-300"
                            >
                              {role}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {!isOwner && (
                  <div className="flex shrink-0">
                    <button
                      type="button"
                      onClick={() => leaveSquad(squad)}
                      disabled={leavingSquadId === squad._id}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {leavingSquadId === squad._id ? (
                        <LoaderCircle size={15} className="animate-spin" />
                      ) : (
                        <LogOut size={15} />
                      )}
                      {leavingSquadId === squad._id ? 'Leaving...' : 'Leave Squad'}
                    </button>
                  </div>
                )}

                {isOwner && !isEditing && (
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                    <button
                      onClick={() => startEditing(squad)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-purple-400/30 bg-purple-500/10 px-4 py-2.5 text-sm font-semibold text-purple-300 hover:bg-purple-500/20"
                    >
                      <Pencil size={15} />
                      Edit Squad
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSquad(squad)}
                      disabled={deletingSquadId === squad._id}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingSquadId === squad._id ? (
                        <LoaderCircle size={15} className="animate-spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}
                      {deletingSquadId === squad._id ? 'Deleting...' : 'Delete Squad'}
                    </button>
                  </div>
                )}
              </div>

              <div className="border-t border-white/[0.16] p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="text-2xl text-white">Squad Members</h4>
                  <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-xs text-gray-300">
                    {members.length}/4
                  </span>
                </div>

                {members.length === 0 ? (
                  <p className="text-sm text-gray-400">No members found.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {members.map((member) => {
                      const memberId = member?._id || member?.id || member;
                      const profile = member?.playerProfile || {};
                      const memberUser = member && typeof member === 'object'
                        ? member
                        : {};
                      const displayName =
                        profile.displayName ||
                        memberUser.username ||
                        'Squad Player';
                      const isMemberOwner =
                        String(memberId) === String(ownerId);
                      const isIGL =
                        String(squad.igl?._id || squad.igl || '') ===
                        String(memberId);
                      const gameProfiles = Array.isArray(profile.games)
                        ? profile.games.filter(
                            (gameProfile) =>
                              !gameProfile.game || gameProfile.game === squad.game
                          )
                        : [];

                      return (
                        <div
                          key={String(memberId)}
                          className="rounded-xl border border-white/[0.16] bg-[#170a31]/80 p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-3">
                              {memberUser.avatar?.url ? (
                                <Avatar
                                  src={memberUser.avatar.url}
                                  name={displayName}
                                  size={40}
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-500/15 text-purple-300">
                                  <UserRound size={19} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="break-words font-semibold text-white">
                                  {displayName}
                                </p>
                                <p className="mt-0.5 text-xs text-gray-400">
                                  @{memberUser.username || 'player'}
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 flex-wrap justify-end gap-1">
                              {isMemberOwner && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-300">
                                  <Crown size={11} /> Owner
                                </span>
                              )}
                              {isIGL && (
                                <span className="rounded-full bg-purple-500/15 px-2 py-1 text-xs font-semibold text-purple-300">
                                  IGL
                                </span>
                              )}
                            </div>
                          </div>

                          {profile.bio && (
                            <p className="mt-3 text-xs leading-5 text-gray-400">
                              {profile.bio}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap gap-2 text-xs">
                            {profile.region && (
                              <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-gray-300">
                                {profile.region}
                              </span>
                            )}
                            {Array.isArray(profile.languages) &&
                              profile.languages.map((language) => (
                                <span
                                  key={language}
                                  className="rounded-full bg-white/[0.07] px-2.5 py-1 text-gray-300"
                                >
                                  {language}
                                </span>
                              ))}
                          </div>

                          {gameProfiles.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {gameProfiles.map((gameProfile, index) => (
                                <div
                                  key={`${gameProfile.game || 'game'}-${index}`}
                                  className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
                                >
                                  <p className="text-xs font-semibold text-purple-300">
                                    {gameProfile.game || squad.game}
                                  </p>
                                  <p className="mt-1 text-xs text-gray-300">
                                    In-game name: {gameProfile.inGameName || 'Not added'}
                                  </p>
                                  {gameProfile.role && (
                                    <p className="mt-1 text-xs text-gray-400">
                                      Role: {gameProfile.role}
                                    </p>
                                  )}
                                  {gameProfile.preferredMode && (
                                    <p className="mt-1 text-xs text-gray-400">
                                      Mode: {gameProfile.preferredMode}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {isOwner && (
                            <button
                              type="button"
                              disabled={isIGL || busyIGLId === String(memberId)}
                              onClick={() => assignIGL(squad._id, member)}
                              className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                                isIGL
                                  ? 'border-purple-400/30 bg-purple-500/10 text-purple-300'
                                  : 'border-purple-400/25 text-purple-300 hover:bg-purple-500/10'
                              }`}
                            >
                              {busyIGLId === String(memberId) ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : (
                                <Star size={14} />
                              )}
                              {isIGL ? 'Current IGL' : busyIGLId === String(memberId) ? 'Assigning...' : 'Make IGL'}
                            </button>
                          )}

                          {isOwner && !isMemberOwner && (
                            <button
                              type="button"
                              disabled={busyOwnerId === String(memberId)}
                              onClick={() => transferOwner(squad._id, member)}
                              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-yellow-400/30 px-3 py-2.5 text-sm font-semibold text-yellow-200 hover:bg-yellow-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyOwnerId === String(memberId) ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : (
                                <Crown size={14} />
                              )}
                              {busyOwnerId === String(memberId) ? 'Transferring...' : 'Make owner'}
                            </button>
                          )}

                          {isOwner && !isMemberOwner && (
                            <button
                              type="button"
                              disabled={busyMemberId === String(memberId)}
                              onClick={() => removeMember(squad._id, member)}
                              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/25 px-3 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyMemberId === String(memberId) ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                              {busyMemberId === String(memberId)
                                ? 'Removing...'
                                : 'Remove Member'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {isOwner && (
                  <SquadInvite squadId={squad._id} squadName={squad.squadName} full={members.length >= 4} />
                )}

                <ChatPanel
                  roomType="SQUAD"
                  roomId={squad._id}
                  title="Squad Chat"
                  subtitle="Only squad members can see these messages"
                />
              </div>

              {isOwner && isEditing && (
                <div className="border-t border-white/[0.16] p-5">
                  <div className="mb-5 flex items-center justify-between">
                    <h4 className="text-2xl text-white">
                      Edit Squad Details
                    </h4>

                    <button
                      onClick={cancelEditing}
                      disabled={savingSquad}
                      className="rounded-lg p-2 text-gray-400 hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
                      title="Cancel editing"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-300">
                        Squad Name
                      </label>
                      <input
                        type="text"
                        name="squadName"
                        value={editForm.squadName}
                        onChange={handleEditChange}
                        minLength={3}
                        maxLength={40}
                        className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                        placeholder="Enter squad name"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-300">
                        Description
                      </label>
                      <textarea
                        name="description"
                        value={editForm.description}
                        onChange={handleEditChange}
                        maxLength={300}
                        rows={3}
                        className="w-full resize-y rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                        placeholder="Describe your squad"
                      />
                      <p className="mt-1 text-right text-xs text-gray-400">
                        {editForm.description.length}/300
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-300">
                        Region
                      </label>
                      <input
                        type="text"
                        name="region"
                        value={editForm.region}
                        onChange={handleEditChange}
                        maxLength={60}
                        className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                        placeholder="Enter your region"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-300">
                        Languages
                      </label>
                      <input
                        type="text"
                        name="languages"
                        value={editForm.languages}
                        onChange={handleEditChange}
                        className="w-full rounded-xl border border-white/20 bg-[#170a31]/80 px-4 py-3 text-[15px] text-white outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-500/20"
                        placeholder="Hindi, English, Punjabi"
                      />
                      <p className="mt-1 text-xs text-gray-400">
                        Separate multiple languages with commas.
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-300">
                        Required Roles
                      </label>

                      <div className="flex flex-wrap gap-2">
                        {AVAILABLE_ROLES.map((role) => {
                          const selected =
                            editForm.requiredRoles.includes(role);

                          return (
                            <button
                              key={role}
                              type="button"
                              onClick={() => toggleRequiredRole(role)}
                              className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                                selected
                                  ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                                  : 'border-white/[0.16] bg-white/[0.07] text-gray-400 hover:border-purple-400/40'
                              }`}
                            >
                              {selected && (
                                <Check size={12} className="mr-1 inline" />
                              )}
                              {role}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.16] bg-white/[0.03] p-3">
                      <p className="text-xs text-gray-400">
                        Game: <span className="font-semibold text-white">{squad.game}</span>
                      </p>
                      <p className="mt-1 text-xs text-gray-400">
                        Squad game cannot be changed after creation.
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                      <button
                        onClick={() => saveSquadChanges(squad._id)}
                        disabled={savingSquad}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingSquad ? (
                          <>
                            <LoaderCircle size={16} className="animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save size={16} />
                            Save Changes
                          </>
                        )}
                      </button>

                      <button
                        onClick={cancelEditing}
                        disabled={savingSquad}
                        className="rounded-xl border border-white/[0.16] px-5 py-3 text-sm font-semibold text-gray-300 hover:bg-white/[0.07] disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isOwner && (
                <div className="border-t border-white/[0.16] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h4 className="text-2xl text-white">
                      Pending Join Requests
                    </h4>

                    <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-xs text-gray-300">
                      {requests.length} pending
                    </span>
                  </div>

                  {requests.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      No pending requests for this squad.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {requests.map((request) => (
                        <div
                          key={request._id}
                          className="flex flex-col gap-3 rounded-xl border border-white/[0.16] bg-[#170a31]/80 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="font-semibold text-white">
                              {request.player?.username || 'Player'}
                            </p>

                            <p className="mt-1 text-xs text-gray-400">
                              Requested{' '}
                              {request.createdAt
                                ? new Date(request.createdAt).toLocaleDateString()
                                : ''}
                            </p>

                            {request.message && (
                              <p className="mt-2 text-sm text-gray-400">
                                {request.message}
                              </p>
                            )}
                          </div>

                          <div className="flex gap-2">
                            <button
                              disabled={busyRequestId === request._id}
                              onClick={() =>
                                reviewRequest(
                                  squad._id,
                                  request._id,
                                  'ACCEPTED'
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                            >
                              <Check size={14} />
                              Accept
                            </button>

                            <button
                              disabled={busyRequestId === request._id}
                              onClick={() =>
                                reviewRequest(
                                  squad._id,
                                  request._id,
                                  'REJECTED'
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-4 py-2.5 text-sm font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                            >
                              <X size={14} />
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}

export default MySquad;