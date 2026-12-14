import React, { useState } from "react";
import axios from "axios";
import Avatar, { refreshAvatars } from "./Avatar";
import { API_URL } from "../utilities/resortHooks";

const SIZE = 256;

// Crops the middle square of a picture and shrinks it to a small JPEG.
// Redrawing it also drops hidden details such as where the photo was taken.
async function toSmallJpeg(file) {
  const picture = await createImageBitmap(file);
  const side = Math.min(picture.width, picture.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");
  // JPEGs have no transparency; without this, see-through areas turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, SIZE, SIZE);
  context.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

function messageFor(error) {
  if (error.response?.status === 401) return "Your session has expired. Log in again to change your photo.";
  return error.response?.data?.message || "Could not reach the server. Try again in a few minutes.";
}

// The signed-in user's photo with buttons to change or remove it.
const AvatarPicker = ({ userId, children }) => {
  const [hasPhoto, setHasPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (method, photo) => {
    try {
      await axios({
        method,
        url: `${API_URL}/user/avatar`,
        data: photo,
        headers: { Authorization: `Bearer ${localStorage.getItem("accessToken")}`, ...(photo && { "Content-Type": "image/jpeg" }) }
      });
      refreshAvatars();
    } catch (requestError) {
      setError(messageFor(requestError));
    }
  };

  const handleFile = async ({ target }) => {
    const [file] = target.files;
    if (!file) return;
    setBusy(true);
    setError("");
    const photo = await toSmallJpeg(file).catch(() => null);
    if (photo) await send("put", photo);
    else setError("That file could not be opened as a picture. Try a JPG or PNG.");
    // Lets the same file be picked again.
    target.value = "";
    setBusy(false);
  };

  const handleRemove = async () => {
    setBusy(true);
    setError("");
    await send("delete");
    setBusy(false);
  };

  return (
    <div className="avatar-picker">
      <Avatar userId={userId} className="profile-avatar" onFound={setHasPhoto}>{children}</Avatar>
      <div className="avatar-actions">
        <label className="avatar-upload">
          {busy ? "Saving…" : hasPhoto ? "Change photo" : "Add photo"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={handleFile} />
        </label>
        {hasPhoto && <button type="button" disabled={busy} onClick={handleRemove}>Remove photo</button>}
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
    </div>
  );
};

export default AvatarPicker;
