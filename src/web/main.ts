/**
 * Offline single-page build of the same app (used for the WebView APK).
 * It imports exactly the same algorithm and translation modules as the React
 * Native UI — nothing is duplicated except the DOM rendering layer.
 */
import { AlgoError, Step, Warning } from '../algorithms/types';
import { METHODS, MethodDef, RunParams, deriveRsa } from '../methods/defs';
import { FillMode } from '../algorithms/hill';
import { caesarBruteForce } from '../algorithms/caesar';
import { railFenceBruteForce } from '../algorithms/railfence';
import { LANGS, Lang, translate, TParams } from '../i18n';

// ------------------------------------------------------------------ settings
const LANG_KEY = 'crypto.lang';
const THEME_KEY = 'crypto.theme';
type ThemeName = 'light' | 'dark';

interface Palette {
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  border: string;
  danger: string;
  warn: string;
  ok: string;
  grid: string;
}

const PALETTES: Record<ThemeName, Palette> = {
  light: {
    bg: '#F4F6FA', card: '#FFFFFF', cardAlt: '#EEF2F8', text: '#101828',
    muted: '#667085', primary: '#2E5AAC', primaryText: '#FFFFFF',
    border: '#DCE3EE', danger: '#C0392B', warn: '#B54708', ok: '#0F7B4F',
    grid: '#E4EBF6',
  },
  dark: {
    bg: '#0E1116', card: '#171C24', cardAlt: '#1F2630', text: '#F2F5F9',
    muted: '#98A2B3', primary: '#7BA5F5', primaryText: '#0E1116',
    border: '#2A3341', danger: '#FF7B72', warn: '#F5B84A', ok: '#4ADE80',
    grid: '#232C38',
  },
};

const store = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  },
};

let lang: Lang = (() => {
  const saved = store.get(LANG_KEY);
  return saved === 'tk' || saved === 'ru' || saved === 'en' ? saved : 'tk';
})();
let theme: ThemeName = store.get(THEME_KEY) === 'dark' ? 'dark' : 'light';

const t = (key: string, params?: TParams) => translate(lang, key, params);
const pal = () => PALETTES[theme];

// ---------------------------------------------------------------- form state
interface FormState {
  text: string;
  key: string;
  number: string;
  matrix: [string, string, string, string];
  fill: FillMode;
  hexInput: boolean;
  compare: string;
  rsa: { p: string; q: string; e: string; n: string; d: string; message: string };
}

const freshForm = (): FormState => ({
  text: '',
  key: '',
  number: '',
  matrix: ['', '', '', ''],
  fill: 'rows',
  hexInput: false,
  compare: '',
  rsa: { p: '', q: '', e: '', n: '', d: '', message: '' },
});

let form: FormState = freshForm();
let method: MethodDef | null = null;
let result: { output: string; steps: Step[]; warnings?: Warning[]; info?: Warning } | null = null;
let error: string | undefined;
let showSteps = false;
let screen: 'home' | 'method' | 'nokey' | 'settings' | 'steps' = 'home';
let noKeyMode: 'caesar' | 'railfence' = 'caesar';
let noKeyInput = '';
let noKeyRows: { label: string; text: string }[] = [];

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ----------------------------------------------------------------- rendering
function header(): string {
  const p = pal();
  return `
  <header style="background:${p.card};border-bottom:1px solid ${p.border};padding:14px 16px;display:flex;align-items:center;gap:10px">
    <div style="flex:1">
      <div style="font-size:18px;font-weight:700;color:${p.text}">${esc(t('app.title'))}</div>
      <div style="font-size:12px;color:${p.muted}">${esc(t('app.subtitle'))}</div>
    </div>
    <button data-nav="home" style="${navBtn()}">${esc(t('common.back'))}</button>
    <button data-nav="settings" style="${navBtn()}">⚙</button>
  </header>`;
}

const navBtn = () => {
  const p = pal();
  return `background:${p.cardAlt};color:${p.text};border:1px solid ${p.border};border-radius:9px;padding:8px 12px;font-size:14px`;
};

const btn = (primary = true) => {
  const p = pal();
  return primary
    ? `background:${p.primary};color:${p.primaryText};border:1px solid ${p.primary};border-radius:10px;padding:12px 14px;font-size:15px;font-weight:600;width:100%`
    : `background:${p.cardAlt};color:${p.text};border:1px solid ${p.border};border-radius:10px;padding:12px 14px;font-size:15px;font-weight:600;width:100%`;
};

