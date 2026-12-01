import { Icon } from '../Icon'
import { Logo } from '../Logo'
import { Button, IconButton } from '../ui/Button'

interface TitleBarProps {
  fileName: string | null
  dirty: boolean
  canUndo: boolean
  canRedo: boolean
  canSaveProject: boolean
  canExport: boolean
  onOpen: () => void
  onSave: () => void
  onExport: () => void
  onUndo: () => void
  onRedo: () => void
}

export function TitleBar({
  fileName,
  dirty,
  canUndo,
  canRedo,
  canSaveProject,
  canExport,
  onOpen,
  onSave,
  onExport,
  onUndo,
  onRedo
}: TitleBarProps) {
  const isWindows = navigator.userAgent.includes('Windows')

  return (
    <header className={`titlebar${isWindows ? ' titlebar--win' : ''}`}>
      <div className="titlebar-brand">
        <Logo />
      </div>

      <span className="titlebar-divider" aria-hidden="true" />

      <div className="titlebar-doc" title={fileName ?? 'No sheet open'}>
        <Icon name="image" size={14} />
        <span className={fileName ? '' : 'is-muted'}>{fileName ?? 'No sheet open'}</span>
        {dirty && <span className="titlebar-dirty" title="Unsaved changes" />}
      </div>

      <div className="titlebar-spacer" />

      <div className="titlebar-actions">
        <IconButton
          icon="undo"
          label="Undo"
          shortcut="Ctrl Z"
          size="sm"
          disabled={!canUndo}
          onClick={onUndo}
        />
        <IconButton
          icon="redo"
          label="Redo"
          shortcut="Ctrl Shift Z"
          size="sm"
          disabled={!canRedo}
          onClick={onRedo}
        />
        <span className="titlebar-action-divider" aria-hidden="true" />
        <Button size="sm" icon="open" onClick={onOpen}>
          Open
        </Button>
        <IconButton
          icon="save"
          label="Save project"
          shortcut="Ctrl S"
          size="sm"
          disabled={!canSaveProject}
          onClick={onSave}
        />
        <Button
          size="sm"
          variant="primary"
          icon="download"
          disabled={!canExport}
          onClick={onExport}
        >
          Export
        </Button>
      </div>
    </header>
  )
}
