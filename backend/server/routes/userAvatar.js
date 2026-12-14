const express = require('express');
const mongoose = require('mongoose');
const userModel = require('../models/userModel');
const requireAuth = require('../utilities/requireAuth');

// ---------------------------------------------------------------------------
// Profile photos, mounted at /user
//   PUT    /user/avatar      signed-in users upload their photo (a JPEG body)
//   DELETE /user/avatar      signed-in users remove it
//   GET    /user/:id/avatar  anyone can view a photo, since comments are public
// The browser shrinks photos before sending them, so the size limit is small.
// ---------------------------------------------------------------------------
const router = express.Router();
const jpegBody = express.raw({ type: 'image/jpeg', limit: '100kb' });
const isJpeg = (body) => Buffer.isBuffer(body) && body.length > 3 && body.readUIntBE(0, 3) === 0xffd8ff;

async function updateAvatar(req, res, change) {
    try {
        const user = await userModel.findByIdAndUpdate(req.user.id, change);
        if (!user) return res.status(404).json({ message: 'Account not found.' });
        return res.status(204).end();
    } catch (error) {
        return res.status(500).json({ message: 'Unable to change your photo.' });
    }
}

router.put('/avatar', requireAuth, jpegBody, (req, res) => {
    if (!isJpeg(req.body)) return res.status(400).json({ message: 'The photo must be a JPEG image.' });
    return updateAvatar(req, res, { avatar: req.body });
});

router.delete('/avatar', requireAuth, (req, res) => updateAvatar(req, res, { $unset: { avatar: 1 } }));

router.get('/:id/avatar', async (req, res) => {
    try {
        const user = mongoose.isValidObjectId(req.params.id) ? await userModel.findById(req.params.id).select('avatar') : null;
        if (!user?.avatar) return res.status(404).end();
        // no-cache still lets the browser reuse its copy, after checking that it has not changed.
        res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
        return res.send(user.avatar);
    } catch (error) {
        return res.status(500).end();
    }
});

module.exports = router;