const input = (name: string, value: string, placeholder: string, numeric = false, rows = 3) => {
  const p = pal();
  const common = `width:100%;background:${p.cardAlt};color:${p.text};border:1px solid ${p.border};border-radius:10px;padding:10px 12px;font-size:15px;font-family:monospace;box-sizing:border-box`;
  if (rows > 1) {
    return `<textarea data-field="${name}" rows="${rows}" placeholder="${esc(placeholder)}" style="${common};resize:vertical">${esc(value)}</textarea>`;
  }
  return `<input data-field="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${
    numeric ? 'inputmode="numeric"' : ''
  } style="${common}"/>`;
};

const card = (inner: string) => {
  const p = pal();
  return `<section style="background:${p.card};border:1px solid ${p.border};border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px">${inner}</section>`;
};

const label = (text: string) => {
  const p = pal();
  return `<div style="font-size:11px;letter-spacing:.6px;text-transform:uppercase;font-weight:700;color:${p.muted}">${esc(text)}</div>`;
};

function homeScreen(): string {
  const p = pal();
  const cats: Array<[string, string]> = [
    ['classical', t('home.classical')],
    ['modern', t('home.modern')],
    ['publickey', t('home.publickey')],
    ['hash', t('home.hash')],
  ];
  const groups = cats
    .map(([cat, title]) => {
      const items = METHODS.filter((m) => m.category === cat)
        .map(
          (m) => `<button data-method="${m.id}" style="text-align:left;background:${p.cardAlt};color:${p.text};border:1px solid ${p.border};border-radius:10px;padding:10px 12px;width:100%">
            <div style="font-size:15px;font-weight:600">${esc(t(m.titleKey))}</div>
            <div style="font-size:13px;color:${p.muted}">${esc(t(m.descKey))}</div>
          </button>`
        )
        .join('');
      return card(`${label(title)}${items}`);
    })
    .join('');

  return `${groups}
    ${card(`<div style="font-size:16px;font-weight:700;color:${p.text}">${esc(t('home.noKey'))}</div>
      <div style="font-size:13px;color:${p.muted}">${esc(t('home.noKey.desc'))}</div>
      <button data-nav="nokey" style="${btn()}">${esc(t('home.noKey'))}</button>`)}
    ${card(`<div style="font-size:13px;color:${p.muted}">${esc(t('common.offline'))} · ${esc(t('common.alphabetNote'))}</div>`)}`;
}

