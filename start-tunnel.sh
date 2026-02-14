#!/bin/bash

# Start tunnel and show the public URL
echo "🚀 Starting tunnel for localhost:5173..."
echo ""
echo "Your public URL will appear below:"
echo ""

# Use localtunnel (no signup required)
npx -y localtunnel --port 5173

