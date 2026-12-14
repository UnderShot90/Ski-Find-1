import React, { useState } from 'react';
import { API_URL } from '../utilities/resortHooks';

// Raised after a photo changes, so pictures already loaded are fetched again.
let version = 0;
export const refreshAvatars = () => { version += 1; };

// A user's photo. `children` (their initials) show until it loads, or if there is none.
// `onFound` is told whether the user has a photo.
const Avatar = ({ userId, className, onFound, children }) => {
    const src = userId ? `${API_URL}/user/${userId}/avatar?v=${version}` : '';
    const [failedSrc, setFailedSrc] = useState('');

    return (
        <span className={`avatar ${className}`} aria-hidden="true">
            {children}
            {src && src !== failedSrc && (
                <img
                    src={src}
                    alt=""
                    onLoad={() => onFound?.(true)}
                    onError={() => { setFailedSrc(src); onFound?.(false); }}
                />
            )}
        </span>
    );
};

export default Avatar;
