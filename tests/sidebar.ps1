$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../collector/sidebar.ps1')
if (!(Test-UnreadLabel "Chat $([char]233)pingl$([char]233) Non luArchitecture" 'Architecture')) { throw 'Pinned FR' }
if (!(Test-UnreadLabel 'Pinned chat UnreadExample' 'Example')) { throw 'Pinned EN' }
if (!(Test-UnreadLabel 'Non luExemple' 'Exemple')) { throw 'Recent FR' }
if (Test-UnreadLabel 'Pinned chat Unread notes' 'Unread notes') { throw 'Title alone' }
if (Test-UnreadLabel 'Pinned chatExample' 'Example') { throw 'Read' }
