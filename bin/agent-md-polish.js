#!/usr/bin/env node
const { runCli } = require('../lib/agent-md-polish');

runCli(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
}).catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
