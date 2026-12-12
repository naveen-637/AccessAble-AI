import {createClient} from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const auth = url && key ? createClient(url, key).auth : null
const base = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

export async function request<T>(token: string, path: string, method = 'GET', body?: object): Promise<T> {
  const isFile = body instanceof FormData
  const response = await fetch(base + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body && !isFile ? {'Content-Type':'application/json'} : {}),
    },
    body: isFile ? body : body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(540_000),
  })
  if (response.status === 204) return undefined as T
  const value = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof value?.detail === 'string' ? value.detail : `Request failed (HTTP ${response.status}).`)
  return value as T
}

export async function synthesizeTamil(token:string,text:string,speed:number) {
  const response = await fetch(base + '/speech/tamil', {
    method:'POST',
    headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({text,speed}),
    signal:AbortSignal.timeout(20_000),
  })
  if(!response.ok) {
    const failure=await response.json().catch(()=>null)
    throw new Error(failure?.detail || 'Tamil audio could not be generated.')
  }
  return response.blob()
}

export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
export const languages = {en:'English',ta:'தமிழ்'}
export type Language = keyof typeof languages
export type Preferences = {language:Language,theme:'light'|'dark'|'contrast',font:number,speed:number,reduced_motion:boolean}
export const defaults: Preferences = {language:'en',theme:'light',font:16,speed:1,reduced_motion:false}
export type Profile = {name:string,preferences:Preferences}
export type Doc = {id:string,name:string,kind:string,created_at:string}
export type Result = {text:string,notice?:string,language?:Language,question?:string,source?:string,sources?:{id:number,page:number,text:string}[],report?:Record<string,unknown>}
export type History = {id:number,action:string,created_at:string,result:Result}
export type Detail = Doc & {pages:{page:number,text:string}[],history:History[],permission:string,status:string}
