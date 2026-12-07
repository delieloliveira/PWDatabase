import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, createApp } from './app';
import './styles/organic.css';
import './styles/app.css';
import './styles/cubo.css';
import './styles/pwdb.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App app={createApp()} />
  </StrictMode>
);
