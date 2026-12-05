param(
    [Parameter(Mandatory=$true)][string]$ArtifactDirectory,
    [Parameter(Mandatory=$true)][string]$EvidenceDirectory
)
$ErrorActionPreference = 'Stop'
$setup = Join-Path $ArtifactDirectory 'Mano Studio Gen2 Preview_0.2.0_x64-setup.exe'
$expectedSetup = 'ff173bb8f5114f9ff27e4ab9bfaccc0b944e5b6d6db5208e7b6600891e0e689b'
$expectedVendor = 'e5b687c6ac28691e4d367f2f697e702f387cac7d41c3eacb28a81af1661ad81b'
$extract = Join-Path $env:RUNNER_TEMP 'mano-exact-vendor-trust'
if (Test-Path -LiteralPath $extract) { throw 'Unexpected previous extraction path' }
function FileHash([string]$p) {
    return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()
}
if ((FileHash $setup) -ne $expectedSetup) { throw 'Wrong frozen Setup bytes' }

$seven = Get-Command 7z.exe -ErrorAction SilentlyContinue
$sevenPath = if ($seven) { $seven.Source } else { 'C:\Program Files\7-Zip\7z.exe' }
if (!(Test-Path -LiteralPath $sevenPath -PathType Leaf)) { throw '7-Zip is missing' }
& $sevenPath x -y "-o$extract" $setup '$TEMP/MicrosoftEdgeWebView2RuntimeInstaller.exe'
if ($LASTEXITCODE -ne 0) { throw 'Could not extract the frozen runtime without executing Setup' }
$path = Join-Path $extract '$TEMP/MicrosoftEdgeWebView2RuntimeInstaller.exe'
if ((Get-Item -LiteralPath $path).Length -ne 294666976 -or (FileHash $path) -ne $expectedVendor) {
    throw 'Wrong embedded Microsoft runtime bytes'
}

# Direct Microsoft Windows API. This tests vendor file trust only; no installer
# or mutated copy is executed, no registry/trust/network setting is changed.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class FrozenWinTrust {
    [StructLayout(LayoutKind.Sequential)]
    private struct FileInfo {
        public uint Size;
        public IntPtr FilePath;
        public IntPtr FileHandle;
        public IntPtr KnownSubject;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct TrustData {
        public uint Size;
        public IntPtr PolicyCallback;
        public IntPtr SIPClientData;
        public uint UIChoice;
        public uint RevocationChecks;
        public uint UnionChoice;
        public IntPtr File;
        public uint StateAction;
        public IntPtr StateData;
        public IntPtr URLReference;
        public uint ProviderFlags;
        public uint UIContext;
        public IntPtr SignatureSettings;
    }

    [DllImport("wintrust.dll", ExactSpelling=true, CharSet=CharSet.Unicode)]
    private static extern int WinVerifyTrust(IntPtr hwnd, ref Guid action, ref TrustData data);

    public static int Check(string path, bool cachedRevocation) {
        const uint CacheOnly = 0x1000;
        const uint NoRevocation = 0x10;
        const uint ChainExcludeRoot = 0x80;
        Guid action = new Guid("00AAC56B-CD44-11D0-8CC2-00C04FC295EE");
        FileInfo file = new FileInfo { Size = (uint)Marshal.SizeOf<FileInfo>() };
        file.FilePath = Marshal.StringToCoTaskMemUni(path);
        IntPtr filePtr = Marshal.AllocHGlobal(Marshal.SizeOf<FileInfo>());
        TrustData data = new TrustData {
            Size = (uint)Marshal.SizeOf<TrustData>(),
            UIChoice = 2,
            RevocationChecks = cachedRevocation ? 1u : 0u,
            UnionChoice = 1,
            File = filePtr,
            StateAction = 1,
            ProviderFlags = CacheOnly | (cachedRevocation ? ChainExcludeRoot : NoRevocation)
        };
        try {
            Marshal.StructureToPtr(file, filePtr, false);
            return WinVerifyTrust(new IntPtr(-1), ref action, ref data);
        } finally {
            if (data.StateData != IntPtr.Zero) {
                data.StateAction = 2;
                WinVerifyTrust(new IntPtr(-1), ref action, ref data);
            }
            Marshal.FreeHGlobal(filePtr);
            Marshal.FreeCoTaskMem(file.FilePath);
        }
    }
}
'@

function Hex([int]$code) { return '0x' + $code.ToString('x8') }
$vendorTrust = Hex ([FrozenWinTrust]::Check($path, $false))
$cachedRevocation = Hex ([FrozenWinTrust]::Check($path, $true))
$control = Join-Path $extract 'digest-negative-control.exe'
Copy-Item -LiteralPath $path -Destination $control
try {
    $stream = [System.IO.File]::Open($control, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite)
    try {
        # The source PE header ends at 1024. Flip one hashed payload byte,
        # not a PE checksum, security directory or certificate table byte.
        $stream.Position = 4096
        $original = $stream.ReadByte()
        if ($original -lt 0) { throw 'Digest control file unexpectedly truncated' }
        $stream.Position = 4096
        $stream.WriteByte([byte]($original -bxor 1))
    } finally { $stream.Dispose() }
    $controlTrust = Hex ([FrozenWinTrust]::Check($control, $false))
} finally { Remove-Item -LiteralPath $control -Force }

$report = [ordered]@{
    schema = 1
    setup_sha256 = $expectedSetup
    embedded_vendor_sha256 = $expectedVendor
    review_archive_id = 15785346769
    review_run_id = 47227635439
    windows_version = [System.Environment]::OSVersion.VersionString
    platform_case = 'hosted Windows Authenticode policy; no network retrieval or UI'
    trust_without_revocation = $vendorTrust
    trust_with_cached_revocation = $cachedRevocation
    modified_copy_negative_control = $controlTrust
    executed = $false
    public_release_approved = $false
}
$report | ConvertTo-Json | Write-Host
New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
$report | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'winverifytrust-review.json')
if ($vendorTrust -ne '0x00000000') { throw "Windows did not validate the exact vendor signature: $vendorTrust" }
if ($controlTrust -ne '0x80096010') { throw "The altered copy did not fail with TRUST_E_BAD_DIGEST: $controlTrust" }
if ($cachedRevocation -notin @('0x00000000', '0x800b010e', '0x80092012', '0x80092013')) {
    throw "Unexpected cached revocation policy status: $cachedRevocation"
}
if ($cachedRevocation -ne '0x00000000') {
    Write-Host 'Cached revocation unavailable; this is not a Windows revocation pass.'
}
