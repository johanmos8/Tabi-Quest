import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@app/App';
import { AppContainerProvider } from '@app/AppContainerProvider';
import { createAppContainer } from '@app/container';
import { UpdatePrompt } from '@app/UpdatePrompt';
import { SessionProvider } from '@features/auth';
import { ToastProvider } from '@ui/components';
import '@ui/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Falta #root en index.html');

// Firebase se carga recién cuando un repositorio se usa (chunk aparte, NFR-03).
const container = createAppContainer();

createRoot(root).render(
  <StrictMode>
    <AppContainerProvider container={container}>
      <SessionProvider>
        <ToastProvider>
          <App />
          <UpdatePrompt />
        </ToastProvider>
      </SessionProvider>
    </AppContainerProvider>
  </StrictMode>,
);
