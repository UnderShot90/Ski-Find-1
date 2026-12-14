// ---------------------------------------------------------------------------
// React hooks for resort data, shared by every page that shows resorts.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { extractResorts, hasCoordinates, mergeResorts, normalizeResort, parseWeather } from './resorts';
import getUserInfo from './decodeJwt';
// The API's full resort list as of 2026-12-13, used until the live one loads and
// whenever it cannot (its daily request quota is small).
import RESORT_SNAPSHOT from '../data/resortSnapshot.json';

export const API_URL = process.env.REACT_APP_BACKEND_SERVER_URI || 'http://localhost:8081';

// One request per browser session: moving between the directory and resort
// pages reuses the same promise instead of calling the backend again.
let directoryRequest = null;

function loadLiveDirectory() {
    if (!directoryRequest) {
        directoryRequest = axios.get(`${API_URL}/ski/resorts`)
            .then((response) => {
                const live = extractResorts(response.data).map(normalizeResort).filter(Boolean);
                if (!live.length) throw new Error('Empty resort list');
                return { live, notice: '' };
            })
            .catch(() => {
                // Allow a retry on the next page load.
                directoryRequest = null;
                return {
                    live: RESORT_SNAPSHOT,
                    notice: 'The live resort feed is unavailable. Showing our saved list of resorts.'
                };
            });
    }
    return directoryRequest;
}

// Returns the merged resort directory: curated catalog plus the live API list.
// The saved list renders instantly; the live one replaces it when it arrives.
export function useResortDirectory() {
    const [state, setState] = useState(() => ({
        resorts: mergeResorts(RESORT_SNAPSHOT),
        loading: true,
        notice: ''
    }));

    useEffect(() => {
        let active = true;
        loadLiveDirectory().then(({ live, notice }) => {
            if (active) setState({ resorts: mergeResorts(live), loading: false, notice });
        });
        return () => { active = false; };
    }, []);

    return state;
}

