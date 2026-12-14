import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import getUserInfo from "../../utilities/decodeJwt";
import AvatarPicker from "../AvatarPicker";
import { API_URL, rememberSkillLevel, useSkillLevel } from "../../utilities/resortHooks";
import { SKILL_LEVELS, getSkillLevel } from "../../utilities/resorts";

const PrivateUserProfile = () => {
  const [showModal, setShowModal] = useState(false);
  const [user, setUser] = useState({});
  const [skillLevel, setSkillLevel, skillError] = useSkillLevel();
  const selectedLevel = getSkillLevel(skillLevel);
  const navigate = useNavigate();
  // The username being typed, or null when it is not being edited.
  const [newUsername, setNewUsername] = useState(null);
  const [saving, setSaving] = useState(false);
  const [usernameError, setUsernameError] = useState("");

  const closeUsernameForm = () => {
    setNewUsername(null);
    setUsernameError("");
  };

  const handleUsernameSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setUsernameError("");
    try {
      const { data } = await axios.patch(
        `${API_URL}/user/username`,
        { username: newUsername },
        { headers: { Authorization: `Bearer ${localStorage.getItem("accessToken")}` } }
      );
      localStorage.setItem("accessToken", data.accessToken);
      setUser(getUserInfo());
      closeUsernameForm();
      // The navbar re-reads the username on navigation.
      navigate("/privateUserProfile", { replace: true });
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.removeItem("accessToken");
        navigate("/login");
        return;
      }
      setUsernameError(error.response?.data?.message || "Could not reach the server. Try again in a few minutes.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    // Only what belongs to the account, so dark mode stays on.
    localStorage.removeItem("accessToken");
    rememberSkillLevel("");
    navigate("/");
  };

  useEffect(() => {
    setUser(getUserInfo());
  }, []);

  if (!user) return (
    <main className="site-account-page">
      <p className="text-spotify-muted text-lg">Log in to view this page.</p>
    </main>
  );

  const initials = user.username
    ? user.username.slice(0, 2).toUpperCase()
    : "?";

  return (
    <main className="site-account-page site-profile-page">
      <div className="w-full max-w-sm text-center space-y-6">

        <AvatarPicker userId={user.id}>{initials}</AvatarPicker>

        <div>
          <p className="auth-kicker">Mountain profile</p>
          <h1 className="text-2xl font-bold text-white">{user.username}</h1>
          <p className="text-spotify-muted text-sm mt-1">{user.email}</p>
        </div>

        <div className="bg-spotify-card rounded-xl p-5 text-left space-y-3">
          <div>
            <label htmlFor="username" className="text-xs uppercase tracking-widest text-spotify-muted">Username</label>
            {newUsername === null ? (
              <div className="profile-username">
                <p className="text-white font-medium break-all">{user.username}</p>
                <button type="button" aria-label="Change username" onClick={() => setNewUsername(user.username)}>Change</button>
              </div>
            ) : (
              <form onSubmit={handleUsernameSubmit}>
                <input
                  id="username"
                  type="text"
                  autoFocus
                  autoComplete="username"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-4 py-2 rounded-md"
                />
                {usernameError && <p className="auth-error" role="alert">{usernameError}</p>}
                <div className="profile-username-actions">
                  <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
                  <button type="button" disabled={saving} onClick={closeUsernameForm}>Cancel</button>
                </div>
              </form>
            )}
          </div>
          <div className="border-t border-spotify-hover pt-3">
            <p className="text-xs uppercase tracking-widest text-spotify-muted">Email</p>
            <p className="text-white font-medium break-all">{user.email}</p>
          </div>
          <div className="border-t border-spotify-hover pt-3">
            <p id="profile-skill-label" className="text-xs uppercase tracking-widest text-spotify-muted">Your skill level</p>
            {/* Same setting the resort pages use for recommendations. */}
            <div className="profile-skill-picker" role="group" aria-labelledby="profile-skill-label">
              {SKILL_LEVELS.map((level) => (
                <button
                  key={level.id}
                  type="button"
                  className={skillLevel === level.id ? "is-active" : ""}
                  aria-pressed={skillLevel === level.id}
                  onClick={() => setSkillLevel(skillLevel === level.id ? "" : level.id)}
                >
                  {level.label}
                </button>
              ))}
            </div>
            <p className="text-spotify-muted text-sm mt-2">
              {selectedLevel ? selectedLevel.summary : "Pick a level to get resort recommendations that fit you."}
            </p>
            {skillError && <p className="auth-error" role="alert">{skillError}</p>}
          </div>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="w-full py-3"
        >
          Log Out
        </button>
      </div>

      {/* Confirm modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4">
          <div className="bg-spotify-card rounded-2xl p-6 w-full max-w-sm shadow-xl border border-spotify-hover">
            <h2 className="text-white text-lg font-bold mb-2">Log Out</h2>
            <p className="text-spotify-muted mb-6">Are you sure you want to log out?</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                className="flex-1 py-2"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default PrivateUserProfile;
