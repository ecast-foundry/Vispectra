// ============================================================
// TAKE — t11-instalar: on the phone, on the computer
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t11-instalar). Drawn
// (stage/drawn.js): a generic phone, its browser menu and home screen,
// the release's downloads and a desktop window. The app itself is in
// them as pictures taken here before filming (v.snapshot).
// ============================================================

const T = (es, en, pt) => ({ es, en, pt });
const URL = 'ecast-foundry.github.io/Vispectra';
const KIN = 'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv';
const PHONE = { w: 390, h: 844, dpr: 3, mobile: true };

export default {
  tile: { sym: 'In', color: '#E3B93A' },
  async setup(v) {
    await v.snapshot('phone-empty', PHONE);
    await v.open(KIN);
    await v.snapshot('phone-app', PHONE);
    await v.click('#btnSelectAll');
    await v.wait(1200);
    await v.snapshot('desktop-app');
  },
  steps: [
    null,
    // 1 · On the phone: scan the QR.
    async (v) => {
      await v.draw('qr', { url: URL });
      await v.wait(4600);
    },
    // 2 · Menu ⋮ → Install app. It works offline.
    async (v) => {
      await v.draw('install', {
        url: URL,
        menu: v.L(T(['Nueva pestaña', 'Marcadores', 'Historial', 'Instalar app', 'Configuración'],
          ['New tab', 'Bookmarks', 'History', 'Install app', 'Settings'],
          ['Nova guia', 'Favoritos', 'Histórico', 'Instalar app', 'Configurações'])),
        installAt: 3,
        cancel: v.L(T('Cancelar', 'Cancel', 'Cancelar')),
        install: v.L(T('Instalar', 'Install', 'Instalar')),
        airplane: v.L(T('Modo avión', 'Airplane mode', 'Modo avião')),
        offline: v.L(T('Sin internet · funciona', 'Offline · it works', 'Sem internet · funciona')),
        steps: v.L(T(['Menú ⋮', 'Instalar app', 'Sin internet'], ['Menu ⋮', 'Install app', 'Offline'], ['Menu ⋮', 'Instalar app', 'Sem internet'])),
      });
      await v.wait(9300);
    },
    // 3 · Chrome takes minutes on "Installing…": wait. Brave or Firefox, seconds.
    async (v) => {
      await v.draw('note', {
        stuck: v.L(T('Instalando…', 'Installing…', 'Instalando…')),
        wait: v.L(T('Chrome: varios minutos', 'Chrome: several minutes', 'Chrome: vários minutos')),
        altsNote: v.L(T('En segundos', 'In seconds', 'Em segundos')),
        alts: ['Brave', 'Firefox'],
      });
      await v.wait(3500);
    },
    // 4 · On the computer: an installer for Windows, packages for Linux.
    async (v) => {
      await v.draw('releases', {
        kicker: v.L(T('Descargas', 'Downloads', 'Downloads')),
        title: 'Vispectra 0.2.0',
        rows: [
          ['Windows', 'Vispectra_0.2.0_x64-setup.exe', '10.1 MB'],
          ['Debian · Ubuntu', 'Vispectra_0.2.0_amd64.deb', '11.0 MB'],
          ['Fedora', 'Vispectra-0.2.0-1.x86_64.rpm', '11.0 MB'],
          ['Linux', 'Vispectra_0.2.0_amd64.AppImage', '89.5 MB'],
        ],
      });
      await v.wait(7600);
    },
    // 5 · No account. Your data never leave your device.
    async (v) => {
      await v.draw('closing');
      await v.wait(3000);
    },
  ],
};
