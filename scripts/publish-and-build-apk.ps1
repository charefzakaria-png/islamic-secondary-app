# سكريبت الإصدار النهائي الشامل (QA + Clean Build + Surge Deploy + GitHub Actions APK)
# 1) يطبّق الترحيل 011 وينشر auth-telegram المحدث على Supabase
# 2) يختبر ويبني وينشر النسخة الثانية المستقلة (islamic-secondary-app v1.1.0 -> islamiya-secondary-charef.surge.sh)
# 3) يختبر ويبني وينشر النسخة الأولى الشاملة (Bac_Sciences_Islamiques_2027 v2.7.0 -> bac-islamiya-2027-charef.surge.sh)
# 4) يرفع النسخة الثانية إلى مستودع GitHub المستقل لتشغيل GitHub Actions وتوليد ملف APK
$ErrorActionPreference = "Stop"

Write-Host "=== [1/4] تحديث auth-telegram وترحيل admin_secrets في Supabase ===" -ForegroundColor Cyan
Push-Location "c:\Users\TWTEC\Desktop\Bac_Sciences_Islamiques_2027"
try {
    npx supabase db push --remote --include-all --yes
    npx supabase functions deploy auth-telegram --no-verify-jwt --yes
} finally {
    Pop-Location
}

Write-Host "=== [2/4] فحص وبناء ونشر النسخة الثانية (islamic-secondary-app v1.1.0) ===" -ForegroundColor Cyan
Push-Location "c:\Users\TWTEC\Desktop\islamic-secondary-app"
try {
    if (Test-Path dist) { Remove-Item -Recurse -Force dist }
    npm test -- --run
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    npm run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Copy-Item dist\index.html dist\200.html -Force
    npx surge ./dist islamiya-secondary-charef.surge.sh
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

Write-Host "=== [3/4] فحص وبناء ونشر النسخة الأولى (Bac_Sciences_Islamiques_2027 v2.7.0) ===" -ForegroundColor Cyan
Push-Location "c:\Users\TWTEC\Desktop\Bac_Sciences_Islamiques_2027"
try {
    if (Test-Path dist) { Remove-Item -Recurse -Force dist }
    npm test -- --run
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    npm run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Copy-Item dist\index.html dist\200.html -Force
    npx surge ./dist bac-islamiya-2027-charef.surge.sh
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

Write-Host "=== [4/4] رفع النسخة الثانية إلى GitHub المستقل وبناء APK عبر GitHub Actions ===" -ForegroundColor Cyan
Push-Location "c:\Users\TWTEC\Desktop\islamic-secondary-app"
try {
    if (-not (Test-Path .git)) {
        git init -b main
    }
    git add .
    $status = git status --porcelain
    if ($status) {
        git commit -m "release: v1.1.0 Islamic Secondary PWA/APK + RPC security, encouragement, BAC countdown & royal icon"
    }
    $hasOrigin = (git remote) -contains "origin"
    if (-not $hasOrigin) {
        git remote add origin "https://github.com/charefzakaria-png/islamic-secondary-app.git"
    }
    git push -u origin main
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    Write-Host ""
    Write-Host "==================================================================" -ForegroundColor Green
    Write-Host "  تم النشر بنجاح! تابع بناء وتحميل ملف الـ APK (خلال ~3 دقائق):" -ForegroundColor Green
    Write-Host "  GitHub Actions : https://github.com/charefzakaria-png/islamic-secondary-app/actions" -ForegroundColor Yellow
    Write-Host "  GitHub Release : https://github.com/charefzakaria-png/islamic-secondary-app/releases/latest" -ForegroundColor Yellow
    Write-Host "  Direct APK URL : https://github.com/charefzakaria-png/islamic-secondary-app/releases/latest/download/islamic-secondary-app-charef.apk" -ForegroundColor Yellow
    Write-Host "==================================================================" -ForegroundColor Green
} finally {
    Pop-Location
}
