import React,{lazy,Suspense,useEffect,useRef,useState} from 'react'
import type {FormEvent,ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import type {Session} from '@supabase/supabase-js'
import {Accessibility,ArrowLeft,AudioLines,FileText,FolderOpen,Languages,LayoutDashboard,ScanLine,Settings2,UploadCloud} from 'lucide-react'
import {auth,defaults,errorText,languages,request} from './api'
import type {Detail,Doc,History,Language,Profile,Result} from './api'
import {Dictation,Playback,TamilAudio} from './speech'
import './styles.css'

const ResultMarkdown = lazy(()=>import('./markdown').then(module=>({default:module.ResultMarkdown})))

const tagline = 'Making Digital Information Accessible to Everyone.'
const accept = '.pdf,.docx,.jpg,.jpeg,.png'
const textLocale = (text:string) => /[\u0B80-\u0BFF]/u.test(text) ? 'ta' : 'en'
const stamp = (date:string)=>new Date(date).toLocaleDateString()
const actions = {
  simplify:'Simplify',summarize:'Summarize',translate:'Translate',chat:'Ask a question',form:'Form guide',accessibility:'Accessibility report',
} as const
type Action = keyof typeof actions

function Brand() {
  return <div className="brand"><span className="brand-icon"><Accessibility size={22}/></span>AccessAble <b>AI</b></div>
}

function Notice({error,message}:{error?:string,message?:string}) {
  return <>{error && <div className="notice error" role="alert">{error}</div>}{message && <div className="notice" role="status">{message}</div>}</>
}

function Landing({open}:{open:(mode:'login'|'signup')=>void}) {
  return <div className="landing">
    <a className="skip" href="#landing-main">Skip to content</a>
    <header className="landing-header"><Brand/><div className="row">
      <button className="secondary" onClick={()=>open('login')}>Sign in</button>
      <button onClick={()=>open('signup')}>Create account</button>
    </div></header>
    <main id="landing-main" className="landing-main" tabIndex={-1}>
      <section className="landing-hero">
        <div className="stack"><p className="eyebrow">Document tools for English and Tamil</p>
          <h1>Understand more.<br/>Read your way.</h1>
          <p>Simplify a difficult document, translate an excerpt into Tamil, or ask a question and jump to the source page.</p>
          <div className="row"><button onClick={()=>open('signup')}>Get started</button><a href="#tools">Explore document tools</a></div>
        </div>
        <div className="landing-preview" aria-hidden="true">
          <div className="row"><FileText size={22}/><span>Document reader</span></div>
          <div className="preview-page"><div/><div/><div/><span lang="ta">எளிய தமிழில் புரிந்துகொள்ளுங்கள்</span></div>
          <div className="row"><AudioLines size={18}/><span>Read aloud</span></div>
        </div>
      </section>
      <section id="tools" className="landing-tools" aria-label="Available tools">
        <article className="card stack"><FileText/><h2>Read and simplify</h2><p>Extract text from documents, scanned pages and images.</p></article>
        <article className="card stack"><Languages/><h2>Translate and listen</h2><p>Switch between English and Tamil or try reading aloud.</p></article>
        <article className="card stack"><ScanLine/><h2>Understand screenshots</h2><p>Get a description of text and controls in a screenshot.</p></article>
      </section>
    </main>
  </div>
}

function AuthPage({recovery,onRecovered,initialMode,onBack}:{recovery:boolean,onRecovered:()=>void,initialMode:'login'|'signup',onBack:()=>void}) {
  const [mode,setMode] = useState<'login'|'signup'|'reset'>(initialMode)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')
  const formTitle = useRef<HTMLHeadingElement>(null)
  useEffect(()=>formTitle.current?.focus(),[mode,recovery])
  const [busy,setBusy] = useState(false)
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!auth) return
    const fields = new FormData(e.currentTarget)
    const email = String(fields.get('email')||'')
    const password = String(fields.get('password')||'')
    setBusy(true);setError('');setMessage('')
    try {
      const redirectTo = window.location.origin + '/'
      const result = recovery ? await auth.updateUser({password}) : mode==='signup'
        ? await auth.signUp({email,password,options:{emailRedirectTo:redirectTo}})
        : mode==='reset' ? await auth.resetPasswordForEmail(email,{redirectTo})
        : await auth.signInWithPassword({email,password})
      if(result.error) throw result.error
      if(recovery) onRecovered()
      else if(mode==='signup') setMessage('Check your inbox if email confirmation is enabled.')
      else if(mode==='reset') setMessage('If the address is registered, you’ll receive a recovery link.')
    } catch(err) {setError(errorText(err))} finally {setBusy(false)}
  }
  const title = recovery?'Choose a new password':mode==='signup'?'Create an account':mode==='reset'?'Reset your password':'Sign in'
  return <div className="welcome">
    <section className="welcome-story"><Brand/><div><h1>Understand more.<br/>Read your way.</h1><p>{tagline}</p></div>
      <div className="stack"><span><FileText size={19}/> Documents made easier to read</span><span><Languages size={19}/> English and Tamil</span><span><AudioLines size={19}/> Read aloud and ask by voice</span></div>
    </section>
    <main className="auth"><form className="card stack" onSubmit={submit}><h2 ref={formTitle} tabIndex={-1}>{title}</h2>
      <p className="muted">{mode==='signup'?'Create a private document workspace.':'Continue to your document workspace.'}</p>
      <Notice error={error || (!auth?'Account service is not configured. Set the frontend Supabase environment variables.':'')} message={message}/>
      {!recovery && <label>Email<input name="email" type="email" required autoComplete="email"/></label>}
      {(recovery || mode!=='reset') && <label>Password<input name="password" type="password" minLength={mode==='login'&&!recovery?1:8} required autoComplete={mode==='login'&&!recovery?'current-password':'new-password'}/></label>}
      <button disabled={!auth||busy}>{busy?'Please wait…':title}</button>
      {!recovery && <div className="row">{mode!=='login' && <button type="button" className="link" onClick={()=>{setMode('login');setError('');setMessage('')}}>Back to sign in</button>}
      {mode==='login' && <><button type="button" className="link" onClick={()=>{setMode('signup');setError('');setMessage('')}}>Create account</button><button type="button" className="link" onClick={()=>{setMode('reset');setError('');setMessage('')}}>Forgot password</button></>}</div>}
      {!recovery && <button type="button" className="link" onClick={onBack}><ArrowLeft size={16}/> Back to home</button>}
    </form></main>
  </div>
}

