// Entry of the utility process: one request, then main ends it.
import { indexPaths } from './read'

process.parentPort.once('message', ({ data }) => {
  indexPaths(data as string[], (files) => process.parentPort.postMessage({ files }))
    .then((result) => process.parentPort.postMessage({ result }))
    // Main reports a helper that ends without a result.
    .catch(() => process.exit(1))
})
