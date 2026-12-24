import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

const TABLE_KEYS: Record<string, string[][]> = {
  log_entries: [['entries'], ['totals'], ['recent']],
  day_logs: [['dayLog'], ['dayLogs']],
  foods: [['foods']],
  food_prefs: [['prefs']],
  meal_presets: [['presets']],
  meal_preset_items: [['presets']],
  goal_profiles: [['goals']],
  profiles: [['profile']],
}

/** Live sync: when your phone changes something, your laptop refreshes (and vice versa). */
export function useRealtimeSync(userId: string | undefined) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!userId) return
    const channel = supabase.channel(`sync-${userId}`)
    for (const table of Object.keys(TABLE_KEYS)) {
      const filter = table === 'profiles' ? `id=eq.${userId}` : `user_id=eq.${userId}`
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => {
        for (const key of TABLE_KEYS[table]) qc.invalidateQueries({ queryKey: key })
      })
    }
    channel.subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [userId, qc])
}