function UploadForm({image=false,onUpload,busy}:{image?:boolean,onUpload:(form:FormData)=>void,busy:boolean}) {
  return <form className="upload stack" onSubmit={e=>{
    e.preventDefault()
    onUpload(new FormData(e.currentTarget))
  }}>
    <UploadCloud size={30} aria-hidden="true"/>
    <label>{image?'Choose a screenshot':'Choose a document'}<input name="file" type="file" required accept={image?'.png,.jpg,.jpeg':accept} disabled={busy}/></label>
    <small>{image?'PNG or JPEG':'PDF, DOCX, PNG or JPEG'} · Up to 10 MB</small>
    <button disabled={busy}>{busy?'Processing…':image?'Explain screenshot':'Upload and process'}</button>
  </form>
}

function Output({result,language,pageLabel='Page',token,speed=1}:{result:Result,language:Language,pageLabel?:string,token?:string,speed?:number}) {
  const [copy,setCopy] = useState('')
  useEffect(()=>setCopy(''),[result])
  return <div className="stack">
    {result.notice && <p className="notice" role="status">{result.notice}</p>}
    {result.question && <p><strong>Question</strong> {result.question}</p>}
    <div className={result.source?'comparison':''}>
      {result.source && <div><h3>Source text</h3><p className="content" lang={textLocale(result.source)}>{result.source}</p></div>}
      <div><h3>{result.source?'Machine translation':'Result'}</h3>
      {result.source && <small>Machine translation is provided for understanding and is not certified.</small>}
      <Suspense fallback={<p role="status">Formatting the result…</p>}><ResultMarkdown text={result.text} language={result.language || language}/></Suspense></div>
    </div>
    <button type="button" className="secondary" onClick={async()=>{
      try {await navigator.clipboard.writeText(result.text);setCopy('Copied.')} catch {setCopy('Copy is unavailable. Select and copy the text manually.')}
    }}>Copy result</button><span aria-live="polite">{copy}</span>
    {token && result.language==='ta' && <TamilAudio text={result.text} token={token} speed={speed}/>}
    {result.sources && result.sources.length>0 && <div className="stack"><h3>Source references</h3>{result.sources.map(source=><blockquote key={source.id}><a href={`#page-${source.page}`} onClick={()=>document.getElementById(`page-${source.page}`)?.focus()}>{pageLabel} {source.page}</a><p className="source-excerpt" lang={textLocale(source.text)}>{source.text}</p></blockquote>)}</div>}
    {result.report && <dl className="report">{Object.entries(result.report).map(([label,value])=><div key={label}><dt>{label.replaceAll('_',' ')}</dt><dd>{Array.isArray(value)?value.length?value.join(' · '):'None detected':String(value)}</dd></div>)}</dl>}
  </div>
}

