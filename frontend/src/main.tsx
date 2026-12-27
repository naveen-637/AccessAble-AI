
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Session } from '@supabase/supabase-js'
import {
  Accessibility, ArrowLeft, ArrowRight, AudioLines, BookOpen, CheckCircle2,
  ChevronRight, Clock3, FileImage, FileText, FolderOpen, Globe2, Headphones,
  Languages, LayoutDashboard, LogOut, Menu, MessageCircle, Plus, ScanLine,
  Settings2, ShieldCheck, Sparkles, Trash2, UploadCloud, X
} from 'lucide-react'
import { auth, defaults, errorText, languages, request } from './api'
import type { Detail, Doc, History, Language, Profile, Result } from './api'
import { Dictation, Playback, TamilAudio } from './speech'
import './styles.css'

const ResultMarkdown = lazy(() => import('./markdown').then(module => ({ default: module.ResultMarkdown })))

const tagline = 'Making digital information accessible to everyone.'
const accept = '.pdf,.docx,.jpg,.jpeg,.png'
const textLocale = (text: string) => /[\u0B80-\u0BFF]/u.test(text) ? 'ta' : 'en'
const stamp = (date: string) => new Date(date).toLocaleDateString()
const actions = {
  simplify: 'Simplify',
  summarize: 'Summarize',
  translate: 'Translate',
  chat: 'Ask a question',
  form: 'Form guide',
  accessibility: 'Accessibility report',
} as const
type Action = keyof typeof actions
type View = 'home' | 'files' | 'reader' | 'screen' | 'settings'

function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon"><Accessibility size={23} /></span>
      <span>AccessAble<span className="brand-ai"> AI</span></span>
    </div>
  )
}

function Notice({ error, message }: { error?: string; message?: string }) {
  return (
    <>
      {error && <div className="notice error" role="alert">{error}</div>}
      {message && <div className="notice success" role="status">{message}</div>}
    </>
  )
}

