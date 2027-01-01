@echo off
setlocal
if "%~1"=="" (
 echo Drag your exported WebM onto this file.
 pause
 exit /b 1
)
where ffmpeg >nul 2>nul
if errorlevel 1 (
 echo Install FFmpeg with libx264 support and put ffmpeg.exe on PATH.
 echo https://ffmpeg.org/download.html
 pause
 exit /b 1
)
ffmpeg -hide_banner -n -i "%~f1" -map 0:v:0 -map 0:a:0? -vf "fps=30,format=yuv420p" -c:v libx264 -crf 18 -preset veryfast -c:a aac -b:a 160k -ar 48000 -movflags +faststart "%~dpn1-android.mp4"
if errorlevel 1 echo Conversion failed. A previous file with this name will not be overwritten.
pause
