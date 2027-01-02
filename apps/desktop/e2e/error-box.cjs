/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script for `electron -r` */
/* global require, process */
// For a start that fails: the error box would wait for a click that no test makes, so what it
// would say is written to stderr instead. As for the other native dialogs, the test stands in.
const { dialog } = require('electron')
dialog.showErrorBox = (title, content) => process.stderr.write(`error box: ${JSON.stringify([title, content])}\n`)
