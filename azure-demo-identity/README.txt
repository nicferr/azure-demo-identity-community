AZURE DEMO IDENTITY 1.0.0
Community release for Microsoft Edge and Google Chrome

INSTALLATION
1. Extract the ZIP to a permanent local folder.
2. Open edge://extensions/ (Edge) or chrome://extensions/ (Chrome).
3. Enable Developer mode.
4. Select Load unpacked and choose the folder containing manifest.json.
5. Refresh any open Azure, Intune, or Entra tabs.

USAGE
Click the extension icon and enable Demo mode.
The default display name is Demo User and the default tenant is Demo Tenant.
Change these names and select Save settings.

Choose Full masking, Fake GUIDs, or Blur (3 px).
Subscription ID and Tenant ID / Directory ID masking can be controlled
independently. Mask all GUIDs includes other recognized GUID-shaped text.
For an ID that is not detected, add it under Add known IDs (optional)
and save the settings. Disable Demo mode to restore the normal view.

PRIVACY
The extension uses local browser storage and does not transmit data to
external services. Known identifiers are stored locally to recognize them
across pages. It changes visual presentation only, not the actual identity,
tenant, input values, permissions, or administrative operations.

Always inspect screenshots and recordings before sharing them. This is not
a comprehensive anonymization solution. Labels in other languages may
require the all-GUID mode or manual registration. Browser address bars,
native clipboard, exported files, images, and inaccessible content may
still expose original data.

Created by Nicola Ferrini. Released under the MIT License.
Independent community project; not affiliated with or endorsed by Microsoft.
