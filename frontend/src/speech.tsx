
import {useEffect,useRef,useState} from 'react'
import {errorText,synthesizeTamil} from './api'
import type {Language} from './api'

type Recognition = {
  lang:string
  onresult: ((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null
  onend: (()=>void)|null
  onerror: ((e:{error:string})=>void)|null
  start: ()=>void
  stop: ()=>void
  abort: ()=>void
}

export function speechLocale(language:Language) {
  return language === 'ta' ? 'ta-IN' : 'en-IN'
}

export function speechPieces(text:string) {
  return text.trim().match(/.{1,200}(?:\s|$)|.{1,200}/gs)?.map(part=>part.trim()).filter(Boolean) ?? []
}

export function Dictation({language,onText}:{language:Language,onText:(text:string)=>void}) {
  const browser = window as Window & {SpeechRecognition?:new()=>Recognition,webkitSpeechRecognition?:new()=>Recognition}
  const Constructor = browser.SpeechRecognition || browser.webkitSpeechRecognition
  const active = useRef<Recognition|null>(null)
  const [recording,setRecording] = useState(false)
  const [message,setMessage] = useState('')
  useEffect(()=>()=>{active.current?.abort()},[])
  function start() {
    if (!Constructor) return
    setMessage('')
    const instance = new Constructor()
    active.current = instance
    instance.lang = speechLocale(language)
    instance.onresult = event => onText(Array.from(event.results).map(item=>item[0].transcript).join(' '))
    instance.onend = () => {active.current = null; setRecording(false)}
    instance.onerror = event => setMessage(event.error === 'not-allowed' ? 'Microphone access was denied. You can type your question.' : 'Dictation was interrupted. You can retry or type your question.')
    try {instance.start();setRecording(true)} catch {setMessage('The microphone could not start.')}
  }
  return <div className="stack">
    {Constructor ? <button type="button" className="secondary" onClick={recording ? ()=>active.current?.stop() : start}>{recording?'Stop recording':'Dictate question'}</button> : <small>Dictation is unavailable in this browser. Type your question below.</small>}
    <span aria-live="polite">{message || (recording ? 'Listening…' : '')}</span>
  </div>
}

export function Playback({text,selection,language,speed}:{text:string,selection:string,language:Language,speed:number}) {
  const [state,setState] = useState('Stopped')
  const [lang,setLang] = useState(language)
  const [rate,setRate] = useState(speed)
  const generation = useRef(0)
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  useEffect(()=>{setLang(language);setRate(speed)},[language,speed])
  useEffect(()=>()=>{generation.current++;if(supported) window.speechSynthesis.cancel()},[supported,text])
  if(!supported) return <p>Read aloud is unavailable in this browser. The document text is available below.</p>
  const engine = window.speechSynthesis
  function play(value:string) {
    const sequence = ++generation.current
    engine.cancel()
    const voice = engine.getVoices().find(item=>item.lang.toLowerCase().startsWith(lang) && (lang !== 'ta' || item.localService))
    if (!voice) {setState('No installed voice for this language. For Tamil, use the self-hosted audio option below.');return}
    const parts = speechPieces(value)
    function next(index:number) {
      if (sequence !== generation.current) return
      if (index === parts.length) {setState('Finished');return}
      const utterance = new SpeechSynthesisUtterance(parts[index])
      utterance.lang = voice!.lang
      utterance.voice = voice!
      utterance.rate = rate
      utterance.onend = ()=>next(index+1)
      utterance.onerror = ()=>{if(sequence===generation.current) setState('Playback interrupted.')}
      engine.speak(utterance)
    }
    setState('Playing')
    next(0)
  }
  return <section className="card stack" aria-label="Read aloud">
    <div className="row"><strong>Read aloud</strong><span role="status">{state}</span></div>
    <div className="row">
      <label>Voice<select value={lang} onChange={e=>setLang(e.target.value as Language)}><option value="en">English</option><option value="ta">தமிழ்</option></select></label>
      <label>Speed<select value={rate} onChange={e=>setRate(Number(e.target.value))}>{[0.5,0.75,1,1.25,1.5,2].map(n=><option key={n}>{n}</option>)}</select></label>
    </div>
    <div className="row">
      <button onClick={()=>play(text)}>Read document</button>
      <button className="secondary" disabled={!selection} onClick={()=>play(selection)}>Read selection</button>
      <button className="secondary" disabled={state!=='Playing'} onClick={()=>{engine.pause();setState('Paused')}}>Pause</button>
      <button className="secondary" disabled={state!=='Paused'} onClick={()=>{engine.resume();setState('Playing')}}>Resume</button>
      <button className="secondary" disabled={!['Playing','Paused'].includes(state)} onClick={()=>{generation.current++;engine.cancel();setState('Stopped')}}>Stop</button>
    </div>
  </section>
}

export function TamilAudio({text,token,speed}:{text:string,token:string,speed:number}) {
  const [audio,setAudio]=useState<Blob|null>(null)
  const [url,setUrl]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [tamilSpeed,setTamilSpeed]=useState(speed)
  const player=useRef<HTMLAudioElement|null>(null)
  const excerpt = useRef('')
  excerpt.current = Array.from(text.trim()).slice(0,600).join('')

  useEffect(()=>{setTamilSpeed(speed)},[speed])

  useEffect(()=>{
    setAudio(null);setMessage('')
  },[text])

  useEffect(()=>{
    if(!audio) {setUrl('');return}
    const source=URL.createObjectURL(audio)
    setUrl(source)
    return ()=>URL.revokeObjectURL(source)
  },[audio])

  useEffect(()=>{
    if(player.current) player.current.playbackRate=tamilSpeed
  },[tamilSpeed,url])

  async function generate() {
    const submitted = excerpt.current
    setBusy(true);setMessage('Generating Tamil audio…');setAudio(null)
    try {
      const result=await synthesizeTamil(token,submitted,tamilSpeed)
      if(excerpt.current===submitted) {setAudio(result);setMessage('Tamil audio is ready.')}
    } catch(error) {if(excerpt.current===submitted)setMessage(errorText(error))}
    finally {setBusy(false)}
  }

  return <div className="stack tamil-audio">
    <p><strong>Tamil read aloud</strong></p>
    <small>Generate up to 600 characters at a time. This sends the excerpt to your AccessAble AI server, which synthesizes a basic Tamil voice without a third-party speech API.</small>
    <label>
      Tamil audio speed ({tamilSpeed}×)
      <select value={tamilSpeed} onChange={e=>setTamilSpeed(Number(e.target.value))}>
        {[0.5,0.75,1,1.25,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}
      </select>
    </label>
    <button type="button" className="secondary" disabled={busy||!text.trim()} onClick={()=>void generate()}>Generate Tamil audio</button>
    {message && <small role="status">{message}</small>}
    {url && <audio ref={player} controls src={url} aria-label="Generated Tamil audio" onLoadedMetadata={e=>{e.currentTarget.playbackRate=tamilSpeed}}/>}
  </div>
}
