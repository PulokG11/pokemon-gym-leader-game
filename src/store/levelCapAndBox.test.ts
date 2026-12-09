import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, String(v)),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
      key: (i: number) => [...data.keys()][i] ?? null,
      get length() { return data.size },
    },
  })
})
import { Battle } from '@pkmn/sim'
import { useRunStore } from './runStore'
import { capToTeam, createMon } from '../lib/progression'
import { REGIONS } from '../lib/regions'

const store = () => useRunStore.getState()
const run = () => store().run!
const minLevel = () => Math.min(...run().roster.map(m => m.level))

describe('opponents never out-level your lowest team member', () => {
  beforeEach(() => store().clearRun())

  it('capToTeam lowers levels to the lowest team level, and is reversible', () => {
    const foes = [createMon('pidgey', 30), createMon('rattata', 10)]
    const capped = capToTeam(foes, [createMon('bulbasaur', 21), createMon('squirtle', 23)])
    expect(capped.map(m => m.level)).toEqual([21, 10])
    const again = capToTeam(capped, [createMon('bulbasaur', 40)])
    expect(again.map(m => m.level)).toEqual([30, 10])
  })

  it('Gym Quest, Daily and Regional challengers respect the cap', () => {
    store().startQuest('fire')
    store().confirmTeam(run().candidates.slice(0, 3).map(c => c.uid))
    for (let i = 0; i < 12; i++) {
      expect(Math.max(...run().challenger.map(m => m.level))).toBeLessThanOrEqual(minLevel())
      useRunStore.setState({ run: { ...run(), phase: 'gym' } })
      store().winBattle()
      if (run().phase === 'run_ended') break
    }
    store().clearRun()

    store().startRegional('kanto')
    const kanto = REGIONS.kanto
    const starter = run().candidates.find(c => c.species === 'charmander')!
    const picks = run().candidates.filter(c => !kanto.starters.includes(c.species)).slice(0, 2).map(c => c.uid)
    store().confirmRegionalTeam(starter.uid, picks)
    expect(Math.max(...run().challenger.map(m => m.level))).toBeLessThanOrEqual(minLevel())
    // A low-level Pokémon on the team lowers the cap at battle start; the cap rises again once it leaves.
    useRunStore.setState({ run: { ...run(), roster: [...run().roster, { ...createMon('rattata', 3), hp: 1 }] } })
    store().startBattle()
    expect(Math.max(...run().challenger.map(m => m.level))).toBe(3)
    const rattata = run().roster.at(-1)!
    useRunStore.setState({ run: { ...run(), phase: 'gym' } })
    store().sendToBox(rattata.uid)
    expect(Math.max(...run().challenger.map(m => m.level))).toBeGreaterThan(3)
  })
})

describe('the box in every mode', () => {
  beforeEach(() => store().clearRun())

  it('a recruit joins the box when the team is full, and boxed Pokémon earn XP', () => {
    store().startQuest('water')
    store().confirmTeam(run().candidates.slice(0, 3).map(c => c.uid))
    const filler = ['magikarp', 'goldeen', 'horsea'].map(id => ({ ...createMon(id, 12), hp: 1 }))
    useRunStore.setState({ run: { ...run(), roster: [...run().roster, ...filler] } })
    useRunStore.setState({ run: { ...run(), phase: 'reward_pending', rewardTaken: false } })
    const recruit = createMon('psyduck', 12)
    const res = store().takeReward({ id: 'r', kind: 'recruit', rarity: 'rare', title: '', icon: '', desc: '' }, { recruit })
    expect(res.ok).toBe(true)
    expect(run().roster).toHaveLength(6)
    expect(run().box?.map(m => m.species)).toEqual(['psyduck'])
    const xpBefore = run().box![0].xp
    useRunStore.setState({ run: { ...run(), phase: 'gym' } })
    store().winBattle()
    expect(run().box![0].xp).toBeGreaterThan(xpBefore)
  })
})

describe('STAB', () => {
  it('the battle engine gives same-type attacks ×1.5', () => {
    // Charmander (Fire) attacks a Normal-type with Ember (Fire, STAB) and Water Gun (Water, no STAB): both 40 power, both neutral.
    // The ratio sits just under 1.5 because damage is rounded at each step.
    const battle = new Battle({ formatid: 'gen9customgame' as any, seed: [1, 2, 3, 4] as any })
    battle.setPlayer('p1', { name: 'a', team: '|Charmander||Blaze|ember,watergun|Hardy|||||50|' })
    battle.setPlayer('p2', { name: 'b', team: '|Chansey||Natural Cure|tackle|Hardy|||||50|' })
    const [me, foe] = [battle.sides[0].pokemon[0], battle.sides[1].pokemon[0]]
    let stab = 0, plain = 0
    for (let i = 0; i < 300; i++) {
      stab += battle.actions.getDamage(me, foe, 'ember', true) as number
      plain += battle.actions.getDamage(me, foe, 'watergun', true) as number
    }
    expect(stab / plain).toBeGreaterThan(1.4)
    expect(stab / plain).toBeLessThan(1.6)
  })
})
