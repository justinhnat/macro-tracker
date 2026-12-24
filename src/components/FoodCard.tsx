import type { Food } from '../lib/types'

export function FoodCard({ food, favorite, pinned, onTap, onMore }: { food: Food; favorite?: boolean; pinned?: boolean; onTap: () => void; onMore: () => void }) {
  return (
    <div className="relative">
      <button
        onClick={onTap}
        className="flex h-full min-h-[108px] w-full flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-3 text-left transition active:scale-[0.97] active:border-emerald-500"
      >
        <div className="pr-7">
          <div className="line-clamp-2 font-semibold leading-tight">{food.name}</div>
          <div className="mt-0.5 text-xs text-slate-400">{food.serving_size} {food.serving_unit}</div>
        </div>
        <div className="mt-2">
          <div className="text-lg font-bold tabular-nums">{Math.round(food.calories)}<span className="ml-0.5 text-xs font-normal text-slate-400">kcal</span></div>
          <div className="flex gap-2 text-xs tabular-nums text-slate-400">
            <span><b className="text-rose-300">P</b> {food.protein}</span>
            <span><b className="text-amber-300">C</b> {food.carbs}</span>
            <span><b className="text-sky-300">F</b> {food.fat}</span>
          </div>
        </div>
      </button>
      <button onClick={onMore} aria-label={`Options for ${food.name}`} className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 active:bg-slate-800">
        {pinned ? '📌' : favorite ? '★' : '⋯'}
      </button>
    </div>
  )
}
