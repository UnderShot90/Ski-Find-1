const express = require('express');
const userModel = require('../models/userModel');
const ResortComment = require('../models/resortCommentModel');
const { usernameValidation } = require('../models/userValidator');
const requireAuth = require('../utilities/requireAuth');
const { generateAccessToken } = require('../utilities/generateToken');

const router = express.Router();

// Changes the signed-in user's own username and returns a new token carrying it.
router.patch('/username', requireAuth, async (req, res) => {
    const { error, data } = usernameValidation(req.body);
    if (error) return res.status(400).json({ message: error.errors[0].message });

    try {
        const taken = await userModel.exists({ username: data.username, _id: { $ne: req.user.id } });
        if (taken) return res.status(409).json({ message: 'Username is taken, pick another' });

        const user = await userModel.findByIdAndUpdate(req.user.id, { username: data.username }, { new: true });
        if (!user) return res.status(404).json({ message: 'Account not found.' });
        // Comments keep their own copy of the username.
        await ResortComment.updateMany({ userId: user._id }, { username: user.username }, { timestamps: false });

        return res.json({ accessToken: generateAccessToken(user._id, user.email, user.username, user.isAdmin) });
    } catch (error) {
        // Someone else took the name between the check and the save.
        if (error.code === 11000) return res.status(409).json({ message: 'Username is taken, pick another' });
        return res.status(500).json({ message: 'Unable to change your username.' });
    }
});

module.exports = router;
