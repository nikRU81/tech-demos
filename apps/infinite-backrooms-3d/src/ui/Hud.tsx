import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import type { GameSession } from '../game/session'
import type { HudSnapshot } from '../game/types'
import { PRESET_IDS, presetTitle } from '../world/presets'
import { Minimap } from './Minimap'

type HudProps = {
  snapshot: HudSnapshot
  session: GameSession
}

export function Hud({ snapshot, session }: HudProps) {
  const meters = Math.floor(snapshot.distance)
  return (
    <div className="pointer-events-none absolute inset-0 z-10 text-[#f4ead0]">
      <div className="flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="rounded-lg bg-black/45 px-3 py-2 shadow-lg backdrop-blur-sm">
          <div className="font-heading text-base tracking-wide sm:text-lg">Коридоры 1986</div>
          <div className="mt-1 text-xs text-[#f4ead0]/85 sm:text-sm">
            Сектор {snapshot.chunkX}:{snapshot.chunkZ} · Пройдено {meters} м
          </div>
          <div className="mt-1 text-[11px] text-[#f4ead0]/70">
            {snapshot.renderer} · {snapshot.fps} кадр/с
          </div>
        </div>
        <div className="pointer-events-auto">
          <Minimap snapshot={snapshot} plans={session.loadedPlans()} />
        </div>
      </div>

      {snapshot.nearbyHint ? (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs sm:text-sm">
          {snapshot.nearbyHint}
        </div>
      ) : null}

      <div className="absolute bottom-3 left-3 hidden text-[11px] text-[#f4ead0]/70 sm:block">
        WASD · мышь · F фонарик · E действие
      </div>

      {snapshot.stickVisible ? (
        <div
          className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-white/10"
          style={{ left: snapshot.stickOriginX, top: snapshot.stickOriginY }}
        >
          <div
            className="absolute top-1/2 left-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f4ead0]/70"
            style={{
              transform: `translate(calc(-50% + ${Math.max(-28, Math.min(28, snapshot.stickX))}px), calc(-50% + ${Math.max(-28, Math.min(28, snapshot.stickY))}px))`,
            }}
          />
        </div>
      ) : null}

      <div className="pointer-events-auto absolute right-3 bottom-3 flex flex-col gap-2 sm:right-4 sm:bottom-4">
        <Button
          type="button"
          variant="secondary"
          className="h-11 min-w-28 bg-black/55 text-[#f4ead0] hover:bg-black/70"
          onClick={() => session.toggleFlashlight()}
        >
          Фонарик
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-11 min-w-28 bg-black/55 text-[#f4ead0] hover:bg-black/70"
          onClick={() => session.interact()}
        >
          Действие
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-11 min-w-28 bg-black/55 text-[#f4ead0] hover:bg-black/70"
          onClick={() => session.setMenuOpen(true)}
        >
          Меню
        </Button>
      </div>

      <Sheet
        open={snapshot.menuOpen}
        onOpenChange={(open) => session.setMenuOpen(open)}
      >
        <SheetContent side="right" className="bg-[#1a160c] text-[#f4ead0]">
          <SheetHeader>
            <SheetTitle className="text-[#f4ead0]">Коридоры 1986</SheetTitle>
            <SheetDescription className="text-[#f4ead0]/70">
              Выберите атмосферу и код мира.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">
            {PRESET_IDS.map((id) => (
              <Button
                key={id}
                type="button"
                variant="outline"
                className={
                  snapshot.preset === id
                    ? 'h-11 justify-start border-[#d8c57a] bg-[#d8c57a] text-[#1a160c] hover:bg-[#e4d28a] hover:text-[#1a160c]'
                    : 'h-11 justify-start border-white/20 bg-black/35 text-[#f4ead0] hover:bg-black/50 hover:text-[#f4ead0]'
                }
                onClick={() => session.setPreset(id)}
              >
                {presetTitle(id)}
              </Button>
            ))}
            <label className="mt-2 text-sm" htmlFor="world-seed">
              Код мира
            </label>
            <Input
              key={snapshot.seed}
              id="world-seed"
              defaultValue={snapshot.seed}
              className="h-11 bg-black/30 text-[#f4ead0]"
            />
            <Button
              type="button"
              className="h-11 bg-[#d8c57a] text-[#1a160c] hover:bg-[#e4d28a]"
              onClick={() => {
                const field = document.getElementById('world-seed')
                const value = field instanceof HTMLInputElement ? field.value : snapshot.seed
                session.setSeed(value)
              }}
            >
              Применить код
            </Button>
            <Button
              type="button"
              className="h-11 bg-[#d8c57a] text-[#1a160c] hover:bg-[#e4d28a]"
              onClick={() => session.regenerate()}
            >
              Новый мир
            </Button>
            <div className="mt-2 flex items-center justify-between rounded-lg border border-white/10 px-3 py-3">
              <span>Звук</span>
              <Switch
                checked={snapshot.soundOn}
                onCheckedChange={(checked) => session.setSound(Boolean(checked))}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
