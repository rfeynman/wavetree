#!/bin/zsh
cd "$(dirname "$0")"
python3 build_local.py
(sleep 0.8 && open "http://localhost:8080/iphone-preview.html") &
python3 dev_server.py 8080
