$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-Location (Join-Path $PSScriptRoot '..')
$account = 'Sn3h4DEV'
$headers = @{ 'User-Agent' = 'Sn3h4DEV-profile' }
if ($env:GITHUB_TOKEN) { $headers.Authorization = "Bearer $env:GITHUB_TOKEN" }
function GitHub($path) { Invoke-RestMethod "https://api.github.com/$path" -Headers $headers }
function CountIssues($query) {
    $result = GitHub ("search/issues?q=" + [uri]::EscapeDataString($query))
    if ($result.incomplete_results) { throw "Incomplete search for $query" }
    [int]$result.total_count
}

$page = (Invoke-WebRequest -UseBasicParsing "https://github.com/users/$account/contributions").Content
$counts = @{}
foreach ($tip in [regex]::Matches($page, 'for="([^"]+)"[^>]*>(No|[\d,]+) contributions? on')) {
    $counts[$tip.Groups[1].Value] = if ($tip.Groups[2].Value -eq 'No') { 0 } else { [int]($tip.Groups[2].Value.Replace(',', '')) }
}
$days = foreach ($cell in [regex]::Matches($page, '<td\b[^>]*data-date="[^"]+"[^>]*>')) {
    $id = [regex]::Match($cell.Value, '\bid="([^"]+)"').Groups[1].Value
    if (!$counts.ContainsKey($id)) { throw "Missing count for $id" }
    [ordered]@{
        date = [regex]::Match($cell.Value, 'data-date="([\d-]+)"').Groups[1].Value
        count = $counts[$id]
        level = [int]([regex]::Match($cell.Value, 'data-level="([0-4])"').Groups[1].Value)
    }
}
$repos = GitHub "users/$account/repos?per_page=100"
if ($repos.Count -ge 100) { throw 'Repository listing needs pagination' }
$cards = foreach ($slug in 'Dokploy/dokploy','coollabsio/coolify') {
    $repo = GitHub "repos/$slug"
    [ordered]@{ slug=$slug; language=$repo.language; stars=$repo.stargazers_count; merged=(CountIssues "repo:$slug author:$account is:pr is:merged") }
}
$languages = @{}
foreach ($repo in $repos) {
    if ($repo.fork) { continue }
    $bytes = GitHub "repos/$($repo.full_name)/languages"
    foreach ($item in $bytes.psobject.Properties) { $languages[$item.Name] += [long]$item.Value }
}
$data = [ordered]@{
    account=$account; days=@($days | Sort-Object { $_.date }); cards=@($cards); languages=$languages
    repositories=$repos.Count; pulls=(CountIssues "author:$account is:pr"); merged=(CountIssues "author:$account is:pr is:merged")
    reviewed=(CountIssues "reviewed-by:$account is:pr"); issues=(CountIssues "author:$account is:issue")
}
$tempPath = [IO.Path]::GetTempFileName()
try {
    [IO.File]::WriteAllText($tempPath, ($data | ConvertTo-Json -Depth 6))
    node scripts/build.cjs $tempPath
    if ($LASTEXITCODE) { throw 'Profile build failed' }
} finally { Remove-Item -LiteralPath $tempPath }