function methodScreen(m: MethodDef): string {
  const p = pal();
  const parts: string[] = [];

  parts.push(
    card(`${label(m.field === 'rsa' ? t('method.rsaMessage') : t('common.text'))}
      ${
        m.field === 'rsa'
          ? input('rsaMessage', form.rsa.message, t('method.rsaMessagePlaceholder'), false)
          : input('text', form.text, t('method.textPlaceholder'), false, 3)
      }
      ${
        m.field === 'textKey'
          ? `${label(t('common.key'))}
             ${input('key', form.key, m.id === 'aes' ? t('method.aesKeyPlaceholder') : t('method.keyPlaceholder'), false, 1)}
             <label style="display:flex;gap:8px;align-items:center;color:${p.text};font-size:14px">
               <input type="checkbox" data-toggle="hexInput" ${form.hexInput ? 'checked' : ''}/> ${esc(t('common.hexInput'))}
             </label>`
          : ''
      }
      ${
        m.field === 'number'
          ? `${label(m.id === 'railfence' ? t('common.rails') : t('common.shift'))}
             ${input('number', form.number, '2', true, 1)}`
          : ''
      }
      ${
        m.field === 'matrix'
          ? `${label(t('common.key'))}
             <div style="display:flex;gap:8px">
               ${[0, 1, 2, 3]
                 .map((i) =>
                   input(`matrix${i}`, form.matrix[i], t('method.matrixPlaceholder'), true, 1)
                 )
                 .join('')}
             </div>
             ${label(t('method.fillMode'))}
             <div style="display:flex;gap:8px">
               <button data-fill="rows" style="${form.fill === 'rows' ? btn() : btn(false)}">${esc(t('method.fillRows'))}</button>
               <button data-fill="columns" style="${form.fill === 'columns' ? btn() : btn(false)}">${esc(t('method.fillColumns'))}</button>
             </div>`
          : ''
      }
      ${
        m.field === 'rsa'
          ? `${label(t('method.rsaKeyTitle'))}
             <div style="display:flex;gap:8px">
               ${input('rsaP', form.rsa.p, t('method.rsaP'), true, 1)}
               ${input('rsaQ', form.rsa.q, t('method.rsaQ'), true, 1)}
               ${input('rsaE', form.rsa.e, t('method.rsaE'), true, 1)}
             </div>
             <button data-act="buildRsa" style="${btn(false)}">${esc(t('method.rsaGenerate'))}</button>
             <div style="font-size:12px;color:${p.muted}">${esc(t('method.rsaUsePair'))}</div>
             <div style="display:flex;gap:8px">
               ${input('rsaN', form.rsa.n, t('method.rsaN'), true, 1)}
               ${input('rsaD', form.rsa.d, t('method.rsaD'), true, 1)}
             </div>
             ${input('rsaMessage', form.rsa.message, t('method.rsaMessagePlaceholder'), false, 1)}`
          : ''
      }
      ${
        m.field === 'hash'
          ? `${label(t('method.shaCompareLabel'))}
             ${input('compare', form.compare, t('method.shaComparePlaceholder'), false, 1)}`
          : ''
      }
      <div style="display:flex;gap:8px">
        ${
          m.hasDecrypt
            ? `<button data-act="encrypt" style="${btn()}">${esc(t('common.encrypt'))}</button>
               <button data-act="decrypt" style="${btn(false)}">${esc(t('common.decrypt'))}</button>`
            : `<button data-act="encrypt" style="${btn()}">${esc(t('common.compute'))}</button>`
        }
      </div>
      <button data-act="example" style="${btn(false)}">${esc(t('common.example'))}</button>`)
  );

  if (error) {
    parts.push(
      card(`<div style="color:${p.danger};font-size:14px"><b>${esc(t('common.error'))}:</b> ${esc(error)}</div>`)
    );
  }

  if (result) {
    const infoText = result.info ? t(result.info.key, result.info.params) : undefined;
    parts.push(
      card(`${label(t('common.result'))}
        <div style="background:${p.cardAlt};border:1px solid ${p.border};border-radius:10px;padding:12px;font-family:monospace;font-size:15px;word-break:break-all;color:${p.text}">${esc(result.output)}</div>
        <div style="display:flex;gap:8px">
          <button data-act="copy" style="${btn(false)}">${esc(t('common.copy'))}</button>
          <button data-act="steps" style="${btn(true)}">${esc(t('common.showSteps'))}</button>
        </div>
        ${infoText ? `<div style="font-size:14px;font-weight:600;color:${result.info?.key === 'info.sha.noMatch' ? p.danger : p.ok}">${esc(infoText)}</div>` : ''}
        ${renderWarnings(result.warnings)}`)
    );
  } else {
    parts.push(
      card(`<div style="font-size:13px;color:${p.muted}">${esc(t('common.noResult'))}</div>`)
    );
  }

  parts.push(`<div style="font-size:12px;color:${p.muted};text-align:center">${esc(t('common.alphabetNote'))}</div>`);
  return parts.join('');
}

function renderWarnings(warnings?: Warning[]): string {
  const p = pal();
  if (!warnings || warnings.length === 0) return '';
  return warnings
    .map(
      (w) => `<div style="border-left:4px solid ${p.warn};background:${p.cardAlt};border-radius:8px;padding:10px;font-size:13px;color:${p.text}">
        <div style="color:${p.warn};font-size:11px;font-weight:700;text-transform:uppercase">${esc(t('common.warning'))}</div>
        ${esc(t(w.key, w.params))}
      </div>`
    )
    .join('');
}

function stepsScreen(): string {
  if (!result) return '';
  const p = pal();
  const items = result.steps
    .map((s) => {
      const grid = s.grid
        ? `<div style="display:flex;flex-direction:column;gap:4px">${s.grid
            .map(
              (row) =>
                `<div style="display:flex;gap:4px">${row
                  .map(
                    (cell) =>
                      `<div style="background:${p.grid};border:1px solid ${p.border};border-radius:6px;padding:5px 8px;font-family:monospace;font-size:12px;color:${p.text};min-width:34px;text-align:center">${esc(cell)}</div>`
                  )
                  .join('')}</div>`
            )
            .join('')}</div>`
        : '';
      const lines = s.lines
        ? `<div style="display:flex;flex-direction:column;gap:2px">${s.lines
            .map((l) => `<div style="font-family:monospace;font-size:12px;color:${p.muted};word-break:break-all">${esc(l)}</div>`)
            .join('')}</div>`
        : '';
      return `<div style="border:1px solid ${p.border};border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px">
        <div style="font-size:14px;font-weight:700;color:${p.text}">${esc(t(s.key, s.params))}</div>
        ${grid}${lines}
      </div>`;
    })
    .join('');
  return `${card(`<div style="font-size:12px;color:${p.muted}">${esc(t('common.steps'))} · ${result.steps.length}</div>`)}
    <div style="display:flex;flex-direction:column;gap:10px">${items}</div>`;
}

