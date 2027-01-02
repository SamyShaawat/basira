; Added to electron-builder's NSIS script, whose templates call these macros.
; Installs for the current user only, without administrator rights, and asks about the desktop
; shortcut, which electron-builder can only switch on or off for everybody.

!ifndef BUILD_UNINSTALLER
  Var desktopShortcutWanted
  Var desktopShortcutCheckbox
!endif

; No question "for me or for everybody".
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; Ticked on a first installation. Over an installation it shows what the user has, so that an
; update, silent or not, keeps that choice.
!macro customInit
  ; Also with /allusers on the command line: never for everybody, never elevated.
  !insertmacro setInstallModePerUser
  StrCpy $hasPerMachineInstallation "0"
  StrCpy $desktopShortcutWanted ${BST_CHECKED}
  ${If} $perUserInstallationFolder != ""
  ${AndIfNot} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
    StrCpy $desktopShortcutWanted ${BST_UNCHECKED}
  ${EndIf}
!macroend

!macro customPageAfterChangeDir
  Page custom desktopShortcutPage desktopShortcutPageLeave

  Function desktopShortcutPage
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "Shortcuts" "Choose where Basira appears."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 24u "Basira is added to the Start menu. It can also have an icon on the desktop."
    Pop $0
    ${NSD_CreateCheckbox} 0 32u 100% 12u "Create a desktop shortcut"
    Pop $desktopShortcutCheckbox
    ${NSD_SetState} $desktopShortcutCheckbox $desktopShortcutWanted
    nsDialogs::Show
  FunctionEnd

  Function desktopShortcutPageLeave
    ${NSD_GetState} $desktopShortcutCheckbox $desktopShortcutWanted
  FunctionEnd
!macroend

!macro customInstall
  ${If} $desktopShortcutWanted == ${BST_CHECKED}
  ${AndIfNot} ${isNoDesktopShortcut}
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${Else}
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
  ${EndIf}
  ClearErrors
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ; electron-builder keeps a copy of the installer for its updater. Basira has none.
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  RMDir "$LOCALAPPDATA\basira-updater"
!macroend

; An update runs the old uninstaller too: the shortcut stays then.
!macro customUnInstall
  ${IfNot} ${isUpdated}
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
  ${EndIf}
!macroend

!macro customUnWelcomePage
  !define MUI_WELCOMEPAGE_TEXT "Basira will be removed from this computer.$\r$\n$\r$\nYour settings and saved API keys stay in this folder:$\r$\n$APPDATA\Basira$\r$\n$\r$\nDelete that folder too if you want them removed."
  !insertmacro MUI_UNPAGE_WELCOME
!macroend
