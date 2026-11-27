import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowCounterClockwise,
  CheckCircle,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Drop,
  Gauge,
  Globe,
  Lightning,
  MapPin,
  Pause,
  Play,
  Sun,
  Thermometer,
  Warning,
  Wind,
  X,
} from '@phosphor-icons/react'
import { detectLang, useDict, type Lang } from './i18n'

type Condition = 'sunny' | 'rainy' | 'cloudy' | 'stormy' | 'partlyCloudy'
type Unit = 'C' | 'F'
type Severity = 'high' | 'medium' | 'low'

interface DayForecast {
  offset: number
  condition: Condition
  high: number
  low: number
  rain: number
}

interface AlertItem {
  id: string
  severity: Severity
  titleEn: string
  titleAr: string
  detailEn: string
  detailAr: string
}

interface City {
  id: string
  name: string
  country: string
  temp: number
  feelsLike: number
  condition: Condition
  humidity: number
  wind: number
  uv: number
  pressure: number
  rainChance: number
  forecast: DayForecast[]
  alerts: AlertItem[]
}

interface Persisted {
  cityId: string
  unit: Unit
  dismissed: string[]
}

const STORE_KEY = 'weather-state-v1'
const RADAR_FRAMES = 6 // one frame per 30 minutes over the last 3 hours

function fc(high: number, low: number, conditions: Condition[], rains: number[]): DayForecast[] {
  return conditions.map((condition, i) => ({
    offset: i,
    condition,
    high: high + [0, -1, 1, -2, 0, 2, -1][i],
    low: low + [0, -1, 0, -1, 1, 0, -2][i],
    rain: rains[i],
  }))
}

