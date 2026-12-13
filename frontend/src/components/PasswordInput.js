import React, { useState } from "react";

// Password box with a Show/Hide button, shared by the sign-in, sign-up, and reset pages.
const PasswordInput = ({ label = "Password", autoComplete, onChange }) => {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor="password" className="block text-sm font-semibold text-spotify-muted mb-1">{label}</label>
      <div className="password-field">
        <input
          id="password"
          type={visible ? "text" : "password"}
          name="password"
          placeholder="Password"
          autoComplete={autoComplete}
          onChange={onChange}
          className="w-full px-4 py-2 rounded-md"
        />
        <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
};

export default PasswordInput;
