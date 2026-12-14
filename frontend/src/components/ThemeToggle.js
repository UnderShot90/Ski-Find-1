import React, { useState } from 'react';

// Light or dark mode, remembered in this browser. public/index.html applies the
// saved choice before the page is drawn, so it never flashes the wrong colours.
const ThemeToggle = () => {
    const [dark, setDark] = useState(() => document.documentElement.dataset.bsTheme === 'dark');

    const toggle = () => {
        const theme = dark ? 'light' : 'dark';
        document.documentElement.dataset.bsTheme = theme;
        setDark(!dark);
        try {
            localStorage.setItem('skiFindTheme', theme);
        } catch (error) {
            // Storage blocked; the choice still applies for this visit.
        }
    };

    return (
        <button type="button" className="theme-toggle" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {dark ? (
                    <>
                        <circle cx="12" cy="12" r="4.5" />
                        <path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6 6 6M18 18l1.4 1.4M19.4 4.6 18 6M6 18l-1.4 1.4" />
                    </>
                ) : <path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a7 7 0 0 0 10 10z" />}
            </svg>
        </button>
    );
};

export default ThemeToggle;
