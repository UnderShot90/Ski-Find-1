import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import PasswordInput from "../PasswordInput";
import { API_URL } from "../../utilities/resortHooks";

// Opened from the emailed link, which carries the reset token after the #.
const ResetPasswordPage = () => {
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await axios.post(`${API_URL}/user/reset-password`, { token, password });
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not reach the server. Try again in a few minutes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="site-auth-page">
      <div className="bg-spotify-card rounded-2xl shadow-xl p-8 w-full max-w-sm">
        <p className="auth-kicker">Account help</p>
        <h2 className="text-2xl font-bold text-white mb-6 text-center">Choose a new password</h2>

        {message ? <p className="auth-note" role="status">{message}</p> : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <PasswordInput label="New password" autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" disabled={saving} className="w-full py-3 mt-2">
              {saving ? "Saving…" : "Change password"}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-spotify-muted mt-6">
          <Link to="/login" className="auth-inline-action">Sign in</Link>
          <Link to="/forgot" className="auth-inline-action">Request a new link</Link>
        </p>
      </div>
    </main>
  );
};

export default ResetPasswordPage;
