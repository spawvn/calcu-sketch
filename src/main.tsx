import { render } from 'preact';

function App() {
  return (
    <p style={{ font: '24px system-ui', padding: '24px', color: '#f4efe4' }}>Calcu-Sketch: pre-flight</p>
  );
}

document.body.style.background = '#2b2622';
const root = document.getElementById('app');
if (root) render(<App />, root);
