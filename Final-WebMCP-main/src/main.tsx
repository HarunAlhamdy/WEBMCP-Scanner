import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';
import './firebase'; // Initialize Firebase + App Check before App
import App from './App.tsx';
import './index.css';

const AgenticApp = lazy(() =>
  import('./agentic/AgenticApp').then((m) => ({ default: m.AgenticApp })),
);

const path = window.location.pathname.replace(/\/+$/, '') || '/';
const isAgentic = path === '/agentic' || path.startsWith('/agentic/');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAgentic ? (
      <Suspense
        fallback={
          <div style={{minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui'}}>
            Loading Agentic Feasibility…
          </div>
        }
      >
        <AgenticApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