const CITIES: City[] = [
  {
    id: 'cairo',
    name: 'Cairo',
    country: 'Egypt',
    temp: 31,
    feelsLike: 33,
    condition: 'sunny',
    humidity: 28,
    wind: 14,
    uv: 8,
    pressure: 1012,
    rainChance: 5,
    forecast: fc(32, 21, ['sunny', 'sunny', 'partlyCloudy', 'sunny', 'sunny', 'partlyCloudy', 'sunny'], [5, 0, 10, 0, 5, 15, 0]),
    alerts: [],
  },
  {
    id: 'london',
    name: 'London',
    country: 'United Kingdom',
    temp: 14,
    feelsLike: 12,
    condition: 'rainy',
    humidity: 82,
    wind: 22,
    uv: 2,
    pressure: 1004,
    rainChance: 80,
    forecast: fc(15, 9, ['rainy', 'rainy', 'cloudy', 'rainy', 'partlyCloudy', 'cloudy', 'rainy'], [80, 70, 40, 85, 20, 30, 65]),
    alerts: [
      {
        id: 'lon-rain',
        severity: 'high',
        titleEn: 'Heavy rain warning',
        titleAr: 'تحذير من أمطار غزيرة',
        detailEn: 'Persistent heavy rain expected across Greater London until 21:00. Local flooding is possible on low-lying roads.',
        detailAr: 'أمطار غزيرة مستمرة متوقعة في أنحاء لندن الكبرى حتى ٢١:٠٠، مع احتمال فيضانات محلية في الطرق المنخفضة.',
      },
      {
        id: 'lon-wind',
        severity: 'medium',
        titleEn: 'Strong wind advisory',
        titleAr: 'تنبيه رياح قوية',
        detailEn: 'Gusts up to 55 km/h along the Thames corridor this afternoon.',
        detailAr: 'هبات رياح تصل إلى ٥٥ كم/س على طول ممر نهر التايمز بعد ظهر اليوم.',
      },
    ],
  },
  {
    id: 'dubai',
    name: 'Dubai',
    country: 'United Arab Emirates',
    temp: 38,
    feelsLike: 41,
    condition: 'sunny',
    humidity: 35,
    wind: 11,
    uv: 10,
    pressure: 1008,
    rainChance: 0,
    forecast: fc(39, 28, ['sunny', 'sunny', 'sunny', 'partlyCloudy', 'sunny', 'sunny', 'partlyCloudy'], [0, 0, 5, 10, 0, 0, 5]),
    alerts: [
      {
        id: 'dxb-heat',
        severity: 'medium',
        titleEn: 'Extreme heat advisory',
        titleAr: 'تنبيه حرارة شديدة',
        detailEn: 'Temperatures above 40°C are expected after midday. Avoid prolonged outdoor activity.',
        detailAr: 'درجات حرارة فوق ٤٠°م متوقعة بعد الظهر. تجنب النشاط الخارجي المطول.',
      },
    ],
  },
  {
    id: 'newyork',
    name: 'New York',
    country: 'United States',
    temp: 19,
    feelsLike: 18,
    condition: 'cloudy',
    humidity: 55,
    wind: 17,
    uv: 4,
    pressure: 1016,
    rainChance: 20,
    forecast: fc(21, 12, ['cloudy', 'partlyCloudy', 'rainy', 'cloudy', 'sunny', 'sunny', 'partlyCloudy'], [20, 10, 60, 30, 5, 0, 15]),
    alerts: [],
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    temp: 22,
    feelsLike: 24,
    condition: 'stormy',
    humidity: 78,
    wind: 30,
    uv: 3,
    pressure: 998,
    rainChance: 90,
    forecast: fc(24, 18, ['stormy', 'rainy', 'rainy', 'cloudy', 'partlyCloudy', 'rainy', 'sunny'], [90, 80, 70, 40, 20, 55, 10]),
    alerts: [
      {
        id: 'tyo-storm',
        severity: 'high',
        titleEn: 'Thunderstorm watch',
        titleAr: 'مراقبة عاصفة رعدية',
        detailEn: 'Thunderstorms with lightning and gusts up to 70 km/h are possible across the Tokyo area this evening.',
        detailAr: 'عواصف رعدية مع برق وهبات رياح تصل إلى ٧٠ كم/س محتملة في منطقة طوكيو هذا المساء.',
      },
      {
        id: 'tyo-rain',
        severity: 'high',
        titleEn: 'Heavy rain warning',
        titleAr: 'تحذير من أمطار غزيرة',
        detailEn: 'Rainfall of up to 40 mm per hour is possible. Take care near rivers and underpasses.',
        detailAr: 'أمطار تصل إلى ٤٠ مم في الساعة محتملة. توخَّ الحذر قرب الأنهار والأنفاق.',
      },
      {
        id: 'tyo-wind',
        severity: 'low',
        titleEn: 'Coastal wind advisory',
        titleAr: 'تنبيه رياح ساحلية',
        detailEn: 'Strong onshore winds along Tokyo Bay through the night.',
        detailAr: 'رياح قوية قادمة من البحر على خليج طوكيو طوال الليل.',
      },
    ],
  },
]

const DEFAULTS: Persisted = { cityId: 'london', unit: 'C', dismissed: [] }

function loadState(): Persisted {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return DEFAULTS
    const parsed = JSON.parse(raw) as Partial<Persisted>
    return {
      cityId: CITIES.some((c) => c.id === parsed.cityId) ? (parsed.cityId as string) : DEFAULTS.cityId,
      unit: parsed.unit === 'F' ? 'F' : 'C',
      dismissed: Array.isArray(parsed.dismissed) ? parsed.dismissed : [],
    }
  } catch {
    return DEFAULTS
  }
}

function condIcon(condition: Condition, size: number, weight: 'fill' | 'duotone' = 'duotone') {
  switch (condition) {
    case 'sunny':
      return <Sun size={size} weight={weight} className="text-amber-300" />
    case 'rainy':
      return <CloudRain size={size} weight={weight} className="text-sky-300" />
    case 'cloudy':
      return <Cloud size={size} weight={weight} className="text-slate-300" />
    case 'stormy':
      return <CloudLightning size={size} weight={weight} className="text-violet-300" />
    case 'partlyCloudy':
      return <CloudSun size={size} weight={weight} className="text-amber-200" />
  }
}

