import React from 'react';
import { getPhotoUrl } from '../utilities/resortPhotos';

// A small photo of a resort for lists. The name beside it says what it shows,
// so screen readers skip it.
const ResortPhoto = ({ slug }) => (
    <img className="resort-photo" src={getPhotoUrl(slug)} alt="" loading="lazy" onError={(event) => { event.target.style.visibility = 'hidden'; }} />
);

export default ResortPhoto;
