import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/geist';
import '@fontsource-variable/jetbrains-mono';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/studio.css';
import './styles/store.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
