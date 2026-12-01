import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import 'leaflet/dist/leaflet.css';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#211609',
              color: '#fbf3e3',
              borderRadius: '999px',
              padding: '10px 18px',
              fontWeight: 600,
            },
            success: { iconTheme: { primary: '#f3a93b', secondary: '#211609' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
