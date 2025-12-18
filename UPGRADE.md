Upgrade and verification steps

1) Generate a secure SESSION_SECRET (if you prefer to set it yourself):
   - Node: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   - Or use: openssl rand -hex 64
   - Then set in `.env`: SESSION_SECRET=your_generated_secret
   - Or simply start the app once (node server.js) and it will generate and write a secret to `.env` if one is missing/placeholder.

2) Upgrade Node (use nvm or installer):
   - Recommended: install the latest LTS (e.g., nvm install --lts && nvm use --lts)
   - Confirm: node -v

3) Install/update dependencies locally:
   - npm install
   - Optionally: npx npm-check-updates -u && npm install

4) Start the app and verify:
   - npm start  (or: node server.js)
   - Check logs for errors or deprecation warnings
   - Verify: curl http://localhost:3000/health  -> should return 200 and "Server is running"
   - Test login/register and session persistence

Notes:
- On Windows, package.json scripts that set NODE_ENV with `NODE_ENV=...` may not work; use `set "NODE_ENV=development" && node server.js` or install `cross-env`.
- Replace the development SESSION_SECRET with a secure value for production; do NOT commit secrets to git.
- If you run into errors after npm install, paste the startup logs and I will fix compatibility issues.
