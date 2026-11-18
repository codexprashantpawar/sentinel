'use client'

import { useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, Camera, CarFront, ChevronRight, Download, Eye, FileBarChart, Fingerprint, Plus, RefreshCw, Search, ShieldAlert, Video, UserPlus, User, Mail, KeyRound, MapPin, Link2, StickyNote, ShieldCheck, ImagePlus, Tag, UserCog, FileText, X } from 'lucide-react'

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
'/faces': ['full_name', 'access', 'face_status', 'consent_at', 'created_at', 'is_active'],
  '/vehicles': ['plate', 'vtype', 'owner', 'access', 'is_active', 'created_at'],
  '/cameras': ['name', 'location', 'is_active', 'last_seen'],
  '/users': ['email', 'full_name', 'role', 'is_active', 'last_login'],
  '/alerts': ['type', 'message', 'status', 'camera_id', 'created_at'],
  // '/detections': ['at', 'kind', 'person_name', 'status', 'camera_id', 'similarity', 'conf'],
  '/detections': ['at', 'kind', 'person_name', 'status', 'camera_id'],  // 'similarity', 'conf' hidden for demo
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
  const [adding, setAdding] = useState(false)
  const [enroll, setEnroll] = useState<{ id: number; name: string } | null>(null)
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
  const shownRows = pathname === '/faces' ? filteredRows.map(row => ({ ...row, face_status: Number(row.face_count) > 0 ? `${row.face_count} angles enrolled` : 'No face' })) : filteredRows

return <div className="route-screen">
    {adding && <AddDialog pathname={pathname} onClose={() => setAdding(false)} onDone={created => { setAdding(false); resource.reload(); }} />}
    
    <div className="page-heading"><div><div className="eyebrow">SECURITY WORKSPACE <span className="heading-dot" /></div><h1>{route.title}</h1><p>{route.description}</p></div><div className="route-heading-actions"><span className={`live-pill ${resource.error && pathname !== '/live' ? 'is-error' : ''}`}><i className="live-dot" /> {pathname === '/live' ? String(liveState?.status || 'Engine status') : pathname === '/alerts' ? resource.error ? 'API unavailable' : resource.loading ? 'Connecting to API' : 'Auto-refresh · 5 sec' : resource.error ? 'API unavailable' : resource.loading ? 'Connecting to API' : 'API connected'}</span><button className="outline-button" onClick={resource.reload}><RefreshCw size={15} /> Refresh</button></div></div>
    {resource.error && <div className="route-error" role="alert"><AlertTriangle size={17} /><div><strong>Unable to load {route.title.toLowerCase()}</strong><span>{resource.error}</span></div><button className="outline-button" onClick={resource.reload}>Retry</button></div>}
    {pathname === '/live' ? <LiveScreen state={liveState} /> : pathname === '/reports' ? <DetectionReport /> : pathname === '/trace' ? <TraceScreen rows={filteredRows} query={filter} setQuery={setFilter} /> : pathname === '/settings' ? <SettingsScreen data={payload as Row | null} user={user} /> : <>
      {pathname === '/detections' && <div className="route-toolbar route-tabs"><button className={tab === 'Faces & Animals' ? 'selected' : ''} onClick={() => setTab('Faces & Animals')}>Faces &amp; Animals</button><button className={tab === 'Vehicles' ? 'selected' : ''} onClick={() => setTab('Vehicles')}>Vehicles</button><label className="searchbox"><Search size={15} /><input aria-label="Filter records" placeholder="Filter current results" value={filter} onChange={event => setFilter(event.target.value)} /></label></div>}
      {pathname !== '/detections' && <div className="route-toolbar"><label className="searchbox"><Search size={15} /><input aria-label={`Search ${route.title}`} placeholder={pathname === '/alerts' ? 'Filter alerts…' : 'Search current results…'} value={filter} onChange={event => setFilter(event.target.value)} /></label>{pathname === '/alerts' && <div className="route-tabs"><button className={tab === 'New' ? 'selected' : ''} onClick={() => setTab('New')}>New</button><button className={tab === 'Acknowledged' ? 'selected' : ''} onClick={() => setTab('Acknowledged')}>Acknowledged</button><button className={tab === 'Resolved' ? 'selected' : ''} onClick={() => setTab('Resolved')}>Resolved</button></div>}{['/faces', '/vehicles', '/cameras', '/users'].includes(pathname) && (pathname !== '/users' || isAdmin) && user?.role?.toLowerCase() !== 'viewer' && <button className="primary-button" onClick={() => setAdding(true)}><Plus size={16} /> Add {pathname === '/faces' ? 'person' : pathname === '/vehicles' ? 'vehicle' : pathname === '/cameras' ? 'camera' : 'user'}</button>}</div>}
      {pathname === '/faces' && <div className="route-summary"><SummaryCard label="People in registry" value={count} icon={Fingerprint} /><SummaryCard label="Allowed access" value={rows.filter(row => row.access === 'Allowed').length} icon={Eye} /><SummaryCard label="Consent recorded" value={rows.filter(row => Boolean(row.consent_at)).length} icon={ShieldAlert} /></div>}
      
      
      {pathname === '/vehicles' && <div className="route-summary"><SummaryCard label="Registered vehicles" value={count} icon={CarFront} /><SummaryCard label="Allowed" value={rows.filter(row => row.access === 'Allowed').length} icon={Eye} /><SummaryCard label="Blocked" value={rows.filter(row => row.access === 'Blocked').length} icon={ShieldAlert} /></div>}
      {pathname === '/cameras' && <div className="route-summary"><SummaryCard label="Total cameras" value={count} icon={Camera} /><SummaryCard label="Active" value={rows.filter(row => row.is_active).length} icon={Activity} /><SummaryCard label="Offline / inactive" value={rows.filter(row => !row.is_active).length} icon={ShieldAlert} /></div>}
      {pathname === '/alerts' && <div className="route-summary"><SummaryCard label="New alerts" value={rows.filter(row => row.status === 'New').length} icon={ShieldAlert} /><SummaryCard label="Acknowledged" value={rows.filter(row => row.status === 'Acknowledged').length} icon={Eye} /><SummaryCard label="Total returned" value={count} icon={Activity} /></div>}
      {pathname === '/users' && !isAdmin ? <section className="route-panel route-empty"><ShieldAlert /><h2>Administrator access required</h2><p>User management is available to Admin accounts only.</p></section> : <ResourceTable title={pathname === '/detections' && tab === 'Vehicles' ? 'Vehicle detections' : route.title} keys={pathname === '/detections' && tab === 'Vehicles' ? ['at', 'plate', 'vtype', 'status', 'camera_id', 'conf'] : keys} rows={shownRows} loading={resource.loading} error={resource.error} empty={resource.loading ? 'Loading records from the API…' : 'No records were returned for this view.'} count={count} />}
      {pathname === '/vehicles' && <VehicleReads />}
    </>}
  </div>
}

