param(
  [string]$Destination = 'E:\codex\biospher-backups'
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path.TrimEnd('\')
$destinationPath = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\')
if ($destinationPath.Equals($repo, [System.StringComparison]::OrdinalIgnoreCase) -or
    $destinationPath.StartsWith(($repo + '\'), [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Choose an archive destination outside the project folder.'
}

New-Item -ItemType Directory -Path $destinationPath -Force | Out-Null
$archivePath = Join-Path $destinationPath ("biosphere-dental-{0}-project.zip" -f (Get-Date -Format 'yyyy-MM-dd'))
if (Test-Path -LiteralPath $archivePath) {
  throw "Archive already exists: $archivePath"
}

Add-Type -AssemblyName System.IO.Compression
$skipDirectories = @('.git', 'node_modules', 'dist', '.playwright-mcp')
$zipStream = [System.IO.File]::Open($archivePath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
$zip = [System.IO.Compression.ZipArchive]::new($zipStream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
$fileCount = 0

try {
  $files = Get-ChildItem -LiteralPath $repo -File -Recurse -Force | Sort-Object FullName
  foreach ($file in $files) {
    $relative = [System.IO.Path]::GetRelativePath($repo, $file.FullName)
    $parts = $relative -split '[\\/]'
    if (@($parts | Where-Object { $skipDirectories -contains $_ }).Count -gt 0) {
      continue
    }

    $entryName = $relative.Replace('\', '/')
    $entry = $zip.CreateEntry($entryName, [System.IO.Compression.CompressionLevel]::Fastest)
    $source = [System.IO.File]::OpenRead($file.FullName)
    $target = $entry.Open()
    try {
      $source.CopyTo($target, 1048576)
    }
    finally {
      $target.Dispose()
      $source.Dispose()
    }
    $fileCount++
  }
}
finally {
  $zip.Dispose()
  $zipStream.Dispose()
}

$archive = Get-Item -LiteralPath $archivePath
$checksum = Get-FileHash -LiteralPath $archivePath -Algorithm SHA256
[pscustomobject]@{
  Archive = $archive.FullName
  Files = $fileCount
  Bytes = $archive.Length
  Sha256 = $checksum.Hash
  Excluded = @('.git history', 'node_modules', 'dist build output', '.playwright-mcp cache')
} | ConvertTo-Json -Depth 3