// Tracks which resorts the signed-in user has saved and lets them toggle one.
// `toggleSaved` returns false when the user must sign in first.
export function useSavedResorts() {
    const [token] = useState(() => localStorage.getItem('accessToken'));
    const [savedSlugs, setSavedSlugs] = useState(() => new Set());
    const [savingSlug, setSavingSlug] = useState('');
    const [savedError, setSavedError] = useState('');

    useEffect(() => {
        if (!token) return undefined;
        const controller = new AbortController();
        axios.get(`${API_URL}/resorts`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
            .then((response) => setSavedSlugs(new Set(response.data.map((resort) => resort.slug))))
            .catch((requestError) => {
                if (requestError.code !== 'ERR_CANCELED') {
                    setSavedError(requestError.response?.data?.message || 'Could not load your saved resorts.');
                }
            });
        return () => controller.abort();
    }, [token]);

    const toggleSaved = useCallback(async (resort) => {
        if (!token) return false;

        setSavingSlug(resort.slug);
        setSavedError('');
        const headers = { Authorization: `Bearer ${token}` };
        try {
            if (savedSlugs.has(resort.slug)) {
                await axios.delete(`${API_URL}/resorts/${encodeURIComponent(resort.slug)}`, { headers });
                setSavedSlugs((current) => {
                    const next = new Set(current);
                    next.delete(resort.slug);
                    return next;
                });
            } else {
                // Only send the fields the saved-resorts API stores.
                const { slug, name, country, region } = resort;
                await axios.post(`${API_URL}/resorts`, { slug, name, country, region }, { headers });
                setSavedSlugs((current) => new Set(current).add(resort.slug));
            }
        } catch (requestError) {
            setSavedError(requestError.response?.data?.message || 'Could not update your saved resorts.');
        } finally {
            setSavingSlug('');
        }
        return true;
    }, [token, savedSlugs]);

    return { token, savedSlugs, savingSlug, savedError, toggleSaved };
}

// Trail mixes stored by the backend, loaded once per browser session.
let terrainRequest = null;

function loadStoredTerrain() {
    if (!terrainRequest) {
        terrainRequest = axios.get(`${API_URL}/terrain`)
            .then((response) => Object.fromEntries(response.data.map((terrain) => [terrain.resortSlug, terrain])))
            .catch(() => {
                terrainRequest = null;
                return {};
            });
    }
    return terrainRequest;
}

// Trail difficulty breakdowns ({ [slug]: terrain }) plus `lookUp(resort)`,
// which asks the backend to research one with Claude. `notFound` holds slugs
// where Claude could not find a published breakdown.
export function useTerrain() {
    const [terrainBySlug, setTerrainBySlug] = useState({});
    const [notFound, setNotFound] = useState(() => new Set());
    const [lookingUp, setLookingUp] = useState('');
    const [lookupError, setLookupError] = useState('');

    useEffect(() => {
        let active = true;
        loadStoredTerrain().then((stored) => {
            if (active) setTerrainBySlug((current) => ({ ...stored, ...current }));
        });
        return () => { active = false; };
    }, []);

    // Resolves false when the user must log in first.
    const lookUp = useCallback(async (resort) => {
        // getUserInfo clears an expired token, so this catches stale logins too.
        const token = getUserInfo() && localStorage.getItem('accessToken');
        if (!token) return false;

        setLookingUp(resort.slug);
        setLookupError('');
        try {
            const { slug, name, region, website } = resort;
            const response = await axios.post(
                `${API_URL}/terrain/${encodeURIComponent(slug)}`,
                { name, region, website },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (response.data.found) {
                setTerrainBySlug((current) => ({ ...current, [slug]: response.data }));
                terrainRequest = null;
            } else {
                setNotFound((current) => new Set(current).add(slug));
            }
        } catch (requestError) {
            if (requestError.response?.status === 401) {
                // The backend rejected the token (e.g. its secret changed), so sign out.
                localStorage.removeItem('accessToken');
                return false;
            }
            setLookupError(requestError.response?.data?.message || 'Could not reach the server. Make sure the backend is running.');
        } finally {
            setLookingUp('');
        }
        return true;
    }, []);

    return { terrainBySlug, notFound, lookingUp, lookupError, lookUp };
}

const SKILL_LEVEL_KEY = 'skiFindSkillLevel';
const SKILL_LEVEL_URL = `${API_URL}/user/skill-level`;
// The last change on its way to the account. Later changes and reads wait for
// it, so opening a resort right after picking a level never loads the old one.
let skillLevelSave = Promise.resolve();

function readSkillLevel() {
    try {
        return localStorage.getItem(SKILL_LEVEL_KEY) || '';
    } catch (error) {
        return '';
    }
}

export function rememberSkillLevel(level) {
    try {
        if (level) localStorage.setItem(SKILL_LEVEL_KEY, level);
        else localStorage.removeItem(SKILL_LEVEL_KEY);
    } catch (error) {
        // Storage blocked; the choice still applies for this visit.
    }
}

// The skier's level, shared by the profile and every resort page. Signed-in
// users have it on their account; the browser's copy shows right away and is
// all a signed-out visitor has. '' until they pick one.
export function useSkillLevel() {
    const [skillLevel, setSkillLevelState] = useState(readSkillLevel);
    const [skillError, setSkillError] = useState('');
    const changed = useRef(false);

    const setSkillLevel = useCallback((level) => {
        changed.current = true;
        setSkillLevelState(level);
        setSkillError('');
        rememberSkillLevel(level);
        const token = getUserInfo() && localStorage.getItem('accessToken');
        if (!token) return;
        skillLevelSave = skillLevelSave
            .then(() => axios.put(SKILL_LEVEL_URL, { skillLevel: level }, { headers: { Authorization: `Bearer ${token}` } }))
            .catch(() => setSkillError('Could not save your level to your account. Try again in a few minutes.'));
    }, []);

    useEffect(() => {
        const token = getUserInfo() && localStorage.getItem('accessToken');
        if (!token) return undefined;
        let active = true;
        skillLevelSave
            .then(() => axios.get(SKILL_LEVEL_URL, { headers: { Authorization: `Bearer ${token}` } }))
            .then(({ data }) => {
                // A level picked while this was loading wins.
                if (!active || changed.current) return;
                if (data.skillLevel === null) {
                    // Never saved to the account: move over one picked in this browser.
                    if (readSkillLevel()) setSkillLevel(readSkillLevel());
                    return;
                }
                setSkillLevelState(data.skillLevel);
                rememberSkillLevel(data.skillLevel);
            })
            .catch(() => {}); // The browser's copy is still showing.
        return () => { active = false; };
    }, [setSkillLevel]);

    return [skillLevel, setSkillLevel, skillError];
}

// Live weather for every resort from Open-Meteo. It is free and needs no key, but each
// resort counts as a call and a network gets 600 a minute and 10,000 a day, so the
// browser keeps the answer for an hour.
// shortcut: covers the saved resort list; a resort only in the live feed gets weather once the list is updated.
const WEATHER_KEY = 'skiFindWeather';
const WEATHER_CACHE_MS = 60 * 60 * 1000;
let weatherRequest = null;

function readSavedWeather() {
    try {
        const saved = JSON.parse(localStorage.getItem(WEATHER_KEY));
        return Date.now() - saved.savedAt < WEATHER_CACHE_MS ? saved.weather : null;
    } catch (error) {
        return null;
    }
}

function saveWeather(weather) {
    try {
        localStorage.setItem(WEATHER_KEY, JSON.stringify({ savedAt: Date.now(), weather }));
    } catch (error) {
        // Storage blocked or full; the weather still shows on this visit.
    }
    return weather;
}

function loadWeather() {
    const saved = readSavedWeather();
    if (saved) return Promise.resolve(saved);
    if (!weatherRequest) {
        const resorts = mergeResorts(RESORT_SNAPSHOT).filter(hasCoordinates);
        weatherRequest = axios.get('https://api.open-meteo.com/v1/forecast', {
            params: {
                latitude: resorts.map((resort) => resort.latitude.toFixed(4)).join(','),
                longitude: resorts.map((resort) => resort.longitude.toFixed(4)).join(','),
                current: 'temperature_2m,weather_code,wind_speed_10m',
                hourly: 'snowfall',
                past_hours: 24,
                forecast_hours: 1,
                daily: 'weather_code,temperature_2m_min,temperature_2m_max,snowfall_sum',
                forecast_days: 4,
                timezone: 'auto',
                temperature_unit: 'fahrenheit',
                wind_speed_unit: 'mph',
                precipitation_unit: 'inch'
            }
        })
            // Results come back in the order the resorts were sent.
            .then((response) => saveWeather(Object.fromEntries(resorts
                .map((resort, index) => [resort.slug, parseWeather(response.data[index])])
                .filter(([, weather]) => weather))))
            .catch(() => ({}))
            // The next page asks again once the saved copy is old or missing.
            .finally(() => { weatherRequest = null; });
    }
    return weatherRequest;
}

// Live weather as { [slug]: { tempF, newSnowIn, weatherSummary, forecast } };
// combine it with the AI reports using withWeather().
export function useWeather() {
    const [weatherBySlug, setWeatherBySlug] = useState({});

    useEffect(() => {
        let active = true;
        loadWeather().then((weather) => { if (active) setWeatherBySlug(weather); });
        return () => { active = false; };
    }, []);

    return weatherBySlug;
}

// Conditions reports stored by the backend, loaded once per browser session.
let conditionsRequest = null;

function loadStoredConditions() {
    if (!conditionsRequest) {
        conditionsRequest = axios.get(`${API_URL}/conditions`)
            .then((response) => Object.fromEntries(response.data.map((report) => [report.resortSlug, report])))
            .catch(() => {
                conditionsRequest = null;
                return {};
            });
    }
    return conditionsRequest;
}

// Current conditions ({ [slug]: report }) plus `refresh(resort)`, which asks
// the backend to research one with Claude. Reports carry `stale: true` once
// they are old enough to refresh. `loaded` is false until the stored reports
// have arrived.
export function useConditions() {
    const [conditionsBySlug, setConditionsBySlug] = useState({});
    const [loaded, setLoaded] = useState(false);
    const [refreshing, setRefreshing] = useState('');
    const [refreshError, setRefreshError] = useState('');

    useEffect(() => {
        let active = true;
        loadStoredConditions().then((stored) => {
            if (!active) return;
            setConditionsBySlug((current) => ({ ...stored, ...current }));
            setLoaded(true);
        });
        return () => { active = false; };
    }, []);

    // Resolves false when the user must log in first.
    const refresh = useCallback(async (resort) => {
        // getUserInfo clears an expired token, so this catches stale logins too.
        const token = getUserInfo() && localStorage.getItem('accessToken');
        if (!token) return false;

        setRefreshing(resort.slug);
        setRefreshError('');
        try {
            const { slug, name, region, country, website } = resort;
            const response = await axios.post(
                `${API_URL}/conditions/${encodeURIComponent(slug)}`,
                { name, region, country, website },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setConditionsBySlug((current) => ({ ...current, [slug]: response.data }));
            // The next page load should see this report too.
            conditionsRequest = null;
        } catch (requestError) {
            if (requestError.response?.status === 401) {
                localStorage.removeItem('accessToken');
                return false;
            }
            setRefreshError(requestError.response?.data?.message || 'Could not reach the server. Make sure the backend is running.');
        } finally {
            setRefreshing('');
        }
        return true;
    }, []);

    return { conditionsBySlug, loaded, refreshing, refreshError, refresh };
}
