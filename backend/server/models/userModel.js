const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      required: true,
      type: String,
    },
    // A small JPEG profile photo. Left out of queries unless asked for by name.
    avatar: {
      type: Buffer,
      select: false,
    },
    // Admins can review reported comments. Granted with scripts/makeAdmin.js.
    isAdmin: {
      type: Boolean,
      default: false,
    },
    date: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "users" }
);

module.exports = mongoose.model('users', userSchema)
