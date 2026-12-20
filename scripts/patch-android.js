/*
 * Patch otomatis proyek Android setelah `npx cap add android`:
 * 1. Menambah permission & atribut AndroidManifest.xml (largeHeap, cleartext, WAKE_LOCK, dsb.)
 * 2. Menaikkan versionCode otomatis berdasarkan GITHUB_RUN_NUMBER (agar bisa update APK)
 * 3. Memasang ikon PustakaTranslate & warna latar adaptive icon
 */
const fs = require('fs');
const path = require('path');

const androidRoot = path.join(__dirname, '..', 'android');
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');
const gradlePath = path.join(androidRoot, 'app', 'build.gradle');
const resRoot = path.join(androidRoot, 'app', 'src', 'main', 'res');
const iconAssetsRoot = path.join(__dirname, '..', 'assets', 'icon');

function patchManifest() {
  if (!fs.existsSync(manifestPath)) {
    console.warn('AndroidManifest.xml tidak ditemukan, lewati patch manifest.');
    return;
  }
  let xml = fs.readFileSync(manifestPath, 'utf8');

  // 1. Tambah atribut pada tag <application ...> secara idempoten
  const appAttrs = [
    ['android:usesCleartextTraffic', 'true'],
    ['android:largeHeap', 'true'],
    ['android:requestLegacyExternalStorage', 'true']
  ];
  xml = xml.replace(/<application\b([\s\S]*?)>/, (full, attrs) => {
    let extra = '';
    for (const [k, v] of appAttrs) {
      if (!new RegExp('\\b' + k.replace(':', '\\:') + '\\s*=').test(attrs)) {
        extra += `\n        ${k}="${v}"`;
      }
    }
    return extra ? `<application${attrs}${extra}>` : full;
  });

  // 2. Tambah permissions yang diperlukan sebelum </manifest>
  const permissions = [
    { name: 'android.permission.INTERNET', extra: '' },
    { name: 'android.permission.ACCESS_NETWORK_STATE', extra: '' },
    { name: 'android.permission.WAKE_LOCK', extra: '' },
    { name: 'android.permission.POST_NOTIFICATIONS', extra: '' },
    { name: 'android.permission.READ_EXTERNAL_STORAGE', extra: ' android:maxSdkVersion="32"' },
    { name: 'android.permission.WRITE_EXTERNAL_STORAGE', extra: ' android:maxSdkVersion="28"' }
  ];

  const toInsert = [];
  for (const p of permissions) {
    const escaped = p.name.replace(/\./g, '\\.');
    const existsRe = new RegExp(`android:name\\s*=\\s*"${escaped}"`);
    if (!existsRe.test(xml)) {
      toInsert.push(`    <uses-permission android:name="${p.name}"${p.extra} />`);
    }
  }
  if (toInsert.length > 0) {
    xml = xml.replace('</manifest>', `${toInsert.join('\n')}\n</manifest>`);
  }

  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log(`AndroidManifest.xml dipatch (+${toInsert.length} permission, atribut largeHeap/cleartext aktif).`);
}

function patchBuildGradle() {
  if (!fs.existsSync(gradlePath)) {
    console.warn('android/app/build.gradle tidak ditemukan, lewati patch gradle.');
    return;
  }
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  const runNum = parseInt(process.env.GITHUB_RUN_NUMBER || '1', 10);
  const versionCode = Number.isFinite(runNum) && runNum > 0 ? runNum : 1;
  const versionName = process.env.APP_VERSION_NAME || '3.5';

  gradle = gradle.replace(/\bversionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/\bversionName\s+"[^"]*"/, `versionName "${versionName}"`);

  fs.writeFileSync(gradlePath, gradle, 'utf8');
  console.log(`build.gradle diperbarui: versionCode=${versionCode}, versionName="${versionName}".`);
}

function copyIcons() {
  if (!fs.existsSync(iconAssetsRoot) || !fs.existsSync(resRoot)) return;
  const densities = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
  const files = ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'];
  let copied = 0;

  for (const d of densities) {
    const srcDir = path.join(iconAssetsRoot, `mipmap-${d}`);
    const dstDir = path.join(resRoot, `mipmap-${d}`);
    if (!fs.existsSync(srcDir)) continue;
    fs.mkdirSync(dstDir, { recursive: true });
    for (const fname of files) {
      const s = path.join(srcDir, fname);
      if (fs.existsSync(s)) {
        fs.copyFileSync(s, path.join(dstDir, fname));
        copied++;
      }
    }
  }

  const valuesDir = path.join(resRoot, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  const bgXmlPath = path.join(valuesDir, 'ic_launcher_background.xml');
  const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#4F46E5</color>
</resources>
`;
  fs.writeFileSync(bgXmlPath, bgXml, 'utf8');
  console.log(`Ikon PustakaTranslate disalin (${copied} file PNG, background #4F46E5).`);
}

patchManifest();
patchBuildGradle();
copyIcons();
