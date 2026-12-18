# Privacy and permissions

Azure Demo Identity is a local browser extension for visual masking during technical training, documentation, and presentations.

## Data processing

The extension reads visible portal labels, identifiers, descriptive attributes, and supported portal URLs to determine what should be masked. It replaces presentation text or applies visual styles. It does not modify the underlying account, tenant, subscription, permission assignments, link destinations, or actual input values.

The following information is kept in the browser's local extension storage:

- Display and tenant aliases.
- Demo mode and identifier masking preferences.
- Known subscription/tenant GUIDs, manually entered identifiers, and recognized truncated identifiers, which are used to recognize the same IDs across pages.

Recognized IDs are stored locally in their original form, not encrypted by the extension. The extension does not send this information to a server, use browser sync storage, collect credentials, or contain analytics or telemetry. Removing the extension removes its local extension storage. Reset restores settings, but does not purge automatically learned identifiers.

Fake GUIDs are deterministic visual pseudonyms, not cryptographic anonymization. In blur mode, the extension blurs a substitute GUID rather than intentionally blurring the actual identifier. Native tooltips use full masking, and read-only input controls use visual character masking. Browser copy operations can still copy an original value via portal controls.

## Requested permissions

- **storage:** stores preferences and recognized identifiers locally.
- **Site access:** the content scripts execute in the supported administration portals and selected Microsoft-hosted frames for embedded portal views. This is required to detect and modify their displayed text.

Supported top-level hosts:

- `portal.azure.com`, `preview.portal.azure.com`, `portal.azure.us`, `portal.azure.cn`
- `intune.microsoft.com`, `intune.microsoft.us`, `endpoint.microsoft.com`
- `entra.microsoft.com`, `entra.microsoft.us`, `entra.microsoftonline.cn`

Additional Microsoft-hosted embedded content patterns are defined in the extension's manifest:

- `*.portal.azure.com`, `*.portal.azure.us`, `*.portal.azure.cn`
- `*.hosting.portal.azure.net`, `*.hosting-ms.portal.azure.net`, `*.reactblade.portal.azure.net`
- `*.ext.azure.com`, `*.aad.azure.com`, `ad.azure.com`
- `*.entra.microsoft.com`, `*.entra.microsoft.us`, `*.intune.microsoft.com`, `*.intune.microsoft.us`

The identifier script checks that the top-level context is a supported portal. Related frames are included where the browser allows content-script injection. No unrestricted site access, remote code execution, or background telemetry service is requested.

## Limitations

This extension provides visual pseudonymization, not a security boundary or general anonymization guarantee. Inaccessible frames or components, custom editors, canvas content, images, editable fields, browser address bars, clipboard data, native exports, and developer tools may expose original data. Portal redesigns may also change how fields are recognized, and original data can briefly appear while a page loads.

Always inspect the content before capturing or publishing it. Avoid opening sensitive account menus or copying original values during a live demonstration. Do not send unredacted diagnostic reports to the public repository.
