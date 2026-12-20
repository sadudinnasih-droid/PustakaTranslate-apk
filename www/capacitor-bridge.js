/*
 * PustakaTranslate — Capacitor Android Native Bridge
 * - Menangani unduh file (.epub, .pdf, .html, .md, .txt) di Android WebView
 *   melalui @capacitor/filesystem + @capacitor/share (karena link blob: tidak didukung DownloadManager Android).
 * - Menangani tombol Back perangkat Android (@capacitor/app).
 * - Memberi petunjuk ramah jika window.print() dipanggil di dalam APK WebView.
 * Aman dijalankan di browser biasa (no-op jika bukan native platform).
 */
(function () {
  'use strict';

  function isNative() {
    return Boolean(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
    );
  }

  function sanitizeFilename(name) {
    return String(name || 'PustakaTranslate_export')
      .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '_')
      .replace(/^\.+/, '')
      .trim() || 'PustakaTranslate_export';
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onloadend = function () {
        var res = String(reader.result || '');
        var comma = res.indexOf(',');
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = function () {
        reject(reader.error || new Error('Gagal membaca data file.'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function notify(msg, type, detail) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type || 'info', detail || '');
    } else {
      console.log('[CapacitorBridge]', type || 'info', msg, detail || '');
    }
  }

  if (!isNative()) return;

  var plugins = window.Capacitor.Plugins || {};
  var Filesystem = plugins.Filesystem;
  var Share = plugins.Share;
  var CapApp = plugins.App;

  // --- 1. Override triggerDownload agar unduh file berfungsi di APK Android ---
  var originalTriggerDownload = window.triggerDownload;

  window.triggerDownload = async function (blob, filename) {
    if (!Filesystem || typeof Filesystem.writeFile !== 'function') {
      if (typeof originalTriggerDownload === 'function') {
        return originalTriggerDownload(blob, filename);
      }
      return;
    }

    var safeName = sanitizeFilename(filename);
    try {
      var actualBlob = blob instanceof Blob ? blob : new Blob([blob], { type: 'application/octet-stream' });
      var base64Data = await blobToBase64(actualBlob);

      // Coba simpan permanen ke folder Dokumen/PustakaTranslate terlebih dahulu
      var savedToDocs = false;
      var docsPath = 'PustakaTranslate/' + safeName;
      try {
        await Filesystem.writeFile({
          path: docsPath,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true
        });
        savedToDocs = true;
      } catch (docErr) {
        // Fallback untuk perangkat Android lama yang butuh izin runtime
        try {
          if (typeof Filesystem.requestPermissions === 'function') {
            await Filesystem.requestPermissions();
            await Filesystem.writeFile({
              path: docsPath,
              data: base64Data,
              directory: 'DOCUMENTS',
              recursive: true
            });
            savedToDocs = true;
          }
        } catch (_) {}
      }

      // Selalu tulis juga salinan ke CACHE agar FileProvider @capacitor/share aman di semua versi Android
      var cacheRes = await Filesystem.writeFile({
        path: safeName,
        data: base64Data,
        directory: 'CACHE',
        recursive: true
      });

      if (savedToDocs) {
        notify('Tersimpan di Dokumen/PustakaTranslate/' + safeName, 'ok');
      } else {
        notify('File siap disimpan/dibuka: ' + safeName, 'ok');
      }

      if (Share && typeof Share.share === 'function' && cacheRes && cacheRes.uri) {
        try {
          await Share.share({
            title: safeName,
            text: 'Hasil ekspor PustakaTranslate: ' + safeName,
            url: cacheRes.uri,
            dialogTitle: 'Simpan / Buka ' + safeName
          });
        } catch (shareErr) {
          var em = String((shareErr && shareErr.message) || shareErr || '').toLowerCase();
          if (em.indexOf('cancel') === -1 && em.indexOf('dismiss') === -1) {
            console.warn('Share sheet error:', shareErr);
          }
        }
      }
    } catch (err) {
      notify('Gagal menyimpan file di perangkat.', 'err', (err && err.message) || String(err));
    }
  };

  // --- 2. Beri petunjuk ramah saat tombol Cetak / window.print() dipanggil di APK ---
  var origPrint = window.print;
  window.print = function () {
    notify(
      'Di APK Android, dialog cetak mungkin tidak didukung. Gunakan "Unduh .PDF" atau ".HTML" (buka di Chrome untuk cetak).',
      'info'
    );
    try {
      if (typeof origPrint === 'function') origPrint.call(window);
    } catch (_) {}
  };

  // --- 3. Penanganan Tombol Back Hardware Android ---
  if (CapApp && typeof CapApp.addListener === 'function') {
    var lastBackPress = 0;
    CapApp.addListener('backButton', function () {
      var printOv = document.getElementById('printPreviewOverlay');
      if (printOv && !printOv.classList.contains('hidden')) {
        if (typeof closePrintPreviewOverlay === 'function') closePrintPreviewOverlay();
        else printOv.classList.add('hidden');
        return;
      }

      var openModals = document.querySelectorAll('.modal-backdrop:not(.hidden)');
      if (openModals.length > 0) {
        var topModal = openModals[openModals.length - 1];
        if (
          topModal.id === 'pdfExportModal' &&
          typeof state !== 'undefined' &&
          state.pdf &&
          state.pdf.exportBusy
        ) {
          state.pdf.exportCancel = true;
          notify('Membatalkan ekspor PDF...', 'info');
          return;
        }
        topModal.classList.add('hidden');
        return;
      }

      if (typeof state !== 'undefined' && state.route && state.route !== 'home') {
        if (typeof navigate === 'function') navigate('home');
        return;
      }

      var isBusy =
        typeof state !== 'undefined' &&
        ((state.epub && state.epub.running) || (state.pdf && state.pdf.running));
      if (isBusy) {
        notify('Aplikasi diminimalkan agar proses tetap berjalan.', 'info');
        if (typeof CapApp.minimizeApp === 'function') CapApp.minimizeApp();
        return;
      }

      var now = Date.now();
      if (now - lastBackPress < 1800) {
        if (typeof CapApp.exitApp === 'function') CapApp.exitApp();
      } else {
        lastBackPress = now;
        notify('Tekan kembali sekali lagi untuk keluar.', 'info');
      }
    });
  }
})();