function noKeyScreen(): string {
  const p = pal();
  const rows = noKeyRows
    .map(
      (r) => `<div style="border-top:1px solid ${p.border};padding-top:8px;display:flex;flex-direction:column;gap:2px">
        <div style="font-size:12px;font-weight:700;color:${p.muted}">${esc(r.label)}</div>
        <div style="font-family:monospace;font-size:14px;color:${p.text};word-break:break-all">${esc(r.text)}</div>
      </div>`
    )
    .join('');
  return `${card(`${label(t('nokey.method'))}
      <div style="display:flex;gap:8px">
        <button data-nokey="caesar" style="${noKeyMode === 'caesar' ? btn() : btn(false)}">${esc(t('methods.caesar'))}</button>
        <button data-nokey="railfence" style="${noKeyMode === 'railfence' ? btn() : btn(false)}">${esc(t('methods.railfence'))}</button>
      </div>
      ${label(t('nokey.cipherLabel'))}
      ${input('nokey', noKeyInput, t('method.textPlaceholder'), false, 3)}
      <button data-act="nokeyRun" style="${btn()}">${esc(t('common.compute'))}</button>`)}
    ${error ? card(`<div style="color:${p.danger};font-size:14px">${esc(error)}</div>`) : ''}
    ${rows ? card(`${label(noKeyMode === 'caesar' ? t('nokey.caesarResult') : t('nokey.railResult'))}${rows}`) : ''}
    <div style="font-size:13px;color:${p.muted};text-align:center">${esc(t('nokey.hint'))}</div>`;
}

function settingsScreen(): string {
  const p = pal();
  const langs = LANGS.map(
    (code) =>
      `<button data-lang="${code}" style="${lang === code ? btn() : btn(false)}">${esc(t(`settings.lang.${code}`))}${lang === code ? ' ✓' : ''}</button>`
  ).join('');
  return `${card(`${label(t('settings.language'))}${langs}`)}
    ${card(`${label(t('settings.theme'))}
      <div style="display:flex;gap:8px">
        <button data-theme="light" style="${theme === 'light' ? btn() : btn(false)}">${esc(t('common.light'))}</button>
        <button data-theme="dark" style="${theme === 'dark' ? btn() : btn(false)}">${esc(t('common.dark'))}</button>
      </div>`)}
    ${card(`${label(t('settings.about'))}
      <div style="font-size:13px;color:${p.muted};line-height:20px">${esc(t('settings.aboutText'))}</div>`)}`;
}

// -------------------------------------------------------------------- actions
function run(decrypt: boolean) {
  if (!method) return;
  error = undefined;
  const params: RunParams = {
    text: form.text,
    key: form.key,
    decrypt,
    number: form.number,
    matrix: form.matrix,
    fill: form.fill,
    hexInput: form.hexInput,
    compare: form.compare,
    rsa: form.rsa,
  };
  try {
    result = method.run(params);
    showSteps = false;
  } catch (e) {
    result = null;
    if (e instanceof AlgoError) error = t(e.key, e.params);
    else error = e instanceof Error ? e.message : String(e);
  }
  render();
}

function runNoKey() {
  error = undefined;
  try {
    noKeyRows =
      noKeyMode === 'caesar'
        ? caesarBruteForce(noKeyInput).map((r) => ({ label: `${t('common.shift')} ${r.shift}`, text: r.text }))
        : railFenceBruteForce(noKeyInput).map((r) => ({ label: `${t('common.rails')}: ${r.rails}`, text: r.text }));
  } catch (e) {
    noKeyRows = [];
    error = e instanceof AlgoError ? t(e.key, e.params) : String(e);
  }
  render();
}

function applyExample() {
  if (!method) return;
  form = freshForm();
  form.text = method.example.text;
  form.key = method.example.key ?? '';
  form.number = method.example.number ?? '';
  if (method.example.matrix) form.matrix = method.example.matrix;
  if (method.example.rsa) {
    form.rsa = {
      ...method.example.rsa,
      n: '',
      d: '',
      message: method.example.text,
    };
  }
  result = null;
  error = undefined;
  render();
}

function buildRsa() {
  error = undefined;
  try {
    const { n, d } = deriveRsa(form.rsa.p, form.rsa.q, form.rsa.e);
    form.rsa.n = n;
    form.rsa.d = d;
  } catch (e) {
    error = e instanceof AlgoError ? t(e.key, e.params) : String(e);
  }
  render();
}

