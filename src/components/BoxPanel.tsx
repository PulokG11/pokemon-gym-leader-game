import { useState } from 'react'
import { useRunStore } from '../store/runStore'
import { artworkUrl, species } from '../lib/dex'
import { MAX_TEAM } from '../lib/economy'
import { Modal } from './Modal'
import { TypeBadge } from './TypeBadge'
import type { RosterMember } from '../types/game'

export function MonTile({ m, onOpen, badge }: { m: RosterMember; onOpen: () => void; badge?: React.ReactNode }) {
  return (
    <button onClick={onOpen} className="relative w-full h-20 rounded-lg bg-black/25 hover:bg-white/5 border-2 border-black flex items-center gap-2 px-2 text-left">
      {badge}
      <img src={artworkUrl(m.species)} alt="" className="w-14 h-14 object-contain" />
      <span className="flex-1 min-w-0">
        <span className="block font-bold truncate">{species(m.species).name}</span>
        <span className="block text-[11px] text-white/60 truncate">Lv {m.level}{m.item && ` · ${m.item}`}</span>
        <span className="flex gap-1 mt-0.5">{species(m.species).types.map(t => <TypeBadge key={t} type={t} small />)}</span>
      </span>
    </button>
  )
}

/** The box: Pokémon beyond the six on the team. They earn XP too and can be swapped in before any battle. */
export function BoxPanel({ onMessage }: { onMessage: (m: string) => void }) {
  const run = useRunStore(s => s.run)!
  const swapFromBox = useRunStore(s => s.swapFromBox)
  const [boxUid, setBoxUid] = useState<string | null>(null)
  const box = run.box ?? []
  const boxMon = box.find(m => m.uid === boxUid)

  function swapIn(teamOut?: string) {
    if (!boxMon) return
    const res = swapFromBox(boxMon.uid, teamOut)
    onMessage(res.message)
    if (res.ok) setBoxUid(null)
  }

  return (
    <div className="flex flex-col gap-2">
      {box.length ? (
        <div className="grid grid-cols-2 gap-2">
          {box.map(m => <MonTile key={m.uid} m={m} onOpen={() => setBoxUid(m.uid)} />)}
        </div>
      ) : <p className="text-sm text-white/55 p-2">Empty. Once your team has 6 Pokémon, new Pokémon go here.</p>}
      <p className="text-[11px] text-white/50">Boxed Pokémon earn XP like the team. Tap one to swap it onto the team before a battle; open a team member to send it to the box.</p>

      {boxMon && (
        <Modal title={`Swap in ${species(boxMon.species).name}`} onClose={() => setBoxUid(null)}>
          <div className="flex items-center gap-3 mb-3">
            <img src={artworkUrl(boxMon.species)} alt="" className="w-16 h-16 object-contain" />
            <div className="text-sm">
              <p><b>{species(boxMon.species).name}</b> Lv {boxMon.level}</p>
              <p className="text-white/60">{boxMon.moves.length} moves{boxMon.item ? ` · holds ${boxMon.item}` : ''}</p>
            </div>
          </div>
          {run.roster.length < MAX_TEAM ? (
            <button onClick={() => swapIn()} className="w-full rounded-lg bg-gold-400 text-ink-900 font-black py-2.5 border-2 border-black hover:bg-gold-300">Add to team</button>
          ) : (
            <>
              <p className="text-sm text-white/70 mb-2">Your team is full. Who goes to the box?</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {run.roster.map(m => (
                  <button key={m.uid} onClick={() => swapIn(m.uid)} className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-2 flex flex-col items-center">
                    <img src={artworkUrl(m.species)} alt="" className="h-14 object-contain" />
                    <span className="text-sm font-bold">{species(m.species).name}</span>
                    <span className="text-xs text-white/60">Lv {m.level}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
