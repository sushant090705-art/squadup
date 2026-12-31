
const mongoose = require('mongoose');

const squadSchema = new mongoose.Schema(
  {
    // User who created and manages the squad.
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },

    squadName: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 40
    },

    game: {
      type: String,
      required: true,
      enum: ['BGMI', 'FREE_FIRE', 'COD_MOBILE']
    },

    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },

    region: {
      type: String,
      trim: true,
      maxlength: 60,
      default: ''
    },

    languages: {
      type: [String],
      default: []
    },

    requiredRoles: {
      type: [{
        type: String,
        enum: [
          'Assaulter',
          'Support',
          'Sniper',
          'IGL',
          'Rusher',
          'Fragger',
          'Flex',
          'Other'
        ]
      }],
      default: []
    },

    // Squad owner is automatically the first member.
    members: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }],
      required: true,
      validate: {
        validator: function (members) {
          return members.length >= 1 && members.length <= 4 &&
            new Set(members.map(id => id.toString())).size === members.length;
        },
        message: 'A squad must have 1 to 4 unique members.'
      }
    },

    // IGL must be one of the squad members.
    igl: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      validate: {
        validator: function (igl) {
          if (!igl) return true;
          return this.members.some(
            member => member.toString() === igl.toString()
          );
        },
        message: 'IGL must be a member of this squad.'
      }
    },

    status: {
      type: String,
      enum: ['OPEN', 'FULL'],
      default: 'OPEN'
    },

    // Secret code for the shareable invite link (owner can regenerate).
    inviteCode: {
      type: String,
      default: undefined,
      select: false
    },

    // Squad logo stored on Cloudinary
    logo: {
      url: { type: String, default: null },
      publicId: { type: String, default: null }
    }
  },
  { timestamps: true }
);

squadSchema.index({ inviteCode: 1 }, { unique: true, sparse: true });

// Automatically update squad status based on member count.
squadSchema.pre('validate', function () {
  this.status = this.members.length >= 4 ? 'FULL' : 'OPEN';
});

module.exports = mongoose.model('Squad', squadSchema);
