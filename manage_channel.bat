@echo off
set PYTHON_PATH="C:\Users\Asim\AppData\Local\Programs\Python\Python312\python.exe"
if exist %PYTHON_PATH% (
    %PYTHON_PATH% "%~dp0channel_manager.py" %*
) else (
    python "%~dp0channel_manager.py" %*
)
