'use client'

import { useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, Camera, CarFront, ChevronRight, Download, Eye, FileBarChart, Fingerprint, Plus, RefreshCw, Search, ShieldAlert, Video } from 'lucide-react'

type User = { full_name: string; role: string }
type Row = Record<string, unknown> & { id?: string | number }
type Resource<T> = { data: T | null; error: string; loading: boolean; reload: () => void }

function useEndpoint<T>(path: string, interval = 0): Resource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const token = sessionStorage.getItem('ag-token')
        const response = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
        if (response.status === 401) { sessionStorage.removeItem('ag-token'); window.location.assign('/login'); throw new Error('Your session expired. Sign in again.') }
        if (response.status === 403) window.dispatchEvent(new CustomEvent('ag-forbidden'))
        if (!response.ok) throw new Error(`Request failed (${response.status}).`)
        if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('API did not return JSON. Verify the backend service and proxy configuration.')
        const result = await response.json() as T
        if (active) { setData(result); setError('') }
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load data.') }
      finally { if (active) setLoading(false) }
    }
    void load()
    const timer = interval ? window.setInterval(() => setVersion(value => value + 1), interval) : undefined
    return () => { active = false; if (timer) window.clearInterval(timer) }
  }, [path, interval, version])
  return { data, error, loading, reload: () => { setLoading(true); setVersion(value => value + 1) } }
}

const config: Record<string, { title: string; description: string; endpoint: string; icon: typeof Activity }> = {
  '/live': { title: 'Live Monitoring', description: 'Review the live engine status, latest plate reads, and camera activity.', endpoint: '/dashboard', icon: Video },
  '/detections': { title: 'Detections Log', description: 'Browse face, animal, and vehicle detections returned by the security API.', endpoint: '/detections/faces?limit=50&offset=0', icon: Activity },
  '/faces': { title: 'Face Registry', description: 'Review registered people, access permissions, and enrollment records.', endpoint: '/persons', icon: Fingerprint },
  '/vehicles': { title: 'Vehicles & Plates', description: 'Manage access records and review recognized plates.', endpoint: '/vehicles', icon: CarFront },
  '/alerts': { title: 'Alerts', description: 'Review active security events and their current response state.', endpoint: '/alerts?limit=50&offset=0', icon: ShieldAlert },
  '/trace': { title: 'Police Trace', description: 'Search and review sightings across cameras and time.', endpoint: '/detections/vehicles?limit=50&offset=0', icon: Search },
  '/reports': { title: 'Reports', description: 'Analyze daily camera activity and detection trends.', endpoint: `/reports/daily?date=${new Date().toISOString().slice(0, 10)}&tz=${-new Date().getTimezoneOffset()}`, icon: FileBarChart },
  '/cameras': { title: 'Cameras', description: 'Monitor camera connectivity, locations, and last-seen times.', endpoint: '/cameras', icon: Camera },
  '/users': { title: 'Users & Roles', description: 'Review the accounts and roles with access to this workspace.', endpoint: '/users', icon: Fingerprint },
  '/settings': { title: 'Settings', description: 'Profile and API connection information for your workspace.', endpoint: '/auth/me', icon: Activity },
}
const columns: Record<string, string[]> = {
  '/faces': ['full_name', 'access', 'face_count', 'consent_at', 'created_at', 'is_active'],
  '/vehicles': ['plate', 'vtype', 'owner', 'access', 'is_active', 'created_at'],
  '/cameras': ['name', 'location', 'is_active', 'last_seen'],
  '/users': ['email', 'full_name', 'role', 'is_active', 'last_login'],
  '/alerts': ['type', 'message', 'status', 'camera_id', 'created_at'],
  '/detections': ['at', 'kind', 'person_name', 'status', 'camera_id', 'similarity', 'conf'],
  '/trace': ['at', 'plate', 'owner', 'status', 'camera_id', 'conf'],
}
const heading = (key: string) => key.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase())
const display = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'boolean' ? (value ? 'Active' : 'Inactive') : typeof value === 'string' && (value.endsWith('Z') || value.includes('T')) && !Number.isNaN(Date.parse(value)) ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : String(value)

