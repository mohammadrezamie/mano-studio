# Draft WebView2 user notice — review only

## English

Mano Studio uses Microsoft Edge WebView2. It includes Microsoft Defender SmartScreen and collects and sends end-user information to Microsoft as described in Microsoft's Privacy Statement and Microsoft Edge Privacy Whitepaper. The underlying runtime may independently check for, download and install its own updates. Mano Studio's core workspaces operate locally. Windows 7/8.1 are not supported application targets. Mano Studio is independent of Microsoft.

Privacy references: https://aka.ms/privacy and https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper#smartscreen.

## UI integration contract

The bilingual UI uses an equivalent Persian disclosure (actual application source may contain localized UI strings; repository documentation remains English). Show the notice before first use, retain it in About/help, and present the full applicable terms. Provide explicit acceptance and decline actions; no prechecked agreement, no implied acceptance from opening a link or installing an archive, and no removal of existing data on decline. In the native Setup review, qualify the actual NSIS license page and reject/cancel paths; silent or updater-driven execution needs its own demonstrated prior-agreement handling. No user or publisher acceptance is asserted by this draft.
