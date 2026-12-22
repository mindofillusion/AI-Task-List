$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName UIAutomationClient
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$element = [System.Windows.Automation.AutomationElement]
$type = [System.Windows.Automation.ControlType]
$scope = [System.Windows.Automation.TreeScope]
$cache = [System.Windows.Automation.CacheRequest]::new()
foreach ($property in @($element::NameProperty,$element::ClassNameProperty,$element::ControlTypeProperty)) {
  $cache.Add($property)
}
$conditions = foreach ($kind in @($type::Document,$type::Button,$type::StatusBar,$type::ListItem)) {
  [System.Windows.Automation.PropertyCondition]::new($element::ControlTypeProperty,$kind)
}
$filter = [System.Windows.Automation.OrCondition]::new([System.Windows.Automation.Condition[]]$conditions)
function Test-UnreadLabel([string]$label, [string]$title) {
  # The accessible list item concatenates badges and title without a separator.
  if (!$title -or !$label.EndsWith($title, [StringComparison]::Ordinal)) { return $false }
  $badges = $label.Substring(0, $label.Length - $title.Length)
  return $badges -match '(^|\s)(Non\s+lu|Unread)\s*$'
}
function Read-TaskSidebar {
  $window = Get-Process -Name ChatGPT,Codex -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  if (!$window) { return }
  $root = $element::FromHandle($window.MainWindowHandle)
  $cache.Push()
  try { $nodes = $root.FindAll($scope::Descendants,$filter) } finally { $cache.Pop() }
  $current = $null
  $picker = @()
  $rows = @()
  for ($i=0; $i -lt $nodes.Count; $i++) {
    $item = $nodes[$i].Cached
    if ($item.ControlType -eq $type::Document) {
      if ($current) { break }
      $current = $item.Name
    }
    if ($item.ControlType -ne $type::Button) { continue }
    if ($item.Name -match '^(S.lectionner le mod.le ChatGPT|Select ChatGPT model|Select model)$') {
      $picker = @($nodes[$i].FindAll($scope::Children,[System.Windows.Automation.Condition]::TrueCondition) |
        ForEach-Object { $_.Current.Name.Trim() } | Where-Object { $_ })
    }
    if ($item.ClassName -notmatch '(^| )sidebar-item( |$)' -or !$item.Name -or $i -lt 1 -or
        $nodes[$i-1].Cached.ControlType -ne $type::ListItem -or $i+1 -ge $nodes.Count) { continue }
    $next = $nodes[$i+1].Cached
    if ($next.ControlType -eq $type::StatusBar) {
      if ($next.Name -match '^(En cours|In progress|Running|Working)$') { $state = 'inProgress' }
      elseif ($next.Name -match '^(Non lu|Unread|Completed . unread|Termin. . non lu)$') { $state = 'completedUnread' }
      else { continue }
    } elseif (Test-UnreadLabel $nodes[$i-1].Cached.Name $item.Name) {
      $state = 'completedUnread'
    } elseif ($next.Name -match '^(D.s.pingler|.pingler|Archiver|Pin chat|Unpin chat|Archive chat|Chat options|Options du chat)') {
      $state = 'idle'
    } else { continue }
    $rows += @{title=$item.Name;state=$state}
  }
  foreach ($row in $rows) {
    if ($row.title -ceq $current -and $row.state -eq 'inProgress' -and $picker.Count -ge 1 -and
        $picker[0] -match '^(GPT[- ]?)?\d+(\.\d+)?([ -][a-zA-Z0-9]+)*$') {
      $row.model = $picker[0]
      if ($picker.Count -gt 1 -and $picker[1] -match '^[\p{L} -]{2,30}$') { $row.effort = $picker[1] }
    }
    $row
  }
}
if ($MyInvocation.InvocationName -eq '.') { return }
while ($null -ne [Console]::ReadLine()) {
  try { [Console]::WriteLine((ConvertTo-Json -Compress -InputObject @(Read-TaskSidebar))) }
  catch { [Console]::WriteLine('[]') }
}
