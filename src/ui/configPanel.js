// ============================================================
// UI — CONFIG PANEL (YAML): save, load, paste, and recipes
// ============================================================
// "Save config" writes the whole state (reproduces this figure).
// "Save recipe" writes what is worth sharing with a colleague: units,
// treatment, axes and style, without this file's columns or zoom.
// Loading a YAML applies it at once: a recipe stays active and is
// applied to every file opened after it (src/ui.js, services/recipe.js).
// ============================================================

import { exportStateToYAML } from '../services/config.js';
import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { downloadBlob } from '../util/dom.js';
import { segmented } from './controls.js';


/**
 * @param {{ apply?: (text: string, source: string) => Promise<{recipe: boolean, name?: string}>,
 *           saveRecipe?: () => { name: string, yaml: string },
 *           pack?: () => void }} hooks   (pack: "Package for sharing")
 *   filled by src/ui.js (they may be set after this runs).
 */
export function initConfigPanel(hooks = {}) {
  const container = document.getElementById('configPanel');
  if (!container) return;

  container.innerHTML = `
    <p class="config-hint">${t('config_hint')}</p>
    <div class="config-actions">
      <button id="btnLoadConfig" type="button" class="btn-primary">${t('config_load')}</button>
      <button id="btnSaveRecipe" type="button" class="btn-secondary" title="${t('config_save_recipe_help')}">${t('config_save_recipe')}</button>
      <button id="btnSaveConfig" type="button" class="btn-secondary" title="${t('config_save_help')}">${t('config_save')}</button>
      <button id="btnPack" type="button" class="btn-secondary" title="${t('pack_help')}">${t('pack_button')}</button>
    </div>
    <div class="config-live">
      ${segmented({ name: 'configView', label: '', options: [['full', t('config_view_full')], ['recipe', t('config_view_recipe')]] }).replace('<fieldset class="seg', `<fieldset aria-label="${t('config_view')}" class="seg config-view`)}
      <span id="configLiveBadge" class="config-live__badge">${t('config_live')}</span>
    </div>
    <textarea id="configTextarea" class="config-textarea" spellcheck="false" aria-describedby="configLiveNote" placeholder="${t('config_placeholder')}"></textarea>
    <p id="configLiveNote" class="config-live__note">${t('config_live_note')}</p>
    <div id="configEditBar" class="config-editbar" hidden>
      <span>${t('config_editing')}</span>
      <button id="btnApplyConfig" type="button" class="btn-primary">${t('config_apply')}</button>
      <button id="btnDiscardConfig" type="button" class="btn-secondary">${t('config_discard')}</button>
    </div>
    <div id="configStatus" class="config-status" aria-live="polite"></div>
  `;

  container.querySelector('input[name="configView"][value="full"]').checked = true;
  const statusEl = document.getElementById('configStatus');
  const textarea = document.getElementById('configTextarea');
  const editBar = document.getElementById('configEditBar');
  const badge = document.getElementById('configLiveBadge');
  const say = (text, kind) => { statusEl.textContent = text; statusEl.dataset.kind = kind; };

  // ── Live: the YAML of what is on screen, as it changes ──
  // Typing stops the updates (the text is the user's) until it is applied
  // or discarded.
  let live = true;
  const view = () => container.querySelector('input[name="configView"]:checked')?.value || 'full';
  const current = () => {
    if (view() === 'recipe' && hooks.saveRecipe) return hooks.saveRecipe().yaml;
    return exportStateToYAML(state);
  };
  const setLive = (on) => {
    live = on;
    editBar.hidden = on;
    badge.hidden = !on;
    if (on) refresh(true);
  };
  function refresh(force = false) {
    if (!live) return;
    if (!force && container.hidden) return; // folded: updated when opened
    try {
      const yaml = current();
      if (yaml !== textarea.value) {
        const top = textarea.scrollTop;
        textarea.value = yaml;
        textarea.scrollTop = top;
      }
    } catch { /* nothing open yet */ }
  }
  textarea.addEventListener('input', () => { if (live) setLive(false); });
  container.querySelectorAll('input[name="configView"]').forEach((r) => r.addEventListener('change', () => setLive(true)));
  window.addEventListener('vispectra:changed', () => refresh());
  // Opened: shows what is on screen now.
  new MutationObserver(() => { if (!container.hidden) refresh(true); }).observe(container, { attributes: true, attributeFilter: ['hidden'] });

  const apply = async (text, source) => {
    if (!text.trim()) return say(t('config_empty'), 'error');
    try {
      const r = hooks.apply ? await hooks.apply(text, source) : { recipe: false };
      say(r.recipe ? t('config_recipe_active', { name: r.name }) : t('config_applied'), 'ok');
      setLive(true);
    } catch (err) {
      say(err.message, 'error');
    }
  };

  document.getElementById('btnSaveConfig').onclick = () => {
    try {
      const yaml = exportStateToYAML(state);
      downloadBlob(yaml, `vispectra_config_${Date.now()}.yaml`, 'text/yaml;charset=utf-8');
      say(t('config_saved'), 'ok');
    } catch (err) {
      say(err.message, 'error');
    }
  };

  document.getElementById('btnPack').onclick = () => hooks.pack?.();

  document.getElementById('btnSaveRecipe').onclick = () => {
    if (!hooks.saveRecipe) return;
    try {
      const { name, yaml } = hooks.saveRecipe();
      const file = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'receta';
      downloadBlob(yaml, `${file}.recipe.yaml`, 'text/yaml;charset=utf-8');
      say(t('config_recipe_saved'), 'ok');
    } catch (err) {
      say(err.message, 'error');
    }
  };

  document.getElementById('btnLoadConfig').onclick = () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.yaml,.yml,.txt';
    fileInput.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const text = await file.text();
      textarea.value = text;
      setLive(false);
      await apply(text, file.name);
    };
    fileInput.click();
  };

  document.getElementById('btnApplyConfig').onclick = () => apply(textarea.value, '');
  document.getElementById('btnDiscardConfig').onclick = () => { say('', ''); setLive(true); };
  refresh(true);
}
