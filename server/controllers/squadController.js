
const mongoose = require('mongoose');

const Squad = require('../models/Squad');
const PlayerProfile = require('../models/PlayerProfile');
const SquadJoinRequest = require('../models/SquadJoinRequest');
const events = require('../utils/notificationEvents');
const { deleteImage } = require('../config/cloudinary');

// ============================================
// 1. CREATE A NEW SQUAD
// ============================================

exports.createSquad = async (req, res) => {
  try {
    const {
      squadName,
      game,
      description,
      region,
      languages,
      requiredRoles
    } = req.body;

    if (!squadName || !game) {
      return res.status(400).json({
        success: false,
        message: 'Squad name and game are required.'
      });
    }

    const playerProfile = await PlayerProfile.findOne({
      user: req.user._id,
      'games.game': game
    });

    if (!playerProfile) {
      return res.status(400).json({
        success: false,
        message: 'Create a player profile for this game before creating a squad.'
      });
    }

    // Same rule as joining: one squad per game.
    if (await Squad.exists({ game, members: req.user._id })) {
      return res.status(409).json({
        success: false,
        message: 'You are already in a squad for this game. Leave it before creating a new one.'
      });
    }

    const squad = await Squad.create({
      owner: req.user._id,
      squadName,
      game,
      description,
      region,
      languages,
      requiredRoles,
      members: [req.user._id]
    });

    const populatedSquad = await Squad.findById(squad._id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar');

    return res.status(201).json({
      success: true,
      message: 'Squad created successfully.',
      squad: populatedSquad
    });

  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create squad.',
      error: error.message
    });
  }
};


// ============================================
// 2. GET ALL PUBLIC SQUADS
// ============================================

exports.getAllSquads = async (req, res) => {
  try {
    // Plain strings only: ?status[$ne]=x would become a Mongo operator.
    const text = (value, fallback = '') => (typeof value === 'string' ? value : fallback);
    const search = text(req.query.search);
    const game = text(req.query.game);
    const region = text(req.query.region);
    const status = text(req.query.status, 'OPEN');
    const { page = 1, limit = 12 } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));

    const filter = {};

    if (game) {
      filter.game = game;
    }

    if (region) {
      const safeRegion = region.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.region = {
        $regex: safeRegion,
        $options: 'i'
      };
    }

    if (status && status !== 'ALL') {
      filter.status = status;
    }

    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.$or = [
        { squadName: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    const totalSquads = await Squad.countDocuments(filter);

    const squads = await Squad.find(filter)
      .select('-__v')
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit)
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Squads fetched successfully.',
      pagination: {
        totalSquads,
        currentPage,
        totalPages: Math.ceil(totalSquads / pageLimit),
        pageLimit
      },
      squads
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch squads.',
      error: error.message
    });
  }
};


// ============================================
// 3. GET MY SQUADS WITH MEMBER PROFILES
// ============================================

exports.getMySquads = async (req, res) => {
  try {
    const squads = await Squad.find({
      members: req.user._id
    })
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar')
      .sort({ updatedAt: -1 })
      .lean();

    // Collect all member IDs across the user's squads.
    const memberIds = [
      ...new Set(
        squads.flatMap(squad =>
          (squad.members || []).map(member => member._id.toString())
        )
      )
    ];

    // Fetch each member's player profile in one query.
    const playerProfiles = await PlayerProfile.find({
      user: { $in: memberIds }
    })
      .select('user displayName bio region languages games')
      .lean();

    const profileByUserId = new Map(
      playerProfiles.map(profile => [
        profile.user.toString(),
        profile
      ])
    );

    // Attach the profile matching the squad's game.
    const squadsWithProfiles = squads.map(squad => ({
      ...squad,
      members: (squad.members || []).map(member => {
        const profile = profileByUserId.get(member._id.toString());

        return {
          ...member,
          playerProfile: profile
            ? {
                ...profile,
                games: (profile.games || []).filter(
                  game => game.game === squad.game
                )
              }
            : null
        };
      })
    }));

    return res.status(200).json({
      success: true,
      message: 'Your squads fetched successfully.',
      totalSquads: squadsWithProfiles.length,
      squads: squadsWithProfiles
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch your squads.',
      error: error.message
    });
  }
};


