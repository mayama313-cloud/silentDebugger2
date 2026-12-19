// Retain the original prototype's offline test command.
const { spawnSync } = require('node:child_process')
const check = spawnSync(process.execPath, ['--test', 'tests/campaign.test.mjs', 'tests/audio.test.mjs'], {
  cwd: __dirname, stdio: 'inherit', windowsHide: true
})
if (check.error) throw check.error
process.exitCode = check.status ?? 1
