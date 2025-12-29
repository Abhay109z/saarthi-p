#!/bin/bash
echo "Killing process on port 5000..."

PID=$(lsof -ti:5000)

if [ -z "$PID" ]; then
    echo "No process found on port 5000"
else
    echo "Found process $PID, killing it..."
    kill -9 $PID
    sleep 1
    echo "Process killed. Port 5000 is now free."
fi
