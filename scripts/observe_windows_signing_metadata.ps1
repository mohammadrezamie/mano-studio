# Read-only PE resource and Authenticode observation. Never execute the input.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Binary
)
$ErrorActionPreference = 'Stop'
$item = Get-Item -LiteralPath $Binary
if ($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Expected a regular local executable'
}
$before = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
$size = $item.Length
$v = [Diagnostics.FileVersionInfo]::GetVersionInfo($item.FullName)
$s = Get-AuthenticodeSignature -LiteralPath $item.FullName
$cert = $s.SignerCertificate
$timestamp = $s.TimeStamperCertificate
$report = [ordered]@{
    sha256 = $before
    bytes = $size
    product_name = [string]$v.ProductName
    product_version = [string]$v.ProductVersion
    file_version = [string]$v.FileVersion
    company_name = [string]$v.CompanyName
    original_filename = [string]$v.OriginalFilename
    internal_name = [string]$v.InternalName
    file_description = [string]$v.FileDescription
    legal_copyright = [string]$v.LegalCopyright
    language = [string]$v.Language
    file_version_parts = @($v.FileMajorPart, $v.FileMinorPart, $v.FileBuildPart, $v.FilePrivatePart)
    product_version_parts = @($v.ProductMajorPart, $v.ProductMinorPart, $v.ProductBuildPart, $v.ProductPrivatePart)
    authenticode_status = $s.Status.ToString()
    signer_subject = $(if ($cert) { $cert.Subject } else { $null })
    signer_sha256 = $(if ($cert) { $cert.GetCertHashString([Security.Cryptography.HashAlgorithmName]::SHA256).ToLowerInvariant() } else { $null })
    timestamp_subject = $(if ($timestamp) { $timestamp.Subject } else { $null })
}
$after = Get-Item -LiteralPath $item.FullName
if ($after.Length -ne $size -or (Get-FileHash -LiteralPath $after.FullName -Algorithm SHA256).Hash.ToLowerInvariant() -cne $before) {
    throw 'Executable changed during observation'
}
$report | ConvertTo-Json -Depth 5 -Compress
