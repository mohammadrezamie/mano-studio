# Mano Studio Privacy Policy

**Last updated: 14 December 2026.**

This notice covers the currently published Mano Studio Generation 2 Windows desktop application (Stable 1.0.1 and Beta 1.1.0-beta.3), an independent, MIT-licensed educational software project maintained in the [public repository](https://github.com/mohammadrezamie/mano-studio). It does not cover historical Python/Qt releases, development previews, or independently modified builds.

## Local application data

The application is designed for local, offline computer architecture learning, circuit simulation and RTL/assembly work. No Mano Studio account or cloud workspace is required. Source code entered into the editor, simulation inputs and results, circuit documents, and learning activities are processed locally. The workbench uses local WebView storage for preferences and may retain local workbench state or learning progress. Native Save As and export write files to locations selected by the user. Local data remains on the device unless the user chooses to share or synchronize it through other software.

The project does not operate a user analytics or advertising service for these desktop releases. The reviewed frontend configuration restricts external connections to local IPC; the reviewed Beta native updater has its network/package qualification gate disabled and no configured update endpoint. This is a description of the current application design and reviewed configuration, not a comprehensive measurement of all Windows or third-party network activity.

## Updates and external services

The current published releases are manual downloads. Automatic update installation is not enabled. Users can visit the official GitHub repository and Releases pages using their browser. GitHub handles those visits and downloads under its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

Future native update checks are intended to be opt-in and use only official release infrastructure. Such requests would disclose ordinary connection metadata (such as IP address and request information) to the service handling the request. Any activation of additional network functionality must be accompanied by updated documentation and user controls; this notice does not claim that feature has already shipped.

## Microsoft WebView2 and Windows

The offline installer includes the original Microsoft Edge WebView2 Evergreen Standalone Installer. Microsoft WebView2, Microsoft Edge Update, Windows and security services such as SmartScreen have their own diagnostic, update and security behavior, separate from Mano Studio. They may communicate with Microsoft, including required diagnostic data described in Microsoft's documentation. See the [Microsoft Privacy Statement](https://privacy.microsoft.com/privacystatement), [WebView2 privacy documentation](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy), and [Mano Studio's WebView2 distribution notice](docs/WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md). We do not promise that Windows or WebView2 never communicates over the network, and do not recommend disabling system security protections.

## Your choices and questions

You control the files you save and share. Removing application-local data or uninstalling the application may affect saved settings, learning progress or unsaved work; back up important documents first. Uninstallation does not necessarily remove exported files or shared Microsoft components. If you choose to report an issue on GitHub, remember that public issues are visible to others. Do not include private documents, credentials, or personal information in public reports. For questions about the application or this notice, use the [project issue tracker](https://github.com/mohammadrezamie/mano-studio/issues), or request a private contact route there without disclosing sensitive details.

Changes to the application's collection, transmission or retention behavior require a review of this notice before release. This notice does not grant third parties permission to collect data and does not imply a certification or endorsement by any code-signing provider.
