import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

if (window.donote?.isDesktop) {
  document.body.classList.add('is-electron');
}

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element not found');
}

createRoot(container).render(<App />);
