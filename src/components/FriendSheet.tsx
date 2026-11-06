import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { BottomSheet } from './BottomSheet'
import { Heatmap, StatsGrid, WeekBars } from './Charts'
import { PersonAvatar } from './Avatar'
import { lastDays } from '../lib/dates'
import { computeSummary } from '../lib/score'
import type { Entry } from '../hooks/useFriends'

interface Props {
  open: boolean
  entry: Entry | null
  today: string
  onClose: () => void
  onRemove: () => void
}

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; days: Record<string, number> }

export function FriendSheet({ open, entry, today, onClose, onRemove }: Props) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Profile">
      {entry && <Body key={entry.person.uid} entry={entry} today={today} onRemove={onRemove} />}
    </BottomSheet>
  )
}

function Body({ entry, today, onRemove }: { entry: Entry; today: string; onRemove: () => void }) {
  const { person, since } = entry
  const [state, setState] = useState<State>({ status: 'loading' })
  const [confirm, setConfirm] = useState(false)

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'scores', person.uid),
        (snap) => setState({ status: 'ready', days: (snap.data()?.days ?? {}) as Record<string, number> }),
        () => setState({ status: 'error' }),
      ),
    [person.uid],
  )

  const days = state.status === 'ready' ? state.days : {}
  const getScore = (k: string) => (k in days ? days[k] : null)
  const hasData = Object.keys(days).length > 0
  const activeDays = lastDays(30, today).filter((k) => (days[k] ?? 0) > 0).length
  const first = person.name.split(' ')[0]

  return (
    <div className="stack">
      <div className="profile-card">
        <PersonAvatar name={person.name} photo={person.photo} size={64} />
        <div className="profile-text">
          <h4>{person.name}</h4>
          {person.email && <span>{person.email}</span>}
          {since && <span>Friends since {since.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
        </div>
      </div>

      {state.status === 'loading' && <div className="skeleton friend-skel" />}
      {state.status === 'error' && <p className="error">Couldn't load their activity. Check your connection and try again.</p>}
      {state.status === 'ready' && !hasData && <p className="tpl-note">No activity to show yet. Days appear here once {first} starts logging habits.</p>}
      {hasData && (
        <>
          <p className="hint">
            Active on <b>{activeDays}</b> of the last 30 days. You see daily scores only; habit names and details stay private.
          </p>
          <StatsGrid summary={computeSummary(getScore, today)} />
          <WeekBars today={today} getScore={getScore} />
          <Heatmap today={today} getScore={getScore} />
        </>
      )}

      <button
        type="button"
        className={`btn danger ${confirm ? 'armed' : ''}`}
        onClick={() => {
          if (!confirm) return setConfirm(true)
          onRemove()
        }}
      >
        {confirm ? 'Tap again to remove friend' : 'Remove friend'}
      </button>
    </div>
  )
}