// Deterministic pseudo-random rain cells for the radar, per frame.
interface Cell {
  x: number
  y: number
  r: number
  level: 0 | 1 | 2
}
function radarCells(frame: number): Cell[] {
  const cells: Cell[] = []
  let seed = 1234 + frame * 97
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const count = 12 + frame
  for (let i = 0; i < count; i++) {
    const drift = frame * 9
    cells.push({
      x: ((rand() * 520 + drift * (0.4 + rand() * 0.8)) % 520) + 20,
      y: ((rand() * 300 + drift * 0.3) % 300) + 30,
      r: 14 + rand() * 30,
      level: (rand() < 0.55 ? 0 : rand() < 0.7 ? 1 : 2) as 0 | 1 | 2,
    })
  }
  return cells
}

const CELL_COLORS = ['rgba(34, 197, 94, 0.55)', 'rgba(250, 204, 21, 0.6)', 'rgba(239, 68, 68, 0.65)']

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang())
  const { t } = useDict(lang)
  const [state, setState] = useState<Persisted>(() => loadState())
  const [playing, setPlaying] = useState(true)
  const [frame, setFrame] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sweepRef = useRef(0)

  const city = CITIES.find((c) => c.id === state.cityId) ?? CITIES[0]
  const unit = state.unit

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state))
    } catch {
      // storage unavailable
    }
  }, [state])

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem('weather-lang', lang)
    } catch {
      // storage unavailable
    }
  }, [lang])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(id)
  }, [toast])

  // Radar animation: sweeping line + advancing frames while playing.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const W = canvas.width
    const H = canvas.height
    let raf = 0
    let last = performance.now()
    let frameTimer = 0

    const draw = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      if (playing) {
        sweepRef.current = (sweepRef.current + dt * 0.0016) % (Math.PI * 2)
        frameTimer += dt
        if (frameTimer > 1400) {
          frameTimer = 0
          setFrame((f) => (f + 1) % RADAR_FRAMES)
        }
      }
      ctx.clearRect(0, 0, W, H)
      // Background
      const bg = ctx.createLinearGradient(0, 0, W, H)
      bg.addColorStop(0, '#0b1e3a')
      bg.addColorStop(1, '#0a1526')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)
      const cx = W / 2
      const cy = H / 2 + 8
      // Rings + spokes
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.18)'
      ctx.lineWidth = 1
      for (const r of [52, 104, 156, 205]) {
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(a) * 205, cy + Math.sin(a) * 205)
        ctx.stroke()
      }
      // Rain cells for the current frame
      for (const cell of radarCells(frame)) {
        const g = ctx.createRadialGradient(cell.x, cell.y, 0, cell.x, cell.y, cell.r)
        g.addColorStop(0, CELL_COLORS[cell.level])
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(cell.x, cell.y, cell.r, 0, Math.PI * 2)
        ctx.fill()
      }
      // Sweep wedge
      const a = sweepRef.current
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, 205, a - 0.55, a)
      ctx.closePath()
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 205)
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)')
      ctx.fillStyle = grad
      ctx.fill()
      ctx.restore()
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a) * 205, cy + Math.sin(a) * 205)
      ctx.stroke()
      // Center dot
      ctx.fillStyle = '#7dd3fc'
      ctx.beginPath()
      ctx.arc(cx, cy, 4, 0, Math.PI * 2)
      ctx.fill()
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [playing, frame])

  function fmtTemp(c: number): string {
    const v = unit === 'F' ? Math.round((c * 9) / 5 + 32) : Math.round(c)
    return `${v}°${unit}`
  }

  function uvLabel(uv: number): string {
    if (uv <= 2) return t('current.uvLow')
    if (uv <= 5) return t('current.uvModerate')
    if (uv <= 7) return t('current.uvHigh')
    return t('current.uvVeryHigh')
  }

  function resetDemo() {
    setState(DEFAULTS)
    setFrame(0)
    setPlaying(true)
    setToast(t('toast.reset'))
  }

  function dismissAlert(id: string) {
    setState((s) => ({ ...s, dismissed: [...s.dismissed, id] }))
    setToast(t('toast.alertDismissed'))
  }

  const hour = new Date().getHours()
  const greetingKey = hour < 12 ? 'header.greetingMorning' : hour < 18 ? 'header.greetingAfternoon' : 'header.greetingEvening'
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US'
  const todayLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())

  const hourly = useMemo(() => {
    const now = new Date().getHours()
    return Array.from({ length: 12 }, (_, i) => {
      const h = (now + i) % 24
      const temp = city.temp + Math.round(Math.sin((i / 12) * Math.PI) * 3) - (i >= 8 ? 2 : 0)
      const condition: Condition = i < 2 ? city.condition : city.rainChance > 50 && i % 3 === 0 ? 'rainy' : city.condition === 'stormy' && i < 5 ? 'stormy' : city.condition === 'sunny' ? 'sunny' : 'partlyCloudy'
      return { hour: h, temp, condition, rain: Math.max(0, Math.min(95, city.rainChance + (i % 3 === 0 ? 5 : -8))) }
    })
  }, [city])

  const visibleAlerts = city.alerts.filter((a) => !state.dismissed.includes(a.id))
  const frameMinutesAgo = (RADAR_FRAMES - 1 - frame) * 30

  const statCard = 'rounded-2xl bg-white/5 border border-white/10 backdrop-blur p-4 sm:p-5'

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#06182e] via-[#0a2242] to-[#071426] text-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-500/90 flex items-center justify-center shadow-lg shadow-sky-500/30">
              <CloudSun size={26} weight="fill" className="text-white" />
            </div>
            <div>
              <p className="font-extrabold text-xl leading-none">{t('app.name')}</p>
              <p className="text-xs text-sky-300/80 mt-1">{t('app.tagline')}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs font-bold px-3 py-1.5">
              <Warning size={14} weight="fill" />
              {t('app.demoBadge')}
            </span>
            <div className="inline-flex rounded-full bg-white/5 border border-white/10 p-0.5">
              {(['C', 'F'] as Unit[]).map((u) => (
                <button
                  key={u}
                  onClick={() => setState((s) => ({ ...s, unit: u }))}
                  className={`rounded-full px-3 py-1.5 text-sm font-bold transition-colors duration-200 ${
                    unit === u ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  °{u}
                </button>
              ))}
            </div>
            <button
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/5 border border-white/10 text-sm font-bold text-slate-200 px-3 py-1.5 hover:border-sky-400/50 hover:text-white transition-colors duration-200"
            >
              <Globe size={16} />
              {t('header.langToggle')}
            </button>
          </div>
        </header>

        {/* Greeting + date */}
        <div className="mt-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold">{t(greetingKey)}</h1>
          <p className="text-sm text-sky-200/70 mt-1">
            {todayLabel} · {t('header.subtitle')}
          </p>
        </div>

        {/* City switcher */}
        <div className="flex gap-2 overflow-x-auto mt-5 pb-1">
          {CITIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setState((s) => ({ ...s, cityId: c.id }))}
              className={`shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all duration-200 ${
                city.id === c.id
                  ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/30'
                  : 'bg-white/5 border border-white/10 text-slate-300 hover:border-sky-400/40 hover:text-white'
              }`}
            >
              <MapPin size={15} weight="fill" />
              {c.name}
            </button>
          ))}
        </div>

        <div key={city.id} className="animate-fade-slide">
          {/* Current conditions */}
          <section className="mt-5 rounded-3xl bg-gradient-to-br from-sky-500/25 via-sky-400/10 to-transparent border border-white/10 backdrop-blur p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-sky-300">{t('current.title')}</p>
                <h2 className="text-2xl font-extrabold mt-1">
                  {city.name} · {city.country}
                </h2>
                <div className="flex items-end gap-3 mt-3">
                  <span className="text-6xl sm:text-7xl font-extrabold leading-none">{fmtTemp(city.temp)}</span>
                  <span className="pb-1.5">{condIcon(city.condition, 44, 'fill')}</span>
                </div>
                <p className="text-lg font-bold text-sky-100 mt-2">{t(`cond.${city.condition}`)}</p>
                <p className="text-sm text-sky-200/70 mt-1">
                  {t('current.feelsLike')} {fmtTemp(city.feelsLike)} · {t('current.rainChance')} {city.rainChance}% · {t('current.updated')}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 w-full sm:w-auto">
                <div className={statCard}>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-bold">
                    <Drop size={15} weight="fill" /> {t('current.humidity')}
                  </div>
                  <p className="text-2xl font-extrabold mt-1">{city.humidity}%</p>
                </div>
                <div className={statCard}>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-bold">
                    <Wind size={15} weight="fill" /> {t('current.wind')}
                  </div>
                  <p className="text-2xl font-extrabold mt-1">
                    {city.wind} <span className="text-sm font-semibold text-slate-400">{t('misc.windUnit')}</span>
                  </p>
                </div>
                <div className={statCard}>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-bold">
                    <Sun size={15} weight="fill" /> {t('current.uv')}
                  </div>
                  <p className="text-2xl font-extrabold mt-1">
                    {city.uv} <span className="text-sm font-semibold text-slate-400">{uvLabel(city.uv)}</span>
                  </p>
                </div>
                <div className={statCard}>
                  <div className="flex items-center gap-1.5 text-sky-300 text-xs font-bold">
                    <Gauge size={15} weight="fill" /> {t('current.pressure')}
                  </div>
                  <p className="text-2xl font-extrabold mt-1">
                    {city.pressure} <span className="text-sm font-semibold text-slate-400">{t('misc.pressureUnit')}</span>
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Hourly strip */}
          <section className="mt-5 rounded-3xl bg-white/5 border border-white/10 backdrop-blur p-5 sm:p-6">
            <h2 className="text-lg font-extrabold">{t('hourly.title')}</h2>
            <div className="flex gap-3 overflow-x-auto mt-4 pb-1">
              {hourly.map((h, i) => (
                <div
                  key={`${h.hour}-${i}`}
                  className={`shrink-0 w-20 rounded-2xl border p-3 text-center ${
                    i === 0 ? 'bg-sky-500/25 border-sky-400/40' : 'bg-white/5 border-white/10'
                  }`}
                >
                  <p className="text-xs font-bold text-sky-200/80">{i === 0 ? t('hourly.now') : `${h.hour}:00`}</p>
                  <div className="flex justify-center my-2">{condIcon(h.condition, 26)}</div>
                  <p className="font-extrabold">{fmtTemp(h.temp)}</p>
                  <p className="text-xs font-semibold text-sky-300 mt-1 flex items-center justify-center gap-0.5">
                    <Drop size={11} weight="fill" />
                    {h.rain}%
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid lg:grid-cols-5 gap-5 mt-5">
            {/* Rain radar */}
            <section className="lg:col-span-3 rounded-3xl bg-white/5 border border-white/10 backdrop-blur p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold">{t('radar.title')}</h2>
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 text-white text-sm font-bold px-3.5 py-2 hover:bg-sky-400 active:scale-95 transition-all duration-150"
                >
                  {playing ? <Pause size={15} weight="fill" /> : <Play size={15} weight="fill" />}
                  {playing ? t('radar.pause') : t('radar.play')}
                </button>
              </div>
              <p className="text-xs text-sky-200/60 mt-1">{t('radar.demoNote')}</p>
              <div className="rounded-2xl overflow-hidden border border-white/10 mt-4">
                <canvas ref={canvasRef} width={560} height={360} className="w-full h-auto block" aria-label={t('radar.title')} />
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-bold text-sky-200/80">
                  <span>{t('radar.last3h')}</span>
                  <span>
                    {t('radar.frameLabel')} {frame + 1}/{RADAR_FRAMES} · {frameMinutesAgo === 0 ? t('hourly.now') : `-${frameMinutesAgo} min`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={RADAR_FRAMES - 1}
                  value={frame}
                  onChange={(e) => {
                    setFrame(Number(e.target.value))
                    setPlaying(false)
                  }}
                  className="w-full mt-2 accent-sky-400"
                  aria-label={t('radar.frameLabel')}
                />
                <div className="flex flex-wrap gap-4 mt-2 text-xs font-semibold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-green-500/70 inline-block" /> {t('radar.intensityLight')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-yellow-400/70 inline-block" /> {t('radar.intensityModerate')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-500/70 inline-block" /> {t('radar.intensityHeavy')}
                  </span>
                </div>
              </div>
            </section>

            {/* 7-day forecast */}
            <section className="lg:col-span-2 rounded-3xl bg-white/5 border border-white/10 backdrop-blur p-5 sm:p-6">
              <h2 className="text-lg font-extrabold">{t('forecast.title')}</h2>
              <ul className="divide-y divide-white/10 mt-2">
                {city.forecast.map((d) => {
                  const date = new Date()
                  date.setDate(date.getDate() + d.offset)
                  const dayName = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date)
                  return (
                    <li key={d.offset} className="py-3 flex items-center gap-3">
                      <span className="w-24 shrink-0 text-sm font-bold">{d.offset === 0 ? t('forecast.today') : dayName}</span>
                      <span className="flex justify-center w-8 shrink-0">{condIcon(d.condition, 24)}</span>
                      <span className="hidden sm:inline text-xs font-semibold text-sky-300">{t(`cond.${d.condition}`)}</span>
                      <span className="ms-auto text-xs font-semibold text-sky-300 flex items-center gap-0.5">
                        <Drop size={11} weight="fill" />
                        {d.rain}%
                      </span>
                      <span className="text-sm font-bold w-24 text-end">
                        <span className="text-slate-400 font-semibold">{fmtTemp(d.low)}</span> / {fmtTemp(d.high)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          {/* Alerts */}
          <section className="mt-5 rounded-3xl bg-white/5 border border-white/10 backdrop-blur p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Lightning size={20} weight="fill" className="text-amber-300" />
              <h2 className="text-lg font-extrabold">{t('alerts.title')}</h2>
              {visibleAlerts.length > 0 && (
                <span className="min-w-6 h-6 px-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
                  {visibleAlerts.length}
                </span>
              )}
            </div>
            {visibleAlerts.length === 0 ? (
              <p className="text-sm text-slate-400 mt-3">{t('alerts.empty')}</p>
            ) : (
              <ul className="space-y-3 mt-4">
                {visibleAlerts.map((a) => (
                  <li
                    key={a.id}
                    className={`flex items-start gap-3 rounded-2xl border p-4 ${
                      a.severity === 'high'
                        ? 'bg-red-500/10 border-red-400/30'
                        : a.severity === 'medium'
                          ? 'bg-amber-500/10 border-amber-400/30'
                          : 'bg-sky-500/10 border-sky-400/30'
                    }`}
                  >
                    <Warning size={20} weight="fill" className={a.severity === 'high' ? 'text-red-400' : a.severity === 'medium' ? 'text-amber-300' : 'text-sky-300'} />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold">{lang === 'ar' ? a.titleAr : a.titleEn}</p>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            a.severity === 'high'
                              ? 'bg-red-500/20 text-red-300'
                              : a.severity === 'medium'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-sky-500/20 text-sky-200'
                          }`}
                        >
                          {t(`alerts.sev${a.severity === 'high' ? 'High' : a.severity === 'medium' ? 'Medium' : 'Low'}`)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 mt-1">{lang === 'ar' ? a.detailAr : a.detailEn}</p>
                    </div>
                    <button
                      onClick={() => dismissAlert(a.id)}
                      aria-label={t('alerts.dismiss')}
                      className="shrink-0 rounded-full p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors duration-150"
                    >
                      <X size={17} weight="bold" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Footer / reset */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pb-4">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Thermometer size={14} />
              {city.name} · {t('current.updated')}
            </p>
            <button
              onClick={resetDemo}
              className="inline-flex items-center gap-2 rounded-xl bg-white/5 border border-white/15 text-slate-200 font-bold py-2.5 px-4 hover:border-red-400/50 hover:text-red-300 transition-colors duration-200"
            >
              <ArrowCounterClockwise size={17} />
              {t('actions.reset')}
            </button>
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 animate-fade-slide">
          <div className="flex items-center gap-2 rounded-full bg-slate-900 border border-white/15 text-white text-sm font-bold px-4 py-2.5 shadow-lg">
            <CheckCircle size={18} className="text-emerald-400" weight="fill" />
            {toast}
          </div>
        </div>
      )}
    </div>
  )
}
