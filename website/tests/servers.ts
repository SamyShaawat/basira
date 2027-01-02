const server = (port: number) => ({ port, url: `http://127.0.0.1:${port}/basira/` })

/** The site with the data it has, and with the sample data of tests/data. */
export const TODAY = server(4391)
export const RELEASED = server(4392)

// Written out, not imported from the site, so a changed text there fails here.
export const NOTICE = 'Non-Diagnostic Viewer — For Educational & Reference Use Only'

/** One page of each kind; paths from the base. */
export const PAGES = ['./', './download/', './demo/', './demo/measurements/', './docs/', './docs/view-and-measure/']
