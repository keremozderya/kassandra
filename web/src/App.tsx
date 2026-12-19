import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { IS_CONTRACT_SET, OPEN_ALARM_ADDRESS } from './chain/contract'
import { chain } from './chain/monad'
import HakkindaPage from './features/hakkinda/HakkindaPage'
import IzleyiciPage from './features/izleyici/IzleyiciPage'
import KurulumPage from './features/kurulum/KurulumPage'
import PanoPage from './features/pano/PanoPage'
import SensorPage from './features/sensor/SensorPage'
import SensorlerPage from './features/sensorler/SensorlerPage'
import { useActiveSensorId } from './lib/sensorId'
import { AddressLink, Notice } from './lib/ui'

const NAV = [
  { to: '/', label: 'Pano' },
  { to: '/sensorler', label: 'Sensörler' },
  { to: '/sensor', label: 'Benzetim' },
  { to: '/izleyici', label: 'İzleyici' },
  { to: '/kurulum', label: 'Kurulum' },
  { to: '/hakkinda', label: 'Hakkında' },
] as const

export default function App() {
  const [activeSensorId] = useActiveSensorId()
  return (
    <HashRouter>
      <div className="flex min-h-dvh flex-col">
        <header className="border-b border-line bg-panel">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3">
            <NavLink to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
              <svg viewBox="0 0 20 20" className="size-5 text-alarm" aria-hidden="true">
                <circle cx="10" cy="10" r="4.5" fill="currentColor" />
                <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
              </svg>
              Kassandra
            </NavLink>
            <nav aria-label="Sayfalar" className="flex flex-wrap gap-1">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `rounded px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
                      isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-sm text-muted">
              {activeSensorId !== null ? (
                <NavLink to="/sensorler" className="tabular rounded border border-line-strong px-2 py-0.5 text-ink hover:bg-raised">
                  Sensör {activeSensorId.toString()}
                </NavLink>
              ) : null}
              <span>{chain.name}</span>
              {IS_CONTRACT_SET ? <AddressLink address={OPEN_ALARM_ADDRESS} /> : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
          {IS_CONTRACT_SET ? null : (
            <div className="mb-8">
              <Notice tone="warn">
                Sözleşme adresi henüz ayarlanmadı. Yerelde denemek için <code className="font-mono">web/.env.example</code>{' '}
                dosyasındaki adımları izle; testnet adresi deploy'dan sonra eklenecek.
              </Notice>
            </div>
          )}
          <Routes>
            <Route path="/" element={<PanoPage />} />
            <Route path="/sensorler" element={<SensorlerPage />} />
            <Route path="/sensor" element={<SensorPage />} />
            <Route path="/izleyici" element={<IzleyiciPage />} />
            <Route path="/kurulum" element={<KurulumPage />} />
            <Route path="/hakkinda" element={<HakkindaPage />} />
          </Routes>
        </main>

        <footer className="border-t border-line">
          <div className="mx-auto w-full max-w-6xl px-5 py-4 text-sm text-faint">
            Bağımsız kayıt katmanıdır; yerel alarmın ya da tahliyenin yerini tutmaz. Demo verisi benzetimdir.
          </div>
        </footer>
      </div>
    </HashRouter>
  )
}
