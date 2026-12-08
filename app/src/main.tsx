import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ga/ga.css';
import './ga/app.css';
import App from './App';
import { initAccount } from './cloud/account';

// Install-card notes are wrapped by measuring text, so wait (briefly) for the
// card font before the first render.
const fontsLoaded = Promise.all([document.fonts.load("600 15px 'Barlow'"), document.fonts.load("700 15px 'Barlow'")]);
const timeout = new Promise((r) => setTimeout(r, 1500));

void initAccount();

Promise.race([fontsLoaded, timeout]).finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
