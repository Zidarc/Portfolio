import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CrayonCursor } from '../components/CrayonCursor.tsx';
import { ThemeButton } from '../components/ThemeButton.tsx';
import { installDragScroll } from '../dragScroll.ts';
import { Seeds } from '../garden/Plant.tsx';
import { Found } from '../garden/Secrets.tsx';
import Paper from './Paper.tsx';
import '../styles/tokens.css';
import '../styles/global.css';
import '../garden/garden.css';

// hold the right mouse button and drag to move the page
installDragScroll();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Seeds />
    <nav className="paper__top">
      <a href="/garden">← back to the garden</a>
      <ThemeButton className="paper__theme" />
    </nav>
    <main>
      <Paper />
    </main>
    <Found />
    <CrayonCursor />
  </StrictMode>,
);
