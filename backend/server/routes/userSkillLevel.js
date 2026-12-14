const express = require('express');
const userModel = require('../models/userModel');
const { skillLevelValidation } = require('../models/userValidator');
const requireAuth = require('../utilities/requireAuth');

// ---------------------------------------------------------------------------
// The signed-in user's skill level, mounted at /user
//   GET /user/skill-level   null until they pick one, '' after they clear it
//   PUT /user/skill-level   saves a new one
// ---------------------------------------------------------------------------
const router = express.Router();

router.get('/skill-level', requireAuth, async (req, res) => {
    try {
        const user = await userModel.findById(req.user.id).select('skillLevel');
        if (!user) return res.status(404).json({ message: 'Account not found.' });
        return res.json({ skillLevel: user.skillLevel ?? null });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to load your skill level.' });
    }
});

router.put('/skill-level', requireAuth, async (req, res) => {
    const { error, data } = skillLevelValidation(req.body);
    if (error) return res.status(400).json({ message: error.errors[0].message });

    try {
        const user = await userModel.findByIdAndUpdate(req.user.id, { skillLevel: data.skillLevel });
        if (!user) return res.status(404).json({ message: 'Account not found.' });
        return res.json({ skillLevel: data.skillLevel });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to save your skill level.' });
    }
});

module.exports = router;
