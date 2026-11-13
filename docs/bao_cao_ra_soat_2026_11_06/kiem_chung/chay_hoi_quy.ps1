# Chạy kỳ vọng an toàn; giữ probe cũ riêng làm bằng chứng lịch sử.
$ErrorActionPreference = 'Stop'
$backendDir = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..\backend'))
$previousValues = @{}
$testExitCode = 1
Push-Location -LiteralPath $backendDir
try {
    [xml]$testConfig = Get-Content -LiteralPath 'phpunit.xml'
    foreach ($entry in $testConfig.phpunit.php.env) {
        $name = [string]$entry.name
        $previousValues[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, [string]$entry.value, 'Process')
    }
    # Tests\TestCase kiểm tra cấu hình và SELECT DATABASE() trước migrations.
    & php artisan test '--filter=BusinessRulesRegressionTest'
    $testExitCode = $LASTEXITCODE
}
finally {
    foreach ($name in $previousValues.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previousValues[$name], 'Process')
    }
    Pop-Location
}
if ($testExitCode -ne 0) {
    throw "Regression tests failed with exit code $testExitCode."
}