type Field = { name: string; label: string; type?: 'text' | 'password' | 'select' | 'checkbox' | 'file'; options?: string[]; required?: boolean }
const FORMS: Record<string, { title: string; url: string; fields: Field[] }> = {
  '/faces': { title: 'Add person', url: '/persons', fields: [
    { name: 'full_name', label: 'Full name', required: true },
    { name: 'access', label: 'Access', type: 'select', options: ['Allowed', 'Blocked'] },
    { name: 'notes', label: 'Notes' },
    { name: 'consent', label: "Person's consent to store face data is recorded", type: 'checkbox', required: true },
    { name: 'photos', label: 'Face photos (1 to 10, front and slightly turned)', type: 'file' },
  ] },
  '/vehicles': { title: 'Add vehicle', url: '/vehicles', fields: [
    { name: 'plate', label: 'Plate number', required: true },
    { name: 'vtype', label: 'Vehicle type', type: 'select', options: ['', 'car', 'truck', 'bus', 'motorcycle', 'bicycle'] },
    { name: 'owner', label: 'Owner name' },
    { name: 'access', label: 'Access', type: 'select', options: ['Allowed', 'Blocked'] },
    { name: 'notes', label: 'Notes' },
  ] },
  '/cameras': { title: 'Add camera', url: '/cameras', fields: [
    { name: 'name', label: 'Camera name', required: true },
    { name: 'location', label: 'Location' },
    { name: 'source_url', label: 'Camera address (RTSP or device number)', required: true },
  ] },
  '/users': { title: 'Add user', url: '/users', fields: [
    { name: 'email', label: 'Email', required: true },
    { name: 'full_name', label: 'Full name', required: true },
    { name: 'password', label: 'Password (min 8 characters)', type: 'password', required: true },
    { name: 'role', label: 'Role', type: 'select', options: ['Viewer', 'Operator', 'Admin'] },
  ] },
}
function apiError(status: number, detail: unknown) {
  if (status === 403) return 'Your role cannot do this.'
  const d = (detail as { detail?: unknown } | null)?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((x: { loc?: unknown[]; msg?: string }) => `${String(x.loc?.slice(-1)[0] ?? '')}: ${x.msg ?? ''}`).join('; ')
  return `Request failed (${status}).`
}
const FIELD_ICON: Record<string, typeof User> = { full_name: User, access: ShieldCheck, notes: StickyNote, plate: Tag, vtype: CarFront, owner: User, name: Camera, location: MapPin, source_url: Link2, email: Mail, password: KeyRound, role: UserCog }
function AddDialog({ pathname, onClose, onDone }: { pathname: string; onClose: () => void; onDone: (created?: { id?: number; full_name?: string } | null) => void }) {
  const form = FORMS[pathname]
  const [values, setValues] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries((form?.fields ?? []).map(f => [f.name, f.type === 'checkbox' ? false : f.type === 'select' ? f.options![0] : ''])))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [pid, setPid] = useState<number | null>(null)
  const addPhotos = async (id: number) => {
    const fd = new FormData()
    files.forEach(f => fd.append('files', f))
    const token = sessionStorage.getItem('ag-token')
    const res = await fetch(`/api/persons/${id}/faces/enroll`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: fd })
    const data = await res.json().catch(() => null)
    if (!res.ok) { setError(apiError(res.status, data)); return false }
    if (!data.saved) { setError(`No usable face: ${data.skipped.map((s: { why: string }) => s.why).join('; ')}. Choose another photo and press Save again.`); return false }
    return true
  }
  if (!form) return null
  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (pid) { if (await addPhotos(pid)) onDone({ id: pid }); return }
      if (pathname === '/faces' && files.length === 0) { setError('Add at least one face photo.'); return }
      const body = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''))
      const token = sessionStorage.getItem('ag-token')
      const response = await fetch(`/api${form.url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      })
      if (response.status === 401) { sessionStorage.removeItem('ag-token'); window.location.assign('/login'); return }
      if (!response.ok) { setError(apiError(response.status, await response.json().catch(() => null))); return }
      const created = await response.json().catch(() => null)
      if (pathname === '/faces' && created?.id) { setPid(created.id); if (await addPhotos(created.id)) onDone(created); return }
      onDone(created)
    } catch {
      setError('Cannot reach the API.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,18,41,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseDown={onClose}>
      {/* <form onSubmit={event => void submit(event)} onMouseDown={event => event.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 24, width: 'min(460px, 92vw)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700 }}>{form.title}</h2>
        {form.fields.map(f => f.type === 'file' ? (
          <label key={f.name} className="form-label">{f.label}
            <input type="file" accept="image/*" multiple onChange={e => setFiles(Array.from(e.target.files ?? []).slice(0, 10))} />
            {files.length > 0 && <small>{files.length} photo{files.length === 1 ? '' : 's'} selected</small>}
          </label>
        ) : f.type === 'checkbox' ? (
          <label key={f.name} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" required={f.required} checked={Boolean(values[f.name])} onChange={e => setValues({ ...values, [f.name]: e.target.checked })} />{f.label}
          </label>
        ) : (
          <label key={f.name} className="form-label">{f.label}
            {f.type === 'select' ? (
              <select value={String(values[f.name])} onChange={e => setValues({ ...values, [f.name]: e.target.value })}>
                {f.options!.map(o => <option key={o} value={o}>{o || 'Not set'}</option>)}
              </select>
            ) : (
              <input type={f.type ?? 'text'} required={f.required} value={String(values[f.name])} onChange={e => setValues({ ...values, [f.name]: e.target.value })} />
            )}
          </label>
        ))}
        {error && <div role="alert" style={{ color: '#ba1a1a' }}>{error}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form> */}


      <form className="ag-form" onSubmit={event => void submit(event)} onMouseDown={event => event.stopPropagation()}>
        <div className="ag-head">
          <span className="ag-head-icon">{pathname === '/vehicles' ? <CarFront size={26} /> : pathname === '/cameras' ? <Camera size={26} /> : <UserPlus size={26} />}</span>
          <div><h2>{form.title}</h2><p>{pathname === '/faces' ? 'Register a person and add face photos' : 'Fill in the details below'}</p></div>
          <button type="button" className="ag-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="ag-body">
          {form.fields.map(f => {
            const Ic = FIELD_ICON[f.name] ?? FileText
            if (f.type === 'file') return (
              <label key={f.name} className="ag-drop">
                <ImagePlus size={30} />
                <strong>{files.length ? `${files.length} photo${files.length === 1 ? '' : 's'} selected` : 'Click to choose face photos'}</strong>
                <span>{f.label}</span>
                <input type="file" accept="image/*" multiple hidden onChange={e => setFiles(Array.from(e.target.files ?? []).slice(0, 10))} />
              </label>
            )
            if (f.type === 'checkbox') return (
              <label key={f.name} className="ag-consent">
                <ShieldCheck size={22} />
                <span>{f.label}</span>
                <input type="checkbox" required={f.required} checked={Boolean(values[f.name])} onChange={e => setValues({ ...values, [f.name]: e.target.checked })} />
              </label>
            )
            return (
              <label key={f.name} className="ag-field">
                <span className="ag-label">{f.label}{f.required && <b> *</b>}</span>
                <div className="ag-input">
                  <Ic size={19} />
                  {f.type === 'select' ? (
                    <select value={String(values[f.name])} onChange={e => setValues({ ...values, [f.name]: e.target.value })}>
                      {f.options!.map(o => <option key={o} value={o}>{o || 'Not set'}</option>)}
                    </select>
                  ) : (
                    <input type={f.type ?? 'text'} required={f.required} value={String(values[f.name])} onChange={e => setValues({ ...values, [f.name]: e.target.value })} />
                  )}
                </div>
              </label>
            )
          })}
          {error && <div role="alert" className="ag-error">{error}</div>}
        </div>
        <div className="ag-actions">
          <button type="button" className="outline-button" onClick={onClose}>Cancel</button>
          <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
function EnrollPanel({ rows, onPick }: { rows: Row[]; onPick: (p: { id: number; name: string }) => void }) {
  const [id, setId] = useState('')
  return <section className="route-panel"><div className="route-panel-head"><div><h2>Add face photos</h2><p>Pick a person, then upload 1 to 10 clear photos (front and slightly turned).</p></div></div>
    <div className="route-toolbar">
      <select value={id} onChange={e => setId(e.target.value)}>
        <option value="">Select person…</option>
        {rows.map(r => <option key={String(r.id)} value={String(r.id)}>{String(r.full_name)} — {Number(r.face_count) > 0 ? `${r.face_count} angles` : 'No face'}</option>)}
      </select>
      <button className="primary-button" disabled={!id} onClick={() => { const p = rows.find(r => String(r.id) === id); if (p) onPick({ id: Number(p.id), name: String(p.full_name) }) }}><Plus size={16} /> Add face</button>
    </div></section>
}
function EnrollDialog({ person, onClose }: { person: { id: number; name: string }; onClose: () => void }) {
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ saved: number; count: number; skipped: { file: string; why: string }[] } | null>(null)
  const upload = async () => {
    setBusy(true); setError(''); setResult(null)
    try {
      const fd = new FormData()
      files.forEach(f => fd.append('files', f))
      const token = sessionStorage.getItem('ag-token')
      const response = await fetch(`/api/persons/${person.id}/faces/enroll`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: fd })
      if (response.status === 401) { sessionStorage.removeItem('ag-token'); window.location.assign('/login'); return }
      const data = await response.json().catch(() => null)
      if (!response.ok) { setError(apiError(response.status, data)); return }
      setResult(data)
    } catch { setError('Cannot reach the API.') } finally { setBusy(false) }
  }
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,18,41,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseDown={onClose}>
      <div onMouseDown={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 24, width: 'min(460px, 92vw)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700 }}>Add face: {person.name}</h2>
        <p>Choose 1 to 10 clear photos of this one person (front, slightly left, slightly right).</p>
        <input type="file" accept="image/*" multiple onChange={e => setFiles(Array.from(e.target.files ?? []).slice(0, 10))} />
        {files.length > 0 && <div>{files.length} photo{files.length === 1 ? '' : 's'} selected</div>}
        {error && <div role="alert" style={{ color: '#ba1a1a' }}>{error}</div>}
        {result && <div>
          <strong>{result.saved} saved. {result.count} angle{result.count === 1 ? '' : 's'} enrolled.</strong>
          {result.skipped.map((s, i) => <div key={i} style={{ color: '#ba1a1a' }}>{s.file}: {s.why}</div>)}
        </div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="outline-button" onClick={onClose}>{result ? 'Done' : 'Cancel'}</button>
          <button className="primary-button" disabled={busy || files.length === 0} onClick={() => void upload()}>{busy ? 'Reading faces… (first time is slow)' : 'Upload'}</button>
        </div>
      </div>
    </div>
  )
}
function DetectPanel() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [faces, setFaces] = useState<{ known: boolean; name: string | null; access: string | null; score: number }[] | null>(null)
  const detect = async () => {
    setBusy(true); setError(''); setFaces(null)
    try {
      const token = sessionStorage.getItem('ag-token')
      const response = await fetch('/api/faces/recognize_snapshot', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} })
      if (response.status === 401) { sessionStorage.removeItem('ag-token'); window.location.assign('/login'); return }
      const data = await response.json().catch(() => null)
      if (!response.ok) { setError(apiError(response.status, data)); return }
      setFaces(data.faces)
    } catch { setError('Cannot reach the API.') } finally { setBusy(false) }
  }
  return <section className="route-panel"><div className="route-panel-head"><div><h2>Detect face</h2><p>Takes one picture from the camera set in ENROLL_CAMERA and matches it with registered people.</p></div>
    <button className="primary-button" disabled={busy} onClick={() => void detect()}><Camera size={16} /> {busy ? 'Looking…' : 'Detect now'}</button></div>
    {error && <div role="alert" style={{ color: '#ba1a1a', padding: 12 }}>{error}</div>}
    {faces && (faces.length === 0 ? <div style={{ padding: 12 }}>No face found in the picture.</div> : faces.map((f, i) =>
      <div key={i} className="route-data-line"><span>{f.known ? `${f.name} (${f.access})` : 'Unknown person'}</span><strong>score {f.score}</strong></div>))}
  </section>
}
const imgCache = new Map<string, string>()
const baseName = (p: unknown) => String(p ?? '').split(/[\\/]/).pop() || ''
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
const fmtTime = (s: string) => new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })
async function loadImg(name: string): Promise<string> {
  if (!name) return ''
  const hit = imgCache.get(name)
  if (hit !== undefined) return hit
  let out = ''
  try {
    const token = sessionStorage.getItem('ag-token')
    const res = await fetch(`/api/media/${encodeURIComponent(name)}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (res.ok) {
      const blob = await res.blob()
      out = await new Promise<string>(done => { const fr = new FileReader(); fr.onload = () => done(String(fr.result)); fr.onerror = () => done(''); fr.readAsDataURL(blob) })
    }
  } catch {}
  imgCache.set(name, out)
  return out
}
function Thumb({ name }: { name: string }) {
  const [src, setSrc] = useState(imgCache.get(name) ?? '')
  useEffect(() => { let on = true; if (name) void loadImg(name).then(s => { if (on) setSrc(s) }); return () => { on = false } }, [name])
  return src ? <img src={src} alt="" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6 }} /> : <span>—</span>
}
async function pullAll(path: string): Promise<Row[]> {
  const token = sessionStorage.getItem('ag-token')
  const all: Row[] = []
  for (let off = 0; off < 10000; off += 500) {
    const res = await fetch(`/api${path}?limit=500&offset=${off}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (res.status === 401) { sessionStorage.removeItem('ag-token'); window.location.assign('/login'); throw new Error('Session expired') }
    if (!res.ok) throw new Error(`Request failed (${res.status}).`)
    const page = await res.json() as { total: number; items: Row[] }
    all.push(...page.items)
    if (!page.items.length || all.length >= page.total) break
  }
  return all
}
type RepRaw = { key: string; at: string; type: string; ident: string; name: string; status: string; camera: string; image: string }
type RepRow = RepRaw & { seen: number; lastAt: string }
function DetectionReport() {
  const [from, setFrom] = useState(localDay())
  const [to, setTo] = useState(localDay())
  const [type, setType] = useState('All')
  const [text, setText] = useState('')
  const [unique, setUnique] = useState(true)
  const [raw, setRaw] = useState<RepRaw[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let on = true
    setLoading(true)
    Promise.all([pullAll('/detections/faces'), pullAll('/detections/vehicles')]).then(([f, v]) => {
      if (!on) return
      const a: RepRaw[] = f.map(x => {
        const animal = x.kind === 'Animal'
        const known = !animal && x.person_id != null
        return { key: `f${x.id}`, at: String(x.at), type: animal ? 'Animal' : known ? 'Face - Known' : 'Face - Unknown',
          ident: animal ? String(x.animal) : known ? String(x.person_id) : 'unknown',
          name: animal ? String(x.animal ?? 'Animal') : known ? String(x.person_name ?? 'Known person') : 'Unknown person',
          status: String(x.status ?? ''), camera: `Camera ${x.camera_id}`, image: baseName(x.snapshot) }
      })
      const b: RepRaw[] = v.map(x => {
        const plate = x.plate ? String(x.plate) : ''
        return { key: `v${x.id}`, at: String(x.at), type: 'Vehicle', ident: plate || String(x.vtype),
          name: plate || `${x.vtype} (plate not read)`, status: String(x.status ?? ''), camera: `Camera ${x.camera_id}`, image: baseName(x.snapshot) }
      })
      setRaw([...a, ...b]); setError('')
    }).catch(e => { if (on) setError(e instanceof Error ? e.message : 'Unable to load report.') }).finally(() => { if (on) setLoading(false) })
    return () => { on = false }
  }, [version])
  const all = useMemo(() => {
    const asc = raw.filter(r => { const d = localDay(new Date(r.at)); return d >= from && d <= to }).sort((x, y) => +new Date(x.at) - +new Date(y.at))
    if (!unique) return asc.map(r => ({ ...r, seen: 1, lastAt: r.at })).reverse()
    const last = new Map<string, RepRow>()
    const out: RepRow[] = []
    for (const r of asc) {
      const k = `${r.type}|${r.ident}`
      const p = last.get(k)
      const same = p && (r.ident === 'unknown' ? +new Date(r.at) - +new Date(p.lastAt) <= 600000 : localDay(new Date(p.at)) === localDay(new Date(r.at)))
      if (p && same) { p.seen += 1; p.lastAt = r.at; if (!p.image && r.image) p.image = r.image }
      else { const n: RepRow = { ...r, seen: 1, lastAt: r.at }; out.push(n); last.set(k, n) }
    }
    return out.reverse()
  }, [raw, from, to, unique])
  const rows = useMemo(() => all.filter(r => (type === 'All' || r.type === type) && (!text || `${r.name} ${r.type} ${r.status}`.toLowerCase().includes(text.toLowerCase()))), [all, type, text])
  const n = (t: string) => all.filter(r => r.type === t).length
  const head = ['Sr No', 'Date & Time', 'Type', 'Name / Plate Number', 'Status', 'Times seen', 'Camera']
  const exportExcel = () => {
    const lines = [head, ...rows.map((r, i) => [String(i + 1), fmtTime(r.at), r.type, r.name, r.status, String(r.seen), r.camera])]
    const csv = '\ufeff' + lines.map(l => l.map(c => `"${c.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `detection-report-${from}-to-${to}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const exportPdf = async () => {
    const w = window.open('', '_blank')
    if (!w) { setError('Allow pop-ups to export PDF.'); return }
    const imgs = await Promise.all(rows.map(r => loadImg(r.image)))
    const esc = (t: string) => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
    const body = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(fmtTime(r.at))}</td><td>${imgs[i] ? `<img src="${imgs[i]}">` : '—'}</td><td>${esc(r.type)}</td><td>${esc(r.name)}</td><td>${esc(r.status)}</td><td>${r.seen}</td><td>${esc(r.camera)}</td></tr>`).join('')
        const printed = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })
    const range = from === to ? fmtDay(from) : `${fmtDay(from)} to ${fmtDay(to)}`
    const css = `@page{size:A4;margin:14mm 12mm 20mm}*{box-sizing:border-box}body{font-family:'Segoe UI',Arial,sans-serif;color:#0b1c30;margin:0}.top{text-align:center;border-bottom:3px solid #0f2744;padding-bottom:10px;margin-bottom:14px}.top h1{margin:0;font-size:24px;letter-spacing:1px;color:#0f2744}.top p{margin:6px 0 0;font-size:13px;color:#44474d}table{border-collapse:collapse;width:100%;font-size:11px}table{border:1px solid #0f2744}th{background:#0f2744;color:#fff;padding:7px 6px;text-align:left;font-weight:600;border:1px solid #3a5278}td{padding:5px 6px;border:1px solid #9fb3d1;vertical-align:middle}td img{width:64px;height:48px;object-fit:cover;border-radius:4px}.foot{display:flex;justify-content:space-between;font-size:11px;color:#44474d;margin-top:14px}`
    w.document.write(`<html><head><title>Detection Report</title><style>${css}</style></head><body><div class="top"><h1>Detection Report</h1><p>${esc(range)}</p></div><table><thead><tr>${head.slice(0, 2).concat(['Image'], head.slice(2)).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table><div class="foot"><span>&copy; IDS ID PVT LTD</span><span>Printed on ${esc(printed)}</span></div></body></html>`)
    w.document.close()
    setTimeout(() => w.print(), 500)
  }
  return <>
    <div className="route-toolbar report-controls">
      <label className="form-label">From<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
      <label className="form-label">To<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
      <label className="form-label">Type<select value={type} onChange={e => setType(e.target.value)}>{['All', 'Vehicle', 'Face - Known', 'Face - Unknown', 'Animal'].map(o => <option key={o}>{o}</option>)}</select></label>
      <label className="searchbox"><Search size={15} /><input placeholder="Search name or plate…" value={text} onChange={e => setText(e.target.value)} /></label>
      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={unique} onChange={e => setUnique(e.target.checked)} />One row per unique</label>
      <button className="outline-button" onClick={() => setVersion(v => v + 1)}><RefreshCw size={15} /> Refresh</button>
      <button className="outline-button" onClick={exportExcel} disabled={!rows.length}><Download size={15} /> Export Excel</button>
      <button className="primary-button" onClick={() => void exportPdf()} disabled={!rows.length}><Download size={15} /> Export PDF</button>
    </div>
    <div className="route-summary">
      <SummaryCard label="Vehicles" value={n('Vehicle')} icon={CarFront} />
      <SummaryCard label="Known faces" value={n('Face - Known')} icon={Fingerprint} />
      <SummaryCard label="Unknown faces" value={n('Face - Unknown')} icon={Eye} />
      <SummaryCard label="Animals" value={n('Animal')} icon={Activity} />
    </div>
    <section className="route-panel">
      <div className="route-panel-head"><div><h2>Detection report</h2><p>{error ? 'Report unavailable' : `${rows.length} record${rows.length === 1 ? '' : 's'} from ${from} to ${to}`}</p></div></div>
      {loading ? <div className="route-skeleton"><span /><span /><span /></div> : error ? <div className="route-empty"><AlertTriangle /><p>{error}</p></div> : rows.length ? <div className="table-wrap"><table><thead><tr><th>Sr No</th><th>Date &amp; Time</th><th>Image</th><th>Type</th><th>Name / Plate Number</th><th>Status</th><th>Times seen</th><th>Camera</th></tr></thead><tbody>
        {rows.map((r, i) => <tr key={r.key}><td>{i + 1}</td><td>{fmtTime(r.at)}</td><td><Thumb name={r.image} /></td><td>{r.type}</td><td>{r.name}</td><td><span className={`status-chip ${r.status.toLowerCase() === 'authorized' ? 'good' : 'bad'}`}><i />{r.status}</span></td><td>{r.seen}</td><td>{r.camera}</td></tr>)}
      </tbody></table></div> : <div className="route-empty"><strong>No detections</strong><p>No records for this date range and filter.</p></div>}
    </section>
  </>
}
function SummaryCard({ label, value, icon: Icon }: { label: string; value: unknown; icon: typeof Activity }) { return <section className="route-summary-card"><span className="route-summary-icon"><Icon size={17} /></span><span>{label}</span><strong>{value == null ? '—' : String(value)}</strong></section> }
function ResourceTable({ title, keys, rows, loading, error, empty, count }: { title: string; keys: string[]; rows: Row[]; loading: boolean; error: string; empty: string; count: number }) { return <section className="route-panel"><div className="route-panel-head"><div><h2>{title}</h2><p>{error ? 'Report unavailable' : `${count} record${count === 1 ? '' : 's'} from the connected API`}</p></div><button className="outline-button" onClick={() => { const csv = [keys.join(','), ...rows.map(row => keys.map(key => `"${String(row[key] ?? '').replaceAll('"', '""')}"`).join(','))].join('\n'); const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = `${title.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); URL.revokeObjectURL(link.href) }}><Download size={15} /> Export CSV</button></div>{loading ? <div className="route-skeleton"><span /><span /><span /></div> : error ? <div className="route-empty"><AlertTriangle /><p>{error}</p></div> : rows.length ? <div className="table-wrap"><table><thead><tr>{keys.map(key => <th key={key}>{heading(key)}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id ?? index}>{keys.map(key => <td key={key}>{key === 'status' || key === 'access' ? <span className={`status-chip ${String(row[key]).toLowerCase() === 'authorized' || String(row[key]).toLowerCase() === 'allowed' || String(row[key]).toLowerCase() === 'resolved' ? 'good' : 'bad'}`}><i />{display(row[key])}</span> : display(row[key])}</td>)}</tr>)}</tbody></table></div> : <div className="route-empty"><span><IconEmpty /></span><strong>Nothing to show yet</strong><p>{empty}</p></div>}<div className="route-table-foot">Showing {rows.length} of {count} records <span>Times are shown in your local timezone</span></div></section> }
function IconEmpty() { return <FileBarChart size={21} /> }
export function LiveFrame() {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let alive = true
    let prev = ''
    let timer: ReturnType<typeof setTimeout>
    const loop = async () => {
      try {
        const response = await fetch(`/live/frame.jpg?${Date.now()}`, { cache: 'no-store' })
        if (response.ok && alive) {
          const url = URL.createObjectURL(await response.blob())
          setSrc(url)
          if (prev) URL.revokeObjectURL(prev)
          prev = url
        }
      } catch {}
      if (alive) timer = setTimeout(loop, 100)
    }
    void loop()
    return () => { alive = false; clearTimeout(timer); if (prev) URL.revokeObjectURL(prev) }
  }, [])
  return src ? <img src={src} alt="Live camera" style={{ width: '100%', maxHeight: 460, objectFit: 'contain', display: 'block' }} /> : <span>Waiting for the first frame…</span>
}
function LiveScreen({ state }: { state: Row | null }) { const plate = state?.plate as Row | null; return <div className="route-live-grid"><section className="route-panel"><div className="route-panel-head"><div><h2>Live camera feed</h2><p>{String(state?.status || 'Waiting for live engine')}</p></div><a className="outline-button" href="/cameras"><Camera size={15} /> Cameras</a></div><div className="route-video"><LiveFrame /><b>LIVE · {String(state?.status || 'CONNECTING')}</b></div><div className="route-live-actions"><button className="primary-button" onClick={() => fetch('/live/camera', { method: 'POST' })}><Video size={15} /> Live camera</button><button className="outline-button" onClick={() => fetch('/live/save', { method: 'POST' })}><Download size={15} /> Save evidence</button></div></section><section className="route-panel"><div className="route-panel-head"><div><h2>Latest plate read</h2><p>Live number plate recognition</p></div><CarFront size={19} /></div><div className="route-plate">{String(plate?.text || 'Awaiting plate')}</div><div className="route-data-line"><span>Confidence</span><strong>{plate?.conf == null ? '—' : String(plate.conf)}</strong></div><div className="route-data-line"><span>State messages</span><strong>{Array.isArray(state?.msg) ? state.msg.length : 0}</strong></div><a className="route-inline-link" href="/detections">Review detections <ChevronRight size={15} /></a></section></div> }
function VehicleReads() { const [search, setSearch] = useState(''); const resource = useEndpoint<{ total: number; items: Row[] }>(`/detections/vehicles?limit=50&offset=0${search ? `&plate=${encodeURIComponent(search)}` : ''}`); return <section className="route-panel vehicle-read-panel"><div className="route-panel-head"><div><h2>Plate reads</h2><p>Recent number-plate detections</p></div><label className="searchbox"><Search size={15} /><input aria-label="Search plates" placeholder="Search plate" value={search} onChange={event => setSearch(event.target.value)} /></label></div>{resource.error ? <div className="route-empty"><AlertTriangle /><p>{resource.error}</p><button onClick={resource.reload}>Retry</button></div> : <div className="table-wrap"><table><thead><tr>{['Plate', 'Vehicle type', 'Owner', 'Status', 'Camera', 'Time'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{resource.data?.items?.map(row => <tr key={row.id}>{['plate', 'vtype', 'owner', 'status', 'camera_id', 'at'].map(key => <td key={key}>{display(row[key])}</td>)}</tr>)}</tbody></table>{!resource.loading && !resource.data?.items?.length && <div className="route-empty"><p>No plate reads returned by the API.</p></div>}</div>}</section> }
function TraceScreen({ rows, query, setQuery }: { rows: Row[]; query: string; setQuery: (value: string) => void }) { return <><section className="route-panel"><div className="route-panel-head"><div><h2>Search sightings</h2><p>Look up a registered vehicle or a known sighting.</p></div></div><label className="trace-search"><Search size={18} /><input aria-label="Search by plate or person" placeholder="Enter a plate number or person name" value={query} onChange={event => setQuery(event.target.value)} /></label><div className="trace-note">Search uses the vehicle detection endpoint. Face-photo search is not available.</div></section><ResourceTable title="Sighting timeline" keys={['at', 'plate', 'owner', 'status', 'camera_id', 'conf']} rows={rows} loading={false} error="" empty="Search to see matching sightings." count={rows.length} /></> }
function ReportScreen({ payload, rows, loading, error, date, setDate, reload }: { payload: { totals?: Row } | Row[] | null; rows: Row[]; loading: boolean; error: string; date: string; setDate: (value: string) => void; reload: () => void }) { const totals = Array.isArray(payload) ? null : payload?.totals; const keys = ['authorized_faces', 'unauthorized_faces', 'animals', 'authorized_vehicles', 'unauthorized_vehicles', 'alerts']; return <><div className="route-toolbar report-controls"><label className="form-label">Report date<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label><label className="form-label">Timezone offset (minutes)<input type="number" value={-new Date().getTimezoneOffset()} readOnly /></label><button className="outline-button" onClick={reload}><RefreshCw size={15} /> Refresh report</button><button className="outline-button" onClick={() => window.print()}><Download size={15} /> Print / PDF</button></div><div className="route-summary">{keys.map(key => <SummaryCard key={key} label={heading(key)} value={totals?.[key]} icon={FileBarChart} />)}</div><ResourceTable title="Per-camera daily report" keys={['camera', ...keys]} rows={rows} loading={loading} error={error} empty="No daily camera report was returned for this date." count={rows.length} /></> }
function SettingsScreen({ data, user }: { data: Row | null; user: User | null }) { return <div className="route-live-grid"><section className="route-panel"><div className="route-panel-head"><div><h2>Profile</h2><p>Account details returned by the authentication API.</p></div></div><div className="route-data-line"><span>Name</span><strong>{String(data?.full_name || user?.full_name || '—')}</strong></div><div className="route-data-line"><span>Email</span><strong>{String(data?.email || '—')}</strong></div><div className="route-data-line"><span>Role</span><strong>{String(data?.role || user?.role || '—')}</strong></div><div className="route-data-line"><span>Last sign in</span><strong>{display(data?.last_login)}</strong></div></section><section className="route-panel"><div className="route-panel-head"><div><h2>API connection</h2><p>Health status is provided by the configured REST API.</p></div><Activity size={18} /></div><ApiHealth /><div className="route-data-line"><span>Alert cooldown</span><strong>Managed by the alert service</strong></div></section></div> }
function ApiHealth() { const health = useEndpoint<Row>('/health'); return <div className="route-data-line"><span>API health</span><strong>{health.error ? 'Unavailable' : health.loading ? 'Checking…' : String(health.data?.status || 'Connected')}</strong></div> }
