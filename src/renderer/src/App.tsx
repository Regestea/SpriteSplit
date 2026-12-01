import type { JSX } from 'react'

export default function App(): JSX.Element {
  return (
    <div className="boot-screen">
      <div className="boot-card">
        <div className="boot-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <h1>SpriteSplit</h1>
        <p>Scaffold is ready. The editor shell lands in the next milestone.</p>
        <span className="boot-status">Electron · React · TypeScript</span>
      </div>
    </div>
  )
}
