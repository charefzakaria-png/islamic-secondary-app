import fs from 'node:fs';
import path from 'node:path';

/**
 * Configures the generated Capacitor Android project with:
 * - Arabic RTL support (android:supportsRtl="true")
 * - Official app title ("العلوم الإسلامية" / "منصة العلوم الإسلامية للتعليم الثانوي")
 * - High-resolution 1024x1024 Royal Islamic launcher icon (Rub el Hizb + Open Book)
 * - Matching royal navy (#0B1120) splash screen drawable across all Android densities
 */
const rootDir = process.cwd();
const androidResDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');
const manifestPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const buildGradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
const pkgJsonPath = path.join(rootDir, 'package.json');
const stringsPath = path.join(androidResDir, 'values', 'strings.xml');
const stylesPath = path.join(androidResDir, 'values', 'styles.xml');

const icon1024 = path.join(rootDir, 'public', 'logos', 'app-icon-1024.png');
const icon512 = path.join(rootDir, 'public', 'logos', 'app-icon-512.png');
const icon192 = path.join(rootDir, 'public', 'logos', 'app-icon-192.png');
const splashSrc = path.join(rootDir, 'public', 'logos', 'splash-screen.png');

if (!fs.existsSync(manifestPath)) {
  console.error('Android project not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1. Update strings.xml with official Arabic app name
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf-8');
  stringsXml = stringsXml
    .replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">العلوم الإسلامية</string>')
    .replace(
      /<string name="title_activity_main">[^<]*<\/string>/,
      '<string name="title_activity_main">منصة العلوم الإسلامية للتعليم الثانوي</string>',
    );
  fs.writeFileSync(stringsPath, stringsXml, 'utf-8');
  console.log('✓ Updated Android strings.xml with official Arabic title');
}

// 2. Ensure RTL support in AndroidManifest.xml
let manifestXml = fs.readFileSync(manifestPath, 'utf-8');
if (!manifestXml.includes('android:supportsRtl')) {
  manifestXml = manifestXml.replace(
    '<application',
    '<application\n        android:supportsRtl="true"',
  );
} else {
  manifestXml = manifestXml.replace(/android:supportsRtl="false"/g, 'android:supportsRtl="true"');
}
fs.writeFileSync(manifestPath, manifestXml, 'utf-8');
console.log('✓ Verified android:supportsRtl="true" in AndroidManifest.xml');

// 3. Apply dark royal background (#0B1120) & matching splash theme in styles.xml
if (fs.existsSync(stylesPath)) {
  let stylesXml = fs.readFileSync(stylesPath, 'utf-8');
  if (!stylesXml.includes('android:windowBackground')) {
    stylesXml = stylesXml.replace(
      '</style>',
      '        <item name="android:windowBackground">#0B1120</item>\n        <item name="android:statusBarColor">#0B1120</item>\n        <item name="android:navigationBarColor">#0B1120</item>\n    </style>',
    );
    fs.writeFileSync(stylesPath, stylesXml, 'utf-8');
  }
}

// 4. Replace default Capacitor launcher icons with our crisp Royal Islamic PNG emblem
const mainIcon = fs.existsSync(icon1024) ? icon1024 : icon512;
if (fs.existsSync(mainIcon)) {
  const mipmapMap = [
    { dir: 'mipmap-mdpi', src: fs.existsSync(icon192) ? icon192 : mainIcon },
    { dir: 'mipmap-hdpi', src: fs.existsSync(icon192) ? icon192 : mainIcon },
    { dir: 'mipmap-xhdpi', src: fs.existsSync(icon512) ? icon512 : mainIcon },
    { dir: 'mipmap-xxhdpi', src: fs.existsSync(icon512) ? icon512 : mainIcon },
    { dir: 'mipmap-xxxhdpi', src: mainIcon },
  ];

  // Remove adaptive-icon xml overrides so Android renders our crisp full-bleed royal icon cleanly
  const adaptiveDir = path.join(androidResDir, 'mipmap-anydpi-v26');
  if (fs.existsSync(adaptiveDir)) {
    for (const file of fs.readdirSync(adaptiveDir)) {
      if (file.endsWith('.xml')) {
        fs.unlinkSync(path.join(adaptiveDir, file));
      }
    }
  }

  for (const { dir, src } of mipmapMap) {
    const targetDir = path.join(androidResDir, dir);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
    for (const iconName of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      fs.copyFileSync(src, path.join(targetDir, iconName));
    }
  }
  console.log('✓ Applied 1024x1024 Royal Islamic launcher icon across all Android mipmap densities');
}

// 5. Apply matching Royal Navy Splash Screen across Android drawable buckets
if (fs.existsSync(splashSrc)) {
  const drawableDirs = [
    'drawable',
    'drawable-port-mdpi',
    'drawable-port-hdpi',
    'drawable-port-xhdpi',
    'drawable-port-xxhdpi',
    'drawable-port-xxxhdpi',
    'drawable-land-mdpi',
    'drawable-land-hdpi',
    'drawable-land-xhdpi',
    'drawable-land-xxhdpi',
    'drawable-land-xxxhdpi',
  ];
  for (const dir of drawableDirs) {
    const targetDir = path.join(androidResDir, dir);
    if (fs.existsSync(targetDir)) {
      fs.copyFileSync(splashSrc, path.join(targetDir, 'splash.png'));
    }
  }
  console.log('✓ Applied matching Royal Navy + Islamic Emblem splash screen drawables');
}

// 6. Sync Android versionName & versionCode in android/app/build.gradle from package.json
if (fs.existsSync(buildGradlePath) && fs.existsSync(pkgJsonPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8'));
  const verName = String(pkg.version || '1.1.0').trim();
  const [maj = 1, min = 1, pat = 0] = verName.split('.').map((n) => parseInt(n, 10) || 0);
  const verCode = maj * 10000 + min * 100 + pat;
  let gradle = fs.readFileSync(buildGradlePath, 'utf-8');
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${verCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${verName}"`);
  fs.writeFileSync(buildGradlePath, gradle, 'utf-8');
  console.log(`✓ Synced Android APK versionName="${verName}" (versionCode=${verCode})`);
}
