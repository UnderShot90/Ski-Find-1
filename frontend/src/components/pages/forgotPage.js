import React, { useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_URL } from "../../utilities/resortHooks";

// Emails the visitor their username and a link to choose a new password.
const ForgotPage = () => {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setMessage("");
    setError("");
    try {
      const { data } = await axios.post(`${API_URL}/user/forgot`, { email });
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not reach the server. Try again in a few minutes.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="site-auth-page">
      <div className="bg-spotify-card rounded-2xl shadow-xl p-8 w-full max-w-sm">
        <p className="auth-kicker">Account help</p>
        <h2 className="text-2xl font-bold text-white mb-6 text-center">Forgot your username or password?</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="auth-note">Enter the email you signed up with. We'll send your username and a link to choose a new password.</p>
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-spotify-muted mb-1">Email</label>
            <input
              id="email"
              type="email"
              required
              placeholder="Enter email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 rounded-md"
            />
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-note" role="status">{message}</p>}

          <button type="submit" disabled={sending} className="w-full py-3 mt-2">
            {sending ? "Sending…" : "Send email"}
          </button>
        </form>

        <p className="text-center text-sm text-spotify-muted mt-6">
          Remembered it?{" "}
          <Link to="/login" className="auth-inline-action">Sign in</Link>
        </p>
      </div>
    </main>
  );
};

export default ForgotPage;
