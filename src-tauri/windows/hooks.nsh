; ============================================================
; Vispectra installer (Windows): opening spectroscopy files from Explorer
; ============================================================
; Tauri's own file associations make the app the default for every
; extension they list, over the program that had it (OMNIC for .spa,
; Excel for .csv). These hooks are gentler:
;   - Vispectra is offered under "Open with" for every file it reads;
;   - it becomes the default only for spectroscopy extensions that no
;     program has (no default and no other "Open with" entry);
;   - uninstalling removes exactly that, and gives nothing back that was
;     not taken.
; The install is per user (installMode currentUser): all under HKCU.
; The app takes the file as its argument (src-tauri/src/lib.rs).
; vispectra:// links (vispectra://doi/10.5281/zenodo.N) open the app with
; the link as its argument: it downloads that deposit after asking.
; ============================================================

!define VISPECTRA_PROGID "Vispectra.Spectrum"

; Offered under "Open with".
!macro VISPECTRA_OPEN_WITH EXT
  WriteRegStr HKCU "Software\Classes\.${EXT}\OpenWithProgids" "${VISPECTRA_PROGID}" ""
  WriteRegStr HKCU "Software\Classes\Applications\${MAINBINARYNAME}.exe\SupportedTypes" ".${EXT}" ""
!macroend

; Offered, and the default if no program has the extension yet.
!macro VISPECTRA_CLAIM EXT
  Push $0
  Push $1
  ReadRegStr $0 HKCR ".${EXT}" ""
  EnumRegValue $1 HKCR ".${EXT}\OpenWithProgids" 0
  !insertmacro VISPECTRA_OPEN_WITH "${EXT}"
  ${If} $0 == ""
  ${AndIf} $1 == ""
    WriteRegStr HKCU "Software\Classes\.${EXT}" "" "${VISPECTRA_PROGID}"
  ${EndIf}
  Pop $1
  Pop $0
!macroend

; Undone: the "Open with" entry, and the default only if it is still ours.
!macro VISPECTRA_FORGET EXT
  Push $0
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "${VISPECTRA_PROGID}"
  DeleteRegKey /ifempty HKCU "Software\Classes\.${EXT}\OpenWithProgids"
  ReadRegStr $0 HKCU "Software\Classes\.${EXT}" ""
  ${If} $0 == "${VISPECTRA_PROGID}"
    DeleteRegValue HKCU "Software\Classes\.${EXT}" ""
  ${EndIf}
  DeleteRegKey /ifempty HKCU "Software\Classes\.${EXT}"
  Pop $0
!macroend

; The extensions: spectroscopy ones may be claimed; tables, text and
; OPUS's numbered ones (used by other programs too) are only offered.
!macro VISPECTRA_EACH CLAIM OFFER
  !insertmacro ${CLAIM} "jdx"
  !insertmacro ${CLAIM} "dx"
  !insertmacro ${CLAIM} "jcamp"
  !insertmacro ${CLAIM} "jcm"
  !insertmacro ${CLAIM} "spc"
  !insertmacro ${CLAIM} "spa"
  !insertmacro ${CLAIM} "spg"
  !insertmacro ${CLAIM} "kin"
  !insertmacro ${OFFER} "csv"
  !insertmacro ${OFFER} "tsv"
  !insertmacro ${OFFER} "txt"
  !insertmacro ${OFFER} "dat"
  !insertmacro ${OFFER} "asc"
  !insertmacro ${OFFER} "xy"
  !insertmacro ${OFFER} "prn"
  !insertmacro ${OFFER} "xlsx"
  !insertmacro ${OFFER} "0"
  !insertmacro ${OFFER} "1"
  !insertmacro ${OFFER} "2"
  !insertmacro ${OFFER} "3"
  !insertmacro ${OFFER} "4"
  !insertmacro ${OFFER} "5"
  !insertmacro ${OFFER} "6"
  !insertmacro ${OFFER} "7"
  !insertmacro ${OFFER} "8"
  !insertmacro ${OFFER} "9"
  !insertmacro ${OFFER} "000"
  !insertmacro ${OFFER} "001"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Classes\${VISPECTRA_PROGID}" "" "Spectrum (Vispectra)"
  WriteRegStr HKCU "Software\Classes\${VISPECTRA_PROGID}\DefaultIcon" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\",0"
  WriteRegStr HKCU "Software\Classes\${VISPECTRA_PROGID}\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
  WriteRegStr HKCU "Software\Classes\Applications\${MAINBINARYNAME}.exe" "FriendlyAppName" "Vispectra"
  WriteRegStr HKCU "Software\Classes\Applications\${MAINBINARYNAME}.exe\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
  !insertmacro VISPECTRA_EACH VISPECTRA_CLAIM VISPECTRA_OPEN_WITH
  ; vispectra:// links.
  WriteRegStr HKCU "Software\Classes\vispectra" "" "URL:Vispectra"
  WriteRegStr HKCU "Software\Classes\vispectra" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\vispectra\DefaultIcon" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\",0"
  WriteRegStr HKCU "Software\Classes\vispectra\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
  ; Explorer picks the change up now, not at the next sign-in.
  System::Call "shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro VISPECTRA_EACH VISPECTRA_FORGET VISPECTRA_FORGET
  DeleteRegKey HKCU "Software\Classes\${VISPECTRA_PROGID}"
  ; Ours only if it still opens this app.
  Push $0
  ReadRegStr $0 HKCU "Software\Classes\vispectra\shell\open\command" ""
  ${If} $0 == "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
    DeleteRegKey HKCU "Software\Classes\vispectra"
  ${EndIf}
  Pop $0
  DeleteRegKey HKCU "Software\Classes\Applications\${MAINBINARYNAME}.exe"
  System::Call "shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)"
!macroend
