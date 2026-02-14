#!/bin/bash

echo "🔍 Getting tunnel URL..."
echo ""

# Kill any existing tunnels
pkill -f "localtunnel" 2>/dev/null
sleep 1

# Start tunnel and capture URL
echo "Starting tunnel... (this will show your public URL)"
echo ""
npx -y localtunnel --port 5173 2>&1 | tee /tmp/tunnel-output.log &
TUNNEL_PID=$!

# Wait a bit for tunnel to start
sleep 5

# Try to extract URL from output
if [ -f /tmp/tunnel-output.log ]; then
    URL=$(grep -i "your url is\|https://" /tmp/tunnel-output.log | head -1 | grep -o "https://[^ ]*" | head -1)
    if [ ! -z "$URL" ]; then
        echo ""
        echo "✅ Your tunnel URL is:"
        echo "   $URL"
        echo ""
        echo "Keep this terminal open to keep the tunnel active."
    else
        echo ""
        echo "⚠️  Tunnel is starting. Check the output above for your URL."
        echo "   It will look like: https://random-name.loca.lt"
        echo ""
        echo "Or check the tunnel process output directly."
    fi
else
    echo "⚠️  Tunnel is running but URL not captured yet."
    echo "   Check the terminal output for: 'your url is: https://...'"
fi