export function RouteContent({ pathname, query, user }: { pathname: string; query: string; user: User | null }) {
  const route = config[pathname] || config['/settings']
  const [filter, setFilter] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [tab, setTab] = useState(pathname === '/alerts' ? 'New' : 'Faces & Animals')
  const endpoint = pathname === '/faces' || pathname === '/vehicles'
    ? `${route.endpoint}${route.endpoint.includes('?') ? '&' : '?'}q=${encodeURIComponent(query)}`
    : pathname === '/detections'
      ? `/detections/${tab === 'Vehicles' ? 'vehicles' : 'faces'}?limit=50&offset=0`
      : pathname === '/reports'
        ? `/reports/daily?date=${date}&tz=${-new Date().getTimezoneOffset()}`
        : pathname === '/trace'
          ? `/detections/vehicles?limit=50&offset=0${filter ? `&plate=${encodeURIComponent(filter)}` : ''}`
          : route.endpoint
  const interval = pathname === '/alerts' ? 5000 : 0
  const resource = useEndpoint<unknown>(endpoint, interval)
  const [liveState, setLiveState] = useState<Row | null>(null)
  const Icon = route.icon
  useEffect(() => {
    if (pathname !== '/live') return
    let active = true
    const refresh = async () => { try { const response = await fetch('/live/api/state'); if (response.ok && active) setLiveState(await response.json() as Row) } catch { if (active) setLiveState(null) } }
    void refresh()
    const timer = window.setInterval(refresh, 600)
    return () => { active = false; window.clearInterval(timer) }
  }, [pathname])
  const payload = resource.data as { total?: number; items?: Row[]; cameras?: Row[]; totals?: Row; today?: Row; new_alerts?: number } | Row[] | null
  const rows = Array.isArray(payload) ? payload : payload?.items || payload?.cameras || []
  const keys = columns[pathname] || (rows[0] ? Object.keys(rows[0]).slice(0, 6) : [])
  const filteredRows = useMemo(() => rows.filter(row => (!filter || Object.values(row).some(value => String(value ?? '').toLowerCase().includes(filter.toLowerCase()))) && (pathname !== '/alerts' || tab === 'Faces & Animals' || String(row.status ?? '').toLowerCase() === tab.toLowerCase())), [rows, filter, pathname, tab])
  const count = Array.isArray(payload) ? payload.length : payload?.total ?? rows.length
  const isAdmin = user?.role?.toLowerCase() === 'admin'

  return <div className="route-screen">
    <div className="page-heading"><div><div className="eyebrow">SECURITY WORKSPACE <span className="heading-dot" /></div><h1>{route.title}</h1><p>{route.description}</p></div><div className="route-heading-actions"><span className={`live-pill ${resource.error && pathname !== '/live' ? 'is-error' : ''}`}><i className="live-dot" /> {pathname === '/live' ? String(liveState?.status || 'Engine status') : pathname === '/alerts' ? resource.error ? 'API unavailable' : resource.loading ? 'Connecting to API' : 'Auto-refresh · 5 sec' : resource.error ? 'API unavailable' : resource.loading ? 'Connecting to API' : 'API connected'}</span><button className="outline-button" onClick={resource.reload}><RefreshCw size={15} /> Refresh</button></div></div>
    {resource.error && <div className="route-error" role="alert"><AlertTriangle size={17} /><div><strong>Unable to load {route.title.toLowerCase()}</strong><span>{resource.error}</span></div><button className="outline-button" onClick={resource.reload}>Retry</button></div>}
    {pathname === '/live' ? <LiveScreen state={liveState} /> : pathname === '/reports' ? <ReportScreen payload={payload} rows={rows} loading={resource.loading} error={resource.error} date={date} setDate={setDate} reload={resource.reload} /> : pathname === '/trace' ? <TraceScreen rows={filteredRows} query={filter} setQuery={setFilter} /> : pathname === '/settings' ? <SettingsScreen data={payload as Row | null} user={user} /> : <>
      {pathname === '/detections' && <div className="route-toolbar route-tabs"><button className={tab === 'Faces & Animals' ? 'selected' : ''} onClick={() => setTab('Faces & Animals')}>Faces &amp; Animals</button><button className={tab === 'Vehicles' ? 'selected' : ''} onClick={() => setTab('Vehicles')}>Vehicles</button><label className="searchbox"><Search size={15} /><input aria-label="Filter records" placeholder="Filter current results" value={filter} onChange={event => setFilter(event.target.value)} /></label></div>}
      {pathname !== '/detections' && <div className="route-toolbar"><label className="searchbox"><Search size={15} /><input aria-label={`Search ${route.title}`} placeholder={pathname === '/alerts' ? 'Filter alerts…' : 'Search current results…'} value={filter} onChange={event => setFilter(event.target.value)} /></label>{pathname === '/alerts' && <div className="route-tabs"><button className={tab === 'New' ? 'selected' : ''} onClick={() => setTab('New')}>New</button><button className={tab === 'Acknowledged' ? 'selected' : ''} onClick={() => setTab('Acknowledged')}>Acknowledged</button><button className={tab === 'Resolved' ? 'selected' : ''} onClick={() => setTab('Resolved')}>Resolved</button></div>}{['/faces', '/vehicles', '/cameras', '/users'].includes(pathname) && (pathname !== '/users' || isAdmin) && user?.role?.toLowerCase() !== 'viewer' && <button className="primary-button" onClick={() => window.dispatchEvent(new CustomEvent('ag-forbidden'))}><Plus size={16} /> Add {pathname === '/faces' ? 'person' : pathname === '/vehicles' ? 'vehicle' : pathname === '/cameras' ? 'camera' : 'user'}</button>}</div>}
      {pathname === '/faces' && <div className="route-summary"><SummaryCard label="People in registry" value={count} icon={Fingerprint} /><SummaryCard label="Allowed access" value={rows.filter(row => row.access === 'Allowed').length} icon={Eye} /><SummaryCard label="Consent recorded" value={rows.filter(row => Boolean(row.consent_at)).length} icon={ShieldAlert} /></div>}
      {pathname === '/vehicles' && <div className="route-summary"><SummaryCard label="Registered vehicles" value={count} icon={CarFront} /><SummaryCard label="Allowed" value={rows.filter(row => row.access === 'Allowed').length} icon={Eye} /><SummaryCard label="Blocked" value={rows.filter(row => row.access === 'Blocked').length} icon={ShieldAlert} /></div>}
      {pathname === '/cameras' && <div className="route-summary"><SummaryCard label="Total cameras" value={count} icon={Camera} /><SummaryCard label="Active" value={rows.filter(row => row.is_active).length} icon={Activity} /><SummaryCard label="Offline / inactive" value={rows.filter(row => !row.is_active).length} icon={ShieldAlert} /></div>}
      {pathname === '/alerts' && <div className="route-summary"><SummaryCard label="New alerts" value={rows.filter(row => row.status === 'New').length} icon={ShieldAlert} /><SummaryCard label="Acknowledged" value={rows.filter(row => row.status === 'Acknowledged').length} icon={Eye} /><SummaryCard label="Total returned" value={count} icon={Activity} /></div>}
      {pathname === '/users' && !isAdmin ? <section className="route-panel route-empty"><ShieldAlert /><h2>Administrator access required</h2><p>User management is available to Admin accounts only.</p></section> : <ResourceTable title={pathname === '/detections' && tab === 'Vehicles' ? 'Vehicle detections' : route.title} keys={pathname === '/detections' && tab === 'Vehicles' ? ['at', 'plate', 'vtype', 'status', 'camera_id', 'conf'] : keys} rows={filteredRows} loading={resource.loading} error={resource.error} empty={resource.loading ? 'Loading records from the API…' : 'No records were returned for this view.'} count={count} />}
      {pathname === '/vehicles' && <VehicleReads />}
    </>}
  </div>
}