function Workspace({session}:{session:Session}) {
  const token = session.access_token
  const [view,setView] = useState<'home'|'files'|'reader'|'screen'|'settings'>('home')
  const [profile,setProfile] = useState<Profile>({name:'',preferences:defaults})
  const [docs,setDocs] = useState<Doc[]>([])
  const [detail,setDetail] = useState<Detail|null>(null)
  const [recent,setRecent] = useState<History[]>([])
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')
  const [mode,setMode] = useState<Action>('simplify')
  const [requestedLanguage,setRequestedLanguage] = useState<Language|null>(null)
  const [progress,setProgress] = useState('')
  const outputLanguage = requestedLanguage || profile.preferences.language
  const [result,setResult] = useState<Result|null>(null)
  const [selection,setSelection] = useState('')
  const [level,setLevel] = useState('beginner')
  const [question,setQuestion] = useState('')
  const [rename,setRename] = useState('')
  const [deletePending,setDeletePending] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const prefs = profile.preferences
  const call = <T,>(url:string,method?:string,data?:object)=>request<T>(token,url,method,data)

  useEffect(()=>{
    let live = true
    setLoading(true)
    Promise.all([request<Profile>(token,'/profile'),request<Doc[]>(token,'/documents'),request<History[]>(token,'/activity')])
      .then(([p,items,activity])=>{if(live){setProfile(p);setDocs(items);setRecent(activity)}})
      .catch(err=>{if(live)setError(errorText(err))})
      .finally(()=>{if(live)setLoading(false)})
    return ()=>{live=false}
  },[token])

  useEffect(()=>{heading.current?.focus()},[view])

  function go(target:typeof view) {
    setView(target);setError('');setMessage('');setResult(null)
  }
  async function task(work:()=>Promise<void>,label='Working on your request…') {
    setBusy(true);setError('');setMessage('');setProgress(label)
    try {await work()} catch(err) {setError(errorText(err))} finally {setBusy(false)}
  }
  async function load(id:string) {
    const item = await call<Detail>(`/documents/${id}`)
    setDetail(item);setRename(item.name);setSelection('');setQuestion('');setDeletePending(false);go('reader')
  }
  async function refresh() {
    const [items,activity] = await Promise.all([call<Doc[]>('/documents'),call<History[]>('/activity')])
    setDocs(items);setRecent(activity)
  }
  function upload(data:FormData) {
    void task(async()=>{
      const item = await call<{id:string}>('/documents','POST',data)
      setProgress('Opening the document reader…')
      await load(item.id)
      setMessage('Document ready.')
      await refresh()
    },'Processing your upload. This can take a minute while text is extracted and indexed.')
  }
  const title = view==='home'?'Overview':view==='files'?'Documents':view==='screen'?'Explain my screen':view==='settings'?'Settings':detail?.name||'Document reader'
  const list = (items:Doc[]) => items.length ? <ul className="file-list">{items.map(item=><li key={item.id}><FileText size={22}/><div><strong>{item.name}</strong><small>{item.kind.toUpperCase()} · {stamp(item.created_at)} · Ready</small></div><button className="secondary" disabled={busy} aria-label={`Open ${item.name}`} onClick={()=>void task(()=>load(item.id))}>Open</button></li>)}</ul> : <p className="muted">No documents yet. Upload your first file to begin.</p>
  const navigation:{id:'home'|'files'|'screen'|'settings',label:string,icon:ReactNode}[]=[
    {id:'home',label:'Overview',icon:<LayoutDashboard size={19}/>},{id:'files',label:'Documents',icon:<FolderOpen size={19}/>},
    {id:'screen',label:'Explain my screen',icon:<ScanLine size={19}/>},{id:'settings',label:'Settings',icon:<Settings2 size={19}/>},
  ]
  return <div className="shell" data-theme={prefs.theme} data-motion={prefs.reduced_motion?'reduced':'normal'} style={{fontSize:prefs.font}}>
    <a className="skip" href="#main">Skip to content</a>
    <aside className="sidebar"><Brand/><nav aria-label="Workspace">{navigation.map(item=><button key={item.id} disabled={busy} aria-current={(view===item.id || (view==='reader' && item.id==='files'))?'page':undefined} onClick={()=>go(item.id)}>{item.icon}{item.label}</button>)}</nav>
      <div className="account"><small>{session.user.email}</small><button className="secondary" disabled={busy} onClick={()=>void task(async()=>{const response=await auth!.signOut();if(response.error)throw response.error})}>Sign out</button></div>
    </aside>
    <main id="main" tabIndex={-1} className="main stack"><header><p className="eyebrow">Your accessibility workspace</p><h1 ref={heading} tabIndex={-1}>{title}</h1></header>
      <Notice error={error} message={message}/>
      {busy && <p role="status" className="notice progress"><span aria-hidden="true"/>{progress}</p>}
      {loading && <div role="status" className="skeleton">Loading your workspace…</div>}
      {view==='home' && !loading && <>
        <section className="hero"><div><h2>{profile.name ? `Welcome, ${profile.name}` : 'Read and understand your documents'}</h2><p>Upload a file to simplify, translate, listen, or ask a question with page references.</p><button className="hero-button" disabled={busy} onClick={()=>go('files')}>Go to documents</button></div><Accessibility size={108} aria-hidden="true"/></section>
        <div className="dashboard-actions">
          <button className="secondary" disabled={busy} onClick={()=>go('files')}><FolderOpen size={19}/> Browse documents</button>
          <button className="secondary" disabled={busy} onClick={()=>go('screen')}><ScanLine size={19}/> Explain a screenshot</button>
        </div>
        <div className="grid-two"><section className="card stack"><h2>Recent documents</h2>{list(docs.slice(0,4))}</section>
        <section className="card stack"><h2>Recent activity</h2>{recent.length?<ul className="activity">{recent.map(item=><li key={item.id}>{actions[item.action as Action]||item.action} · {stamp(item.created_at)}</li>)}</ul>:<p className="muted">Your document actions will appear here.</p>}</section></div>
      </>}
      {view==='files' && <div className="grid-two"><section className="card stack"><h2>Upload a file</h2><UploadForm onUpload={upload} busy={busy}/></section>
        <section className="card stack"><h2>Your documents</h2>{list(docs)}<small>Files are private. Extracted content expires after 30 days. Your workspace holds up to 100 documents.</small></section></div>}
      {view==='screen' && <div className="grid-two"><section className="card stack"><h2>Screenshot companion</h2><p>Find out what is visible and which action makes sense next.</p><small>Remove private information before uploading. Your screenshot is sent to the configured vision provider.</small><UploadForm image busy={busy} onUpload={data=>void task(async()=>{data.set('language',prefs.language);setResult(await call<Result>('/screen','POST',data))},'Preparing and analyzing the screenshot…')}/></section>
        <section className="card stack"><h2>Screen explanation</h2>{result?<Output result={result} language={prefs.language}/>:<p className="muted">Upload a screenshot to see its explanation here.</p>}</section></div>}
      {view==='settings' && <form className="card stack settings" onSubmit={e=>{e.preventDefault();void task(async()=>{setProfile(await call<Profile>('/profile','PUT',profile));setMessage('Settings saved.')})}}>
        <h2>Profile and preferences</h2>
        <label>Display name<input maxLength={100} value={profile.name} onChange={e=>setProfile({...profile,name:e.target.value})}/></label>
        <label>AI output and reading language<select value={prefs.language} onChange={e=>setProfile({...profile,preferences:{...prefs,language:e.target.value as Language}})}>{Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>Theme<select value={prefs.theme} onChange={e=>setProfile({...profile,preferences:{...prefs,theme:e.target.value as typeof prefs.theme}})}><option value="light">Light</option><option value="dark">Dark</option><option value="contrast">High contrast</option></select></label>
        <label>Text size ({prefs.font}px)<input type="range" min={16} max={24} value={prefs.font} onChange={e=>setProfile({...profile,preferences:{...prefs,font:Number(e.target.value)}})}/></label>
        <label>Reading speed ({prefs.speed}×)<input type="range" min={0.5} max={2} step={0.25} value={prefs.speed} onChange={e=>setProfile({...profile,preferences:{...prefs,speed:Number(e.target.value)}})}/></label>
        <label className="row"><input type="checkbox" checked={prefs.reduced_motion} onChange={e=>setProfile({...profile,preferences:{...prefs,reduced_motion:e.target.checked}})}/> Reduce motion</label>
        <button disabled={busy}>Save settings</button>
      </form>}
      {view==='reader' && detail && <>
        <div className="row"><button className="secondary" disabled={busy} onClick={()=>go('files')}><ArrowLeft size={16}/> Documents</button><span>Ready · Private to you</span></div>
        <div className="grid-two reader">
          <div className="stack"><Playback text={detail.pages.map(page=>page.text).join('\n\n')} selection={selection} language={prefs.language} speed={prefs.speed}/>
            {(prefs.language==='ta' || detail.pages.some(page=>textLocale(page.text)==='ta')) && <section className="card"><TamilAudio text={selection || detail.pages.map(page=>page.text).join(' ')} token={token} speed={prefs.speed}/></section>}
            <section className="card stack" onMouseUp={()=>setSelection(window.getSelection()?.toString().trim()||'')} onKeyUp={()=>setSelection(window.getSelection()?.toString().trim()||'')}>
              <h2>Extracted text</h2><small>{detail.kind==='docx'?'Word section numbers follow extracted text order.':'Page numbers follow the uploaded file.'} Select text for focused translation or playback.</small>
              {detail.pages.map(page=><article id={`page-${page.page}`} tabIndex={0} key={page.page}><h3>{detail.kind==='docx'?'Section':'Page'} {page.page}</h3><p className="content" lang={textLocale(page.text)}>{page.text||'No text on this page.'}</p></article>)}
            </section>
          </div>
          <div className="stack"><section className="card stack"><h2>Document tools</h2>
            <form className="stack" onSubmit={e=>{e.preventDefault();setResult(null);void task(async()=>{
              const endpoint = `/documents/${detail.id}`
              const answer=await call<Result>(endpoint+'/actions','POST',{
  mode,
  level,
  question,
  selection: (mode === 'translate' || mode === 'simplify') && selection.length <= 6000 ? selection : '',
  language: outputLanguage
})
              setResult(answer)
              setDetail(await call<Detail>(endpoint))
              await refresh()
            },mode==='chat'?'Finding relevant sources and preparing an answer…':'Generating the result in the selected language…')}}>
              <label>Action<select aria-label="Action" value={mode} onChange={e=>{setMode(e.target.value as Action);setResult(null)}}>{Object.entries(actions).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
              <label>Output language<select aria-label="Output language" disabled={busy} value={outputLanguage} onChange={e=>setRequestedLanguage(e.target.value as Language)}>{Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
              {mode==='simplify'&&<label>Explanation level<select value={level} onChange={e=>setLevel(e.target.value)}>{['very simple','beginner','normal','detailed'].map(item=><option key={item}>{item}</option>)}</select></label>}
              {mode==='chat'&&<><Dictation language={outputLanguage} onText={setQuestion}/><label>Question<textarea required maxLength={2000} value={question} onChange={e=>setQuestion(e.target.value)}/></label></>}
              {(mode==='translate'||mode==='simplify')&&selection&&<div className="stack"><label>Selected text<textarea readOnly value={selection}/></label><button type="button" className="secondary" onClick={()=>setSelection('')}>Use whole document</button></div>}
              <small>The configured AI provider processes document content.</small>
              <button disabled={busy}>{actions[mode]}</button>
            </form>{result&&<Output result={result} language={outputLanguage} token={token} speed={prefs.speed} pageLabel={detail.kind==='docx'?'Section':'Page'}/>}
          </section>
          <section className="card stack"><h2>History</h2>{detail.history.length?detail.history.map(item=><details key={item.id}><summary>{actions[item.action as Action]||item.action} · {stamp(item.created_at)}</summary><Output result={item.result} language={prefs.language} token={token} speed={prefs.speed} pageLabel={detail.kind==='docx'?'Section':'Page'}/></details>):<p className="muted">No saved results yet.</p>}</section>
          <section className="card stack"><h2>Manage document</h2><form className="stack" onSubmit={e=>{e.preventDefault();void task(async()=>{await call(`/documents/${detail.id}`,'PATCH',{name:rename});setDetail({...detail,name:rename.trim()});await refresh();setMessage('Document renamed.')})}}><label>Name<input required maxLength={160} value={rename} onChange={e=>setRename(e.target.value)}/></label><button disabled={busy} className="secondary">Rename</button></form>
          {deletePending?<div className="stack"><p>Delete the extracted pages, index and saved results for this document?</p><div className="row"><button className="danger" disabled={busy} onClick={()=>void task(async()=>{await call(`/documents/${detail.id}`,'DELETE');setDetail(null);go('files');setMessage('Document deleted.');await refresh()})}>Confirm deletion</button><button className="secondary" disabled={busy} onClick={()=>setDeletePending(false)}>Cancel</button></div></div>:<button className="danger" disabled={busy} onClick={()=>setDeletePending(true)}>Delete document</button>}</section>
          </div>
        </div>
      </>}
    </main>
  </div>
}

function App() {
  const [session,setSession] = useState<Session|null>(null)
  const [ready,setReady] = useState(!auth)
  const [recovery,setRecovery] = useState(false)
  const [authMode,setAuthMode] = useState<'login'|'signup'|null>(null)
  useEffect(()=>{
    if(!auth)return
    const {data} = auth.onAuthStateChange((event,value)=>{
      if(event==='PASSWORD_RECOVERY')setRecovery(true)
      setSession(value);setReady(true)
    })
    return ()=>data.subscription.unsubscribe()
  },[])
  if(!ready)return <main className="main" role="status">Checking your session…</main>
  if(recovery || (!session && authMode))return <AuthPage recovery={recovery} initialMode={authMode||'login'} onBack={()=>setAuthMode(null)} onRecovered={()=>setRecovery(false)}/>
  if(!session)return <Landing open={setAuthMode}/>
  return <Workspace key={session.user.id} session={session}/>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
