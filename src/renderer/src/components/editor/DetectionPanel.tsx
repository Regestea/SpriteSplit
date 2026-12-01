import { cx } from '@renderer/lib/cx'
import {
  detectNow,
  updateAutoSettings
} from '@renderer/state/detection'
import { useEditorSelector } from '@renderer/state/editorStore'
import { Icon } from '../Icon'
import { Button } from '../ui/Button'
import { PanelSection } from '../ui/PanelSection'
import { Slider } from '../ui/Slider'
import { Toggle } from '../ui/Toggle'

export function DetectionPanel() {
  const auto = useEditorSelector((state) => state.detection.auto)
  const stats = useEditorSelector((state) => state.detectionStats)
  const detecting = useEditorSelector((state) => state.detecting)
  const error = useEditorSelector((state) => state.detectionError)
  const count = useEditorSelector((state) => state.sprites.length)

  return (
    <PanelSection
      title="Slicing"
      icon="scan"
      badge={count > 0 ? String(count) : undefined}
    >
      <div className="detect-controls">
        <Button
          variant="secondary"
          size="sm"
          icon="scan"
          loading={detecting}
          onClick={detectNow}
        >
          Detect sprites
        </Button>

        <p className="detect-hint">
          Scans transparent pixels and groups every connected sprite. Updates live while you
          adjust.
        </p>

        <div className="detect-sliders">
          <Slider
            label="Merge gap"
            value={auto.mergeGap}
            min={0}
            max={48}
            onChange={(mergeGap) => updateAutoSettings({ mergeGap })}
            formatValue={(value) => `${value} px`}
          />
          <Slider
            label="Min size"
            value={auto.minSize}
            min={1}
            max={128}
            onChange={(minSize) => updateAutoSettings({ minSize })}
            formatValue={(value) => `${value} px`}
          />
          <Slider
            label="Padding"
            value={auto.padding}
            min={0}
            max={32}
            onChange={(padding) => updateAutoSettings({ padding })}
            formatValue={(value) => `${value} px`}
          />
        </div>

        <Toggle
          label="Trim to pixels"
          description="Ignore faint edge pixels when measuring"
          checked={auto.trim}
          onChange={(trim) => updateAutoSettings({ trim })}
        />

        <div
          className={cx('detect-status', error && 'is-error', detecting && 'is-pending')}
          role="status"
          aria-live="polite"
        >
          {error ? (
            <>
              <Icon name="alert" size={13} />
              <span className="detect-status-text">{error}</span>
            </>
          ) : detecting ? (
            <>
              <span className="spinner spinner--tiny" />
              <span className="detect-status-text">Detecting sprites…</span>
            </>
          ) : stats ? (
            <>
              <span className="detect-dot" />
              <span className="detect-status-text">
                {stats.count === 1 ? '1 sprite' : `${stats.count} sprites`}
                {stats.merged > 0 ? ` · ${stats.merged} merged` : ''}
              </span>
              <span className="detect-time">
                {stats.durationMs < 1 ? '<1 ms' : `${Math.round(stats.durationMs)} ms`}
              </span>
            </>
          ) : (
            <span className="detect-status-text">No detection yet</span>
          )}
        </div>
      </div>
    </PanelSection>
  )
}