function SummaryCard({ label, value, icon: Icon }: { label: string; value: unknown; icon: typeof Activity }) { return <section className="route-summary-card"><span className="route-summary-icon"><Icon size={17} /></span><span>{label}</span><strong>{value == null ? '—' : String(value)}</strong></section> }
function ResourceTable({ title, keys, rows, loading, error, empty, count }: { title: string; keys: string[]; rows: Row[]; loading: boolean; error: string; empty: string; count: number }) { return <section className="route-panel"><div className="route-panel-head"><div><h2>{title}</h2><p>{error ? 'Report unavailable' : `${count} record${count === 1 ? '' : 's'} from the connected API`}</p></div><button className="outline-button" onClick={() => { const csv = [keys.join(','), ...rows.map(row => keys.map(key => `"${String(row[key] ?? '').replaceAll('"', '""')}"`).join(','))].join('\n'); const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `${title.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); URL.revokeObjectURL(link.href) }}><Download size={15} /> Export CSV</button></div>{loading ? <div className="route-skeleton"><span /><span /><span /></div> : error ? <div className="route-empty"><AlertTriangle /><p>{error}</p></div> : rows.length ? <div className="table-wrap"><table><thead><tr>{keys.map(key => <th key={key}>{heading(key)}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id ?? index}>{keys.map(key => <td key={key}>{key === 'status' || key === 'access' ? <span className={`status-chip ${String(row[key]).toLowerCase() === 'authorized' || String(row[key]).toLowerCase() === 'allowed' || String(row[key]).toLowerCase() === 'resolved' ? 'good' : 'bad'}`}><i />{display(row[key])}</span> : display(row[key])}</td>)}</tr>)}</tbody></table></div> : <div className="route-empty"><span><IconEmpty /></span><strong>Nothing to show yet</strong><p>{empty}</p></div>}<div className="route-table-foot">Showing {rows.length} of {count} records <span>Times are shown in your local timezone</span></div></section> }
function IconEmpty() { return <FileBarChart size={21} /> }
function LiveScreen({ state }: { state: Row | null }) { const plate = state?.plate as Row | null; return <div className="route-live-grid"><section className="route-panel"><div className="route-panel-head"><div><h2>Live camera feed</h2><p>{String(state?.status || 'Waiting for live engine')}</p></div><a className="outline-button" href="/cameras"><Camera size={15} /> Cameras</a></div><div className="route-video"><Video size={38} /><span>Live frame will appear when the engine is connected</span><b>LIVE · {String(state?.status || 'CONNECTING')}</b></div><div className="route-live-actions"><button className="primary-button" onClick={() => fetch('/live/camera', { method: 'POST' })}><Video size={15} /> Live camera</button><button className="outline-button" onClick={() => fetch('/live/save', { method: 'POST' })}><Download size={15} /> Save evidence</button></div></section><section className="route-panel"><div className="route-panel-head"><div><h2>Latest plate read</h2><p>Live number plate recognition</p></div><CarFront size={19} /></div><div className="route-plate">{String(plate?.text || 'Awaiting plate')}</div><div className="route-data-line"><span>Confidence</span><strong>{plate?.conf == null ? '—' : `${Math.round(Number(plate.conf) * 100)}%`}</strong></div><div className="route-data-line"><span>State messages</span><strong>{Array.isArray(state?.msg) ? state.msg.length : 0}</strong></div><a className="route-inline-link" href="/detections">Review detections <ChevronRight size={15} /></a></section></div> }
function VehicleReads() { const [search, setSearch] = useState(''); const resource = useEndpoint<{ total: number; items: Row[] }>(`/detections/vehicles?limit=50&offset=0${search ? `&plate=${encodeURIComponent(search)}` : ''}`); return <section className="route-panel vehicle-read-panel"><div className="route-panel-head"><div><h2>Plate reads</h2><p>Recent number-plate detections</p></div><label className="searchbox"><Search size={15} /><input aria-label="Search plates" placeholder="Search plate" value={search} onChange={event => setSearch(event.target.value)} /></label></div>{resource.error ? <div className="route-empty"><AlertTriangle /><p>{resource.error}</p><button onClick={resource.reload}>Retry</button></div> : <div className="table-wrap"><table><thead><tr>{['Plate', 'Vehicle type', 'Owner', 'Status', 'Camera', 'Time'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{resource.data?.items?.map(row => <tr key={row.id}>{['plate', 'vtype', 'owner', 'status', 'camera_id', 'at'].map(key => <td key={key}>{display(row[key])}</td>)}</tr>)}</tbody></table>{!resource.loading && !resource.data?.items?.length && <div className="route-empty"><p>No plate reads returned by the API.</p></div>}</div>}</section> }
function TraceScreen({ rows, query, setQuery }: { rows: Row[]; query: string; setQuery: (value: string) => void }) { return <><section className="route-panel"><div className="route-panel-head"><div><h2>Search sightings</h2><p>Look up a registered vehicle or a known sighting.</p></div></div><label className="trace-search"><Search size={18} /><input aria-label="Search by plate or person" placeholder="Enter a plate number or person name" value={query} onChange={event => setQuery(event.target.value)} /></label><div className="trace-note">Search uses the vehicle detection endpoint. Face-photo search is not available.</div></section><ResourceTable title="Sighting timeline" keys={['at', 'plate', 'owner', 'status', 'camera_id', 'conf']} rows={rows} loading={false} error="" empty="Search to see matching sightings." count={rows.length} /></> }
function ReportScreen({ payload, rows, loading, error, date, setDate, reload }: { payload: { totals?: Row } | Row[] | null; rows: Row[]; loading: boolean; error: string; date: string; setDate: (value: string) => void; reload: () => void }) { const totals = Array.isArray(payload) ? null : payload?.totals; const keys = ['authorized_faces', 'unauthorized_faces', 'animals', 'authorized_vehicles', 'unauthorized_vehicles', 'alerts']; return <><div className="route-toolbar report-controls"><label className="form-label">Report date<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label><label className="form-label">Timezone offset (minutes)<input type="number" value={-new Date().getTimezoneOffset()} readOnly /></label><button className="outline-button" onClick={reload}><RefreshCw size={15} /> Refresh report</button><button className="outline-button" onClick={() => window.print()}><Download size={15} /> Print / PDF</button></div><div className="route-summary">{keys.map(key => <SummaryCard key={key} label={heading(key)} value={totals?.[key]} icon={FileBarChart} />)}</div><ResourceTable title="Per-camera daily report" keys={['camera', ...keys]} rows={rows} loading={loading} error={error} empty="No daily camera report was returned for this date." count={rows.length} /></> }
function SettingsScreen({ data, user }: { data: Row | null; user: User | null }) { return <div className="route-live-grid"><section className="route-panel"><div className="route-panel-head"><div><h2>Profile</h2><p>Account details returned by the authentication API.</p></div></div><div className="route-data-line"><span>Name</span><strong>{String(data?.full_name || user?.full_name || '—')}</strong></div><div className="route-data-line"><span>Email</span><strong>{String(data?.email || '—')}</strong></div><div className="route-data-line"><span>Role</span><strong>{String(data?.role || user?.role || '—')}</strong></div><div className="route-data-line"><span>Last sign in</span><strong>{display(data?.last_login)}</strong></div></section><section className="route-panel"><div className="route-panel-head"><div><h2>API connection</h2><p>Health status is provided by the configured REST API.</p></div><Activity size={18} /></div><ApiHealth /><div className="route-data-line"><span>Alert cooldown</span><strong>Managed by the alert service</strong></div></section></div> }
function ApiHealth() { const health = useEndpoint<Row>('/health'); return <div className="route-data-line"><span>API health</span><strong>{health.error ? 'Unavailable' : health.loading ? 'Checking…' : String(health.data?.status || 'Connected')}</strong></div> }
