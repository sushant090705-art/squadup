// Helpers that link team rows read from result screenshots to the
// confirmed registrations of a scrim.

function normaliseName(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]/g, '');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      );
    }

    previous = current;
  }

  return previous[b.length];
}

// 0..1 similarity of two names, tolerant of clan tags such as
// "TXxShadow" vs "Shadow" and of small misreads.
function nameSimilarity(seen, known) {
  const a = normaliseName(seen);
  const b = normaliseName(known);

  if (a.length < 3 || b.length < 3) return 0;
  if (a === b) return 1;

  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;

  if (shorter.length >= 4 && longer.includes(shorter)) return 0.9;

  return 1 - levenshtein(a, b) / longer.length;
}

const NAME_THRESHOLD = 0.8;

// Build the list sent to the AI and used for fuzzy matching.
function buildRoster(registrations, ignByUserId) {
  return registrations.map((registration) => {
    const players = (registration.players || []).map((player) => ({
      username: player.username || '',
      ign: ignByUserId.get(String(player._id)) || ''
    }));

    return {
      registrationId: String(registration._id),
      slot: registration.slotNumber || null,
      teamName:
        registration.teamName ||
        registration.squad?.squadName ||
        players.map((player) => player.username).join(' + '),
      players
    };
  });
}

// Find the registration that best fits one detected team, or null.
function fuzzyMatchTeam(detected, roster, takenIds) {
  let best = null;
  let secondBestScore = 0;

  for (const entry of roster) {
    if (takenIds.has(entry.registrationId)) continue;

    let score = 0;

    for (const seenPlayer of detected.players || []) {
      const matchedPlayer = entry.players.some((player) =>
        nameSimilarity(seenPlayer.name, player.ign) >= NAME_THRESHOLD ||
        nameSimilarity(seenPlayer.name, player.username) >= NAME_THRESHOLD
      );

      if (matchedPlayer) score += 1;
    }

    if (nameSimilarity(detected.teamName, entry.teamName) >= NAME_THRESHOLD) {
      score += 2;
    }

    if (!best || score > best.score) {
      secondBestScore = best ? best.score : 0;
      best = { entry, score };
    } else if (score > secondBestScore) {
      secondBestScore = score;
    }
  }

  // Require at least one hit and no tie with another team.
  if (!best || best.score < 1 || best.score === secondBestScore) {
    return null;
  }

  return best.entry.registrationId;
}

module.exports = {
  normaliseName,
  nameSimilarity,
  buildRoster,
  fuzzyMatchTeam
};
