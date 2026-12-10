$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    dotnet restore WebConsole.sln --packages "$PSScriptRoot/.nuget/packages"
    if ($LASTEXITCODE -ne 0) { throw 'Backend restore failed.' }
    dotnet test WebConsole.sln --no-restore --logger trx
    if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed.' }
    Push-Location sms-frontend
    try {
        npm ci
        if ($LASTEXITCODE -ne 0) { throw 'Frontend install failed.' }
        npm test
        if ($LASTEXITCODE -ne 0) { throw 'Frontend tests failed.' }
        npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
        npm audit --audit-level=moderate
        if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency audit failed.' }
    } finally { Pop-Location }
} finally { Pop-Location }
