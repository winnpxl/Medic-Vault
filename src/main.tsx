import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { IconContext } from '@phosphor-icons/react';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <IconContext.Provider value={{ weight: 'regular', size: 20 }}><App /></IconContext.Provider>
  </StrictMode>,
);
