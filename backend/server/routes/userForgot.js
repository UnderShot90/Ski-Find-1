const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const userModel = require('../models/userModel');
const { forgotValidation, resetPasswordValidation } = require('../models/userValidator');
const email = require('../utilities/sendEmail');

// ---------------------------------------------------------------------------
// Forgotten username or password, mounted at /user
//   POST /user/forgot          emails the account's username and a reset link
//   POST /user/reset-password  sets a new password using the token in that link
// ---------------------------------------------------------------------------
const router = express.Router();
const RESET_MINUTES = 30;
const COOLDOWN_MS = 5 * 60 * 1000;

// When each user was last emailed, so nobody can flood someone's inbox.
// shortcut: kept in memory per server process, move to MongoDB if the backend runs more than one.
const lastSent = new Map();

// Signing with the current password hash makes a link single use: once the
// password changes, every older link stops working. It also means a reset token
// is never accepted as a login token.
function resetSecret(user) {
    if (!process.env.ACCESS_TOKEN_SECRET) throw new Error('ACCESS_TOKEN_SECRET is not set.');
    return process.env.ACCESS_TOKEN_SECRET + user.password;
}

async function findUserByResetToken(token) {
    const id = String(jwt.decode(token)?.id);
    const user = mongoose.isValidObjectId(id) ? await userModel.findById(id) : null;
    if (!user) return null;
    const secret = resetSecret(user);
    try {
        jwt.verify(token, secret, { algorithms: ['HS256'] });
        return user;
    } catch (error) {
        return null;
    }
}

const escapeHtml = (text) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

router.post('/forgot', async (req, res) => {
    const { error, data } = forgotValidation(req.body);
    if (error) return res.status(400).json({ message: error.errors[0].message });
    // FRONTEND_URL comes from settings, never the request, so a link cannot be pointed at another site.
    if (!email.isConfigured() || !process.env.FRONTEND_URL) {
        return res.status(503).json({ message: 'Account emails are not set up. Add BREVO_API_KEY, EMAIL_FROM, and FRONTEND_URL to the backend .env file.' });
    }

    try {
        // Case-insensitive, since people do not always type their email the way they signed up.
        const user = await userModel.findOne({ email: data.email }).collation({ locale: 'en', strength: 2 });
        if (user && Date.now() - (lastSent.get(user.id) || 0) > COOLDOWN_MS) {
            const token = jwt.sign({ id: user.id }, resetSecret(user), { expiresIn: `${RESET_MINUTES}m` });
            // After the #, so the token is never sent to a server or saved in its logs.
            const link = `${process.env.FRONTEND_URL.replace(/\/+$/, '')}/reset-password#${token}`;
            lastSent.set(user.id, Date.now());
            try {
                await email.sendEmail({
                    to: user.email,
                    subject: 'Your Ski Find username and password reset',
                    html: `<p>Your Ski Find username is <strong>${escapeHtml(user.username)}</strong>.</p>`
                        + `<p>Forgot your password too? <a href="${link}">Choose a new password</a>. This link works once and expires in ${RESET_MINUTES} minutes.</p>`
                        + '<p>If you did not ask for this, ignore this email. Your password has not changed.</p>'
                });
            } catch (sendError) {
                lastSent.delete(user.id);
                throw sendError;
            }
        }
        // The same answer either way, so this does not reveal who has an account.
        return res.json({ message: 'If that email has an account, we sent its username and a password reset link. Check your spam folder too.' });
    } catch (error) {
        console.error(`Account email failed: ${error.message}`);
        return res.status(502).json({ message: 'Could not send the email. Try again in a few minutes.' });
    }
});

router.post('/reset-password', async (req, res) => {
    const { error } = resetPasswordValidation(req.body);
    if (error) return res.status(400).json({ message: error.errors[0].message });

    try {
        const user = await findUserByResetToken(req.body.token);
        if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired. Request a new one.' });

        const password = await bcrypt.hash(req.body.password, 10);
        await userModel.updateOne({ _id: user._id }, { password });
        return res.json({ message: 'Your password has been changed. You can log in now.' });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to change your password. Try again in a few minutes.' });
    }
});

// Exposed so tests can start each case with no recent emails.
router.resetCooldowns = () => lastSent.clear();

module.exports = router;
