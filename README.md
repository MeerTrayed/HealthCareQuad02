# Healthcare system: login and register

Browser -> React (5173) -> API gateway (4000) -> Auth service (4001) -> MySQL

## Run on Windows
1. Install Node.js 20.6 or newer. Start MySQL in XAMPP.
2. Terminal 1:
       cd auth-service
       copy .env.example .env
       npm install
       npm run keys
       npm run db
       npm run dev
3. Terminal 2:  cd gateway   then  npm install  then  npm run dev
4. Terminal 3:  cd frontend  then  npm install  then  npm run dev
5. Open http://localhost:5173

In PowerShell, if npm is blocked by the script policy, use a Command Prompt terminal.
The root account with no password is for local XAMPP only.