// ============================================
// 4. GET SQUAD DETAILS
// ============================================

exports.getSquadById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad ID.'
      });
    }

    const squad = await Squad.findById(id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar');

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Squad details fetched successfully.',
      squad
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch squad details.',
      error: error.message
    });
  }
};


// ============================================
// 5. PLAYER REQUESTS TO JOIN A SQUAD
// ============================================

exports.requestToJoinSquad = async (req, res) => {
  try {
    const { id } = req.params;
    const { message = '' } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad ID.'
      });
    }

    if (typeof message !== 'string' || message.length > 300) {
      return res.status(400).json({
        success: false,
        message: 'Message must be a string with a maximum of 300 characters.'
      });
    }

    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    if (squad.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot request to join your own squad.'
      });
    }

    if (squad.status === 'FULL' || squad.members.length >= 4) {
      return res.status(400).json({
        success: false,
        message: 'This squad is already full.'
      });
    }

    if (
      squad.members.some(
        member => member.toString() === req.user._id.toString()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'You are already a member of this squad.'
      });
    }

    const playerProfile = await PlayerProfile.findOne({
      user: req.user._id,
      'games.game': squad.game
    });

    if (!playerProfile) {
      return res.status(400).json({
        success: false,
        message: 'Create a player profile for this game first.'
      });
    }

    const existingMembership = await Squad.findOne({
      game: squad.game,
      members: req.user._id
    });

    if (existingMembership) {
      return res.status(409).json({
        success: false,
        message: 'You are already a member of another squad for this game.'
      });
    }

    const existingRequest = await SquadJoinRequest.findOne({
      squad: id,
      player: req.user._id,
      status: 'PENDING'
    });

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending request for this squad.'
      });
    }

    const request = await SquadJoinRequest.create({
      squad: id,
      player: req.user._id,
      message: message.trim()
    });

    events.fireAndForget(events.squadRequestReceived(squad, req.user.username));

    return res.status(201).json({
      success: true,
      message: 'Join request sent successfully.',
      request
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A pending request already exists.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to send join request.',
      error: error.message
    });
  }
};

// ============================================
// 6. OWNER GETS PENDING JOIN REQUESTS
//    INCLUDING APPLICANT GAMING PROFILE
// ============================================

exports.getSquadJoinRequests = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad ID.'
      });
    }

    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    // Only squad owner can see pending requests.
    if (squad.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the squad owner can view join requests.'
      });
    }

    const requests = await SquadJoinRequest.find({
      squad: id,
      status: 'PENDING'
    })
      .populate('player', 'username avatar')
      .sort({ createdAt: -1 })
      .lean();

    // Get user IDs of all applicants.
    const playerIds = requests
      .map(request => request.player?._id)
      .filter(Boolean);

    // Fetch their gaming profiles.
    const playerProfiles = await PlayerProfile.find({
      user: { $in: playerIds }
    })
      .select('user displayName bio region languages games')
      .lean();

    // Match each profile with its applicant.
    const profileByUserId = new Map(
      playerProfiles.map(profile => [
        profile.user.toString(),
        profile
      ])
    );

    const requestsWithProfiles = requests.map(request => ({
      ...request,
      playerProfile: request.player
        ? profileByUserId.get(request.player._id.toString()) || null
        : null
    }));

    return res.status(200).json({
      success: true,
      totalRequests: requestsWithProfiles.length,
      requests: requestsWithProfiles
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch join requests.',
      error: error.message
    });
  }
};


// ============================================
// 7. OWNER ACCEPTS OR REJECTS JOIN REQUEST
// ============================================

