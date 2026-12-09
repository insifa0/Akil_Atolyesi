import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Calendar, GraduationCap, Music, Search, SlidersHorizontal, Sparkles, Trophy, X } from 'lucide-react'
import { GAME_CATALOG } from '../core/catalog'
import { getDailySeed, getTodayKey } from '../core/daily'
import { hasSavedGame } from '../core/storage'
import { sfx, unlockAudio } from '../core/audio'
import { unlockMusic } from '../core/music'
import type { MusicTrackPref } from '../core/music'
import type { AppSettings, GameCategory, GameMeta, GameStats } from '../core/types'
import { GameCoverArt } from './GameCoverArt'
import kasifErkekImg from '../assets/kasif-erkek.png'
import kasifKizImg from '../assets/kasif-kiz.png'

interface CatalogViewProps {
  settings: AppSettings
  stats: Record<string, GameStats>
  onUpdateSettings: (next: AppSettings) => void
  onSelectGame: (meta: GameMeta, isDaily?: boolean) => void
}

const CATEGORY_TABS: { id: 'all' | GameCategory; label: string }[] = [
  { id: 'all', label: '🌟 Tümü' },
  { id: 'strateji', label: '♟️ Strateji' },
  { id: 'dikkat', label: '⚡ Dikkat & Hız' },
  { id: 'mantik', label: '🧩 Mantık' },
]

const categoryCounts = {
  all: GAME_CATALOG.length,
  strateji: GAME_CATALOG.filter((game) => game.category === 'strateji').length,
  dikkat: GAME_CATALOG.filter((game) => game.category === 'dikkat').length,
  mantik: GAME_CATALOG.filter((game) => game.category === 'mantik').length,
}

const CATEGORY_ACCENT: Record<GameCategory, string> = {
  strateji: '#FF8C42',
  dikkat: '#29B6F6',
  mantik: '#2ECC71',
}

const MUSIC_TRACK_OPTIONS: { id: MusicTrackPref; label: string }[] = [
  { id: 'auto', label: 'Otomatik' },
  { id: 'atolye', label: 'Atölye' },
  { id: 'bulmaca', label: 'Bulmaca' },
  { id: 'yaris', label: 'Yarış' },
]

type PlayerFilter = 'all' | 'multi' | 'solo'

const PLAYER_FILTERS: { id: PlayerFilter; label: string }[] = [
  { id: 'all', label: 'Tüm Modlar' },
  { id: 'multi', label: '👥 2 Kişilik' },
  { id: 'solo', label: '🧩 Tek Kişilik' },
]

