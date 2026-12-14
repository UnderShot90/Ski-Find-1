// Photos of each resort from Wikimedia Commons, by slug: { url, large, page, artist, license }.
// `url` is a 500px copy, and the 1280px one is made from it. Originals too small for that
// have their full-size address in `large`.
import RESORT_PHOTOS from '../data/resortPhotos.json';

// Shown for resorts without a photo of their own.
const DEFAULT_PHOTO = 'https://images.unsplash.com/photo-1517299321609-52687d1bc55a?auto=format&fit=crop&w=';

export const getPhotoCredit = (slug) => RESORT_PHOTOS[slug] || null;

export function getPhotoUrl(slug, width = 500) {
    const photo = RESORT_PHOTOS[slug];
    if (!photo) return DEFAULT_PHOTO + width;
    // Wikimedia only serves set widths, such as 500 and 1280.
    return width > 500 ? photo.large || photo.url.replace('/500px-', `/${width}px-`) : photo.url;
}
