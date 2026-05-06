#!/usr/bin/env node
const { auditFile } = require('../../../lib/agent-md-polish');
process.exitCode = auditFile(process.argv[2] || 'AGENTS.md');