exports.reviewJoinRequest = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id, requestId } = req.params;
    const { action } = req.body;

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(requestId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad or request ID.'
      });
    }

    if (!['ACCEPTED', 'REJECTED'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be ACCEPTED or REJECTED.'
      });
    }

    let result;

    await session.withTransaction(async () => {

      // Find squad.
      const squad = await Squad.findById(id).session(session);

      if (!squad) {
        const error = new Error('Squad not found.');
        error.statusCode = 404;
        throw error;
      }

      // Verify owner before changing anything.
      if (squad.owner.toString() !== req.user._id.toString()) {
        const error = new Error(
          'Only the squad owner can review requests.'
        );
        error.statusCode = 403;
        throw error;
      }

      // Find pending request.
      const request = await SquadJoinRequest.findOne({
        _id: requestId,
        squad: id,
        status: 'PENDING'
      }).session(session);

      if (!request) {
        const error = new Error(
          'Pending join request not found.'
        );
        error.statusCode = 404;
        throw error;
      }

      // Reject request.
      if (action === 'REJECTED') {
        request.status = 'REJECTED';
        request.reviewedBy = req.user._id;
        request.reviewedAt = new Date();

        await request.save({ session });

        result = {
          message: 'Join request rejected.',
          request,
          notifySquad: squad,
          notifyAccepted: false
        };

        return;
      }

      // Check whether player belongs to another
      // squad for the same game.
      const existingMembership = await Squad.findOne({
        _id: { $ne: squad._id },
        game: squad.game,
        members: request.player
      }).session(session);

      if (existingMembership) {
        const error = new Error(
          'Player is already a member of another squad for this game.'
        );
        error.statusCode = 409;
        throw error;
      }

      // Add player only if squad has available space.
      // Use document save so Squad pre-validate hook
      // updates OPEN/FULL status correctly.
      if (
        squad.status === 'FULL' ||
        squad.members.length >= 4 ||
        squad.members.some(
          member => member.toString() === request.player.toString()
        )
      ) {
        const error = new Error(
          'Squad is full or player is already a member.'
        );
        error.statusCode = 409;
        throw error;
      }

      squad.members.push(request.player);
      await squad.save({ session });

      // Mark request accepted after adding the player.
      request.status = 'ACCEPTED';
      request.reviewedBy = req.user._id;
      request.reviewedAt = new Date();

      await request.save({ session });

      result = {
        message: 'Join request accepted. Player added to squad.',
        squad,
        request,
        notifySquad: squad,
        notifyAccepted: true
      };
    });

    const { notifySquad, notifyAccepted, ...response } = result;
    events.fireAndForget(events.squadRequestReviewed(notifySquad, result.request.player, notifyAccepted));

    return res.status(200).json({
      success: true,
      ...response
    });

  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : 'Failed to review join request.',
      ...(error.statusCode ? {} : { error: error.message })
    });

  } finally {
    await session.endSession();
  }
};


// ============================================
// 8. PLAYER CANCELS THEIR JOIN REQUEST
// ============================================

exports.cancelJoinRequest = async (req, res) => {
  try {
    const { id, requestId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(requestId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad or request ID.'
      });
    }

    const request = await SquadJoinRequest.findOneAndUpdate(
      {
        _id: requestId,
        squad: id,
        player: req.user._id,
        status: 'PENDING'
      },
      {
        $set: {
          status: 'CANCELLED'
        }
      },
      {
        returnDocument: 'after'
      }
    );

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Pending join request not found or you are not authorized to cancel it.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Join request cancelled successfully.',
      request
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel join request.',
      error: error.message
    });
  }
};

// ============================================
// 9. OWNER REMOVES A SQUAD MEMBER
// ============================================

exports.removeSquadMember = async (req, res) => {
  try {
    const { id, memberId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(memberId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad or member ID.'
      });
    }

    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    if (squad.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the squad owner can remove members.'
      });
    }

    if (memberId === squad.owner.toString()) {
      return res.status(400).json({
        success: false,
        message: 'The squad owner cannot be removed.'
      });
    }

    const isMember = squad.members.some(
      member => member.toString() === memberId
    );

    if (!isMember) {
      return res.status(404).json({
        success: false,
        message: 'This player is not a member of the squad.'
      });
    }

    squad.members = squad.members.filter(
      member => member.toString() !== memberId
    );

    if (squad.igl && squad.igl.toString() === memberId) {
      squad.igl = null;
    }

    await squad.save();

    events.fireAndForget(events.squadMemberRemoved(squad, memberId));

    const updatedSquad = await Squad.findById(id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar');

    return res.status(200).json({
      success: true,
      message: 'Member removed from squad successfully.',
      squad: updatedSquad
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to remove squad member.',
      error: error.message
    });
  }
};


