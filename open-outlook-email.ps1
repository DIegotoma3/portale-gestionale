param(
    [string]$PdfPath,
    [string]$PdfPathsJson,
    [string]$Subject,
    [string]$Body,
    [string]$To
)

try {
    $attachments = @()

    # Compatibilità con il report visite già funzionante
    if ($PdfPath) {
        $attachments += $PdfPath
    }

    # Allegati multipli per i preventivi
    if ($PdfPathsJson) {
        $attachments += @(ConvertFrom-Json $PdfPathsJson)
    }

    foreach ($file in $attachments) {
        if (!(Test-Path $file)) {
            throw "Il file PDF non esiste: $file"
        }
    }

    $outlook = New-Object -ComObject Outlook.Application
    $mail = $outlook.CreateItem(0)

    $mail.Subject = $Subject
    $mail.Body = $Body

    if ($To) {
        $mail.To = $To
    }

   foreach ($file in $attachments) {
    $absolutePath = [System.IO.Path]::GetFullPath($file)
    $mail.Attachments.Add($absolutePath, 1) | Out-Null
}

    $mail.Display()

} catch {
    Write-Error "ERRORE: $($_.Exception.Message) - RIGA: $($_.InvocationInfo.ScriptLineNumber) - ISTRUZIONE: $($_.InvocationInfo.Line)"
    exit 1
}