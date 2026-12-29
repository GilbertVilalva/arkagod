param(
  [string]$Message = ""
)

$ErrorActionPreference = 'Stop'

git add -A
$status = git status --porcelain
if (-not $status) {
  Write-Host "Nada novo para enviar ao GitHub." -ForegroundColor Yellow
  exit 0
}

if ([string]::IsNullOrWhiteSpace($Message)) {
  $stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
  $Message = "chore(arkagod): sync update ($stamp)"
}

git commit -m $Message
git push -u origin main
Write-Host "Alteracoes enviadas com sucesso para origin/main!" -ForegroundColor Green