export function CatalogView({
  settings,
  stats,
  onUpdateSettings,
  onSelectGame,
}: CatalogViewProps) {
  const [category, setCategory] = useState<'all' | GameCategory>('all')
  const [playerFilter, setPlayerFilter] = useState<PlayerFilter>('all')
  const [query, setQuery] = useState('')
  const [showSettings, setShowSettings] = useState(false)

  const today = getTodayKey()
  const dailyGames = useMemo(() => GAME_CATALOG.filter((g) => g.supportsDaily), [])
  const dailyFeatured = useMemo(() => {
    const seed = getDailySeed('featured_daily', today)
    return dailyGames[seed % dailyGames.length] ?? GAME_CATALOG[0]
  }, [dailyGames, today])

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    return GAME_CATALOG.filter((g) => {
      if (category !== 'all' && g.category !== category) return false
      if (playerFilter === 'multi' && !g.playersLabel.includes('2')) return false
      if (playerFilter === 'solo' && g.playersLabel !== 'Tek Kişi') return false
      if (!q) return true
      return (
        g.name.toLocaleLowerCase('tr').includes(q) ||
        g.shortDesc.toLocaleLowerCase('tr').includes(q) ||
        String(g.num).includes(q)
      )
    })
  }, [category, playerFilter, query])

  const totalWins = Object.values(stats).reduce((sum, s) => sum + s.wins, 0)
  const dailyDone = stats[dailyFeatured.id]?.dailyCompletedDate === today

  const handleUnlock = () => {
    unlockAudio()
    unlockMusic()
  }

  return (
    <div onPointerDown={handleUnlock}>
      <header className="catalog-header">
        <div className="catalog-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="explorer-mascots" aria-hidden="true">
              <img src={kasifErkekImg} alt="" />
              <img src={kasifKizImg} alt="" />
            </div>
            <div className="catalog-title-wrap">
              <h1>Akıl Atölyesi <span>Merak Adası</span></h1>
              <p>{categoryCounts.all} Oyun • 🏆 {totalWins} Galibiyet</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className={`btn teacher-toggle-btn ${settings.teacherMode ? 'active' : ''}`}
              aria-pressed={settings.teacherMode}
              title="Öğretmen ve Sınıf Modunu Aç/Kapat"
              onClick={() => {
                handleUnlock()
                sfx.tap()
                onUpdateSettings({ ...settings, teacherMode: !settings.teacherMode })
              }}
            >
              <GraduationCap size={18} />
              <span>Öğretmen</span>
            </button>
            <button
              type="button"
              className="btn btn-icon"
              aria-label={settings.musicEnabled ? 'Müziği Kapat' : 'Müziği Aç'}
              title={settings.musicEnabled ? 'Müziği Kapat' : 'Müziği Aç'}
              onClick={() => {
                handleUnlock()
                sfx.tap()
                onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })
              }}
              style={{
                opacity: settings.musicEnabled ? 1 : 0.55,
                position: 'relative',
              }}
            >
              <Music size={19} />
              {!settings.musicEnabled && (
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    width: 24,
                    height: 2.5,
                    background: '#EF4444',
                    borderRadius: 2,
                    transform: 'rotate(-45deg)',
                  }}
                />
              )}
            </button>
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Ayarlar"
              onClick={() => {
                sfx.tap()
                setShowSettings(true)
              }}
            >
              <SlidersHorizontal size={19} />
            </button>
          </div>
        </div>

        <div className="search-box">
          <Search size={18} />
          <input
            id="catalog-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hangi oyunu oynayalım? (Satranç, Mangala...)"
            aria-label="Oyun ara"
          />
        </div>

        <nav className="filter-row" aria-label="Oyun kategorileri">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`filter-chip ${category === tab.id ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setCategory(tab.id)
              }}
            >
              {tab.label} ({categoryCounts[tab.id]})
            </button>
          ))}
        </nav>

        <nav className="filter-row filter-row-sub" aria-label="Oyuncu sayısı filtresi">
          {PLAYER_FILTERS.map((pf) => (
            <button
              key={pf.id}
              type="button"
              className={`filter-chip filter-chip-sm ${playerFilter === pf.id ? 'active' : ''}`}
              onClick={() => {
                sfx.tap()
                setPlayerFilter(pf.id)
              }}
            >
              {pf.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Vibrant Daily Challenge Hero Card */}
      <section className="daily-strip" aria-label="Günün Meydan Okuması">
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.74rem',
              fontWeight: 800,
              color: '#245e4c',
              marginBottom: 4,
            }}
          >
            <Calendar size={13} />
            <span>GÜNÜN GÖREVİ • {today}</span>
          </div>
          <div
            className="font-display"
            style={{ fontWeight: 700, fontSize: '1.1rem', color: '#154e43' }}
          >
            {dailyFeatured.icon} {dailyFeatured.name}
          </div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#245e4c' }}>
            {dailyDone ? '🎉 Bugünkü görevi tamamladın!' : 'Bugüne özel bulmaca seni bekliyor!'}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-oak btn-sm"
          onClick={() => {
            sfx.tap()
            onSelectGame(dailyFeatured, true)
          }}
        >
          <Sparkles size={15} />
          {dailyDone ? 'Tekrar' : 'Başla!'}
        </button>
      </section>

      {/* 36 Illustrated Toybox Game Cards */}
      <section className="catalog-grid" aria-label="Oyun listesi">
        {filtered.map((game) => {
          const saved = hasSavedGame(game.id)
          const st = stats[game.id]
          const cardAccent = CATEGORY_ACCENT[game.category]
          return (
            <button
              key={game.id}
              id={`card-${game.id}`}
              type="button"
              className="game-card"
              style={{ '--card-accent': cardAccent } as CSSProperties}
              onClick={() => {
                sfx.tap()
                onSelectGame(game, false)
              }}
            >
              <div className="game-card-cover">
                <GameCoverArt gameId={game.id} name={game.name} />
                <span className={`game-card-pill-overlay ${saved ? 'resume' : ''}`}>
                  {saved ? '▶ Devam' : `#${String(game.num).padStart(2, '0')}`}
                </span>
              </div>

              <div className="game-card-body">
                <h3>{game.name}</h3>
                <p>{game.shortDesc}</p>

                <div className="game-card-foot">
                  <span aria-label={`Zorluk ${game.complexity} / 5`}>
                    {'★'.repeat(game.complexity)}
                    {'☆'.repeat(5 - game.complexity)}
                  </span>
                  {st && st.wins > 0 ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        color: '#15803D',
                      }}
                    >
                      <Trophy size={13} /> {st.wins}
                    </span>
                  ) : (
                    <span className="game-badge">{game.playersLabel}</span>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </section>

      {/* Settings & Accessibility Modal */}
      {showSettings && (
        <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>⚙️ Ayarlar</h3>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                aria-label="Kapat"
                onClick={() => setShowSettings(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>Arka Plan Müziği</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                  Telifsiz çevrimdışı marimba &amp; kalimba melodisi
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.musicEnabled}
                className={`switch-btn ${settings.musicEnabled ? 'on' : ''}`}
                onClick={() => {
                  handleUnlock()
                  onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })
                }}
              />
            </div>

            {settings.musicEnabled && (
              <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: '0.84rem' }}>Müzik Teması</div>
                <div className="seg-group" style={{ width: '100%', justifyContent: 'space-between' }}>
                  {MUSIC_TRACK_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`seg-btn ${settings.musicTrack === opt.id ? 'active' : ''}`}
                      style={{ flex: 1, padding: '0 6px', fontSize: '0.76rem' }}
                      onClick={() => {
                        handleUnlock()
                        sfx.tap()
                        onUpdateSettings({ ...settings, musicTrack: opt.id })
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>Ses &amp; Titreşim</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                  Oyuncak sesleri ve dokunsal geri bildirim
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                className={`switch-btn ${settings.soundEnabled ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
                }
              />
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>Desen / Sembol Desteği</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                  Renk körlüğü için taş üstü işaretler
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.colorblindPatterns}
                className={`switch-btn ${settings.colorblindPatterns ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    colorblindPatterns: !settings.colorblindPatterns,
                  })
                }
              />
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>Azaltılmış Hareket</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                  Konfeti ve yaylanma efektlerini sadeleştirir
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.reducedMotion}
                className={`switch-btn ${settings.reducedMotion ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ ...settings, reducedMotion: !settings.reducedMotion })
                }
              />
            </div>

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>Öğretmen &amp; Sınıf Modu</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                  Öğreticiyi atlar, takım adı, süresiz mod ve büyük yazı açar
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.teacherMode}
                className={`switch-btn ${settings.teacherMode ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ ...settings, teacherMode: !settings.teacherMode })
                }
              />
            </div>

            {settings.teacherMode && (
              <div className="teacher-settings-box">
                <div className="teacher-name-grid">
                  <label className="teacher-field">
                    <span>1. Oyuncu / Takım</span>
                    <input
                      type="text"
                      maxLength={18}
                      value={settings.teacherP1Name}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, teacherP1Name: e.target.value })
                      }
                      placeholder="1. Oyuncu"
                    />
                  </label>
                  <label className="teacher-field">
                    <span>2. Oyuncu / Takım</span>
                    <input
                      type="text"
                      maxLength={18}
                      value={settings.teacherP2Name}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, teacherP2Name: e.target.value })
                      }
                      placeholder="2. Oyuncu"
                    />
                  </label>
                </div>

                <div className="setting-row">
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>Süresiz / Rahat Mod</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-soft)' }}>
                      Dikkat ve hafıza oyunlarında geri sayımı durdurur
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.teacherRelaxedTimer}
                    className={`switch-btn ${settings.teacherRelaxedTimer ? 'on' : ''}`}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        teacherRelaxedTimer: !settings.teacherRelaxedTimer,
                      })
                    }
                  />
                </div>

                <div className="setting-row">
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>Büyük Yazı &amp; Yüksek Kontrast</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-soft)' }}>
                      Dizüstü bilgisayar ekranı için büyük ve net görünüm
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.teacherLargeText}
                    className={`switch-btn ${settings.teacherLargeText ? 'on' : ''}`}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        teacherLargeText: !settings.teacherLargeText,
                      })
                    }
                  />
                </div>
              </div>
            )}

            <div className="setting-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>Gri Tonlama Test Modu</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                  Siyah-beyaz okunabilirlik kontrolü
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.grayscaleTest}
                className={`switch-btn ${settings.grayscaleTest ? 'on' : ''}`}
                onClick={() =>
                  onUpdateSettings({ ...settings, grayscaleTest: !settings.grayscaleTest })
                }
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-oak"
                onClick={() => setShowSettings(false)}
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