function Landing({ open }: { open: (mode: 'login' | 'signup') => void }) {
  return (
    <div className="landing landing-new">
      <a className="skip" href="#landing-main">Skip to content</a>
      <header className="landing-header">
        <Brand />
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="row landing-actions">
          <button className="secondary" onClick={() => open('login')}>Sign in</button>
          <button onClick={() => open('signup')}>Get started <ArrowRight size={16} /></button>
        </div>
      </header>

      <main id="landing-main" className="landing-main" tabIndex={-1}>
        <section className="landing-hero">
          <div className="landing-copy">
            <span className="eyebrow"><Sparkles size={15} /> ACCESSIBILITY, MADE SIMPLE</span>
            <h1>Make every document <span>easier to understand.</span></h1>
            <p className="landing-description">
              Read, simplify and translate your documents. Ask questions, listen to content
              and understand information in English and Tamil — all in one workspace.
            </p>
            <div className="row landing-hero-actions">
              <button onClick={() => open('signup')}>Create your free workspace <ArrowRight size={17} /></button>
              <button className="secondary" onClick={() => open('login')}>I already have an account</button>
            </div>
            <div className="landing-trust">
              <span><ShieldCheck size={16} /> Private user workspaces</span>
              <span><Globe2 size={16} /> English & Tamil</span>
              <span><Accessibility size={16} /> Accessibility focused</span>
            </div>
          </div>

          <div className="landing-visual" aria-label="Preview of the AccessAble AI workspace">
            <div className="preview-window">
              <div className="preview-topbar">
                <div className="preview-dots"><i /><i /><i /></div>
                <span>My workspace</span>
                <span className="preview-status"><CheckCircle2 size={13} /> Ready</span>
              </div>
              <div className="preview-body">
                <div className="preview-sidebar">
                  <div className="preview-logo"><Accessibility size={18} /></div>
                  <span className="active"><LayoutDashboard size={16} /></span>
                  <span><FolderOpen size={16} /></span>
                  <span><Settings2 size={16} /></span>
                </div>
                <div className="preview-content">
                  <small>YOUR WORKSPACE</small>
                  <h3>Good morning!</h3>
                  <p>What would you like to understand today?</p>
                  <div className="preview-upload">
                    <UploadCloud size={25} />
                    <b>Upload a document</b>
                    <small>PDF, DOCX or image</small>
                  </div>
                  <div className="preview-tool-row">
                    <span><Sparkles size={15} /> Simplify</span>
                    <span><Languages size={15} /> Translate</span>
                  </div>
                  <div className="preview-document">
                    <FileText size={19} />
                    <span><b>Sample document.pdf</b><small>Ready to read</small></span>
                    <CheckCircle2 size={16} />
                  </div>
                </div>
              </div>
            </div>
            <div className="floating-note"><AudioLines size={17} /><span><b>Read aloud</b><small>Listen at your pace</small></span></div>
            <div className="floating-language"><span>அ</span> Tamil supported</div>
          </div>
        </section>

        <section className="landing-benefits">
          <div><strong>One workspace.</strong><span>Many ways to understand.</span></div>
          <p>Less switching between tools. More confidence when reading information.</p>
        </section>

        <section id="features" className="landing-features">
          <div className="section-heading">
            <span className="eyebrow">WHAT YOU CAN DO</span>
            <h2>Tools that make information clearer.</h2>
            <p>From a scanned page to a spoken explanation, get help at every step.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card"><span className="feature-icon violet"><FileText /></span><h3>Read and simplify</h3><p>Extract text from PDFs, Word documents and images. Turn complex writing into easier explanations.</p></article>
            <article className="feature-card"><span className="feature-icon mint"><Languages /></span><h3>English and Tamil</h3><p>Translate selected text and understand content in either language.</p></article>
            <article className="feature-card"><span className="feature-icon coral"><Headphones /></span><h3>Listen your way</h3><p>Read aloud with browser speech and generate Tamil audio when supported.</p></article>
            <article className="feature-card"><span className="feature-icon gold"><MessageCircle /></span><h3>Ask your document</h3><p>Ask questions and get answers with references to relevant pages or sections.</p></article>
            <article className="feature-card"><span className="feature-icon mint"><ScanLine /></span><h3>Understand screens</h3><p>Upload a screenshot to get help understanding visible text and controls.</p></article>
            <article className="feature-card"><span className="feature-icon violet"><Accessibility /></span><h3>Accessibility insights</h3><p>Get AI-assisted suggestions to help identify potential document barriers.</p></article>
          </div>
        </section>

        <section id="how-it-works" className="landing-how">
          <div><span className="eyebrow">SIMPLE WORKFLOW</span><h2>From upload to understanding.</h2></div>
          <div className="how-steps">
            <div><span>01</span><b>Upload</b><p>Choose a PDF, DOCX or image.</p></div>
            <div><span>02</span><b>Explore</b><p>Read, simplify, translate or listen.</p></div>
            <div><span>03</span><b>Understand</b><p>Ask questions and review source references.</p></div>
          </div>
        </section>

        <section className="landing-cta">
          <div><span className="eyebrow">YOUR ACCESSIBLE WORKSPACE</span><h2>Ready to understand more?</h2><p>Create your account and start with your first document.</p></div>
          <button onClick={() => open('signup')}>Get started for free <ArrowRight size={17} /></button>
        </section>
      </main>
      <footer className="landing-footer"><Brand /><span>Read. Understand. Communicate.</span></footer>
    </div>
  )
}

