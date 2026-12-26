# سكريبت بناء ملف APK محلياً على ويندوز — منصة العلوم الإسلامية للتعليم الثانوي
# يشترط توفر Java JDK 17+ و Android SDK (أو Android Studio) على الجهاز

$ErrorActionPreference = "Stop"

Write-Host "=== 1. فحص Java و Android SDK ===" -ForegroundColor Cyan
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    Write-Host "خطأ: لم يتم العثور على Java JDK 17+. يرجى تثبيته أولاً أو استخدام بناء GitHub Actions السحابي." -ForegroundColor Red
    exit 1
}

if (-not $env:ANDROID_HOME -and (Test-Path "$env:LOCALAPPDATA\Android\Sdk")) {
    $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
}
if (-not $env:ANDROID_HOME) {
    Write-Host "خطأ: لم يتم العثور على Android SDK (ANDROID_HOME). يرجى تثبيت Android Studio أو Android SDK Command-line Tools." -ForegroundColor Red
    exit 1
}

Write-Host "=== 2. تثبيت الحزم وبناء نسخة الويب (dist/) ===" -ForegroundColor Cyan
if (-not (Test-Path "node_modules\@capacitor\core")) {
    npm install --no-audit --no-fund
}
npm run build

Write-Host "=== 3. توليد ومزامنة مشروع Capacitor Android ===" -ForegroundColor Cyan
if (-not (Test-Path "android")) {
    npx cap add android
}
node scripts/prepare-android-assets.mjs
npx cap sync android

Write-Host "=== 4. تجميع ملف APK عبر Gradle ===" -ForegroundColor Cyan
Push-Location android
try {
    .\gradlew.bat assembleDebug --no-daemon
} finally {
    Pop-Location
}

$srcApk = "android\app\build\outputs\apk\debug\app-debug.apk"
$outDir = "apk-output"
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir | Out-Null }
$destApk = Join-Path $outDir "islamic-secondary-app-charef.apk"
Copy-Item $srcApk $destApk -Force

Write-Host "=== تم بناء ملف APK بنجاح! ===" -ForegroundColor Green
Write-Host "المسار: $((Resolve-Path $destApk).Path)" -ForegroundColor Yellow
