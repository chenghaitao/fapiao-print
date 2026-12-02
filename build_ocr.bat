@echo off
chcp 65001 >nul
REM 发票酱 桌面 exe 编译脚本（OCR 版，含 PP-OCRv6）
REM Locate MSVC env (VS 2022/2026, Community/BuildTools, x86 or x64 install dir)
set "VCVARS="
for %%P in (
  "C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
  "C:\Program Files\Microsoft Visual Studio\18\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
  "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat"
  "C:\Program Files\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
  "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
) do if not defined VCVARS if exist %%~P set "VCVARS=%%~P"
if not defined VCVARS (
  echo MSVC vcvars64.bat not found. Install Visual Studio Build Tools with the C++ workload and retry.
  exit /b 1
)
call "%VCVARS%" >nul 2>&1
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
if exist "C:\Program Files\LLVM\bin\libclang.dll" (
	set "LIBCLANG_PATH=C:\Program Files\LLVM\bin"
	set "PATH=C:\Program Files\LLVM\bin;%PATH%"
)
if not defined LIBCLANG_PATH (
	echo LLVM/libclang not found. Install LLVM and retry.
	exit /b 1
)
cd /D "%~dp0"
echo [1/3] npm install ...
call npm install
if %ERRORLEVEL% NEQ 0 goto :npm_install_failed
echo [2/3] tauri build --features ocr (release) ...
call npm run build:ocr
if %ERRORLEVEL% NEQ 0 goto :tauri_build_failed
echo [3/3] pack OCR portable zip ...
call node scripts/pack-portable.js ocr
if %ERRORLEVEL% NEQ 0 goto :pack_failed
echo BUILD_DONE
exit /b 0

:npm_install_failed
echo npm install FAILED
exit /b 1

:tauri_build_failed
echo tauri build FAILED
exit /b 1

:pack_failed
echo portable zip packing FAILED
exit /b 1
