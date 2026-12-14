import React from 'react';

// Open-Meteo's licence asks for this credit wherever its weather is shown.
const WeatherCredit = () => (
    <p className="trail-mix-source">
        Weather is an estimate for each resort's map location, and so is new snow when the resort has not reported it.
        Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a>{' '}
        (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>).
    </p>
);

export default WeatherCredit;
