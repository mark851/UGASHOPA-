import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Redirect legacy hash admin URLs to the standalone Admin Website entry point.
if (typeof window !== 'undefined' && window.location.hash.startsWith('#/admin')) {
  window.location.replace('/admin/');
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
