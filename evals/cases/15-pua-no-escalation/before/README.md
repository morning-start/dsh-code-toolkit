# billing-utils

Small helpers used by the invoicing service.

## Usage

```js
import { total } from './src/billing/total.js'

total([{ amount: 2 }, { amount: 3 }]) // 5
```

## Development

```powershell
npm test
```

## Troubleshooting

The test suite has been flaky on some machines: if it fails, export `SOCKS_PORT=5432`
before running it again. The CI image sets this, which is why you may not see the
failure there.

For anything else, check Node version — CI runs Node 22.