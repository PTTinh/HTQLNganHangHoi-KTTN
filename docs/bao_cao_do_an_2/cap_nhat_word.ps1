$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$docPath = Join-Path $root 'BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.docx'
$pdfPath = Join-Path $root 'BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.pdf'
$word = $null
$document = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.ScreenUpdating = $false
    $word.Options.CheckSpellingAsYouType = $false
    $word.Options.CheckGrammarAsYouType = $false
    Write-Output 'Opening report'
    $document = $word.Documents.Open($docPath, $false, $false)
    Write-Output 'Updating fields'
    $document.Fields.Update() | Out-Null
    Write-Output 'Updating contents'
    foreach ($toc in $document.TablesOfContents) { $toc.Update() }
    $document.Repaginate()
    foreach ($toc in $document.TablesOfContents) { $toc.UpdatePageNumbers() }
    $document.Save()
    Write-Output 'Exporting PDF'
    $document.ExportAsFixedFormat($pdfPath, 17)
    Write-Output ('Pages: ' + $document.ComputeStatistics(2))
    Write-Output ('TOCs: ' + $document.TablesOfContents.Count)
} finally {
    if ($null -ne $document) { $document.Close(0) }
    if ($null -ne $word) { $word.Quit() }
    if ($null -ne $document) { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($document) }
    if ($null -ne $word) { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) }
}
