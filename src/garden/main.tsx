import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CrayonCursor } from '../components/CrayonCursor.tsx';
import { installDragScroll } from '../dragScroll.ts';
import { Garden } from './Garden.tsx';
import '../styles/tokens.css';
import '../styles/global.css';

// hold the right mouse button and drag to move the page
installDragScroll();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Garden />
    <CrayonCursor />
  </StrictMode>,
);
