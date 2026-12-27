on run argv
  set startDate to item 1 of argv
  set argCount to count of argv
  set outputChunks to {}
  tell application "MoneyMoney"
    repeat with idx from 2 to argCount
      set acc to item idx of argv
      set plistXml to export transactions from account acc from date startDate as "plist"
      set end of outputChunks to "===ACCOUNT===" & acc & linefeed & plistXml
    end repeat
  end tell
  set AppleScript's text item delimiters to linefeed
  set combinedOutput to outputChunks as text
  set AppleScript's text item delimiters to ""
  return combinedOutput
end run