// ============================================
// 10. MEMBER LEAVES A SQUAD
// ============================================

exports.leaveSquad = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad ID.'
      });
    }

    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    if (squad.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Squad owner cannot leave. Use "Make owner" on another member first, or delete the squad.'
      });
    }

    const isMember = squad.members.some(
      member => member.toString() === req.user._id.toString()
    );

    if (!isMember) {
      return res.status(400).json({
        success: false,
        message: 'You are not a member of this squad.'
      });
    }

    squad.members = squad.members.filter(
      member => member.toString() !== req.user._id.toString()
    );

    if (squad.igl && squad.igl.toString() === req.user._id.toString()) {
      squad.igl = null;
    }

    await squad.save();

    const updatedSquad = await Squad.findById(id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar');

    return res.status(200).json({
      success: true,
      message: 'You have left the squad successfully.',
      squad: updatedSquad
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to leave squad.',
      error: error.message
    });
  }
};


// ============================================
// 11. OWNER ASSIGNS OR CHANGES IGL
// ============================================

exports.assignIGL = async (req, res) => {
  try {
    const { id } = req.params;
    const { memberId } = req.body;

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(memberId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad or member ID.'
      });
    }

    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    if (squad.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the squad owner can assign the IGL.'
      });
    }

    const isMember = squad.members.some(
      member => member.toString() === memberId
    );

    if (!isMember) {
      return res.status(400).json({
        success: false,
        message: 'IGL must be an existing squad member.'
      });
    }

    squad.igl = memberId;

    await squad.save();

    const updatedSquad = await Squad.findById(id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar');

    return res.status(200).json({
      success: true,
      message: 'IGL assigned successfully.',
      squad: updatedSquad
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to assign IGL.',
      error: error.message
    });
  }
};


// Owner hands the squad to another member (needed before the owner can leave).
exports.transferOwnership = async (req, res) => {
  try {
    const { id } = req.params;
    const memberId = String(req.body?.memberId || '');

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({ success: false, message: 'Invalid squad or member ID.' });
    }

    // One atomic step: only the current owner, and only to a current member.
    const squad = memberId === req.user._id.toString() ? null : await Squad.findOneAndUpdate(
      { _id: id, owner: req.user._id, members: memberId },
      { $set: { owner: memberId } },
      { returnDocument: 'after' }
    );

    if (!squad) {
      const exists = await Squad.findById(id).select('owner members').lean();
      if (!exists) {
        return res.status(404).json({ success: false, message: 'Squad not found.' });
      }
      if (String(exists.owner) !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Only the squad owner can transfer ownership.' });
      }
      if (memberId === req.user._id.toString()) {
        return res.status(400).json({ success: false, message: 'You already own this squad.' });
      }
      return res.status(400).json({ success: false, message: 'The new owner must be a squad member.' });
    }

    events.fireAndForget(events.squadOwnershipTransferred(squad, memberId, req.user.username));

    const updatedSquad = await Squad.findById(id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar');

    return res.status(200).json({
      success: true,
      message: 'Ownership transferred.',
      squad: updatedSquad
    });
  } catch (error) {
    console.error('Transfer Squad Ownership Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to transfer ownership.' });
  }
};


// ============================================
// 12. OWNER UPDATES SQUAD DETAILS
// ============================================

exports.updateSquad = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad ID.'
      });
    }

    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    if (squad.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the squad owner can edit this squad.'
      });
    }

    // Game cannot be changed because existing members
    // may not have a profile for the new game.
    const allowedFields = [
      'squadName',
      'description',
      'region',
      'languages',
      'requiredRoles'
    ];

    const submittedFields = Object.keys(req.body || {});

    const unsupportedFields = submittedFields.filter(
      field => !allowedFields.includes(field)
    );

    if (unsupportedFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `These fields cannot be updated: ${unsupportedFields.join(', ')}`
      });
    }

    if (submittedFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one field to update.'
      });
    }

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        squad[field] = req.body[field];
      }
    }

    await squad.save();

    const updatedSquad = await Squad.findById(id)
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .populate('igl', 'username avatar');

    return res.status(200).json({
      success: true,
      message: 'Squad updated successfully.',
      squad: updatedSquad
    });

  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update squad.',
      error: error.message
    });
  }
};

 
// ============================================
// 13. OWNER DELETES A SQUAD
// ============================================

