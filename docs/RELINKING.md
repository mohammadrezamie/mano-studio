# Qt / PySide replacement and relinking guide

This guide documents the dynamic-library replacement path for the Windows x64 Mano Studio distribution. It is intended for recipients exercising the rights that accompany the Qt and Qt for Python LGPL components.

## What is dynamically linked

Mano Studio is an MIT-licensed Python application. Its Windows build contains separately loadable PySide6 extension modules and Qt shared libraries under `ManoStudio/_internal`; it does not statically link Qt into the application executable. The exact module inventory and binary hashes are recorded in the release evidence and the corresponding-source archive.

The Qt 6.12.1 and PySide6 6.12.0 source archives, the PySide patch, upstream checksums, build inputs, CMake configuration and reproducible GitHub Actions recipes are intended to accompany the corresponding public release. The review-only archive is not a substitute for the final source asset; the final release must link the exact matching source bundle.

## Rebuild and replace

1. Download the matching release's corresponding-source archive and verify its SHA-256 checksum.
2. Extract the archive and inspect `MANIFEST.json`. It pins the upstream Qt/PySide source archives, their checksums, the build recipe commits and the application source commit.
3. Use the included Qt and PySide build recipes with the pinned versions and an x64 MSVC toolchain. Apply the included `pyside6-optional-designer.patch` exactly as recorded. Do not mix Qt or PySide versions or architectures.
4. Build Qt 6.12.1 shared libraries and PySide6 6.12.0 bindings against that Qt prefix. Retain the build output and checksums so the replacement files can be compared with the release inventory.
5. Back up the installed `ManoStudio` directory. Replace the matching Qt DLLs and PySide `.pyd` modules in `ManoStudio/_internal` with the compatible rebuilt files, preserving the directory layout. Do not replace unrelated Python runtime files or the application executable.
6. Ensure the Microsoft Visual C++ x64 Runtime 14.51.36247.0 or newer is installed. Mano Studio does not redistribute those Microsoft runtime DLLs; Setup checks the system prerequisite and links to Microsoft's official download if it is missing.
7. Launch `ManoStudio.exe` and run the packaged smoke check (`ManoStudio.exe --smoke-test`) on the target Windows x64 system. Keep the modified libraries and their hashes with the test result.

The user must be able to run the application with compatible modified Qt/PySide libraries. A successful build alone is not proof: test the replaced runtime on the intended Windows target and preserve the evidence.

## License and notices

- Mano Studio application source: MIT; see [LICENSE](../LICENSE).
- Qt and Qt for Python/PySide6: the applicable upstream LGPLv3/GPLv3 and component-specific third-party licenses; see the installed `third-party-notices` directory and the source bundle.
- Microsoft Visual C++ Runtime: not bundled. The user obtains it directly from [Microsoft's latest supported downloads](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/). Microsoft's redistribution terms restrict redistribution to licensed Visual Studio users.

This guide is technical information, not legal advice. Check the exact license files and module list shipped with the release; Qt has modules that are GPL-only and must not be treated as LGPL components.
