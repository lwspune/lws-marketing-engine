# Writes the rows from `npm run leads:to-eis` as an EIS import file (founder, 2026-12-12): the old Excel 97-2003 .xls
# format of EIS's own template (EIS-Enquiry-Import-Template.xls), one sheet "Excel-Import-Template", every cell text
# (so a mobile number stays ten digits and a date stays dd/mm/yyyy). Needs Excel on this laptop; no package.
#
#   powershell -File scripts/eis-import-xls.ps1 -Rows <rows.json> -Out <enquiries.xls>
param(
  [Parameter(Mandatory = $true)][string]$Rows,
  [Parameter(Mandatory = $true)][string]$Out
)
$ErrorActionPreference = "Stop"
$data = Get-Content -LiteralPath $Rows -Raw -Encoding UTF8 | ConvertFrom-Json
$headers = @($data.headers)
$lines = @($data.rows)
if ($headers.Count -ne 27) { throw "Expected the template's 27 columns, got $($headers.Count)." }
if ($lines.Count -eq 0) { throw "No rows: nothing to import." }

$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$excel.DisplayAlerts = $false
try {
  $book = $excel.Workbooks.Add()
  $sheet = $book.Worksheets.Item(1)
  $sheet.Name = "Excel-Import-Template"
  $n = $lines.Count + 1
  $sheet.Range($sheet.Cells(1, 1), $sheet.Cells($n, 27)).NumberFormat = "@"
  $grid = New-Object 'object[,]' $n, 27
  for ($c = 0; $c -lt 27; $c++) { $grid[0, $c] = [string]$headers[$c] }
  for ($r = 0; $r -lt $lines.Count; $r++) {
    $cells = @($lines[$r])
    if ($cells.Count -ne 27) { throw "Row $($r + 1) has $($cells.Count) cells, not 27." }
    for ($c = 0; $c -lt 27; $c++) { $grid[($r + 1), $c] = [string]$cells[$c] }
  }
  $sheet.Range($sheet.Cells(1, 1), $sheet.Cells($n, 27)).Value2 = $grid
  $full = [System.IO.Path]::GetFullPath($Out)
  if (Test-Path -LiteralPath $full) { Remove-Item -LiteralPath $full -Force }
  $book.SaveAs($full, 56)  # 56 = xlExcel8, the .xls format of EIS's template
  $book.Close($false)
  Write-Output "Wrote $($lines.Count) rows to $full"
} finally {
  $excel.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null
}
