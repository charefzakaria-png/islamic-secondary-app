import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Configures the generated Capacitor Android project with:
 * - Arabic RTL support (android:supportsRtl="true") & largeHeap for crisp BAC exam viewing
 * - Official app title ("العلوم الإسلامية" / "منصة العلوم الإسلامية للتعليم الثانوي")
 * - Spec-compliant Android mipmap launcher icons (48/72/96/144/192px) resized from the 1024px Royal Islamic emblem
 * - Matching royal navy (#0B1120) splash screen drawable across portrait Android densities
 * - Automatic versionName & versionCode sync from package.json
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

// 2. Ensure RTL support & largeHeap in AndroidManifest.xml
let manifestXml = fs.readFileSync(manifestPath, 'utf-8');
if (!manifestXml.includes('android:supportsRtl')) {
  manifestXml = manifestXml.replace(
    '<application',
    '<application\n        android:supportsRtl="true"',
  );
} else {
  manifestXml = manifestXml.replace(/android:supportsRtl="false"/g, 'android:supportsRtl="true"');
}
if (!manifestXml.includes('android:largeHeap')) {
  manifestXml = manifestXml.replace(
    '<application',
    '<application\n        android:largeHeap="true"',
  );
}
if (!manifestXml.includes('android:hardwareAccelerated')) {
  manifestXml = manifestXml.replace(
    '<application',
    '<application\n        android:hardwareAccelerated="true"',
  );
}
fs.writeFileSync(manifestPath, manifestXml, 'utf-8');
console.log('✓ Verified android:supportsRtl="true", android:largeHeap="true", and android:hardwareAccelerated="true" in AndroidManifest.xml');

// 2b. Ensure MainActivity.java supports fullscreen embedded YouTube video (onShowCustomView / onHideCustomView)
const mainActivityPath = path.join(
  rootDir,
  'android',
  'app',
  'src',
  'main',
  'java',
  'dz',
  'charef',
  'islamicsecondary',
  'MainActivity.java',
);
const mainActivityJava = `package dz.charef.islamicsecondary;

import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private FrameLayout fullscreenContainer;
    private int originalOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);

            webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onShowCustomView(View view, CustomViewCallback callback) {
                    if (fullscreenView != null) {
                        callback.onCustomViewHidden();
                        return;
                    }

                    fullscreenView = view;
                    fullscreenCallback = callback;
                    originalOrientation = getRequestedOrientation();

                    fullscreenContainer = new FrameLayout(MainActivity.this);
                    fullscreenContainer.setBackgroundColor(Color.BLACK);
                    fullscreenContainer.addView(
                        view,
                        new FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    );

                    ViewGroup decor = (ViewGroup) getWindow().getDecorView();
                    decor.addView(
                        fullscreenContainer,
                        new ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    );

                    hideSystemBarsForFullscreen(true);
                    setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR);
                }

                @Override
                public void onHideCustomView() {
                    exitFullscreenVideo();
                }
            });
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (fullscreenView != null) {
                    exitFullscreenVideo();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }

    private void exitFullscreenVideo() {
        if (fullscreenView == null) {
            return;
        }
        ViewGroup decor = (ViewGroup) getWindow().getDecorView();
        if (fullscreenContainer != null) {
            decor.removeView(fullscreenContainer);
            fullscreenContainer = null;
        }
        fullscreenView = null;
        if (fullscreenCallback != null) {
            fullscreenCallback.onCustomViewHidden();
            fullscreenCallback = null;
        }
        hideSystemBarsForFullscreen(false);
        setRequestedOrientation(originalOrientation);
    }

    private void hideSystemBarsForFullscreen(boolean fullscreen) {
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller == null) {
            return;
        }
        if (fullscreen) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars());
        }
    }
}
`;
fs.mkdirSync(path.dirname(mainActivityPath), { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf-8');
console.log('✓ Configured MainActivity.java with fullscreen WebChromeClient (onShowCustomView / onHideCustomView)');

// 3. Apply dark royal background (#0B1120) & matching system bar theme in styles.xml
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

// 4. Generate exact spec-compliant Android mipmap icons (48..192px) to prevent oversized bitmap crashes
const highResSource = fs.existsSync(icon1024)
  ? icon1024
  : fs.existsSync(icon512)
    ? icon512
    : icon192;
const safeFallback192 = fs.existsSync(icon192) ? icon192 : highResSource;

function hasImageMagickConvert() {
  if (process.platform === 'win32') return false;
  try {
    const out = execFileSync('convert', ['-version'], { encoding: 'utf-8' });
    return /ImageMagick/i.test(out);
  } catch {
    return false;
  }
}

if (fs.existsSync(safeFallback192)) {
  const useConvert = hasImageMagickConvert() && fs.existsSync(highResSource);
  const mipmapTargets = [
    { dir: 'mipmap-mdpi', size: 48 },
    { dir: 'mipmap-hdpi', size: 72 },
    { dir: 'mipmap-xhdpi', size: 96 },
    { dir: 'mipmap-xxhdpi', size: 144 },
    { dir: 'mipmap-xxxhdpi', size: 192 },
  ];

  // Remove default Capacitor adaptive-icon XML so Android renders our crisp full-bleed royal icon cleanly
  const adaptiveDir = path.join(androidResDir, 'mipmap-anydpi-v26');
  if (fs.existsSync(adaptiveDir)) {
    for (const file of fs.readdirSync(adaptiveDir)) {
      if (file.endsWith('.xml')) {
        fs.unlinkSync(path.join(adaptiveDir, file));
      }
    }
  }

  for (const { dir, size } of mipmapTargets) {
    const targetDir = path.join(androidResDir, dir);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    const primaryOut = path.join(targetDir, 'ic_launcher.png');
    if (useConvert) {
      execFileSync('convert', [highResSource, '-resize', `${size}x${size}!`, '-strip', primaryOut]);
    } else {
      fs.copyFileSync(safeFallback192, primaryOut);
    }

    fs.copyFileSync(primaryOut, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(primaryOut, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
  console.log(
    useConvert
      ? '✓ Generated exact 48/72/96/144/192px Royal Islamic launcher icons across all Android mipmap densities'
      : '✓ Applied safe 192x192 Royal Islamic launcher icons across all Android mipmap densities',
  );
}

// 5. Apply matching Royal Navy Splash Screen across Android portrait & default drawable buckets
if (fs.existsSync(splashSrc)) {
  const drawableDirs = [
    'drawable',
    'drawable-port-mdpi',
    'drawable-port-hdpi',
    'drawable-port-xhdpi',
    'drawable-port-xxhdpi',
    'drawable-port-xxxhdpi',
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
  const verName = String(pkg.version || '1.2.0').trim();
  const [maj = 1, min = 2, pat = 0] = verName.split('.').map((n) => parseInt(n, 10) || 0);
  const verCode = maj * 10000 + min * 100 + pat;
  let gradle = fs.readFileSync(buildGradlePath, 'utf-8');
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${verCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${verName}"`);
  fs.writeFileSync(buildGradlePath, gradle, 'utf-8');
  console.log(`✓ Synced Android APK versionName="${verName}" (versionCode=${verCode})`);
}
