import React from 'react'
import { BUILTIN_PRESETS, StylePreset } from '../../utils/presets'

interface Props {
  currentPresetId: string | null
  onSelect: (preset: StylePreset) => void
}

export const StylePresets: React.FC<Props> = ({ currentPresetId, onSelect }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(150px, 220px)', gap: 8 }}>
    {BUILTIN_PRESETS.map(preset => (
      <button
        key={preset.id}
        onClick={() => onSelect(preset)}
        style={{
          position: 'relative',
          padding: 5,
          borderRadius: 9,
          border: currentPresetId === preset.id ? '1px solid #9bb8d6' : '1px solid #3a414d',
          background: currentPresetId === preset.id ? '#303844' : '#252932',
          color: '#f5f7fa',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <div style={{
          height: 52,
          borderRadius: Math.min(preset.borderRadius, 12),
          padding: Math.min(preset.padding, 10),
          boxSizing: 'border-box',
          background: preset.bgColor === 'transparent' ? '#303641' : preset.bgColor,
        }}>
          <div style={{ width: '100%', height: '100%', borderRadius: Math.max(0, preset.borderRadius - 4), background: '#687384' }} />
        </div>
        <span style={{ display: 'block', fontSize: 11, marginTop: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{preset.name}</span>
        {currentPresetId === preset.id && <span style={{ position: 'absolute', right: 7, top: 7 }}>✓</span>}
      </button>
    ))}
  </div>
)

export default StylePresets
