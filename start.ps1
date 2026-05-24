# Start both ticket-box-api and ticket-box-ui in separate terminal windows
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Start-Process powershell -ArgumentList "-NoExit", "-Command",
    "Set-Location '$root\ticket-box-api'; .\venv\Scripts\uvicorn main:app --reload --port 8000"

Start-Process powershell -ArgumentList "-NoExit", "-Command",
    "Set-Location '$root\ticket-box-ui'; npm run dev"
