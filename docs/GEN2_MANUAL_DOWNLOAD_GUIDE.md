# Gen 2 manual download recovery

When the installed Windows x64 NSIS Stable or Beta build does not pass the native readiness gates, the Update Center displays the fixed official download documentation URL and identifies the installed channel. The card does not claim that a newer release exists. It does not retrieve a feed, launch a browser, download a file, or enable installation. The user can explicitly copy the address or select it manually if clipboard access is denied. It is not shown for browser previews, unsupported targets, malformed versions, or ready installations.

The guide recommends the full offline Setup of the installed channel, saving work, backing up projects and settings, verifying SHA-256, and keeping Windows protections enabled. It never uses an address supplied by update metadata. The native readiness gates remain authoritative. The frontend version range matches native unsigned 32-bit components and rejects trailing line breaks; unavailable replies require an explicit null update.

Regression coverage: English/Persian UI, both channels, clipboard success and denial, no background requests or update IPC, malformed status and version range boundaries. Browser and native qualification remain subject to the actual CI results. This is not a release approval, signing approval, or evidence of installed Windows behavior.

Related: #412, #781, #783. Graphify was consulted for the release monitor work; its main-branch snapshot does not contain this forward-branch component, so the exact branch source was inspected directly.
