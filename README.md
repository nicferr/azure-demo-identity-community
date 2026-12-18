# Azure Demo Identity

A browser extension for trainers, speakers, Microsoft MVPs, and technical writers who want cleaner, more private screenshots and demonstrations of Microsoft administration portals.

Replace visible account and tenant names and mask identifiers without changing the account, directory, subscriptions, permissions, or administrative operations behind the portal.

**Community release: v1.0.0** · Microsoft Edge and Google Chrome · MIT license

## Supported portals

| Portal | URL |
| --- | --- |
| Microsoft Azure Portal | https://portal.azure.com |
| Microsoft Intune admin center | https://intune.microsoft.com |
| Microsoft Entra admin center | https://entra.microsoft.com |

The extension also covers selected preview, sovereign cloud, and Microsoft-hosted embedded portal components. See [Privacy and permissions](PRIVACY.md) for details. Compatibility with every portal variant is not guaranteed.

## Features

- Configurable display name and tenant name, with neutral defaults of **Demo User** and **Demo Tenant**.
- A single switch to enable or disable demo mode.
- Independent controls for subscription IDs and tenant/directory IDs.
- Optional masking of all recognized GUID-shaped text, including application IDs and object IDs.
- Automatic ID recognition and optional manual registration of known IDs.
- Stable fake GUIDs across occurrences, with three masking modes.
- Support for dynamic portal content, supported embedded frames, and accessible shadow DOM.
- Local settings with no external telemetry or data transmission.

### Masking modes

| Mode | Example / behavior |
| --- | --- |
| Full masking | `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` |
| Fake GUIDs | `11111111-2222-4333-8444-555555555555` (illustrative example) |
| Blur (3 px) | A blurred fake GUID, rather than a blurred authentic ID |

The selected mode applies to identifier masking, not the two customizable header names. Native tooltips use full masking in blur mode. Read-only controls use visual character masking without changing their real values.

## Screenshots

### Azure Portal — Subscription ID masking

![Azure Portal showing blurred subscription and parent management group identifiers](docs/images/azure-subscription-masking.webp)

The subscription and parent management group identifiers are visually obscured during a demonstration.

### Microsoft Entra — Tenant ID masking

![Microsoft Entra admin center showing a blurred tenant identifier](docs/images/entra-tenant-masking.webp)

The tenant identifier is obscured while the rest of the tenant overview remains visible.

The examples use a customized demonstration identity and blur mode. The extension's default aliases are Demo User and Demo Tenant.

## Portal language support

> **Automatic label recognition is optimized for English-language portals.** If you use Azure, Intune, or Entra in another language, enable **Mask all GUIDs** to mask recognizable GUID-shaped text regardless of the labels displayed in the interface. You can also add specific subscription or tenant IDs manually under **Add known IDs (optional)**.

The extension interface and documentation are in English. As with all masking modes, verify the displayed content before sharing screenshots or recordings.


## Installation

The extension is distributed as an unpacked Manifest V3 extension. No build step or external package is required for installation.

1. Open the **Releases** section of this GitHub repository and download `Azure-Demo-Identity-v1.0.0.zip` (or the latest version's installable ZIP).
2. Extract the archive to a permanent local folder.
3. In Microsoft Edge, open `edge://extensions/`. In Google Chrome, open `chrome://extensions/`.
4. Enable **Developer mode**.
5. Select **Load unpacked** and choose the extracted `azure-demo-identity` folder containing `manifest.json`.
6. Refresh any open Azure, Intune, or Entra tabs.
7. Optionally pin Azure Demo Identity to the browser toolbar.

Alternatively, download or clone the source repository and load its `azure-demo-identity` subfolder directly. Only one copy of this extension should be enabled at a time.

For updates, extract the new package into the existing extension folder, reload the extension on its management page, and refresh the open portal tabs. A managed workplace browser may restrict developer mode or unpacked extensions.

## Usage

1. Open a supported Microsoft portal and click the Azure Demo Identity toolbar icon.
2. Enable **Demo mode**.
3. Enter the desired display name and tenant name, then select **Save settings**.
4. Choose **Full masking**, **Fake GUIDs**, or **Blur (3 px)**.
5. Enable the identifier categories you want to mask. **Mask all GUIDs** overrides the category-based selection for recognizable GUID-shaped text.
6. If a subscription or tenant ID is not detected, expand **Add known IDs (optional)**, enter the complete GUID, and save the settings.
7. Disable demo mode to restore the normal view.

The demo switch and identifier options save automatically; the name fields and manual ID lists are saved with the Save settings button. The Reset button restores the default configuration.

## Privacy and limitations

This is a presentation aid, not a data-loss prevention or anonymization system.

- It does not change Microsoft identities, permissions, links, input values, or network requests.
- Settings and recognized identifiers are stored in the browser's local extension storage. There is no backend, telemetry, credential collection, or external data transmission.
- Automatic category detection primarily recognizes English labels, known IDs, and portal resource paths. For other interface languages, enable **Mask all GUIDs** or register specific IDs manually; see [Portal language support](#portal-language-support).
- The browser address bar, native clipboard, exported files, developer tools, images, inaccessible content, and fields outside the supported interface can retain authentic values. Non-header email addresses, domain names, and account details elsewhere in the portal are not comprehensively masked.
- A portal update can alter the HTML and affect detection. Brief exposure during loading is also possible.

Always inspect a screenshot or recording before sharing it. For additional details, read [PRIVACY.md](PRIVACY.md).

## Development

The unpacked extension is in `azure-demo-identity/`. It uses plain JavaScript, HTML, and CSS and does not require bundling.

```text
azure-demo-identity/
  manifest.json
  content.js
  content.css
  id-core.js
  id-mask.js
  popup.html
  popup.css
  popup.js
  icons/
tests/
docs/images/
package.json
README.md
CHANGELOG.md
PRIVACY.md
CONTRIBUTING.md
LICENSE
```

With Node.js 18 or later installed, run the dependency-free regression tests from the repository root:

```sh
npm test
```

The tests cover identifier recognition, masking and restoration, dynamic content, embedded-frame checks, simulated shadow DOM, blur, and header identity replacement. They use simulated DOM environments and are not a substitute for testing on authenticated live portals.

## Contributing

Issues, feedback, and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines. Never include real tenant IDs, subscription IDs, account details, tokens, or unredacted screenshots in public reports.

## Author and license

Created by **Nicola Ferrini** for the technical training community.

This project is released under the [MIT License](LICENSE).

Azure Demo Identity is an independent community project. It is not affiliated with, sponsored by, or endorsed by Microsoft. Microsoft product names are used only to identify compatible services.
