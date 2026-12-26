// Entry of the utility process: one request, then main ends it.
import { index, type IndexRequest } from './read'

process.parentPort.once('message', ({ data }) => {
  index(data as IndexRequest, (files) => process.parentPort.postMessage({ files }))
    .then((result) => process.parentPort.postMessage({ result }))
    // Main reports a helper that ends without a result.
    .catch(() => process.exit(1))
})
