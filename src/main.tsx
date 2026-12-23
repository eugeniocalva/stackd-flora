import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { open } from './native/opening.ts';
import { followTextSize } from './native/textSize.ts';
import { ignoreSecondTaps } from './ui/secondTap.ts';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/app.css';

followTextSize();
ignoreSecondTaps();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
void open();
