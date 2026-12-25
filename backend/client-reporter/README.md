# Connect a client backend to central monitoring

Works with any Express backend on Node 18 or newer. No packages to install.

1. Copy `akReporter.cjs` into the client backend, next to `server.js`.
2. In `server.js`, after `dotenv` loads:

   ```js
   const { createReporter } = require('./akReporter.cjs');
   const reporter = createReporter({ projectName: 'The Chocolate Mine' });
   ```

   In an ES module project: `import akReporter from './akReporter.cjs'; const { createReporter } = akReporter;`

3. Straight after `const app = express();`, before every other `app.use`:

   ```js
   app.use(reporter.middleware);
   ```

4. In the client's Render environment, set `AK_MONITOR_URL` to the central backend URL, then redeploy.

## What is reported

- Every response with status 500 or above, with the real error, route and source line
- Every `console.error(...)`
- Crashes (uncaught exceptions), sent before the process exits

Normal 4xx responses such as a wrong password are not reported.
Passwords, tokens, API keys, database logins and email names are masked before sending.
