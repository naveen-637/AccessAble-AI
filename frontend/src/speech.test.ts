import {describe,expect,it} from 'vitest'
import {speechLocale,speechPieces} from './speech'

describe('browser speech helpers',()=>{
  it('uses region-specific Tamil and English locales',()=>{
    expect(speechLocale('ta')).toBe('ta-IN')
    expect(speechLocale('en')).toBe('en-IN')
  })
  it('preserves long passages and bounds utterance size',()=>{
    const source='These are the document instructions. '.repeat(30).trim()
    const pieces=speechPieces(source)
    expect(pieces.join(' ')).toBe(source)
    expect(pieces.every(piece=>piece.length<=200)).toBe(true)
  })
})
