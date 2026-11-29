<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { loadBundle } from '../../content/loader.ts';
  import { exportProgress } from '../../data/export.ts';
  import { importProgress } from '../../data/import.ts';
  import { getDb } from '../state/settings.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  let result = $state<string | null>(null);
  let hashNote = $state(false);
  let error = $state<'export' | 'import' | null>(null);
  let detail = $state('');

  async function doExport(): Promise<void> {
    error = null;
    try {
      const bundle = await loadBundle();
      const data = await exportProgress(getDb(), bundle.hash);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `nullroute-progress-${data.exportedAt.slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      error = 'export';
      detail = (e as Error).message;
    }
  }

  async function doImport(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    error = null;
    result = null;
    try {
      const raw: unknown = JSON.parse(await file.text());
      let hash: string | undefined;
      try { hash = (await loadBundle()).hash; } catch { hash = undefined; }
      const r = await importProgress(getDb(), raw, hash);
      result = Object.entries(r.rows).map(([k, v]) => `${k} ${v}`).join(', ');
      hashNote = r.contentHashMatches === false;
    } catch (err) {
      error = 'import';
      detail = (err as Error).message;
    } finally {
      input.value = '';
    }
  }
</script>

<WindowFrame title={text(strings.exportImport.heading)} class="settings-block">
  <button type="button" onclick={doExport}>{text(strings.exportImport.export)}</button>
  <label class="field">
    <span>{text(strings.exportImport.import)}</span>
    <input type="file" accept="application/json,.json" onchange={doImport} />
  </label>
  {#if result !== null}
    <p data-testid="import-result">{text(strings.exportImport.imported)}: {result}</p>
    {#if hashNote}<p>{text(strings.exportImport.hashDiffers)}</p>{/if}
  {/if}
  {#if error}
    {@const err = error === 'export' ? strings.exportImport.exportError : strings.exportImport.importError}
    <div role="alert">
      <p>{text(err.what)}</p>
      <p>{text(err.where)}</p>
      <p>{text(err.fix)}</p>
      <p><code>{detail}</code></p>
    </div>
  {/if}
</WindowFrame>
