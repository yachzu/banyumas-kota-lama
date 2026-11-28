import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useNarasi, usePOIDetail } from '../api/hooks'
import { LANGUAGES, useI18n, type Lang } from '../i18n'
import { BottomNav } from '../components/BottomNav'

type Tab = 'narration' | 'gallery' | 'other'

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function AudioPlayer({ src, lang, onLangChange }: { src: string; lang: Lang; onLangChange: (lang: Lang) => void }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)

  if (!src) return null

  const skip = (seconds: number) => {
    if (audio.current) audio.current.currentTime += seconds
  }

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            const element = audio.current
            if (!element) return
            if (element.paused) void element.play()
            else element.pause()
          }}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-sm font-bold text-surface"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <div className="flex-1">
          <input
            type="range"
            min={0}
            max={duration || 0}
            value={current}
            onChange={(event) => {
              const value = Number(event.target.value)
              if (audio.current) audio.current.currentTime = value
              setCurrent(value)
            }}
            className="w-full accent-accent"
            aria-label="Audio progress"
          />
          <div className="flex justify-between text-xs text-muted">
            <span>{formatTime(current)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <button type="button" onClick={() => skip(5)} className="text-xs text-muted">+5s</button>
          <button type="button" onClick={() => skip(-5)} className="text-xs text-muted">-5s</button>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {LANGUAGES.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => onLangChange(item.code)}
            className={`flex items-center gap-1 rounded-pill border px-2 py-1 text-xs ${
              item.code === lang ? 'border-accent bg-accent-soft' : 'border-line'
            }`}
          >
            <img src={item.flag} alt="" className="h-3 w-4" />
            {item.code.toUpperCase()}
          </button>
        ))}
      </div>
      <audio
        ref={audio}
        src={src}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
      />
    </div>
  )
}

export function PoiDetailPage() {
  const { identifier = '' } = useParams()
  const navigate = useNavigate()
  const { lang, setLang, t } = useI18n()
  const [tab, setTab] = useState<Tab>('narration')
  const { data: poiQuery, isLoading, isError } = usePOIDetail(identifier)
  const { data: narasi } = useNarasi(identifier, lang)

  const poi = poiQuery?.data

  useEffect(() => {
    if (!poi) return
    try {
      const visited: string[] = JSON.parse(localStorage.getItem('visited') || '[]')
      if (!visited.includes(poi.identifier)) {
        visited.push(poi.identifier)
        localStorage.setItem('visited', JSON.stringify(visited))
      }
    } catch {
      localStorage.setItem('visited', JSON.stringify([poi.identifier]))
    }
  }, [poi])

  if (isLoading) return <div className="p-6 text-sm text-muted">Memuat…</div>
  if (isError || !poi) return <div className="p-6 text-sm text-danger">POI tidak ditemukan.</div>

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="flex-1">
        <header className="relative h-60 bg-[#3F51B5] px-4 pt-4">
          <button type="button" onClick={() => navigate(-1)} className="text-surface" aria-label={t('detail.back')}>
            ‹ {t('detail.back')}
          </button>
        </header>

        <div className="-mt-8 px-4">
          <div className="rounded-card border border-line bg-surface p-4">
            <p className="text-xs text-muted">{poi.kategori.nama}</p>
            <h1 className="mt-1 font-heading text-lg font-semibold">{poi.nama}</h1>
            <div className="mt-2 flex gap-3 text-xs text-muted">
              <span>{poi.latitude.toFixed(4)}, {poi.longitude.toFixed(4)}</span>
            </div>
          </div>

          <div className="mt-3">
            <AudioPlayer
              key={narasi?.audio_url || ''}
              src={narasi?.audio_url || ''}
              lang={lang}
              onLangChange={setLang}
            />
          </div>

          <div className="mt-4 grid grid-cols-3 border-b border-line text-center text-sm">
            {(['narration', 'gallery', 'other'] as Tab[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`border-b-2 pb-2 ${
                  tab === value ? 'border-accent text-ink' : 'border-transparent text-muted'
                }`}
              >
                {t(`detail.${value}`)}
              </button>
            ))}
          </div>

          <div className="py-4 text-sm leading-relaxed">
            {tab === 'narration' && <p className="whitespace-pre-line">{narasi?.teks_narasi || '…'}</p>}
            {tab === 'gallery' && <p className="text-muted">{t('detail.noGallery')}</p>}
            {tab === 'other' && (
              <div className="space-y-1 text-muted">
                <p>{String(poi.metadata?.sumber ?? '')}</p>
                <p>{String(poi.metadata?.validasi_koordinat ?? '')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  )
}
