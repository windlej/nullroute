import { mount } from 'svelte';
import App from './ui/App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Missing #app element in index.html');

// dev:demo (DEV-01): Vite replaces MODE at build time, so production drops this branch and the fixture with it.
if (import.meta.env.MODE === 'demo') {
  const [{ seedDemo, DEMO_DB_NAME }, { openDb, setDefaultDbName }, { loadBundle }] = await Promise.all([
    import('./data/demo.ts'), import('./data/db.ts'), import('./content/loader.ts'),
  ]);
  setDefaultDbName(DEMO_DB_NAME);
  document.documentElement.dataset.demo = 'true';
  const bundle = await loadBundle();
  await seedDemo(openDb(), Date.now(), bundle.hash);
}

export default mount(App, { target });
