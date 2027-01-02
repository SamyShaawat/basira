// The maker, on the start page and in Help > About. The logo opens their page in the browser.
import { useState } from 'react'
import { COMPANY_PAGE } from '../core/company'
import logo from './3s-logo.webp'
import { browserNotOpened } from './browserNotOpened'
import { tip } from './Tooltip'

export function PoweredBy() {
  const [refused, setRefused] = useState(false)

  function open() {
    setRefused(false)
    window.basira.openCompanyPage().catch(() => setRefused(true))
  }

  return (
    <div className="powered">
      <span>Powered by</span>
      <button
        type="button"
        aria-label="Smart Scientific Solutions (3S) on LinkedIn"
        {...tip('Open their LinkedIn page in your browser')}
        onClick={open}
      >
        <img src={logo} alt="" />
      </button>
      {refused && <span role="alert">{browserNotOpened(COMPANY_PAGE)}</span>}
    </div>
  )
}