async function copyResult() {
  if (!result) return;
  try {
    await navigator.clipboard.writeText(result.output);
  } catch {
    /* clipboard blocked */
  }
}

// ---------------------------------------------------------------------- shell
function render() {
  const p = pal();
  document.body.style.background = p.bg;
  document.body.style.margin = '0';
  document.body.style.fontFamily =
    'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';

  let body = '';
  if (screen === 'home') body = homeScreen();
  else if (screen === 'method' && method) body = methodScreen(method);
  else if (screen === 'steps') body = stepsScreen();
  else if (screen === 'nokey') body = noKeyScreen();
  else if (screen === 'settings') body = settingsScreen();

  const title =
    screen === 'method' && method
      ? t(method.titleKey)
      : screen === 'steps'
      ? t('common.steps')
      : screen === 'nokey'
      ? t('nokey.title')
      : screen === 'settings'
      ? t('settings.title')
      : '';

  document.getElementById('root')!.innerHTML = `
    ${header()}
    <main style="padding:16px;display:flex;flex-direction:column;gap:14px;max-width:720px;margin:0 auto">
      ${title ? `<div style="font-size:20px;font-weight:700;color:${p.text}">${esc(title)}</div>` : ''}
      ${body}
    </main>`;
}

document.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest(
    'button,[data-nav],[data-method],[data-lang],[data-theme],[data-fill],[data-nokey],[data-act]'
  ) as HTMLElement | null;
  if (!target) return;

  const nav = target.getAttribute('data-nav');
  if (nav === 'home') {
    screen = 'home';
    error = undefined;
    render();
    return;
  }
  if (nav === 'nokey') {
    screen = 'nokey';
    error = undefined;
    render();
    return;
  }
  if (nav === 'settings') {
    screen = 'settings';
    render();
    return;
  }

  const methodId = target.getAttribute('data-method');
  if (methodId) {
    method = METHODS.find((m) => m.id === methodId) ?? null;
    form = freshForm();
    result = null;
    error = undefined;
    screen = 'method';
    render();
    return;
  }

  const langCode = target.getAttribute('data-lang') as Lang | null;
  if (langCode) {
    lang = langCode;
    store.set(LANG_KEY, langCode);
    render();
    return;
  }

  const themeName = target.getAttribute('data-theme') as ThemeName | null;
  if (themeName) {
    theme = themeName;
    store.set(THEME_KEY, themeName);
    render();
    return;
  }

  const fill = target.getAttribute('data-fill') as FillMode | null;
  if (fill) {
    form.fill = fill;
    render();
    return;
  }

  const noKeySel = target.getAttribute('data-nokey');
  if (noKeySel) {
    noKeyMode = noKeySel === 'railfence' ? 'railfence' : 'caesar';
    noKeyRows = [];
    error = undefined;
    render();
    return;
  }

  const act = target.getAttribute('data-act');
  if (act === 'encrypt') run(false);
  else if (act === 'decrypt') run(true);
  else if (act === 'example') applyExample();
  else if (act === 'buildRsa') buildRsa();
  else if (act === 'copy') copyResult();
  else if (act === 'steps') {
    screen = 'steps';
    render();
  } else if (act === 'nokeyRun') runNoKey();
});

function onInput(event: Event) {
  const el = event.target as HTMLInputElement | HTMLTextAreaElement;
  const field = el.getAttribute('data-field');
  if (!field) return;
  const value = el.value;
  if (field === 'text') form.text = value;
  else if (field === 'key') form.key = value;
  else if (field === 'number') form.number = value;
  else if (field === 'compare') form.compare = value;
  else if (field === 'nokey') noKeyInput = value;
  else if (field === 'rsaP') form.rsa.p = value;
  else if (field === 'rsaQ') form.rsa.q = value;
  else if (field === 'rsaE') form.rsa.e = value;
  else if (field === 'rsaN') form.rsa.n = value;
  else if (field === 'rsaD') form.rsa.d = value;
  else if (field === 'rsaMessage') form.rsa.message = value;
  else if (field.startsWith('matrix')) {
    const index = Number(field.slice(6));
    form.matrix[index] = value;
  }
}

document.addEventListener('input', onInput);
document.addEventListener('change', (event) => {
  const el = event.target as HTMLInputElement;
  if (el.getAttribute('data-toggle') === 'hexInput') {
    form.hexInput = el.checked;
  }
});

render();
