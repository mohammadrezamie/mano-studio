param(
    [Parameter(Mandatory=$true)][ValidateSet('stable','beta')][string]$Channel,
    [Parameter(Mandatory=$true)][string]$ArtifactZip,
    [Parameter(Mandatory=$true)][string]$EvidenceDirectory,
    [switch]$ConfirmDisposableDisconnectedVm
)
$ErrorActionPreference = 'Stop'
if (!$ConfirmDisposableDisconnectedVm) { throw 'Use only a disposable disconnected standard-user VM.' }
$pins = @{
    stable = @{
        SetupName = 'ManoStudio-Setup-v1.0.1-x64.exe'
        ArtifactSha256 = '1013c2139447363c752f6bb506e38bde04e0700f0bdc060f71cd4605e05cc800'
        SetupSha256 = 'c32983187959a8613ccf6da0966198f4e8297c7f61e2a5fde9c22af32f3748f4'
        InstalledExecutableSha256 = '7f4f1e954e8f643a70aa130483f022dcea5701b3ee59e2c22294de7aab0af174'
        SourceCommit = '97905ab2076cb6f50e054976c91a199ecf20cad1'
        SourceTree = 'a4955f35a93b4422ff44e768e7018fa68a9bfa61'
    }
    beta = @{
        SetupName = 'ManoStudio-Setup-v1.1.0-beta.2-x64.exe'
        ArtifactSha256 = '87c88729349982514e923d0d018b7ec4bc4c32c7103e3aca0bbca7608ded9bd7'
        SetupSha256 = 'b6b5c28b2947e5ce77ba257ba962b17f63d038f3390f3b9f5e160fa07c8dfef9'
        InstalledExecutableSha256 = '0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7'
        SourceCommit = 'd4dde09205a9e6dd8f7a0c52aa32e425d7dfb3d9'
        SourceTree = '4b95dc9184072e8eda75de9a4e059e3e5fe31c1a'
    }
}
$selected = $pins[$Channel]
& (Join-Path $PSScriptRoot 'verify_disconnected_setup.ps1') @selected -ArtifactZip $ArtifactZip -EvidenceDirectory $EvidenceDirectory -RequireMissingRuntime -ConfirmDisposableDisconnectedVm
