import type { DragEvent } from 'react'
import type { RecentEntry } from '@shared/types'
import { Icon } from './Icon'
import { LogoMark } from './Logo'
import { Button } from './ui/Button'

interface WelcomeScreenProps {
  onOpenImage: () => void
  onOpenProject: () => void
  onOpenRecentImage: (path: string) => void
  onOpenRecentProject: (path: string) => void
  onDropFiles?: (files: File[]) => void
  recentImages: RecentEntry[]
  recentProjects: RecentEntry[]
  version: string
  githubUrl: string
  busy?: boolean
}

const features = [
  { icon: 'wand' as const, label: 'Background removal' },
  { icon: 'scan' as const, label: 'Auto slicing' },
  { icon: 'download' as const, label: 'Transparent PNGs' },
  { icon: 'layers' as const, label: '100% local' }
]

const steps = [
  {
    icon: 'image' as const,
    title: 'Drop a sprite sheet',
    text: 'PNG, JPG, WebP or BMP — flat or already transparent.'
  },
  {
    icon: 'wand' as const,
    title: 'Tune the cut',
    text: 'Remove the background, then auto-detect or slice by grid.'
  },
  {
    icon: 'download' as const,
    title: 'Export clean frames',
    text: 'Numbered transparent PNGs, ready for your engine.'
  }
]

export function WelcomeScreen({
  onOpenImage,
  onOpenProject,
  onOpenRecentImage,
  onOpenRecentProject,
  onDropFiles,
  recentImages,
  recentProjects,
  version,
  githubUrl,
  busy = false
}: WelcomeScreenProps) {
  const hasRecent = recentImages.length > 0 || recentProjects.length > 0

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.classList.remove('is-dragging')
    const files = Array.from(event.dataTransfer.files)
    if (files.length > 0 && onDropFiles) onDropFiles(files)
  }

  return (
    <div
      className="welcome"
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        event.currentTarget.classList.add('is-dragging')
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          event.currentTarget.classList.remove('is-dragging')
        }
      }}
      onDrop={handleDrop}
    >
      <div className="welcome-backdrop" aria-hidden="true" />

      <main className="welcome-main">
        <section className="welcome-hero">
          <div className="welcome-eyebrow">
            <LogoMark size={20} />
            <span>Sprite studio for game assets</span>
          </div>

          <h1>
            Slice sprite sheets.
            <br />
            <span>Keep only the sprites.</span>
          </h1>

          <p className="welcome-lede">
            Automatic sprite detection, clean transparent backgrounds and numbered PNG
            export — in one fast, local desktop tool.
          </p>

          <div className="welcome-actions">
            <Button
              variant="primary"
              icon="open"
              className="welcome-cta"
              onClick={onOpenImage}
              loading={busy}
            >
              Open sprite sheet
            </Button>
            <Button
              variant="secondary"
              icon="file"
              className="welcome-cta"
              onClick={onOpenProject}
              disabled={busy}
            >
              Open project
            </Button>
          </div>

          <div className="welcome-features">
            {features.map((feature) => (
              <span key={feature.label} className="feature-pill">
                <Icon name={feature.icon} size={14} />
                {feature.label}
              </span>
            ))}
          </div>
        </section>

        <section className="drop-card" aria-label="Drop a sprite sheet">
          <div className="drop-card-grid" aria-hidden="true" />
          <div className="drop-card-inner">
            <div className="drop-glyph">
              <Icon name="image" size={30} />
              <span className="drop-glyph-badge">
                <Icon name="sparkles" size={12} />
              </span>
            </div>
            <h2>Drop a sprite sheet</h2>
            <p>PNG, JPG, WebP or BMP · up to 100 MB</p>
            <span className="drop-or">
              <span />
              or
              <span />
            </span>
            <Button variant="secondary" icon="folder" onClick={onOpenImage} disabled={busy}>
              Browse files
            </Button>
            <p className="drop-privacy">
              <Icon name="layers" size={13} />
              Your images never leave this computer.
            </p>
          </div>
          <div className="drop-corners" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        </section>
      </main>

      <section className="welcome-lower">
        {hasRecent ? (
          <>
            <div className="welcome-section-head">
              <h2>Pick up where you left off</h2>
              <span>{recentImages.length + recentProjects.length} recent</span>
            </div>
            <div className="recent-grid">
              {recentImages.map((entry) => (
                <button
                  key={`image-${entry.path}`}
                  type="button"
                  className="recent-card"
                  onClick={() => onOpenRecentImage(entry.path)}
                  title={entry.path}
                >
                  <span className="recent-icon">
                    <Icon name="image" size={18} />
                  </span>
                  <span className="recent-copy">
                    <span className="recent-name">{entry.name}</span>
                    <span className="recent-path">{entry.path}</span>
                  </span>
                  <span className="recent-kind">Sheet</span>
                </button>
              ))}
              {recentProjects.map((entry) => (
                <button
                  key={`project-${entry.path}`}
                  type="button"
                  className="recent-card"
                  onClick={() => onOpenRecentProject(entry.path)}
                  title={entry.path}
                >
                  <span className="recent-icon recent-icon--project">
                    <Icon name="file" size={18} />
                  </span>
                  <span className="recent-copy">
                    <span className="recent-name">{entry.name}</span>
                    <span className="recent-path">{entry.path}</span>
                  </span>
                  <span className="recent-kind">Project</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="welcome-section-head">
              <h2>From sheet to sprites in three steps</h2>
              <span>No setup, no uploads</span>
            </div>
            <div className="steps-grid">
              {steps.map((step, index) => (
                <article key={step.title} className="step-card">
                  <div className="step-top">
                    <span className="step-index">0{index + 1}</span>
                    <span className="step-icon">
                      <Icon name={step.icon} size={18} />
                    </span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="welcome-foot">
        <span>
          SpriteSplit <span className="welcome-version">v{version}</span>
        </span>
        <span className="welcome-foot-note">
          <Icon name="shield" size={13} />
          Offline by design
        </span>
        <a href={githubUrl} target="_blank" rel="noreferrer">
          <Icon name="external" size={13} />
          GitHub
        </a>
      </footer>
    </div>
  )
}
