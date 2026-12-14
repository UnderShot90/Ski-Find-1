import RESORT_PHOTOS from '../data/resortPhotos.json';
import { getPhotoUrl } from './resortPhotos';

test('every resort photo has both sizes and a credit', () => {
    Object.entries(RESORT_PHOTOS).forEach(([slug, photo]) => {
        expect(photo.artist && photo.license && photo.page).toBeTruthy();
        expect(getPhotoUrl(slug)).toBe(photo.url);
        // A photo with no `large` copy needs a 500px address that can be widened.
        if (!photo.large) expect(getPhotoUrl(slug, 1280)).toContain('/1280px-');
    });
});

test('a small original uses its full-size address, and a resort without a photo gets the default', () => {
    const [slug] = Object.entries(RESORT_PHOTOS).find(([, photo]) => photo.large);
    expect(getPhotoUrl(slug, 1280)).toBe(RESORT_PHOTOS[slug].large);
    expect(getPhotoUrl('not-a-resort')).toMatch(/unsplash.*w=500$/);
});