function AuthPage({
  recovery, onRecovered, initialMode, onBack
}: {
  recovery: boolean
  onRecovered: () => void
  initialMode: 'login' | 'signup'
  onBack: () => void
}) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(initialMode)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const formTitle = useRef<HTMLHeadingElement>(null)

  useEffect(() => formTitle.current?.focus(), [mode, recovery])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!auth) return
    const fields = new FormData(e.currentTarget)
    const email = String(fields.get('email') || '')
    const password = String(fields.get('password') || '')
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const redirectTo = window.location.origin + '/'
      const result = recovery
        ? await auth.updateUser({ password })
        : mode === 'signup'
          ? await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
          : mode === 'reset'
            ? await auth.resetPasswordForEmail(email, { redirectTo })
            : await auth.signInWithPassword({ email, password })
      if (result.error) throw result.error
      if (recovery) onRecovered()
      else if (mode === 'signup') setMessage('Check your inbox if email confirmation is enabled.')
      else if (mode === 'reset') setMessage('If the address is registered, you’ll receive a recovery link.')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const title = recovery ? 'Choose a new password' : mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'

  return (
    <div className="auth-page">
      <a className="skip" href="#auth-form">Skip to form</a>
      <section className="auth-showcase">
        <Brand />
        <div className="auth-showcase-copy">
          <span className="eyebrow"><Sparkles size={15} /> YOUR DOCUMENT COMPANION</span>
          <h1>Understand more.<br /><span>One page at a time.</span></h1>
          <p>{tagline}</p>
          <div className="auth-points">
            <span><FileText /> Documents made easier to read</span>
            <span><Languages /> English and Tamil support</span>
            <span><AudioLines /> Read aloud and ask questions</span>
          </div>
        </div>
        <div className="auth-showcase-bottom">AccessAble AI <span>·</span> Read. Understand. Communicate.</div>
      </section>

      <main className="auth-panel">
        <form id="auth-form" className="auth-form" onSubmit={submit}>
          <button type="button" className="auth-back" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
          <span className="eyebrow">{recovery ? 'ACCOUNT SECURITY' : mode === 'signup' ? 'GET STARTED' : 'YOUR WORKSPACE'}</span>
          <h2 ref={formTitle} tabIndex={-1}>{title}</h2>
          <p className="muted">{mode === 'signup' ? 'Create a private workspace for your documents.' : 'Sign in to continue to your document workspace.'}</p>
          <Notice error={error || (!auth ? 'Account service is not configured. Set the frontend Supabase environment variables.' : '')} message={message} />
          {!recovery && <label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></label>}
          {(recovery || mode !== 'reset') && <label>Password<input name="password" type="password" minLength={mode === 'login' && !recovery ? 1 : 8} required autoComplete={mode === 'login' && !recovery ? 'current-password' : 'new-password'} placeholder="Enter your password" /></label>}
          <button className="auth-submit" disabled={!auth || busy}>{busy ? 'Please wait…' : title} <ArrowRight size={17} /></button>
          {!recovery && (
            <div className="auth-links">
              {mode !== 'login' && <button type="button" className="link" onClick={() => { setMode('login'); setError(''); setMessage('') }}>Back to sign in</button>}
              {mode === 'login' && <>
                <button type="button" className="link" onClick={() => { setMode('signup'); setError(''); setMessage('') }}>Create account</button>
                <button type="button" className="link" onClick={() => { setMode('reset'); setError(''); setMessage('') }}>Forgot password?</button>
              </>}
            </div>
          )}
          <p className="auth-privacy"><ShieldCheck size={15} /> Your workspace is private to your account.</p>
        </form>
      </main>
    </div>
  )
}

function UploadForm({ image = false, onUpload, busy }: {
  image?: boolean
  onUpload: (form: FormData) => void
  busy: boolean
}) {
  return (
    <form className="upload upload-new" onSubmit={e => {
      e.preventDefault()
      onUpload(new FormData(e.currentTarget))
    }}>
      <span className="upload-icon"><UploadCloud size={29} /></span>
      <h3>{image ? 'Upload a screenshot' : 'Drop your document here'}</h3>
      <p>{image ? 'Get help understanding what is on your screen.' : 'Choose a file to extract, read and understand its content.'}</p>
      <label className="upload-select">
        {image ? 'Choose screenshot' : 'Choose a file'}
        <input name="file" type="file" required accept={image ? '.png,.jpg,.jpeg' : accept} disabled={busy} />
      </label>
      <small>{image ? 'PNG or JPEG' : 'PDF, DOCX, PNG or JPEG'} · Maximum 10 MB</small>
      <button disabled={busy}>{busy ? 'Processing…' : image ? 'Explain screenshot' : 'Upload and process'} <ArrowRight size={16} /></button>
    </form>
  )
}

function Output({ result, language, pageLabel = 'Page', token, speed = 1 }: {
  result: Result
  language: Language
  pageLabel?: string
  token?: string
  speed?: number
}) {
  const [copy, setCopy] = useState('')
  useEffect(() => setCopy(''), [result])

  return (
    <div className="stack output-content">
      {result.notice && <p className="notice" role="status">{result.notice}</p>}
      {result.question && <p><strong>Question</strong> {result.question}</p>}
      <div className={result.source ? 'comparison' : 'result-panel'}>
        {result.source && <div><h3>Source text</h3><p className="content" lang={textLocale(result.source)}>{result.source}</p></div>}
        <div>
          <h3>{result.source ? 'Machine translation' : 'Result'}</h3>
          {result.source && <small>Machine translation is provided for understanding and is not certified.</small>}
          <Suspense fallback={<p role="status">Formatting the result…</p>}>
            <ResultMarkdown text={result.text} language={result.language || language} />
          </Suspense>
        </div>
      </div>
      <div className="row output-actions">
        <button type="button" className="secondary" onClick={async () => {
          try {
            await navigator.clipboard.writeText(result.text)
            setCopy('Copied.')
          } catch {
            setCopy('Copy is unavailable. Select and copy the text manually.')
          }
        }}>Copy result</button>
        <span aria-live="polite">{copy}</span>
      </div>
      {token && result.language === 'ta' && <TamilAudio text={result.text} token={token} speed={speed} />}
      {result.sources && result.sources.length > 0 && (
        <div className="stack"><h3>Source references</h3>
          {result.sources.map(source => (
            <blockquote key={source.id}>
              <a href={`#page-${source.page}`} onClick={() => document.getElementById(`page-${source.page}`)?.focus()}>{pageLabel} {source.page}</a>
              <p className="source-excerpt" lang={textLocale(source.text)}>{source.text}</p>
            </blockquote>
          ))}
        </div>
      )}
      {result.report && <dl className="report">{Object.entries(result.report).map(([label, value]) => (
        <div key={label}><dt>{label.replaceAll('_', ' ')}</dt><dd>{Array.isArray(value) ? value.length ? value.join(' · ') : 'None detected' : String(value)}</dd></div>
      ))}</dl>}
    </div>
  )
}

