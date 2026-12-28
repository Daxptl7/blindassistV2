# BlindAssist React Native Companion (`mobile-app`)

Accessible Expo SDK 58 / React Native frontend with iOS 26 Liquid Glass & cross-platform Blur UI for controlling the BlindAssist Raspberry Pi terminal over local Wi-Fi (`gateway/` Option A API).

## Quick Start

1. Install dependencies (from `mobile-app/`):
   ```bash
   npm install
   npx expo install expo-glass-effect expo-blur expo-linear-gradient
   ```

2. Start the BlindAssist terminal and web gateway on the Raspberry Pi (from `blindterminalv2/`):
   ```bash
   BLINDASSIST_IPC_ENABLED=1 .venv/bin/python main.py
   ```
   In a second terminal:
   ```bash
   .venv/bin/python -m gateway.server --create-admin admin
   .venv/bin/python -m gateway.server --pair-code
   .venv/bin/python -m gateway.server --web --host 0.0.0.0 --port 8765
   ```

3. Run the React Native app on your computer:
   ```bash
   cd mobile-app
   npm run typecheck
   npx expo start -c
   ```
   Open in Expo Go on the **same Wi-Fi network**, enter `http://<YOUR_PI_LAN_IP>:8765`, and pair using the 8-character code or your admin login.

## Included Screens
- **Connect**: Reachability test (`GET /api/v1/health`), 1-time code pairing (`POST /api/v1/pairing/claim`), and Admin bootstrap/login (`POST /api/v1/auth/register`, `POST /api/v1/auth/login`).
- **Control**: Live terminal status (`WS /api/v1/ws`), active mode stop (`POST /api/v1/commands/{id}/cancel`), Public/Private session toggle, spoken output (`expo-speech`), camera mode timer ring, and active device mode controls (`capabilities` filtered to enabled Pi modes).
- **Interact**: Remote prompts for AI Q&A (Mode 3), Translation (Mode 4), Math Solver (Mode 9), OCR Scan (Mode 1), and GPS Navigation (Mode 7).
- **Books**: Upload `.txt`/`.md` textbooks to RAG (`POST /api/v1/documents`), delete documents, and run direct textbook Q&A (`POST /api/v1/rag/ask`).
- **Settings**: Light/Dark Glass theme switcher, command history (`GET /api/v1/history`), English/Hindi/Gujarati language switcher, and admin pairing code/device revocation manager.