exports.deleteSquad = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate squad ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid squad ID.'
      });
    }

    // Find squad
    const squad = await Squad.findById(id);

    if (!squad) {
      return res.status(404).json({
        success: false,
        message: 'Squad not found.'
      });
    }

    // Only squad owner can delete
    if (squad.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the squad owner can delete this squad.'
      });
    }

    // Delete all join requests associated with this squad
    await SquadJoinRequest.deleteMany({ squad: id });

    // Delete squad
    await Squad.findByIdAndDelete(id);

    // Remove the squad logo from Cloudinary (never blocks the response)
    if (squad.logo?.publicId) {
      deleteImage(squad.logo.publicId);
    }

    return res.status(200).json({
      success: true,
      message: 'Squad deleted successfully.'
    });

  } catch (error) {
    console.error('Delete Squad Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to delete squad.',
      error: error.message
    });
  }
};


// ============================================
// INVITE LINKS
// ============================================

const crypto = require('crypto');

function newInviteCode() {
  return crypto.randomBytes(6).toString('base64url');
}

// @route POST /api/squads/:id/invite   body: { regenerate?: boolean }
// @access Private - squad owner
exports.getInviteLink = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid squad ID.' });
    }

    const squad = await Squad.findById(id).select('+inviteCode owner');
    if (!squad) return res.status(404).json({ success: false, message: 'Squad not found.' });

    if (squad.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the squad owner can share invite links.' });
    }

    if (!squad.inviteCode || req.body?.regenerate === true) {
      squad.inviteCode = newInviteCode();
      await squad.save({ validateBeforeSave: false });
    }

    return res.status(200).json({ success: true, code: squad.inviteCode });
  } catch (error) {
    console.error('Get Invite Link Error:', error);
    return res.status(500).json({ success: false, message: 'Server error while creating invite link.' });
  }
};

function validInviteCode(code) {
  return typeof code === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(code);
}

// @route GET /api/squads/invite/:code
// @access Public - preview shown on the invite page
exports.getSquadByInvite = async (req, res) => {
  try {
    if (!validInviteCode(req.params.code)) {
      return res.status(404).json({ success: false, message: 'This invite link is invalid or has expired.' });
    }

    const squad = await Squad.findOne({ inviteCode: req.params.code })
      .populate('owner', 'username avatar')
      .populate('members', 'username avatar')
      .lean();

    if (!squad) {
      return res.status(404).json({ success: false, message: 'This invite link is invalid or has expired.' });
    }

    return res.status(200).json({
      success: true,
      squad: {
        _id: squad._id,
        squadName: squad.squadName,
        game: squad.game,
        region: squad.region,
        description: squad.description,
        languages: squad.languages,
        requiredRoles: squad.requiredRoles,
        status: squad.status,
        logoUrl: squad.logo?.url || null,
        owner: { _id: squad.owner?._id, username: squad.owner?.username },
        members: (squad.members || []).map((member) => ({
          _id: member._id,
          username: member.username,
          avatarUrl: member.avatar?.url || null
        }))
      }
    });
  } catch (error) {
    console.error('Get Squad By Invite Error:', error);
    return res.status(500).json({ success: false, message: 'Server error while opening invite.' });
  }
};

// @route POST /api/squads/invite/:code/join   body: { message? }
// @access Private - sends a normal join request to the squad owner
exports.joinByInvite = async (req, res) => {
  if (!validInviteCode(req.params.code)) {
    return res.status(404).json({ success: false, message: 'This invite link is invalid or has expired.' });
  }

  let squad;
  try {
    squad = await Squad.findOne({ inviteCode: req.params.code }).select('_id').lean();
  } catch (error) {
    console.error('Join By Invite Error:', error);
    return res.status(500).json({ success: false, message: 'Server error while opening invite.' });
  }
  if (!squad) {
    return res.status(404).json({ success: false, message: 'This invite link is invalid or has expired.' });
  }

  req.params.id = String(squad._id);
  req.body = { message: String(req.body?.message || 'Joined via invite link').slice(0, 300) };
  return exports.requestToJoinSquad(req, res);
};