function Workspace({ session }: { session: Session }) {
  const token = session.access_token
  const [view, setView] = useState<View>('home')
  const [profile, setProfile] = useState<Profile>({ name: '', preferences: defaults })
  const [docs, setDocs] = useState<Doc[]>([])
  const [detail, setDetail] = useState<Detail | null>(null)
  const [recent, setRecent] = useState<History[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [mode, setMode] = useState<Action>('simplify')
  const [requestedLanguage, setRequestedLanguage] = useState<Language | null>(null)
  const [progress, setProgress] = useState('')
  const outputLanguage = requestedLanguage || profile.preferences.language
  const [result, setResult] = useState<Result | null>(null)
  const [selection, setSelection] = useState('')
  const [level, setLevel] = useState('beginner')
  const [question, setQuestion] = useState('')
  const [rename, setRename] = useState('')
  const [deletePending, setDeletePending] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const prefs = profile.preferences
  const call = <T,>(url: string, method?: string, data?: object) => request<T>(token, url, method, data)

  useEffect(() => {
    let live = true
    setLoading(true)
    Promise.all([
      request<Profile>(token, '/profile'),
      request<Doc[]>(token, '/documents'),
      request<History[]>(token, '/activity')
    ])
      .then(([p, items, activity]) => {
        if (live) {
          setProfile(p)
          setDocs(items)
          setRecent(activity)
        }
      })
      .catch(err => { if (live) setError(errorText(err)) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [token])

  useEffect(() => { heading.current?.focus() }, [view])

  function go(target: View) {
    setView(target)
    setError('')
    setMessage('')
    setResult(null)
    setMobileNav(false)
  }

  async function task(work: () => Promise<void>, label = 'Working on your request…') {
    setBusy(true)
    setError('')
    setMessage('')
    setProgress(label)
    try {
      await work()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function load(id: string) {
    const item = await call<Detail>(`/documents/${id}`)
    setDetail(item)
    setRename(item.name)
    setSelection('')
    setQuestion('')
    setDeletePending(false)
    go('reader')
  }

  async function refresh() {
    const [items, activity] = await Promise.all([
      call<Doc[]>('/documents'),
      call<History[]>('/activity')
    ])
    setDocs(items)
    setRecent(activity)
  }

  function upload(data: FormData) {
    void task(async () => {
      const item = await call<{ id: string }>('/documents', 'POST', data)
      setProgress('Opening the document reader…')
      await load(item.id)
      setMessage('Document ready.')
      await refresh()
    }, 'Processing your upload. This can take a minute while text is extracted and indexed.')
  }

  const title = view === 'home' ? 'Overview'
    : view === 'files' ? 'Your documents'
      : view === 'screen' ? 'Explain my screen'
        : view === 'settings' ? 'Settings'
          : detail?.name || 'Document reader'

  const navigation: { id: View; label: string; icon: ReactNode }[] = [
    { id: 'home', label: 'Overview', icon: <LayoutDashboard size={19} /> },
    { id: 'files', label: 'Documents', icon: <FolderOpen size={19} /> },
    { id: 'screen', label: 'Screen companion', icon: <ScanLine size={19} /> },
    { id: 'settings', label: 'Settings', icon: <Settings2 size={19} /> },
  ]

  const documentList = (items: Doc[]) => items.length ? (
    <div className="document-list">
      {items.map(item => (
        <article className="document-item" key={item.id}>
          <span className="document-icon"><FileText size={21} /></span>
          <div className="document-info">
            <strong>{item.name}</strong>
            <small>{item.kind.toUpperCase()} <span>·</span> {stamp(item.created_at)}</small>
          </div>
          <span className="document-ready"><CheckCircle2 size={14} /> Ready</span>
          <button className="icon-button" disabled={busy} aria-label={`Open ${item.name}`} onClick={() => void task(() => load(item.id))}><ChevronRight size={19} /></button>
        </article>
      ))}
    </div>
  ) : (
    <div className="empty-state">
      <span><FolderOpen size={27} /></span>
      <b>No documents yet</b>
      <p>Upload your first document to get started.</p>
    </div>
  )

  return (
    <div className="shell shell-new" data-theme={prefs.theme} data-motion={prefs.reduced_motion ? 'reduced' : 'normal'} style={{ fontSize: prefs.font }}>
      <a className="skip" href="#main">Skip to content</a>
      {mobileNav && <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar sidebar-new ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand"><Brand /><button className="mobile-close" aria-label="Close menu" onClick={() => setMobileNav(false)}><X size={19} /></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          {navigation.map(item => (
            <button key={item.id} className={view === item.id || (view === 'reader' && item.id === 'files') ? 'nav-active' : ''} disabled={busy} aria-current={(view === item.id || (view === 'reader' && item.id === 'files')) ? 'page' : undefined} onClick={() => go(item.id)}>
              {item.icon}<span>{item.label}</span>{item.id === 'files' && <small>{docs.length}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-help">
          <span className="help-icon"><Accessibility size={20} /></span>
          <b>Read your way.</b>
          <p>Make complex information easier to understand.</p>
        </div>
        <div className="account account-new">
          <div className="account-avatar">{(profile.name || session.user.email || 'U').slice(0, 1).toUpperCase()}</div>
          <div className="account-details"><b>{profile.name || 'My account'}</b><small>{session.user.email}</small></div>
          <button className="icon-button signout-button" aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => void task(async () => {
            const response = await auth!.signOut()
            if (response.error) throw response.error
          })}><LogOut size={17} /></button>
        </div>
      </aside>

      <main id="main" tabIndex={-1} className="main main-new">
        <header className="workspace-topbar">
          <div className="topbar-left">
            <button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={21} /></button>
            <div><span className="eyebrow">YOUR ACCESSIBILITY WORKSPACE</span><h1 ref={heading} tabIndex={-1}>{title}</h1></div>
          </div>
          <div className="topbar-right">
            <span className="privacy-indicator"><ShieldCheck size={15} /> Private workspace</span>
            <button className="topbar-upload" onClick={() => go('files')}><Plus size={17} /> New document</button>
          </div>
        </header>

        <div className="workspace-content">
          <Notice error={error} message={message} />
          {busy && <p role="status" className="notice progress"><span aria-hidden="true" />{progress}</p>}
          {loading && <div role="status" className="skeleton">Loading your workspace…</div>}

          {view === 'home' && !loading && (
            <div className="dashboard-page">
              <section className="dashboard-welcome">
                <div className="welcome-copy">
                  <span className="eyebrow"><Sparkles size={15} /> YOUR READING SPACE</span>
                  <h2>{profile.name ? `Welcome back, ${profile.name}` : 'Make information easier to understand.'}</h2>
                  <p>Upload a document and let your workspace help you read, translate, listen and explore.</p>
                  <button onClick={() => go('files')}>Upload a document <ArrowRight size={17} /></button>
                </div>
                <div className="welcome-art" aria-hidden="true">
                  <div className="art-orbit orbit-one" />
                  <div className="art-orbit orbit-two" />
                  <div className="art-center"><Accessibility size={57} /></div>
                  <span className="art-chip chip-one"><FileText size={17} /></span>
                  <span className="art-chip chip-two"><AudioLines size={17} /></span>
                  <span className="art-chip chip-three"><Languages size={17} /></span>
                </div>
              </section>

              <section className="dashboard-stats" aria-label="Workspace summary">
                <article className="stat-card"><span className="stat-icon violet"><FolderOpen size={19} /></span><div><small>MY DOCUMENTS</small><strong>{docs.length}</strong><span>Uploaded files</span></div></article>
                <article className="stat-card"><span className="stat-icon mint"><Clock3 size={19} /></span><div><small>RECENT ACTIVITY</small><strong>{recent.length}</strong><span>Recorded actions</span></div></article>
                <article className="stat-card"><span className="stat-icon coral"><Globe2 size={19} /></span><div><small>LANGUAGES</small><strong>2</strong><span>English and Tamil</span></div></article>
              </section>

              <section className="quick-tools-section">
                <div className="section-title"><div><span className="eyebrow">GET STARTED</span><h2>Your tools, one place.</h2></div></div>
                <div className="quick-tools">
                  <button onClick={() => go('files')}><span className="quick-icon violet"><UploadCloud /></span><span><b>Upload document</b><small>PDF, DOCX or image</small></span><ChevronRight /></button>
                  <button onClick={() => go('screen')}><span className="quick-icon mint"><ScanLine /></span><span><b>Explain a screen</b><small>Understand a screenshot</small></span><ChevronRight /></button>
                  <button onClick={() => go('files')}><span className="quick-icon coral"><Languages /></span><span><b>Translate content</b><small>English and Tamil</small></span><ChevronRight /></button>
                </div>
              </section>

              <div className="dashboard-lower">
                <section className="panel-card recent-panel">
                  <div className="panel-heading"><div><span className="eyebrow">YOUR LIBRARY</span><h2>Recent documents</h2></div><button className="text-link" onClick={() => go('files')}>View all <ArrowRight size={15} /></button></div>
                  {documentList(docs.slice(0, 5))}
                </section>
                <section className="panel-card activity-panel">
                  <div className="panel-heading"><div><span className="eyebrow">WORKSPACE LOG</span><h2>Recent activity</h2></div><Clock3 size={19} /></div>
                  {recent.length ? (
                    <ul className="activity activity-new">
                      {recent.slice(0, 6).map(item => <li key={item.id}><span className="activity-dot" /><div><b>{actions[item.action as Action] || item.action}</b><small>{stamp(item.created_at)}</small></div></li>)}
                    </ul>
                  ) : <div className="empty-state compact"><span><Clock3 size={23} /></span><p>Your document activity will appear here.</p></div>}
                </section>
              </div>
            </div>
          )}

          {view === 'files' && (
            <div className="files-page">
              <section className="files-intro"><div><span className="eyebrow">DOCUMENT LIBRARY</span><h2>All your documents.</h2><p>Upload a file or open something you've already worked on.</p></div><span className="files-count">{docs.length} {docs.length === 1 ? 'document' : 'documents'}</span></section>
              <div className="files-layout">
                <section className="panel-card upload-panel"><div className="panel-heading"><div><span className="eyebrow">ADD TO YOUR LIBRARY</span><h2>Upload a document</h2></div><UploadCloud size={21} /></div><UploadForm onUpload={upload} busy={busy} /><p className="privacy-note"><ShieldCheck size={15} /> Documents are private to your account.</p></section>
                <section className="panel-card files-list-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR FILES</span><h2>Saved documents</h2></div><FolderOpen size={20} /></div>{documentList(docs)}<small className="retention-note">Extracted content expires after 30 days. Your workspace supports up to 100 documents.</small></section>
              </div>
            </div>
          )}

          {view === 'screen' && (
            <div className="screen-page">
              <section className="files-intro"><div><span className="eyebrow">SCREEN COMPANION</span><h2>Understand what's on your screen.</h2><p>Upload a screenshot to get an explanation of visible text and controls.</p></div></section>
              <div className="screen-layout">
                <section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">STEP 1</span><h2>Upload screenshot</h2></div><FileImage size={21} /></div><UploadForm image busy={busy} onUpload={data => void task(async () => {
                  data.set('language', prefs.language)
                  setResult(await call<Result>('/screen', 'POST', data))
                }, 'Preparing and analyzing the screenshot…')} /><p className="privacy-note"><ShieldCheck size={15} /> Remove private information before uploading. Your screenshot is sent to the configured vision provider.</p></section>
                <section className="panel-card screen-result"><div className="panel-heading"><div><span className="eyebrow">STEP 2</span><h2>Screen explanation</h2></div><Sparkles size={21} /></div>{result ? <Output result={result} language={prefs.language} /> : <div className="empty-state"><span><ScanLine size={27} /></span><b>Your explanation will appear here.</b><p>Upload a screenshot to begin.</p></div>}</section>
              </div>
            </div>
          )}

          {view === 'settings' && (
            <div className="settings-page">
              <section className="files-intro"><div><span className="eyebrow">MAKE IT YOURS</span><h2>Your preferences.</h2><p>Adjust how your workspace looks and how content is presented.</p></div></section>
              <form className="panel-card settings settings-new" onSubmit={e => {
                e.preventDefault()
                void task(async () => {
                  setProfile(await call<Profile>('/profile', 'PUT', profile))
                  setMessage('Settings saved.')
                })
              }}>
                <div className="settings-section-heading"><span className="settings-icon"><Settings2 /></span><div><h2>Profile and preferences</h2><p>These preferences are saved to your account.</p></div></div>
                <label>Display name<input maxLength={100} value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} placeholder="Your name" /></label>
                <label>AI output and reading language<select value={prefs.language} onChange={e => setProfile({ ...profile, preferences: { ...prefs, language: e.target.value as Language } })}>{Object.entries(languages).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                <label>Appearance<select value={prefs.theme} onChange={e => setProfile({ ...profile, preferences: { ...prefs, theme: e.target.value as typeof prefs.theme } })}><option value="light">Light</option><option value="dark">Dark</option><option value="contrast">High contrast</option></select></label>
                <label>Text size <span className="setting-value">{prefs.font}px</span><input type="range" min={16} max={24} value={prefs.font} onChange={e => setProfile({ ...profile, preferences: { ...prefs, font: Number(e.target.value) } })} /></label>
                <label>Reading speed <span className="setting-value">{prefs.speed}×</span><input type="range" min={0.5} max={2} step={0.25} value={prefs.speed} onChange={e => setProfile({ ...profile, preferences: { ...prefs, speed: Number(e.target.value) } })} /></label>
                <label className="setting-check"><input type="checkbox" checked={prefs.reduced_motion} onChange={e => setProfile({ ...profile, preferences: { ...prefs, reduced_motion: e.target.checked } })} /> Reduce motion and animations</label>
                <div className="settings-footer"><p><ShieldCheck size={15} /> Your preferences are private to your account.</p><button disabled={busy}>Save preferences <CheckCircle2 size={16} /></button></div>
              </form>
            </div>
          )}

          {view === 'reader' && detail && (
            <div className="reader-page">
              <div className="reader-toolbar">
                <button className="back-button" disabled={busy} onClick={() => go('files')}><ArrowLeft size={16} /> All documents</button>
                <span className="reader-status"><CheckCircle2 size={14} /> Ready · Private to you</span>
              </div>
              <div className="reader-heading"><div><span className="eyebrow">DOCUMENT WORKSPACE</span><h2>{detail.name}</h2><p>{detail.kind.toUpperCase()} document · {detail.pages.length} {detail.pages.length === 1 ? 'page or section' : 'pages or sections'}</p></div><span className="reader-file-icon"><FileText size={25} /></span></div>
              <div className="reader-layout">
                <div className="reader-document-column">
                  <section className="panel-card playback-panel"><div className="panel-heading"><div><span className="eyebrow">LISTEN</span><h2>Read aloud</h2></div><Headphones size={20} /></div><Playback text={detail.pages.map(page => page.text).join('\n\n')} selection={selection} language={prefs.language} speed={prefs.speed} /></section>
                  {(prefs.language === 'ta' || detail.pages.some(page => textLocale(page.text) === 'ta')) && <section className="panel-card tamil-panel"><TamilAudio text={selection || detail.pages.map(page => page.text).join(' ')} token={token} speed={prefs.speed} /></section>}
                  <section className="panel-card extracted-panel" onMouseUp={() => setSelection(window.getSelection()?.toString().trim() || '')} onKeyUp={() => setSelection(window.getSelection()?.toString().trim() || '')}>
                    <div className="panel-heading"><div><span className="eyebrow">DOCUMENT CONTENT</span><h2>Extracted text</h2></div><BookOpen size={20} /></div>
                    <p className="reader-hint">{detail.kind === 'docx' ? 'Word section numbers follow extracted text order.' : 'Page numbers follow the uploaded file.'} Select text for focused translation or playback.</p>
                    {detail.pages.map(page => (
                      <article className="document-page" id={`page-${page.page}`} tabIndex={0} key={page.page}>
                        <span className="page-label">{detail.kind === 'docx' ? 'SECTION' : 'PAGE'} {page.page}</span>
                        <p className="content" lang={textLocale(page.text)}>{page.text || 'No text on this page.'}</p>
                      </article>
                    ))}
                  </section>
                </div>

                <aside className="reader-tools-column">
                  <section className="panel-card reader-tools">
                    <div className="panel-heading"><div><span className="eyebrow">AI ASSISTANT</span><h2>Document tools</h2></div><Sparkles size={20} /></div>
                    <form className="stack" onSubmit={e => {
                      e.preventDefault()
                      setResult(null)
                      void task(async () => {
                        const endpoint = `/documents/${detail.id}`
                        const answer = await call<Result>(endpoint + '/actions', 'POST', {
                          mode,
                          level,
                          question,
                          selection: (mode === 'translate' || mode === 'simplify') && selection.length <= 6000 ? selection : '',
                          language: outputLanguage
                        })
                        setResult(answer)
                        setDetail(await call<Detail>(endpoint))
                        await refresh()
                      }, mode === 'chat' ? 'Finding relevant sources and preparing an answer…' : 'Generating the result in the selected language…')
                    }}>
                      <label>What would you like to do?<select aria-label="Action" value={mode} onChange={e => { setMode(e.target.value as Action); setResult(null) }}>{Object.entries(actions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                      <label>Output language<select aria-label="Output language" disabled={busy} value={outputLanguage} onChange={e => setRequestedLanguage(e.target.value as Language)}>{Object.entries(languages).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                      {mode === 'simplify' && <label>Explanation level<select value={level} onChange={e => setLevel(e.target.value)}>{['very simple', 'beginner', 'normal', 'detailed'].map(item => <option key={item}>{item}</option>)}</select></label>}
                      {mode === 'chat' && <><Dictation language={outputLanguage} onText={setQuestion} /><label>Your question<textarea required maxLength={2000} value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask something about this document…" /></label></>}
                      {(mode === 'translate' || mode === 'simplify') && selection && <div className="selected-text"><label>Selected text<textarea readOnly value={selection} /></label><button type="button" className="secondary" onClick={() => setSelection('')}>Use whole document</button></div>}
                      <p className="ai-note"><ShieldCheck size={14} /> The configured AI provider processes document content.</p>
                      <button className="ai-action-button" disabled={busy}>{actions[mode]} <ArrowRight size={16} /></button>
                    </form>
                    {result && <div className="generated-result"><div className="result-heading"><span className="eyebrow">GENERATED RESULT</span></div><Output result={result} language={outputLanguage} token={token} speed={prefs.speed} pageLabel={detail.kind === 'docx' ? 'Section' : 'Page'} /></div>}
                  </section>

                  <section className="panel-card history-panel">
                    <div className="panel-heading"><div><span className="eyebrow">PREVIOUS WORK</span><h2>History</h2></div><Clock3 size={19} /></div>
                    {detail.history.length ? detail.history.map(item => (
                      <details className="history-item" key={item.id}>
                        <summary>{actions[item.action as Action] || item.action}<small>{stamp(item.created_at)}</small></summary>
                        <Output result={item.result} language={prefs.language} token={token} speed={prefs.speed} pageLabel={detail.kind === 'docx' ? 'Section' : 'Page'} />
                      </details>
                    )) : <p className="muted">Saved results will appear here.</p>}
                  </section>

                  <section className="panel-card manage-panel">
                    <div className="panel-heading"><div><span className="eyebrow">FILE OPTIONS</span><h2>Manage document</h2></div><Settings2 size={19} /></div>
                    <form className="stack" onSubmit={e => {
                      e.preventDefault()
                      void task(async () => {
                        await call(`/documents/${detail.id}`, 'PATCH', { name: rename })
                        setDetail({ ...detail, name: rename.trim() })
                        await refresh()
                        setMessage('Document renamed.')
                      })
                    }}>
                      <label>Document name<input required maxLength={160} value={rename} onChange={e => setRename(e.target.value)} /></label>
                      <button className="secondary" disabled={busy}>Save name</button>
                    </form>
                    {deletePending ? (
                      <div className="delete-confirm"><p>Delete this document, its extracted pages, index and saved results?</p><div className="row">
                        <button className="danger" disabled={busy} onClick={() => void task(async () => {
                          await call(`/documents/${detail.id}`, 'DELETE')
                          setDetail(null)
                          go('files')
                          setMessage('Document deleted.')
                          await refresh()
                        })}>Confirm delete</button>
                        <button className="secondary" disabled={busy} onClick={() => setDeletePending(false)}>Cancel</button>
                      </div></div>
                    ) : <button className="delete-button" disabled={busy} onClick={() => setDeletePending(true)}><Trash2 size={16} /> Delete document</button>}
                  </section>
                </aside>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!auth)
  const [recovery, setRecovery] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup' | null>(null)

  useEffect(() => {
    if (!auth) return
    const { data } = auth.onAuthStateChange((event, value) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(value)
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!ready) return <main className="main" role="status">Checking your session…</main>
  if (recovery || (!session && authMode)) {
    return <AuthPage recovery={recovery} initialMode={authMode || 'login'} onBack={() => setAuthMode(null)} onRecovered={() => setRecovery(false)} />
  }
  if (!session) return <Landing open={setAuthMode} />
  return <Workspace key={session.user.id} session={session} />
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>
)
