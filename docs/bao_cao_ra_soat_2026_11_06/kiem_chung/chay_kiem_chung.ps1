# Chỉ chạy chủ động trên database kiểm thử doan2_exam_test.
# PASS xác nhận hiện trạng lỗi, KHÔNG xác nhận lỗi đã được sửa.
$ErrorActionPreference = 'Stop'
$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..'))
$backendDir = Join-Path $repoRoot 'backend'
$testFile = Join-Path $PSScriptRoot 'ReportReviewProbeTest.php'
$previousValues = @{}
$probeExitCode = 1

Push-Location -LiteralPath $backendDir
try {
    [xml]$testConfig = Get-Content -LiteralPath 'phpunit.xml'
    foreach ($entry in $testConfig.phpunit.php.env) {
        $name = [string]$entry.name
        $previousValues[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, [string]$entry.value, 'Process')
    }
    # createApplication() trong probe kiểm tra cả cấu hình và SELECT DATABASE()
    # trước khi DatabaseMigrations được phép chạy.
    & php 'vendor/phpunit/phpunit/phpunit' '--configuration' 'phpunit.xml' '--do-not-cache-result' $testFile
    $probeExitCode = $LASTEXITCODE
}
finally {
    foreach ($name in $previousValues.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previousValues[$name], 'Process')
    }
    Pop-Location
}
if ($probeExitCode -ne 0) {
    throw "Phép kiểm chứng kết thúc với mã $probeExitCode. Xem kết quả phía trên."
}
